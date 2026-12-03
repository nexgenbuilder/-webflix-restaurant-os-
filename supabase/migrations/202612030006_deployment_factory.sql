begin;
create table public.domain_requests(
 org_id uuid not null references public.organizations on delete cascade,
 hostname text not null,
 status text not null default 'pending' check(status in ('pending','withdrawn','rejected','approved')),
 requested_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 primary key(org_id,hostname),
 check(length(hostname)<=253 and hostname ~ '^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$' and hostname ~ '\.[a-z][a-z0-9-]*$')
);
alter table public.domain_requests enable row level security;
revoke all on public.domain_requests from public,anon,authenticated;
grant select on public.domain_requests to authenticated;
create policy manager_domain_requests_read on public.domain_requests for select to authenticated using(restaurant_private.can_manage_org(org_id));
create function restaurant_private.request_domain(p_org uuid,p_hostname text) returns text language plpgsql security definer set search_path='' as $$
declare h text:=lower(trim(p_hostname)); current_status text;
begin
 if not restaurant_private.can_manage_org(p_org) then raise exception 'Forbidden' using errcode='42501';end if;
 perform 1 from public.organizations where id=p_org for update;
 if not restaurant_private.can_manage_org(p_org) then raise exception 'Forbidden' using errcode='42501';end if;
 if h is null or length(h)>253 or h !~ '^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$' or h !~ '\.[a-z][a-z0-9-]*$' or h ~ '(^|\.)(vercel\.app|supabase\.co|localhost|local|internal|invalid|test|example|onion)$' then raise exception 'Unsupported hostname';end if;
 select status into current_status from public.domain_requests where org_id=p_org and hostname=h;
 if current_status='approved' then raise exception 'Domain already approved';end if;
 if current_status='pending' then return h;end if;
 if (select count(*) from public.domain_requests where org_id=p_org and status='pending')>=10 then raise exception 'Too many pending requests';end if;
 insert into public.domain_requests(org_id,hostname) values(p_org,h) on conflict(org_id,hostname) do update set status='pending',updated_at=now();
 insert into public.audit_events(org_id,actor,action,details) values(p_org,auth.uid(),'domain.requested',jsonb_build_object('hostname',h));
 return h;
end $$;
create function restaurant_private.close_domain_request(p_org uuid,p_hostname text,p_status text) returns text language plpgsql security definer set search_path='' as $$
begin
 if (p_status='withdrawn' and restaurant_private.can_manage_org(p_org)) or (p_status='rejected' and restaurant_private.platform_access()) then
  update public.domain_requests set status=p_status,updated_at=now() where org_id=p_org and hostname=p_hostname and status='pending';
  if not found then raise exception 'No pending request';end if;
  insert into public.audit_events(org_id,actor,action,details) values(p_org,auth.uid(),'domain.'||p_status,jsonb_build_object('hostname',p_hostname));
  return p_status;
 end if;
 raise exception 'Forbidden' using errcode='42501';
end $$;
create function restaurant_private.platform_domains(p_org uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not restaurant_private.platform_access() then raise exception 'Forbidden' using errcode='42501';end if;
 return jsonb_build_object('requests',(select coalesce(jsonb_agg(to_jsonb(r) order by r.updated_at desc),'[]'::jsonb) from public.domain_requests r where r.org_id=p_org),
 'mappings',(select coalesce(jsonb_agg(to_jsonb(d) order by d.hostname),'[]'::jsonb) from public.organization_domains d where d.org_id=p_org),
 'ready',jsonb_build_object('published',exists(select 1 from public.published_storefronts where org_id=p_org),'publicLocations',(select count(*) from public.locations where org_id=p_org and is_public),'publicMenus',(select count(*) from public.menus where org_id=p_org and is_public),'availableProducts',(select count(*) from public.products where org_id=p_org and available),'demo',(select is_demo from public.organizations where id=p_org)));
end $$;
-- Provider confirmation is intentionally NOT callable through the browser API.
-- Trusted DB operator invokes only after external verification and explicit launch approval.
create function restaurant_private.confirm_provider_domain(p_org uuid,p_hostname text,p_provider_project text,p_evidence text) returns text language plpgsql security invoker set search_path='' as $$
declare h text:=lower(trim(p_hostname));
begin
 if p_provider_project is distinct from 'prj_awxa96evBzH4QJI4XzxPAtVpV7li' or p_evidence is null or length(trim(p_evidence)) not between 10 and 1000 then raise exception 'Provider verification evidence required';end if;
 perform 1 from public.organizations where id=p_org and status='active' and not is_demo for update;
 if not found or not exists(select 1 from public.published_storefronts where org_id=p_org) then raise exception 'Active non-demo publication required';end if;
 perform 1 from public.domain_requests where org_id=p_org and hostname=h and status='pending' for update;
 if not found then raise exception 'Pending request required';end if;
 insert into public.organization_domains(hostname,org_id,verification_status,active) values(h,p_org,'verified',true)
 on conflict(hostname) do update set verification_status='verified',active=true where public.organization_domains.org_id=p_org;
 if not found then raise exception 'Domain belongs to another organization';end if;
 update public.domain_requests set status='approved',updated_at=now() where org_id=p_org and hostname=h;
 insert into public.audit_events(org_id,action,details) values(p_org,'domain.provider_confirmed',jsonb_build_object('hostname',h,'project',p_provider_project,'evidence',p_evidence));
 return h;
end $$;
revoke all on function restaurant_private.confirm_provider_domain(uuid,text,text,text) from public,anon,authenticated,service_role;
create function restaurant_private.resolve_domain_record(p_hostname text) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('slug',s.slug,'version',s.version,'snapshot',s.snapshot,'published_at',s.published_at)
 from public.organization_domains d join public.published_storefronts s on s.org_id=d.org_id
 join public.organizations o on o.id=d.org_id
 where d.hostname=lower(p_hostname) and d.verification_status='verified' and d.active and o.status='active' and not o.is_demo
$$;
create function public.request_domain(p_org uuid,p_hostname text) returns text language sql security invoker set search_path='' as $$select restaurant_private.request_domain(p_org,p_hostname)$$;
create function public.close_domain_request(p_org uuid,p_hostname text,p_status text) returns text language sql security invoker set search_path='' as $$select restaurant_private.close_domain_request(p_org,p_hostname,p_status)$$;
create function public.platform_domains(p_org uuid) returns jsonb language sql stable security invoker set search_path='' as $$select restaurant_private.platform_domains(p_org)$$;
create function public.resolve_domain_record(p_hostname text) returns jsonb language sql stable security invoker set search_path='' as $$select restaurant_private.resolve_domain_record(p_hostname)$$;
do $$declare s text;f text;begin
 foreach s in array array['public','restaurant_private'] loop
 foreach f in array array['request_domain(uuid,text)','close_domain_request(uuid,text,text)','platform_domains(uuid)','resolve_domain_record(text)'] loop
 execute format('revoke all on function %I.%s from public,anon,authenticated',s,f);
 execute format('grant execute on function %I.%s to authenticated',s,f);
 end loop;
 execute format('grant execute on function %I.resolve_domain_record(text) to anon',s);
 end loop;
end$$;
commit;