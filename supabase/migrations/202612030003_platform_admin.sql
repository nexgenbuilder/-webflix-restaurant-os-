begin;
create schema restaurant_private;
revoke all on schema restaurant_private from public,anon,authenticated;
grant usage on schema restaurant_private to authenticated;
create table restaurant_private.platform_admins(user_id uuid primary key references auth.users(id) on delete cascade, granted_at timestamptz not null default now());
alter table restaurant_private.platform_admins enable row level security;
revoke all on restaurant_private.platform_admins from public,anon,authenticated;
create table restaurant_private.module_plans(org_id uuid not null,module text not null,planned boolean not null default false,updated_at timestamptz not null default now(),primary key(org_id,module),foreign key(org_id,module) references public.org_modules(org_id,module) on delete cascade);
alter table restaurant_private.module_plans enable row level security;
revoke all on restaurant_private.module_plans from public,anon,authenticated;
create function restaurant_private.platform_access() returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and exists(select 1 from restaurant_private.platform_admins a where a.user_id=auth.uid())
$$;
create function restaurant_private.platform_directory(p_offset integer,p_limit integer) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare payload jsonb;
begin
 if not restaurant_private.platform_access() then raise exception 'Forbidden' using errcode='42501'; end if;
 if p_offset is null or p_offset<0 or p_limit is null or p_limit not between 1 and 100 then raise exception 'Invalid pagination'; end if;
 select jsonb_build_object('total',(select count(*) from public.organizations),'items',coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc,x.id),'[]'::jsonb)) into payload from
 (select o.id,o.name,o.slug,o.status,o.is_demo,o.created_at,o.cuisines,o.business_models,
 (select count(*) from public.locations l where l.org_id=o.id) as location_count,
 (select count(*) from public.products p where p.org_id=o.id) as product_count,
 exists(select 1 from public.published_storefronts s where s.org_id=o.id) as published
 from public.organizations o order by o.created_at desc,o.id offset p_offset limit p_limit) x;
 return payload;
end $$;
create function restaurant_private.platform_detail(p_org uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not restaurant_private.platform_access() then raise exception 'Forbidden' using errcode='42501'; end if;
 if not exists(select 1 from public.organizations where id=p_org) then raise exception 'Unknown organization'; end if;
 return jsonb_build_object(
 'modules',(select coalesce(jsonb_agg(jsonb_build_object('module',m.module,'enabled',m.enabled,'planned',coalesce(p.planned,false)) order by m.module),'[]'::jsonb) from public.org_modules m left join restaurant_private.module_plans p using(org_id,module) where m.org_id=p_org),
 'audit',(select coalesce(jsonb_agg(to_jsonb(a) order by a.created_at desc,a.id),'[]'::jsonb) from (select id,action,created_at from public.audit_events where org_id=p_org order by created_at desc,id limit 40) a),
 'members',(select count(*) from public.org_members where org_id=p_org));
end $$;
create function restaurant_private.platform_provision(p_name text,p_slug text,p_cuisine text,p_model text,p_currency text,p_timezone text,p_location text,p_demo boolean,p_owner uuid) returns uuid language plpgsql security definer set search_path='' as $$
declare v_org uuid; v_owner uuid;
begin
 if not restaurant_private.platform_access() then raise exception 'Forbidden' using errcode='42501'; end if;
 if p_demo is null then raise exception 'Demo flag required';end if;
 if p_demo then
  if p_owner is not null then raise exception 'Demo must belong to the current platform administrator';end if;
  v_owner:=auth.uid();
 else
  if p_owner is null or not exists(select 1 from auth.users where id=p_owner and email_confirmed_at is not null) then raise exception 'A verified existing owner account is required';end if;
  v_owner:=p_owner;
 end if;
 v_org:=public.create_restaurant(p_name,p_slug,p_cuisine,p_model,p_currency,p_timezone,p_location);
 if v_owner<>auth.uid() then
  insert into public.org_members(org_id,user_id,role) values(v_org,v_owner,'owner');
  delete from public.org_members where org_id=v_org and user_id=auth.uid();
 end if;
 update public.organizations set is_demo=p_demo where id=v_org;
 insert into public.audit_events(org_id,actor,action,details) values(v_org,auth.uid(),'platform.provisioned',jsonb_build_object('demo',p_demo));
 return v_org;
end $$;
create function restaurant_private.platform_set_status(p_org uuid,p_status text) returns text language plpgsql security definer set search_path='' as $$
declare v_old text;
begin
 if not restaurant_private.platform_access() then raise exception 'Forbidden' using errcode='42501';end if;
 select status into v_old from public.organizations where id=p_org for update;
 if not found then raise exception 'Unknown organization';end if;
 if p_status is null or not ((v_old='draft' and p_status='active') or (v_old in ('draft','active') and p_status='suspended') or (v_old='suspended' and p_status='draft')) then raise exception 'Invalid status transition';end if;
 update public.organizations set status=p_status where id=p_org;
 insert into public.audit_events(org_id,actor,action,details) values(p_org,auth.uid(),'platform.status_changed',jsonb_build_object('from',v_old,'to',p_status));
 return p_status;
end $$;
create function restaurant_private.platform_plan_module(p_org uuid,p_module text,p_planned boolean) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if not restaurant_private.platform_access() then raise exception 'Forbidden' using errcode='42501';end if;
 if p_planned is null or not exists(select 1 from public.org_modules where org_id=p_org and module=p_module) then raise exception 'Invalid module';end if;
 insert into restaurant_private.module_plans(org_id,module,planned) values(p_org,p_module,p_planned) on conflict(org_id,module) do update set planned=excluded.planned,updated_at=now();
 insert into public.audit_events(org_id,actor,action,details) values(p_org,auth.uid(),'platform.module_plan_changed',jsonb_build_object('module',p_module,'planned',p_planned));
 return p_planned;
end $$;
-- Only invoker wrappers live in the exposed API schema.
create function public.platform_access() returns boolean language sql stable security invoker set search_path='' as $$select restaurant_private.platform_access()$$;
create function public.platform_directory(p_offset integer,p_limit integer) returns jsonb language sql stable security invoker set search_path='' as $$select restaurant_private.platform_directory(p_offset,p_limit)$$;
create function public.platform_detail(p_org uuid) returns jsonb language sql stable security invoker set search_path='' as $$select restaurant_private.platform_detail(p_org)$$;
create function public.platform_provision(p_name text,p_slug text,p_cuisine text,p_model text,p_currency text,p_timezone text,p_location text,p_demo boolean,p_owner uuid) returns uuid language sql security invoker set search_path='' as $$select restaurant_private.platform_provision(p_name,p_slug,p_cuisine,p_model,p_currency,p_timezone,p_location,p_demo,p_owner)$$;
create function public.platform_set_status(p_org uuid,p_status text) returns text language sql security invoker set search_path='' as $$select restaurant_private.platform_set_status(p_org,p_status)$$;
create function public.platform_plan_module(p_org uuid,p_module text,p_planned boolean) returns boolean language sql security invoker set search_path='' as $$select restaurant_private.platform_plan_module(p_org,p_module,p_planned)$$;
do $$
declare s text; f text;
begin
 foreach s in array array['public','restaurant_private'] loop
 foreach f in array array['platform_access()','platform_directory(integer,integer)','platform_detail(uuid)','platform_provision(text,text,text,text,text,text,text,boolean,uuid)','platform_set_status(uuid,text)','platform_plan_module(uuid,text,boolean)'] loop
 execute format('revoke all on function %I.%s from public,anon,authenticated',s,f);
 execute format('grant execute on function %I.%s to authenticated',s,f);
 end loop;
 end loop;
end $$;
commit;