begin;
-- Strict profile v1 contract: no caller-assigned roles, verified domains, credentials, or feature flags.
create function restaurant_private.profile_text(p jsonb,p_key text,p_max integer,p_required boolean default true) returns text language plpgsql immutable security invoker set search_path='' as $$
declare v text;
begin
 if jsonb_typeof(p->p_key) is distinct from 'string' then raise exception 'Invalid profile field: %',p_key;end if;
 v:=trim(p->>p_key);
 if length(p->>p_key)>p_max or (p_required and length(v)=0) then raise exception 'Invalid profile field length: %',p_key;end if;
 return v;
end$$;
create function restaurant_private.profile_keys(p jsonb,p_keys text[]) returns void language plpgsql immutable security invoker set search_path='' as $$
begin
 if jsonb_typeof(p) is distinct from 'object' then raise exception 'Invalid profile object';end if;
 if exists(select 1 from jsonb_object_keys(p) k where not k=any(p_keys)) or not p ?& p_keys then raise exception 'Unknown or missing profile property';end if;
end$$;
create function restaurant_private.import_profile(p_profile jsonb,p_demo boolean,p_owner uuid,p_platform boolean) returns uuid language plpgsql security definer set search_path='' as $$
declare v_org uuid; v_owner uuid; v_menu uuid; v_cat uuid; v_product uuid; v_name text; v_slug text; v_currency text; v_language text; v_timezone text; v_theme text; v_tagline text; v_description text; v_cuisines text[]:='{}'; v_models text[]:='{}'; v_slugs text[]:='{}'; v text; x jsonb; b jsonb; l_slug text; l_name text; l_address text; l_hours text; i_name text; i_category text; i_desc text; i_price numeric; i_available boolean; pos integer:=0; v_models_allowed text[]:=array['fast-casual','fine-dining','coffee-shop','food-truck','catering','ghost-kitchen','bakery'];
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501';end if;
 if p_platform is true then
  if not restaurant_private.platform_access() then raise exception 'Forbidden' using errcode='42501';end if;
  if p_demo is null then raise exception 'Demo flag required';end if;
  if p_demo then
   if p_owner is not null then raise exception 'Demo belongs to operator';end if;
   v_owner:=auth.uid();
  else
   if p_owner is null or not exists(select 1 from auth.users where id=p_owner and email_confirmed_at is not null) then raise exception 'Verified owner required';end if;
   v_owner:=p_owner;
  end if;
 else
  if p_platform is distinct from false or p_demo is distinct from false or p_owner is not null then raise exception 'Forbidden' using errcode='42501';end if;
  v_owner:=auth.uid();
 end if;
 if p_profile is null or octet_length(p_profile::text)>1000000 then raise exception 'Profile too large';end if;
 perform restaurant_private.profile_keys(p_profile,array['schemaVersion','name','slug','cuisines','businessModels','currency','language','timezone','brand','locations','menu']);
 if p_profile->'schemaVersion' is distinct from '1'::jsonb then raise exception 'Unsupported profile version';end if;
 v_name:=restaurant_private.profile_text(p_profile,'name',100);
 v_slug:=restaurant_private.profile_text(p_profile,'slug',60);
 v_currency:=restaurant_private.profile_text(p_profile,'currency',3);
 v_language:=restaurant_private.profile_text(p_profile,'language',2);
 v_timezone:=restaurant_private.profile_text(p_profile,'timezone',100);
 if v_slug !~ '^[a-z0-9]([a-z0-9-]{0,58}[a-z0-9])?$' or v_currency not in ('USD','MXN','CAD','EUR') or v_language not in ('en','es') or not exists(select 1 from pg_catalog.pg_timezone_names where name=v_timezone) then raise exception 'Invalid regional settings or slug';end if;
 if jsonb_typeof(p_profile->'cuisines') is distinct from 'array' or jsonb_typeof(p_profile->'businessModels') is distinct from 'array' or jsonb_typeof(p_profile->'locations') is distinct from 'array' or jsonb_typeof(p_profile->'menu') is distinct from 'array' then raise exception 'Invalid profile arrays';end if;
 if jsonb_array_length(p_profile->'cuisines') not between 1 and 20 or jsonb_array_length(p_profile->'businessModels') not between 1 and 7 or jsonb_array_length(p_profile->'locations') not between 1 and 50 or jsonb_array_length(p_profile->'menu')>500 then raise exception 'Profile array limit exceeded';end if;
 for x in select value from jsonb_array_elements(p_profile->'cuisines') loop
  v:=restaurant_private.profile_text(jsonb_build_object('v',x),'v',100);
  if v=any(v_cuisines) then raise exception 'Duplicate cuisine';end if; v_cuisines:=array_append(v_cuisines,v);
 end loop;
 for x in select value from jsonb_array_elements(p_profile->'businessModels') loop
  v:=restaurant_private.profile_text(jsonb_build_object('v',x),'v',30);
  if not v=any(v_models_allowed) or v=any(v_models) then raise exception 'Invalid business model';end if;v_models:=array_append(v_models,v);
 end loop;
 b:=p_profile->'brand';perform restaurant_private.profile_keys(b,array['theme','tagline','description']);
 v_theme:=restaurant_private.profile_text(b,'theme',30);v_tagline:=restaurant_private.profile_text(b,'tagline',180,false);v_description:=restaurant_private.profile_text(b,'description',2000,false);
 if v_theme not in ('cantina','steakhouse','coffee') then raise exception 'Unsupported theme';end if;
 -- All writes are atomic; a late invalid menu item rolls back the entire organization.
 insert into public.organizations(slug,name,cuisines,business_models,settings,is_demo) values(v_slug,v_name,v_cuisines,v_models,jsonb_build_object('currency',v_currency,'language',v_language,'timezone',v_timezone),p_demo) returning id into v_org;
 insert into public.org_members(org_id,user_id,role) values(v_org,v_owner,'owner');
 for x in select value from jsonb_array_elements(p_profile->'locations') loop
  perform restaurant_private.profile_keys(x,array['slug','name','address','hours']);
  l_slug:=restaurant_private.profile_text(x,'slug',60);l_name:=restaurant_private.profile_text(x,'name',120);l_address:=restaurant_private.profile_text(x,'address',300,false);l_hours:=restaurant_private.profile_text(x,'hours',200,false);
  if l_slug !~ '^[a-z0-9]([a-z0-9-]{0,58}[a-z0-9])?$' or l_slug=any(v_slugs) then raise exception 'Invalid or duplicate location slug';end if;
  v_slugs:=array_append(v_slugs,l_slug);
  insert into public.locations(org_id,slug,name,address,timezone,settings,is_public) values(v_org,l_slug,l_name,jsonb_build_object('line1',l_address),v_timezone,jsonb_build_object('importedHoursNote',l_hours),false);
 end loop;
 insert into public.menus(org_id,name,is_public) values(v_org,'Main menu',false) returning id into v_menu;
 for x in select value from jsonb_array_elements(p_profile->'menu') loop
  perform restaurant_private.profile_keys(x,array['name','category','description','priceMinor','available']);
  i_name:=restaurant_private.profile_text(x,'name',120);i_category:=restaurant_private.profile_text(x,'category',80);i_desc:=restaurant_private.profile_text(x,'description',500,false);
  if jsonb_typeof(x->'priceMinor') is distinct from 'number' or jsonb_typeof(x->'available') is distinct from 'boolean' then raise exception 'Invalid product price or availability';end if;
  i_price:=(x->>'priceMinor')::numeric;i_available:=(x->>'available')::boolean;
  if i_price<0 or i_price>999999999 or trunc(i_price)<>i_price then raise exception 'Invalid product price';end if;
  select id into v_cat from public.menu_categories where org_id=v_org and menu_id=v_menu and name=i_category limit 1;
  if not found then insert into public.menu_categories(org_id,menu_id,name,position) values(v_org,v_menu,i_category,pos) returning id into v_cat;end if;
  insert into public.products(org_id,name,description,base_price_minor,available) values(v_org,i_name,i_desc,i_price::bigint,i_available) returning id into v_product;
  insert into public.menu_entries(org_id,menu_id,category_id,product_id,position) values(v_org,v_menu,v_cat,v_product,pos);pos:=pos+1;
 end loop;
 if pos=0 then insert into public.menu_categories(org_id,menu_id,name) values(v_org,v_menu,'Favorites');end if;
 insert into public.website_drafts(org_id,configuration) values(v_org,jsonb_build_object('schemaVersion',1,'theme',v_theme,'tagline',v_tagline,'description',v_description,'pages','[]'::jsonb));
 insert into public.org_modules(org_id,module,enabled) select v_org,m,false from unnest(array['ordering','reservations','catering','rewards','pos','kds','foh','delivery','gift-cards']) m;
 insert into public.audit_events(org_id,actor,action,details) values(v_org,auth.uid(),'profile.imported',jsonb_build_object('schemaVersion',1,'products',pos,'locations',cardinality(v_slugs),'demo',p_demo));
 return v_org;
end$$;
revoke all on function restaurant_private.profile_text(jsonb,text,integer,boolean),restaurant_private.profile_keys(jsonb,text[]),restaurant_private.import_profile(jsonb,boolean,uuid,boolean) from public,anon,authenticated;
grant execute on function restaurant_private.import_profile(jsonb,boolean,uuid,boolean) to authenticated;
create function public.import_restaurant_profile(p_profile jsonb) returns uuid language sql security invoker set search_path='' as $$select restaurant_private.import_profile(p_profile,false,null,false)$$;
create function public.platform_import_profile(p_profile jsonb,p_demo boolean,p_owner uuid) returns uuid language sql security invoker set search_path='' as $$select restaurant_private.import_profile(p_profile,p_demo,p_owner,true)$$;
revoke all on function public.import_restaurant_profile(jsonb),public.platform_import_profile(jsonb,boolean,uuid) from public,anon,authenticated;
grant execute on function public.import_restaurant_profile(jsonb),public.platform_import_profile(jsonb,boolean,uuid) to authenticated;
commit;