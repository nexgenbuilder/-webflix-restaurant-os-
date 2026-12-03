begin;
-- Immutable, private design bundle revisions; no public publication path.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('restaurant-design-drafts','restaurant-design-drafts',false,6000000,array['application/json']);
create table public.cloud_design_revisions(
 id uuid primary key default gen_random_uuid(),
 org_id uuid not null references public.organizations(id) on delete restrict,
 version integer not null check(version between 1 and 5),
 state text not null default 'pending' check(state in ('pending','ready')),
 bytes integer not null check(bytes between 1 and 6000000),
 digest text not null check(digest ~ '^[a-f0-9]{64}$'),
 created_by uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default now(),
 committed_at timestamptz,
 object_path text generated always as (org_id::text||'/'||id::text||'.json') stored,
 unique(org_id,version),unique(object_path),
 check((state='ready')=(committed_at is not null))
);
alter table public.cloud_design_revisions enable row level security;
revoke all on public.cloud_design_revisions from public,anon,authenticated;
grant select on public.cloud_design_revisions to authenticated;
create policy cloud_design_read on public.cloud_design_revisions for select to authenticated using(restaurant_private.can_manage_org(org_id));
create policy cloud_design_storage_read on storage.objects for select to authenticated using(
 bucket_id='restaurant-design-drafts' and exists(select 1 from public.cloud_design_revisions r where r.object_path=name and restaurant_private.can_manage_org(r.org_id) and (r.state='ready' or r.created_by=auth.uid()))
);
create policy cloud_design_storage_insert on storage.objects for insert to authenticated with check(
 bucket_id='restaurant-design-drafts' and exists(select 1 from public.cloud_design_revisions r where r.object_path=name and r.state='pending' and r.created_by=auth.uid() and restaurant_private.can_manage_org(r.org_id))
);
-- No UPDATE/DELETE storage policy and no browser table mutations.
create function restaurant_private.reserve_cloud_design(p_org uuid,p_expected integer,p_bytes integer,p_digest text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r public.cloud_design_revisions%rowtype; latest integer;
begin
 if auth.uid() is null or not restaurant_private.can_manage_org(p_org) then raise exception 'Forbidden' using errcode='42501';end if;
 if p_expected is null or p_expected<0 or p_expected>5 or p_bytes is null or p_bytes not between 1 and 6000000 or p_digest is null or p_digest !~ '^[a-f0-9]{64}$' then raise exception 'Invalid design reservation';end if;
 -- Serialize budget checks across organizations. Reserved capacity includes incomplete uploads.
 perform pg_catalog.pg_advisory_xact_lock(782301,1);
 perform 1 from public.organizations where id=p_org for update;
 if not restaurant_private.can_manage_org(p_org) then raise exception 'Forbidden' using errcode='42501';end if;
 select coalesce(max(version),0) into latest from public.cloud_design_revisions where org_id=p_org and state='ready';
 if latest<>p_expected then raise exception 'Draft changed; reload latest revision' using errcode='40001';end if;
 select * into r from public.cloud_design_revisions where org_id=p_org and state='pending';
 if found then
  if r.created_by=auth.uid() and r.bytes=p_bytes and r.digest=p_digest then return jsonb_build_object('id',r.id,'version',r.version,'object_path',r.object_path,'state',r.state);end if;
  raise exception 'Unfinished upload exists; recover it before saving another revision' using errcode='55000';
 end if;
 if latest>=5 or (select count(*) from public.cloud_design_revisions)>=20 then raise exception 'Development revision capacity reached';end if;
 insert into public.cloud_design_revisions(org_id,version,bytes,digest,created_by) values(p_org,latest+1,p_bytes,p_digest,auth.uid()) returning * into r;
 return jsonb_build_object('id',r.id,'version',r.version,'object_path',r.object_path,'state',r.state);
end$$;
create function restaurant_private.commit_cloud_design(p_org uuid,p_revision uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r public.cloud_design_revisions%rowtype;
begin
 if auth.uid() is null or not restaurant_private.can_manage_org(p_org) then raise exception 'Forbidden' using errcode='42501';end if;
 perform 1 from public.organizations where id=p_org for update;
 if not restaurant_private.can_manage_org(p_org) then raise exception 'Forbidden' using errcode='42501';end if;
 select * into r from public.cloud_design_revisions where org_id=p_org and id=p_revision for update;
 if not found or r.created_by is distinct from auth.uid() then raise exception 'Forbidden' using errcode='42501';end if;
 if r.state='ready' then return jsonb_build_object('id',r.id,'version',r.version,'state',r.state);end if;
 if not exists(select 1 from storage.objects o where o.bucket_id='restaurant-design-drafts' and o.name=r.object_path and o.metadata->>'size'=r.bytes::text and o.metadata->>'mimetype'='application/json') then raise exception 'Matching uploaded object not found';end if;
 update public.cloud_design_revisions set state='ready',committed_at=clock_timestamp() where id=r.id returning * into r;
 insert into public.audit_events(org_id,actor,action,details) values(p_org,auth.uid(),'design.cloud_saved',jsonb_build_object('version',r.version,'bytes',r.bytes));
 return jsonb_build_object('id',r.id,'version',r.version,'state',r.state);
end$$;
create function public.reserve_cloud_design(p_org uuid,p_expected integer,p_bytes integer,p_digest text) returns jsonb language sql security invoker set search_path='' as $$select restaurant_private.reserve_cloud_design(p_org,p_expected,p_bytes,p_digest)$$;
create function public.commit_cloud_design(p_org uuid,p_revision uuid) returns jsonb language sql security invoker set search_path='' as $$select restaurant_private.commit_cloud_design(p_org,p_revision)$$;
revoke all on function restaurant_private.reserve_cloud_design(uuid,integer,integer,text),restaurant_private.commit_cloud_design(uuid,uuid),public.reserve_cloud_design(uuid,integer,integer,text),public.commit_cloud_design(uuid,uuid) from public,anon,authenticated;
grant execute on function restaurant_private.reserve_cloud_design(uuid,integer,integer,text),restaurant_private.commit_cloud_design(uuid,uuid),public.reserve_cloud_design(uuid,integer,integer,text),public.commit_cloud_design(uuid,uuid) to authenticated;
commit;