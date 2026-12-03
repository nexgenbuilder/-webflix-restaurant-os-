begin;
-- Keep privileged implementations outside the exposed API schema; existing RLS policy OIDs remain intact.
grant usage on schema restaurant_private to anon;
alter function public.is_org_member(uuid) set schema restaurant_private;
create function public.is_org_member(p_org uuid) returns boolean language sql stable security invoker set search_path='' as $$select restaurant_private.is_org_member(p_org)$$;
revoke all on function public.is_org_member(uuid) from public,anon,authenticated;
grant execute on function public.is_org_member(uuid) to authenticated;
alter function public.can_manage_org(uuid) set schema restaurant_private;
create function public.can_manage_org(p_org uuid) returns boolean language sql stable security invoker set search_path='' as $$select restaurant_private.can_manage_org(p_org)$$;
revoke all on function public.can_manage_org(uuid) from public,anon,authenticated;
grant execute on function public.can_manage_org(uuid) to authenticated;
alter function public.can_access_location(uuid,uuid) set schema restaurant_private;
create function public.can_access_location(p_org uuid,p_loc uuid) returns boolean language sql stable security invoker set search_path='' as $$select restaurant_private.can_access_location(p_org,p_loc)$$;
revoke all on function public.can_access_location(uuid,uuid) from public,anon,authenticated;
grant execute on function public.can_access_location(uuid,uuid) to authenticated;
alter function public.create_restaurant(text,text,text,text,text,text,text) set schema restaurant_private;
create function public.create_restaurant(p_name text,p_slug text,p_cuisine text,p_model text,p_currency text,p_timezone text,p_location text) returns uuid language sql security invoker set search_path='' as $$select restaurant_private.create_restaurant(p_name,p_slug,p_cuisine,p_model,p_currency,p_timezone,p_location)$$;
revoke all on function public.create_restaurant(text,text,text,text,text,text,text) from public,anon,authenticated;
grant execute on function public.create_restaurant(text,text,text,text,text,text,text) to authenticated;
alter function public.publish_storefront(uuid) set schema restaurant_private;
create function public.publish_storefront(p_org uuid) returns bigint language sql security invoker set search_path='' as $$select restaurant_private.publish_storefront(p_org)$$;
revoke all on function public.publish_storefront(uuid) from public,anon,authenticated;
grant execute on function public.publish_storefront(uuid) to authenticated;
alter function public.unpublish_storefront(uuid) set schema restaurant_private;
create function public.unpublish_storefront(p_org uuid) returns void language sql security invoker set search_path='' as $$select restaurant_private.unpublish_storefront(p_org)$$;
revoke all on function public.unpublish_storefront(uuid) from public,anon,authenticated;
grant execute on function public.unpublish_storefront(uuid) to authenticated;
alter function public.resolve_storefront(text) set schema restaurant_private;
create function public.resolve_storefront(p_hostname text) returns jsonb language sql stable security invoker set search_path='' as $$select restaurant_private.resolve_storefront(p_hostname)$$;
revoke all on function public.resolve_storefront(text) from public,anon,authenticated;
grant execute on function public.resolve_storefront(text) to authenticated,anon;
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
 'theme',theme,'tagline',left(coalesce(d->>'tagline',''),180),'description',left(coalesce(d->>'description',''),2000),'currency',coalesce(o.settings->>'currency','USD'),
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

create function restaurant_private.restore_storefront(p_org uuid,p_version bigint) returns bigint language plpgsql security definer set search_path='' as $$
declare v bigint; payload jsonb; current_slug text;
begin
 if not public.can_manage_org(p_org) then raise exception 'Forbidden' using errcode='42501';end if;
 select slug into current_slug from public.organizations where id=p_org for update;
 if not public.can_manage_org(p_org) then raise exception 'Forbidden' using errcode='42501';end if;
 select snapshot into payload from public.storefront_versions where org_id=p_org and version=p_version;
 if not found then raise exception 'Version not found';end if;
 if payload->>'slug' is distinct from current_slug then raise exception 'Snapshot slug mismatch';end if;
 select coalesce(max(version),0)+1 into v from public.storefront_versions where org_id=p_org;
 insert into public.storefront_versions(org_id,version,snapshot,created_by) values(p_org,v,payload,auth.uid());
 insert into public.published_storefronts(org_id,slug,version,snapshot) values(p_org,current_slug,v,payload) on conflict(org_id) do update set version=excluded.version,snapshot=excluded.snapshot,published_at=now();
 update public.organizations set status='active' where id=p_org;
 insert into public.audit_events(org_id,actor,action,details) values(p_org,auth.uid(),'website.restored',jsonb_build_object('sourceVersion',p_version,'version',v));
 return v;
end $$;
create function public.restore_storefront(p_org uuid,p_version bigint) returns bigint language sql security invoker set search_path='' as $$select restaurant_private.restore_storefront(p_org,p_version)$$;
revoke all on function restaurant_private.restore_storefront(uuid,bigint),public.restore_storefront(uuid,bigint) from public,anon,authenticated;
grant execute on function restaurant_private.restore_storefront(uuid,bigint),public.restore_storefront(uuid,bigint) to authenticated;
commit;