begin;
create function restaurant_private.validate_design(p jsonb) returns jsonb
language plpgsql immutable security invoker set search_path='' as $$
declare s jsonb; seen text[]:='{}'; typ text;
begin
 if jsonb_typeof(p) is distinct from 'object' or pg_column_size(p)>32000 then raise exception 'Invalid design object';end if;
 if exists(select 1 from jsonb_object_keys(p) k where k not in ('version','palette','typography','heroLayout','menuLayout','sections')) then raise exception 'Unknown design property';end if;
 if p->'version' is distinct from '1'::jsonb or coalesce(p->>'palette','') not in ('terracotta','midnight','botanical','citrus','ocean','paper') or coalesce(p->>'typography','') not in ('editorial','modern','classic') or coalesce(p->>'heroLayout','') not in ('centered','editorial','split') or coalesce(p->>'menuLayout','') not in ('list','grid') then raise exception 'Unsupported design settings';end if;
 if jsonb_typeof(p->'sections') is distinct from 'array' then raise exception 'Invalid section list';end if;
 if jsonb_array_length(p->'sections') not between 1 and 5 then raise exception 'Invalid section count';end if;
 for s in select value from jsonb_array_elements(p->'sections') loop
  if jsonb_typeof(s) is distinct from 'object' then raise exception 'Invalid section';end if;
  if exists(select 1 from jsonb_object_keys(s) k where k not in ('type','heading','body')) then raise exception 'Unknown section property';end if;
  typ:=s->>'type';
  if coalesce(typ,'') not in ('hero','story','menu','locations','cta') or typ=any(seen) then raise exception 'Unsupported or duplicate section';end if;
  if jsonb_typeof(s->'heading') is distinct from 'string' or length(s->>'heading')>180 or jsonb_typeof(s->'body') is distinct from 'string' or length(s->>'body')>2000 then raise exception 'Invalid section copy';end if;
  seen:=array_append(seen,typ);
 end loop;
 if not 'hero'=any(seen) then raise exception 'Hero section required';end if;
 return p;
end $$;
revoke all on function restaurant_private.validate_design(jsonb) from public,anon,authenticated;
grant execute on function restaurant_private.validate_design(jsonb) to authenticated;
alter table public.website_drafts add constraint website_design_v1_valid check(not(configuration ? 'design') or restaurant_private.validate_design(configuration->'design')=configuration->'design');
-- Update only the design key; reject stale saves rather than overwrite concurrent edits.
create function public.save_website_design(p_org uuid,p_design jsonb,p_expected timestamptz) returns timestamptz
language plpgsql security invoker set search_path='' as $$
declare result timestamptz;
begin
 if not public.can_manage_org(p_org) then raise exception 'Forbidden' using errcode='42501';end if;
 update public.website_drafts set configuration=jsonb_set(configuration,'{design}',restaurant_private.validate_design(p_design),true),updated_at=clock_timestamp()
 where org_id=p_org and updated_at=p_expected returning updated_at into result;
 if not found then raise exception 'Draft changed; refresh before saving' using errcode='40001';end if;
 return result;
end $$;
revoke all on function public.save_website_design(uuid,jsonb,timestamptz) from public,anon,authenticated;
grant execute on function public.save_website_design(uuid,jsonb,timestamptz) to authenticated;
create or replace function restaurant_private.publish_storefront(p_org uuid) returns bigint
language plpgsql security definer set search_path='' as $$
declare o public.organizations%rowtype; d jsonb; v bigint; payload jsonb; theme text;
begin
 if not public.can_manage_org(p_org) then raise exception 'Forbidden' using errcode='42501'; end if;
 select * into o from public.organizations where id=p_org for update;
 if o.status not in ('draft','active') or not public.can_manage_org(p_org) then raise exception 'Forbidden' using errcode='42501'; end if;
 select configuration into d from public.website_drafts where org_id=p_org;
 theme:=coalesce(d->>'theme','cantina');
 if theme not in ('cantina','steakhouse','coffee') then raise exception 'Unsupported theme'; end if;
 if coalesce(o.settings->>'currency','USD') not in ('USD','MXN','CAD','EUR') then raise exception 'Unsupported currency'; end if;
 select coalesce(max(version),0)+1 into v from public.storefront_versions where org_id=p_org;
 payload:=jsonb_build_object('schemaVersion',1,'name',o.name,'slug',o.slug,'demo',o.is_demo,'cuisines',o.cuisines,
 'design',case when d ? 'design' then restaurant_private.validate_design(d->'design') else null end,'theme',theme,'tagline',left(coalesce(d->>'tagline',''),180),'description',left(coalesce(d->>'description',''),2000),'currency',coalesce(o.settings->>'currency','USD'),
 'locations',(select coalesce(jsonb_agg(jsonb_build_object('id',l.id,'name',l.name,'slug',l.slug,
 'address',jsonb_build_object('line1',l.address->>'line1','city',l.address->>'city','region',l.address->>'region','postalCode',l.address->>'postalCode','country',l.address->>'country'),
 'timezone',l.timezone,'hours',(select coalesce(jsonb_agg(jsonb_build_object('weekday',h.weekday,'opens',h.opens,'closes',h.closes,'closesNextDay',h.closes_next_day) order by h.weekday,h.opens),'[]'::jsonb) from public.opening_hours h where h.org_id=p_org and h.location_id=l.id)) order by l.slug),'[]'::jsonb) from public.locations l where l.org_id=p_org and l.is_public),
 'menu',(select coalesce(jsonb_agg(jsonb_build_object('menu',m.name,'category',c.name,'productId',p.id,'name',p.name,'description',p.description,'priceMinor',p.base_price_minor) order by m.name,c.position,e.position,p.name),'[]'::jsonb)
 from public.menu_entries e join public.menus m on m.org_id=e.org_id and m.id=e.menu_id join public.menu_categories c on c.org_id=e.org_id and c.menu_id=e.menu_id and c.id=e.category_id join public.products p on p.org_id=e.org_id and p.id=e.product_id
 where e.org_id=p_org and m.is_public and p.available));
 insert into public.storefront_versions(org_id,version,snapshot,created_by) values(p_org,v,payload,auth.uid());
 insert into public.published_storefronts(org_id,slug,version,snapshot) values(p_org,o.slug,v,payload)
 on conflict(org_id) do update set slug=excluded.slug,version=excluded.version,snapshot=excluded.snapshot,published_at=now();
 update public.organizations set status='active' where id=p_org;
 insert into public.audit_events(org_id,actor,action,details) values(p_org,auth.uid(),'website.published',jsonb_build_object('version',v));
 return v;
end $$;


commit;