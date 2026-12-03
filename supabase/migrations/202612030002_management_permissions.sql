begin;
-- Keep tenant keys immutable and avoid destructive cascade operations in the development UI.
revoke update, delete on public.locations,public.products,public.menus,public.menu_categories,public.menu_entries,public.location_products,public.website_drafts from authenticated;
grant update(name,address,timezone,settings,is_public) on public.locations to authenticated;
grant update(name,description,translations,base_price_minor,available) on public.products to authenticated;
grant update(name,is_public) on public.menus to authenticated;
grant update(name,position) on public.menu_categories to authenticated;
grant update(position) on public.menu_entries to authenticated;
grant update(price_minor,available) on public.location_products to authenticated;
grant update(configuration,updated_at) on public.website_drafts to authenticated;
revoke update on public.opening_hours from authenticated;
grant update(closes,closes_next_day) on public.opening_hours to authenticated;
-- Validate basic business fields independently of the browser.
alter table public.locations add constraint location_name_length check(length(trim(name)) between 1 and 120);
alter table public.menu_categories add constraint category_name_length check(length(trim(name)) between 1 and 100);
alter table public.menus add constraint menu_name_length check(length(trim(name)) between 1 and 100);
-- One atomic insert for a catalog product and its menu placement. RLS applies throughout.
create function public.add_menu_product(p_org uuid,p_menu uuid,p_category uuid,p_name text,p_description text,p_price bigint,p_available boolean)
returns uuid language plpgsql security invoker set search_path='' as $$
declare v_id uuid;
begin
 if auth.uid() is null or not public.can_manage_org(p_org) then raise exception 'Forbidden' using errcode='42501'; end if;
 if p_name is null or length(trim(p_name)) not between 1 and 120 or p_description is null or length(p_description)>500 or p_price is null or p_price not between 0 and 999999999 or p_available is null then raise exception 'Invalid product'; end if;
 if not exists(select 1 from public.menu_categories where org_id=p_org and menu_id=p_menu and id=p_category) then raise exception 'Invalid menu category'; end if;
 insert into public.products(org_id,name,description,base_price_minor,available) values(p_org,trim(p_name),p_description,p_price,p_available) returning id into v_id;
 insert into public.menu_entries(org_id,menu_id,category_id,product_id) values(p_org,p_menu,p_category,v_id);
 return v_id;
end $$;
revoke all on function public.add_menu_product(uuid,uuid,uuid,text,text,bigint,boolean) from public,anon,authenticated;
grant execute on function public.add_menu_product(uuid,uuid,uuid,text,text,bigint,boolean) to authenticated;
commit;