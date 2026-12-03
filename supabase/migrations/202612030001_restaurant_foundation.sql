-- Restaurant OS: Phase 1 tenant and publication foundation.
-- Apply to a new development Supabase project; never to an existing client database.
begin;
create table public.organizations (
 id uuid primary key default gen_random_uuid(),
 slug text unique not null check (slug ~ '^[a-z0-9]([a-z0-9-]{0,58}[a-z0-9])?$'),
 name text not null check (length(name) between 1 and 100),
 cuisines text[] not null default '{}',
 business_models text[] not null default '{}',
 settings jsonb not null default '{}' check (jsonb_typeof(settings) = 'object'),
 is_demo boolean not null default false,
 status text not null default 'draft' check (status in ('draft','active','suspended','archived')),
 created_at timestamptz not null default now()
);
create table public.org_members (
 org_id uuid not null references public.organizations on delete cascade,
 user_id uuid not null references auth.users on delete cascade,
 role text not null check (role in ('owner','admin','manager','staff','kitchen')),
 primary key (org_id,user_id)
);
create table public.locations (
 id uuid primary key default gen_random_uuid(),
 org_id uuid not null references public.organizations on delete cascade,
 slug text not null check (slug ~ '^[a-z0-9]([a-z0-9-]{0,58}[a-z0-9])?$'),
 name text not null, address jsonb not null default '{}',
 timezone text not null default 'UTC',
 settings jsonb not null default '{}' check (jsonb_typeof(settings) = 'object'),
 is_public boolean not null default false,
 unique(org_id,slug), unique(org_id,id)
);
create table public.member_locations (
 org_id uuid not null, user_id uuid not null, location_id uuid not null,
 primary key(org_id,user_id,location_id),
 foreign key(org_id,user_id) references public.org_members on delete cascade,
 foreign key(org_id,location_id) references public.locations(org_id,id) on delete cascade
);
create table public.opening_hours (
 org_id uuid not null, location_id uuid not null,
 weekday smallint not null check(weekday between 0 and 6),
 opens time not null, closes time not null, closes_next_day boolean not null default false,
 check(closes_next_day or closes > opens),
 primary key(org_id,location_id,weekday,opens),
 foreign key(org_id,location_id) references public.locations(org_id,id) on delete cascade
);
create table public.products (
 id uuid primary key default gen_random_uuid(),
 org_id uuid not null references public.organizations on delete cascade,
 name text not null check(length(name) between 1 and 120),
 description text not null default '',
 translations jsonb not null default '{}' check(jsonb_typeof(translations) = 'object'),
 base_price_minor bigint not null check(base_price_minor between 0 and 999999999),
 available boolean not null default true,
 unique(org_id,id)
);
create table public.menus (
 id uuid primary key default gen_random_uuid(),
 org_id uuid not null references public.organizations on delete cascade,
 name text not null, is_public boolean not null default false,
 unique(org_id,id)
);
create table public.menu_categories (
 id uuid primary key default gen_random_uuid(),
 org_id uuid not null, menu_id uuid not null,
 name text not null, position integer not null default 0,
 foreign key(org_id,menu_id) references public.menus(org_id,id) on delete cascade,
 unique(org_id,menu_id,id)
);
create table public.menu_entries (
 org_id uuid not null, menu_id uuid not null, category_id uuid not null, product_id uuid not null,
 position integer not null default 0,
 primary key(org_id,menu_id,category_id,product_id),
 foreign key(org_id,menu_id,category_id) references public.menu_categories(org_id,menu_id,id) on delete cascade,
 foreign key(org_id,product_id) references public.products(org_id,id) on delete cascade
);
create table public.location_products (
 org_id uuid not null, location_id uuid not null, product_id uuid not null,
 price_minor bigint check(price_minor between 0 and 999999999), available boolean,
 primary key(org_id,location_id,product_id),
 foreign key(org_id,location_id) references public.locations(org_id,id) on delete cascade,
 foreign key(org_id,product_id) references public.products(org_id,id) on delete cascade
);
create table public.org_modules (
 org_id uuid not null references public.organizations on delete cascade,
 module text not null check(module in ('ordering','reservations','catering','rewards','pos','kds','foh','delivery','gift-cards')),
 enabled boolean not null default false, primary key(org_id,module)
);
create table public.website_drafts (
 org_id uuid primary key references public.organizations on delete cascade,
 configuration jsonb not null default '{"schemaVersion":1,"theme":"cantina","pages":[]}' check(jsonb_typeof(configuration)='object'),
 updated_at timestamptz not null default now()
);
create table public.storefront_versions (
 org_id uuid not null references public.organizations on delete cascade,
 version bigint not null, snapshot jsonb not null, created_by uuid references auth.users on delete set null,
 created_at timestamptz not null default now(), primary key(org_id,version)
);
-- A deliberately narrow public projection. No private settings, member data or credentials.
create table public.published_storefronts (
 org_id uuid primary key references public.organizations on delete cascade,
 slug text unique not null, version bigint not null, snapshot jsonb not null,
 published_at timestamptz not null default now(),
 foreign key(org_id,version) references public.storefront_versions(org_id,version)
);
create table public.organization_domains (
 hostname text primary key check(hostname=lower(hostname) and hostname ~ '^[a-z0-9][a-z0-9.-]{1,251}[a-z0-9]$'),
 org_id uuid not null references public.organizations on delete cascade,
 verification_status text not null default 'pending' check(verification_status in ('pending','verified','failed')),
 active boolean not null default false,
 check(not active or verification_status='verified')
);
create table public.audit_events (
 id uuid primary key default gen_random_uuid(), org_id uuid not null references public.organizations on delete cascade,
 actor uuid references auth.users on delete set null, action text not null, details jsonb not null default '{}',
 created_at timestamptz not null default now()
);
create index org_members_user_idx on public.org_members(user_id,org_id);
create index locations_org_idx on public.locations(org_id);
create index products_org_idx on public.products(org_id);
create index menus_org_idx on public.menus(org_id);
-- Definer helpers avoid recursive membership RLS. No caller-controlled search path.
create function public.is_org_member(p_org uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.org_members m where m.org_id=p_org and m.user_id=auth.uid())
$$;
create function public.can_manage_org(p_org uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.org_members m join public.organizations o on o.id=m.org_id
 where m.org_id=p_org and m.user_id=auth.uid() and m.role in ('owner','admin') and o.status in ('draft','active'))
$$;
create function public.can_access_location(p_org uuid,p_loc uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.locations l join public.org_members m on m.org_id=l.org_id
 join public.organizations o on o.id=l.org_id
 where l.org_id=p_org and l.id=p_loc and m.user_id=auth.uid() and o.status in ('draft','active')
 and (m.role in ('owner','admin') or exists(select 1 from public.member_locations a
 where a.org_id=p_org and a.location_id=p_loc and a.user_id=m.user_id)))
$$;
revoke all on function public.is_org_member(uuid), public.can_manage_org(uuid), public.can_access_location(uuid,uuid) from public, anon, authenticated;
grant execute on function public.is_org_member(uuid), public.can_manage_org(uuid), public.can_access_location(uuid,uuid) to authenticated;
-- Explicit privilege reset guards against project-level default grants.
do $$
declare t text;
begin
 foreach t in array array['organizations','org_members','locations','member_locations','opening_hours','products','menus','menu_categories','menu_entries','location_products','org_modules','website_drafts','storefront_versions','published_storefronts','organization_domains','audit_events'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on table public.%I from public, anon, authenticated',t);
 end loop;
 foreach t in array array['products','menus','menu_categories','menu_entries','location_products','locations','opening_hours','website_drafts'] loop
 execute format('grant select,insert,update,delete on public.%I to authenticated',t);
 execute format('create policy manager_all on public.%I for all to authenticated using (public.can_manage_org(org_id)) with check (public.can_manage_org(org_id))',t);
 end loop;
 foreach t in array array['org_modules','storefront_versions','organization_domains','audit_events'] loop
 execute format('grant select on public.%I to authenticated',t);
 execute format('create policy manager_read on public.%I for select to authenticated using (public.can_manage_org(org_id))',t);
 end loop;
end $$;
grant select on public.organizations,public.org_members,public.member_locations to authenticated;
grant update(name,cuisines,business_models,settings) on public.organizations to authenticated;
create policy member_read on public.organizations for select to authenticated using(public.is_org_member(id));
create policy manager_update on public.organizations for update to authenticated using(public.can_manage_org(id)) with check(public.can_manage_org(id));
create policy members_read on public.org_members for select to authenticated using(user_id=auth.uid() or public.can_manage_org(org_id));
create policy assignments_read on public.member_locations for select to authenticated using(user_id=auth.uid() or public.can_manage_org(org_id));
create policy scoped_location_read on public.locations for select to authenticated using(public.can_access_location(org_id,id));
create policy scoped_hours_read on public.opening_hours for select to authenticated using(public.can_access_location(org_id,location_id));
grant select on public.published_storefronts to anon, authenticated;
create policy public_snapshot on public.published_storefronts for select to anon, authenticated using(true);
-- Transactional business creation: no client-side assignment of owner or org IDs.
create function public.create_restaurant(p_name text,p_slug text,p_cuisine text,p_model text,p_currency text,p_timezone text,p_location text)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_org uuid; v_menu uuid;
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 if p_name is null or length(trim(p_name)) not between 1 and 100 or p_location is null or length(trim(p_location)) not between 1 and 120
 or p_cuisine is null or length(p_cuisine)>100 or p_currency is null or p_currency not in ('USD','MXN','CAD','EUR')
 or p_model is null or p_model not in ('fast-casual','fine-dining','coffee-shop','food-truck','catering','ghost-kitchen','bakery')
 or p_timezone is null or not exists(select 1 from pg_catalog.pg_timezone_names where name=p_timezone) then
 raise exception 'Invalid organization settings'; end if;
 insert into public.organizations(slug,name,cuisines,business_models,settings)
 values(p_slug,trim(p_name),array[p_cuisine],array[p_model],jsonb_build_object('currency',p_currency,'timezone',p_timezone,'language','en'))
 returning id into v_org;
 insert into public.org_members values(v_org,auth.uid(),'owner');
 insert into public.locations(org_id,slug,name,timezone) values(v_org,'main',trim(p_location),p_timezone);
 insert into public.menus(org_id,name) values(v_org,'Main menu') returning id into v_menu;
 insert into public.menu_categories(org_id,menu_id,name) values(v_org,v_menu,'Favorites');
 insert into public.website_drafts(org_id) values(v_org);
 insert into public.org_modules(org_id,module,enabled)
 select v_org,m,false from unnest(array['ordering','reservations','catering','rewards','pos','kds','foh','delivery','gift-cards']) m;
 -- Modules remain disabled until their feature implementation is verified.
 insert into public.audit_events(org_id,actor,action) values(v_org,auth.uid(),'organization.created');
 return v_org;
end $$;
revoke all on function public.create_restaurant(text,text,text,text,text,text,text) from public,anon,authenticated;
grant execute on function public.create_restaurant(text,text,text,text,text,text,text) to authenticated;
-- Publication deliberately copies only explicit fields; draft JSON is not exposed wholesale.
create function public.publish_storefront(p_org uuid) returns bigint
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
 'theme',theme,'currency',coalesce(o.settings->>'currency','USD'),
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
create function public.unpublish_storefront(p_org uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
 if not public.can_manage_org(p_org) then raise exception 'Forbidden' using errcode='42501'; end if;
 perform 1 from public.organizations where id=p_org for update;
 if not public.can_manage_org(p_org) then raise exception 'Forbidden' using errcode='42501'; end if;
 delete from public.published_storefronts where org_id=p_org;
 insert into public.audit_events(org_id,actor,action) values(p_org,auth.uid(),'website.unpublished');
end $$;
revoke all on function public.publish_storefront(uuid),public.unpublish_storefront(uuid) from public,anon,authenticated;
grant execute on function public.publish_storefront(uuid),public.unpublish_storefront(uuid) to authenticated;
-- Verification and activation are privileged provider operations, not owner-writable flags.
create function public.resolve_storefront(p_hostname text) returns jsonb
language sql stable security definer set search_path='' as $$
 select s.snapshot from public.organization_domains d join public.published_storefronts s on s.org_id=d.org_id
 join public.organizations o on o.id=d.org_id
 where d.hostname=lower(p_hostname) and d.verification_status='verified' and d.active and o.status='active'
$$;
revoke all on function public.resolve_storefront(text) from public,anon,authenticated;
grant execute on function public.resolve_storefront(text) to anon,authenticated;
-- Suspending or archiving a tenant automatically removes its public projection.
create function public.withdraw_inactive_storefront() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.status in ('suspended','archived') then delete from public.published_storefronts where org_id=new.id; end if;
 return new;
end $$;
revoke all on function public.withdraw_inactive_storefront() from public,anon,authenticated;
create trigger withdraw_inactive_storefront after update of status on public.organizations for each row execute function public.withdraw_inactive_storefront();
commit;
