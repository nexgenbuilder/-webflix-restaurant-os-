export function createClient(config,fetcher=fetch){
 const base=new URL(config.url);
 if(base.protocol!=='https:'||!base.hostname.endsWith('.supabase.co')||base.pathname!=='/'||base.search||base.hash||base.username||base.password||base.port||!/^sb_publishable_[A-Za-z0-9_-]+$/.test(config.key))throw Error('Invalid development backend configuration');
 let session=null;
 async function request(path,{method='GET',data,auth=false}={}){
  if(auth&&(!session||Date.now()>=session.expiresAt)){session=null;throw Error('Sign in again.');}
  const headers={apikey:config.key,Accept:'application/json'};if(auth)headers.Authorization='Bearer '+session.token;if(data!==undefined)headers['Content-Type']='application/json';
  const r=await fetcher(base.origin+path,{method,headers,body:data===undefined?undefined:JSON.stringify(data),cache:'no-store',credentials:'omit',redirect:'error'});
  if(!r.ok){if(auth&&r.status===401)session=null;throw Error(r.status===401?'Sign in required or invalid credentials.':r.status===403?'Action not permitted.':r.status===409?'Identifier already in use.':r.status===429?'Rate limit reached.':'Request failed ('+r.status+').');}
  const text=await r.text();return text?JSON.parse(text):null;
 }
 const query=(table,params,auth=true)=>request('/rest/v1/'+table+'?'+new URLSearchParams(params),{auth});
 const id=v=>{if(typeof v!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v))throw Error('Invalid record ID');return v;};
 return {
 async login(email,password){session=null;const r=await request('/auth/v1/token?grant_type=password',{method:'POST',data:{email,password}});if(!r?.access_token||!Number.isFinite(r.expires_in))throw Error('Incomplete auth response');session={token:r.access_token,expiresAt:Date.now()+r.expires_in*1000};try{return await request('/auth/v1/user',{auth:true});}catch(e){session=null;throw e;}},
 async register(email,password){const r=await request('/auth/v1/signup',{method:'POST',data:{email,password}});return {confirmationRequired:!r?.access_token};},
 async logout(){try{if(session)await request('/auth/v1/logout?scope=local',{method:'POST',auth:true});}finally{session=null;}},
 signedIn:()=>!!session&&Date.now()<session.expiresAt,
 organizations:()=>query('organizations',{select:'id,slug,name,status,settings',order:'created_at.desc'}),
 memberships:()=>query('org_members',{select:'org_id,role'}),
 createRestaurant:i=>request('/rest/v1/rpc/create_restaurant',{method:'POST',auth:true,data:{p_name:i.name,p_slug:i.slug,p_cuisine:i.cuisine,p_model:i.model,p_currency:i.currency,p_timezone:i.timezone,p_location:i.location}}),
 locations:org=>query('locations',{select:'id,name,timezone,is_public',org_id:'eq.'+id(org)}),
 products:org=>query('products',{select:'id,name,base_price_minor,available',org_id:'eq.'+id(org)}),
 modules:org=>query('org_modules',{select:'module,enabled',org_id:'eq.'+id(org)}),
 publication:org=>query('published_storefronts',{select:'slug,version',org_id:'eq.'+id(org)},false)
 };
}
