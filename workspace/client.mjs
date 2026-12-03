export function createClient(config,fetcher=fetch){
 const base=new URL(config.url);
 if(base.protocol!=='https:'||!base.hostname.endsWith('.supabase.co')||base.pathname!=='/'||base.search||base.hash||base.username||base.password||base.port||!/^sb_publishable_[A-Za-z0-9_-]+$/.test(config.key))throw Error('Invalid development backend configuration');
 let session=null;let accountId=null;
 async function request(path,{method='GET',data,auth=false,prefer}={}){
  if(auth&&(!session||Date.now()>=session.expiresAt)){session=null;throw Error('Sign in again.');}
  const headers={apikey:config.key,Accept:'application/json'};if(auth)headers.Authorization='Bearer '+session.token;if(data!==undefined)headers['Content-Type']='application/json';
  if(prefer)headers.Prefer=prefer;
  const r=await fetcher(base.origin+path,{method,headers,body:data===undefined?undefined:JSON.stringify(data),cache:'no-store',credentials:'omit',redirect:'error'});
  if(!r.ok){if(auth&&r.status===401)session=null;throw Error(r.status===401?'Sign in required or invalid credentials.':r.status===403?'Action not permitted.':r.status===409?'Identifier already in use.':r.status===429?'Rate limit reached.':'Request failed ('+r.status+').');}
  const text=await r.text();return text?JSON.parse(text):null;
 }
 const query=(table,params,auth=true)=>request('/rest/v1/'+table+'?'+new URLSearchParams(params),{auth});
 const id=v=>{if(typeof v!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v))throw Error('Invalid record ID');return v;};
 const rpc=(name,data)=>request('/rest/v1/rpc/'+name,{method:'POST',auth:true,data});
 const scoped=org=>({org_id:'eq.'+id(org)});
 async function write(table,method,params,data){const r=await request('/rest/v1/'+table+'?'+new URLSearchParams(params),{method,auth:true,data,prefer:'return=representation'});if(!Array.isArray(r)||r.length!==1)throw Error('Write was not confirmed. Check permissions and refresh.');return r[0];}
 const change=(table,org,record,data)=>write(table,'PATCH',{...scoped(org),id:'eq.'+id(record)},data);
 async function storage(method,org,revision,bytes){
  if(!session||Date.now()>=session.expiresAt){session=null;throw Error('Sign in again.');}
  const path=id(org).toLowerCase()+'/'+id(revision).toLowerCase()+'.json';
  if(method==='POST'&&(!(bytes instanceof Uint8Array)||bytes.byteLength<1||bytes.byteLength>6000000))throw Error('Invalid cloud bundle size');
  const headers={apikey:config.key,Authorization:'Bearer '+session.token};
  if(method==='POST'){headers['Content-Type']='application/json';headers['x-upsert']='false';}
  const url=base.origin+'/storage/v1/object/'+(method==='GET'?'authenticated/':'')+'restaurant-design-drafts/'+path;
  const r=await fetcher(url,{method,headers,body:method==='POST'?bytes:undefined,credentials:'omit',cache:'no-store',redirect:'error'});
  if(!r.ok){if(r.status===401)session=null;throw Error('Private storage request failed ('+r.status+').');}
  if(method==='GET'){const length=Number(r.headers.get('content-length'));if(length>6000000)throw Error('Cloud object too large');const data=new Uint8Array(await r.arrayBuffer());if(data.length>6000000)throw Error('Cloud object too large');return data;}
  return true;
 }
 return {
 async login(email,password){session=null;accountId=null;const r=await request('/auth/v1/token?grant_type=password',{method:'POST',data:{email,password}});if(!r?.access_token||!Number.isFinite(r.expires_in))throw Error('Incomplete auth response');session={token:r.access_token,expiresAt:Date.now()+r.expires_in*1000};try{const user=await request('/auth/v1/user',{auth:true});accountId=user.id;return user;}catch(e){session=null;accountId=null;throw e;}},
 async attachAccessToken(token){session=null;accountId=null;if(typeof token!=='string'||token.length>12000||!/^[-_A-Za-z0-9]+\.[-_A-Za-z0-9]+\.[-_A-Za-z0-9]+$/.test(token))throw Error('Invalid user session token');let claims;try{claims=JSON.parse(atob(token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));}catch{throw Error('Invalid user session token');}if(claims.role!=='authenticated'||!Number.isSafeInteger(claims.exp)||claims.exp*1000<=Date.now())throw Error('An unexpired authenticated user session is required');session={token,expiresAt:claims.exp*1000};try{const user=await request('/auth/v1/user',{auth:true});accountId=id(user.id);if(accountId!==claims.sub)throw Error('User identity mismatch');return {id:accountId};}catch(e){session=null;accountId=null;throw e;}},
 async register(email,password){const r=await request('/auth/v1/signup',{method:'POST',data:{email,password}});return {confirmationRequired:!r?.access_token};},
 async logout(){try{if(session)await request('/auth/v1/logout?scope=local',{method:'POST',auth:true});}finally{session=null;accountId=null;}},
 signedIn:()=>!!session&&Date.now()<session.expiresAt,
 organizations:()=>query('organizations',{select:'id,slug,name,status,settings,cuisines,business_models',order:'created_at.desc'}),
 memberships:()=>query('org_members',{select:'org_id,role',user_id:'eq.'+id(accountId)}),
 createRestaurant:i=>request('/rest/v1/rpc/create_restaurant',{method:'POST',auth:true,data:{p_name:i.name,p_slug:i.slug,p_cuisine:i.cuisine,p_model:i.model,p_currency:i.currency,p_timezone:i.timezone,p_location:i.location}}),
 locations:org=>query('locations',{select:'id,slug,name,timezone,address,is_public,settings',org_id:'eq.'+id(org)}),
 products:org=>query('products',{select:'id,name,description,base_price_minor,available',org_id:'eq.'+id(org)}),
 modules:org=>query('org_modules',{select:'module,enabled',org_id:'eq.'+id(org)}),
 updateBusiness:(org,i)=>write('organizations','PATCH',{id:'eq.'+id(org)},{name:i.name,cuisines:i.cuisines}),
 addLocation:(org,i)=>write('locations','POST',{}, {org_id:id(org),slug:i.slug,name:i.name,timezone:i.timezone,address:{line1:i.address},is_public:i.is_public}),
 updateLocation:(org,record,i)=>change('locations',org,record,{name:i.name,timezone:i.timezone,address:{line1:i.address},is_public:i.is_public}),
 hours:org=>query('opening_hours',{select:'location_id,weekday,opens,closes,closes_next_day',...scoped(org),order:'weekday,opens'}),
 addHours:(org,i)=>write('opening_hours','POST',{}, {org_id:id(org),location_id:id(i.location_id),weekday:i.weekday,opens:i.opens,closes:i.closes,closes_next_day:i.closes_next_day}),
 removeHours:(org,i)=>write('opening_hours','DELETE',{...scoped(org),location_id:'eq.'+id(i.location_id),weekday:'eq.'+i.weekday,opens:'eq.'+i.opens}),
 menus:org=>query('menus',{select:'id,name,is_public',...scoped(org),order:'name'}),
 categories:org=>query('menu_categories',{select:'id,menu_id,name,position',...scoped(org),order:'position,name'}),
 entries:org=>query('menu_entries',{select:'menu_id,category_id,product_id',...scoped(org)}),
 addMenu:(org,name)=>write('menus','POST',{}, {org_id:id(org),name,is_public:false}),
 updateMenu:(org,record,i)=>change('menus',org,record,{name:i.name,is_public:i.is_public}),
 addCategory:(org,i)=>write('menu_categories','POST',{}, {org_id:id(org),menu_id:id(i.menu_id),name:i.name}),
 addProduct:(org,i)=>rpc('add_menu_product',{p_org:id(org),p_menu:id(i.menu_id),p_category:id(i.category_id),p_name:i.name,p_description:i.description,p_price:i.price,p_available:i.available}),
 updateProduct:(org,record,i)=>change('products',org,record,{name:i.name,description:i.description,base_price_minor:i.price,available:i.available}),
 draft:org=>query('website_drafts',{select:'configuration,updated_at',...scoped(org)}),
 saveDraft:(org,configuration)=>write('website_drafts','PATCH',scoped(org),{configuration,updated_at:new Date().toISOString()}),
 versions:org=>query('storefront_versions',{select:'version,created_at',...scoped(org),order:'version.desc',limit:'30'}),
 platformAccess:()=>rpc('platform_access',{}),
 platformDirectory:(offset=0,limit=25)=>rpc('platform_directory',{p_offset:offset,p_limit:limit}),
 platformDetail:org=>rpc('platform_detail',{p_org:id(org)}),
 platformProvision:i=>rpc('platform_provision',{p_name:i.name,p_slug:i.slug,p_cuisine:i.cuisine,p_model:i.model,p_currency:i.currency,p_timezone:i.timezone,p_location:i.location,p_demo:i.demo,p_owner:i.demo?null:id(i.owner)}),
 platformStatus:(org,status)=>rpc('platform_set_status',{p_org:id(org),p_status:status}),
 platformPlanModule:(org,module,planned)=>rpc('platform_plan_module',{p_org:id(org),p_module:module,p_planned:planned}),
 saveDesign:(org,design,expected)=>rpc('save_website_design',{p_org:id(org),p_design:design,p_expected:expected}),
 publish:org=>rpc('publish_storefront',{p_org:id(org)}),
 unpublish:org=>rpc('unpublish_storefront',{p_org:id(org)}),
 restore:(org,version)=>{if(!Number.isSafeInteger(version)||version<1)throw Error('Invalid version');return rpc('restore_storefront',{p_org:id(org),p_version:version});},
 storefront:slug=>{if(typeof slug!=='string'||!/^[a-z0-9]([a-z0-9-]{0,58}[a-z0-9])?$/.test(slug))throw Error('Invalid storefront slug');return query('published_storefronts',{select:'slug,version,snapshot,published_at',slug:'eq.'+slug,limit:'1'},false);},
 domainRequests:org=>query('domain_requests',{select:'hostname,status,requested_at,updated_at',...scoped(org),order:'updated_at.desc'}),
 requestDomain:(org,hostname)=>rpc('request_domain',{p_org:id(org),p_hostname:hostname}),
 closeDomainRequest:(org,hostname,status)=>rpc('close_domain_request',{p_org:id(org),p_hostname:hostname,p_status:status}),
 platformDomains:org=>rpc('platform_domains',{p_org:id(org)}),
 resolveDomain:hostname=>request('/rest/v1/rpc/resolve_domain_record',{method:'POST',data:{p_hostname:hostname},auth:false}),
 importProfile:profile=>rpc('import_restaurant_profile',{p_profile:profile}),
 platformImportProfile:(profile,demo,owner)=>rpc('platform_import_profile',{p_profile:profile,p_demo:demo,p_owner:demo?null:id(owner)}),
 releaseRequests:org=>query('design_release_requests',{select:'id,org_id,revision_id,catalog_version,source_digest,state,requested_at',...scoped(org),order:'requested_at.desc',limit:'10'}),
 requestRelease:(org,revision,catalog)=>{if(!Number.isSafeInteger(catalog)||catalog<1)throw Error('Invalid catalog version');return rpc('request_design_release',{p_org:id(org),p_revision:id(revision),p_catalog:catalog});},
 withdrawRelease:(org,requestId)=>rpc('withdraw_design_release',{p_org:id(org),p_request:id(requestId)}),
 withdrawActiveDesign:org=>rpc('withdraw_active_design',{p_org:id(org)}),
 resolveRelease:slug=>{if(typeof slug!=='string'||!/^[a-z0-9][a-z0-9-]{0,59}$/.test(slug))throw Error('Invalid storefront slug');return request('/rest/v1/rpc/resolve_design_release',{method:'POST',data:{p_slug:slug},auth:false});},
 cloudRevisions:org=>query('cloud_design_revisions',{select:'id,org_id,version,state,bytes,digest,object_path,created_at,committed_at',...scoped(org),order:'version.desc',limit:'5'}),
 reserveCloud:(org,expected,bytes,digest)=>rpc('reserve_cloud_design',{p_org:id(org),p_expected:expected,p_bytes:bytes,p_digest:digest}),
 commitCloud:(org,revision)=>rpc('commit_cloud_design',{p_org:id(org),p_revision:id(revision)}),
 uploadCloud:(org,revision,bytes)=>storage('POST',org,revision,bytes),
 downloadCloud:(org,revision)=>storage('GET',org,revision),
 publication:org=>query('published_storefronts',{select:'slug,version',org_id:'eq.'+id(org)},false)
 };
}
