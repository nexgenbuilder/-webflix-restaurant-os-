begin;
create table public.design_release_requests(
 id uuid primary key default gen_random_uuid(),
 org_id uuid not null references public.organizations(id) on delete restrict,
 revision_id uuid not null references public.cloud_design_revisions(id) on delete restrict,
 catalog_version bigint not null,
 source_digest text not null check(source_digest ~ '^[a-f0-9]{64}$'),
 state text not null default 'pending' check(state in ('pending','approved','withdrawn')),
 requested_by uuid references auth.users(id) on delete set null,
 requested_at timestamptz not null default now(),
 decided_at timestamptz,
 check((state='pending')=(decided_at is null))
);
create unique index one_pending_design_release on public.design_release_requests(org_id) where state='pending';
alter table public.design_release_requests enable row level security;
revoke all on public.design_release_requests from public,anon,authenticated;
grant select on public.design_release_requests to authenticated;
create policy design_release_request_read on public.design_release_requests for select to authenticated using(restaurant_private.can_manage_org(org_id));
create table restaurant_private.design_releases(
 request_id uuid primary key references public.design_release_requests(id) on delete restrict,
 org_id uuid not null references public.organizations(id) on delete restrict,
 catalog_version bigint not null,
 payload jsonb not null check(octet_length(payload::text)<=6000000),
 approved_at timestamptz not null default now()
);
create table restaurant_private.active_design_releases(
 org_id uuid primary key references public.published_storefronts(org_id) on delete cascade,
 request_id uuid not null references restaurant_private.design_releases(request_id) on delete restrict
);
alter table restaurant_private.design_releases enable row level security;
alter table restaurant_private.active_design_releases enable row level security;
revoke all on restaurant_private.design_releases,restaurant_private.active_design_releases from public,anon,authenticated;
create function restaurant_private.request_design_release(p_org uuid,p_revision uuid,p_catalog bigint) returns uuid language plpgsql security definer set search_path='' as $$
declare r public.cloud_design_revisions%rowtype; v bigint; new_id uuid;
begin
 if auth.uid() is null or not restaurant_private.can_manage_org(p_org) then raise exception 'Forbidden' using errcode='42501';end if;
 perform pg_catalog.pg_advisory_xact_lock(782301,2);
 perform 1 from public.organizations where id=p_org for update;
 if not restaurant_private.can_manage_org(p_org) then raise exception 'Forbidden' using errcode='42501';end if;
 select version into v from public.published_storefronts where org_id=p_org;
 if v is null or v is distinct from p_catalog then raise exception 'Publish and review the public catalog first';end if;
 select * into r from public.cloud_design_revisions where id=p_revision and org_id=p_org and state='ready';
 if not found then raise exception 'Ready revision required';end if;
 if (select count(*) from public.design_release_requests)>=40 or (select count(*) from public.design_release_requests where org_id=p_org)>=10 then raise exception 'Development release history capacity reached';end if;
 insert into public.design_release_requests(org_id,revision_id,catalog_version,source_digest,requested_by) values(p_org,r.id,v,r.digest,auth.uid()) returning id into new_id;
 insert into public.audit_events(org_id,actor,action,details) values(p_org,auth.uid(),'design.release_requested',jsonb_build_object('request',new_id,'revision',r.version,'catalogVersion',v));
 return new_id;
end$$;
create function restaurant_private.withdraw_design_release(p_org uuid,p_request uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not restaurant_private.can_manage_org(p_org) then raise exception 'Forbidden' using errcode='42501';end if;
 perform 1 from public.organizations where id=p_org for update;
 if not restaurant_private.can_manage_org(p_org) then raise exception 'Forbidden' using errcode='42501';end if;
 update public.design_release_requests set state='withdrawn',decided_at=clock_timestamp() where org_id=p_org and id=p_request and state='pending';
 if not found then raise exception 'Pending request not found';end if;
 insert into public.audit_events(org_id,actor,action,details) values(p_org,auth.uid(),'design.release_withdrawn',jsonb_build_object('request',p_request));
end$$;
-- Trusted operator only. The compiled payload must be independently reviewed and validated outside SQL.
create function restaurant_private.activate_design_release(p_request uuid,p_source_digest text,p_payload jsonb) returns void language plpgsql security invoker set search_path='' as $$
declare r public.design_release_requests%rowtype; o public.organizations%rowtype; v bigint;
begin
 select * into r from public.design_release_requests where id=p_request;
 if not found then raise exception 'Release request not found';end if;
 select * into o from public.organizations where id=r.org_id for update;
 select * into r from public.design_release_requests where id=p_request for update;
 select version into v from public.published_storefronts where org_id=r.org_id;
 if r.state<>'pending' or o.status<>'active' or v is distinct from r.catalog_version or r.source_digest is distinct from p_source_digest then raise exception 'Release approval stale or invalid';end if;
 if not exists(select 1 from public.cloud_design_revisions c where c.id=r.revision_id and c.org_id=r.org_id and c.state='ready' and c.digest=r.source_digest) then raise exception 'Source revision unavailable';end if;
 if p_payload is null or jsonb_typeof(p_payload)<>'object' or not p_payload ?& array['version','project','assets','logo'] or exists(select 1 from jsonb_object_keys(p_payload) k where k not in ('version','project','assets','logo')) or p_payload->'version' is distinct from '1'::jsonb or p_payload#>>'{project,slug}' is distinct from o.slug or p_payload#>>'{project,brand,name}' is distinct from o.name or octet_length(p_payload::text)>6000000 then raise exception 'Invalid release payload';end if;
 insert into restaurant_private.design_releases(request_id,org_id,catalog_version,payload) values(r.id,r.org_id,r.catalog_version,p_payload);
 insert into restaurant_private.active_design_releases(org_id,request_id) values(r.org_id,r.id) on conflict(org_id) do update set request_id=excluded.request_id;
 update public.design_release_requests set state='approved',decided_at=clock_timestamp() where id=r.id;
 insert into public.audit_events(org_id,actor,action,details) values(r.org_id,null,'design.release_activated',jsonb_build_object('request',r.id,'catalogVersion',v));
end$$;
create function restaurant_private.withdraw_active_design(p_org uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not restaurant_private.can_manage_org(p_org) then raise exception 'Forbidden' using errcode='42501';end if;
 perform 1 from public.organizations where id=p_org for update;
 if not restaurant_private.can_manage_org(p_org) then raise exception 'Forbidden' using errcode='42501';end if;
 delete from restaurant_private.active_design_releases where org_id=p_org;
 insert into public.audit_events(org_id,actor,action,details) values(p_org,auth.uid(),'design.release_unpublished','{}');
end$$;
create function restaurant_private.resolve_design_release(p_slug text) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('slug',s.slug,'catalogVersion',s.version,'approvedAt',r.approved_at,'bundle',r.payload,'catalog',jsonb_build_object('name',s.snapshot->'name','currency',s.snapshot->'currency','demo',s.snapshot->'demo','menu',s.snapshot->'menu','locations',s.snapshot->'locations'))
 from public.published_storefronts s join public.organizations o on o.id=s.org_id and o.status='active'
 join restaurant_private.active_design_releases a on a.org_id=s.org_id
 join restaurant_private.design_releases r on r.request_id=a.request_id and r.org_id=s.org_id and r.catalog_version=s.version
 where s.slug=p_slug and p_slug ~ '^[a-z0-9][a-z0-9-]{0,59}$'
$$;
create function public.request_design_release(p_org uuid,p_revision uuid,p_catalog bigint) returns uuid language sql security invoker set search_path='' as $$select restaurant_private.request_design_release(p_org,p_revision,p_catalog)$$;
create function public.withdraw_design_release(p_org uuid,p_request uuid) returns void language sql security invoker set search_path='' as $$select restaurant_private.withdraw_design_release(p_org,p_request)$$;
create function public.withdraw_active_design(p_org uuid) returns void language sql security invoker set search_path='' as $$select restaurant_private.withdraw_active_design(p_org)$$;
create function public.resolve_design_release(p_slug text) returns jsonb language sql stable security invoker set search_path='' as $$select restaurant_private.resolve_design_release(p_slug)$$;
revoke all on function restaurant_private.activate_design_release(uuid,text,jsonb) from public,anon,authenticated,service_role;
revoke all on function restaurant_private.request_design_release(uuid,uuid,bigint),restaurant_private.withdraw_design_release(uuid,uuid),restaurant_private.withdraw_active_design(uuid),restaurant_private.resolve_design_release(text),public.request_design_release(uuid,uuid,bigint),public.withdraw_design_release(uuid,uuid),public.withdraw_active_design(uuid),public.resolve_design_release(text) from public,anon,authenticated;
grant execute on function restaurant_private.request_design_release(uuid,uuid,bigint),restaurant_private.withdraw_design_release(uuid,uuid),restaurant_private.withdraw_active_design(uuid),public.request_design_release(uuid,uuid,bigint),public.withdraw_design_release(uuid,uuid),public.withdraw_active_design(uuid) to authenticated;
grant execute on function restaurant_private.resolve_design_release(text),public.resolve_design_release(text) to anon,authenticated;
commit;