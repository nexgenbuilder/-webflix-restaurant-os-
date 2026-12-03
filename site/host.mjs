// Only known project-owned development hosts may use a slug query parameter.
// A custom hostname is always resolved by the database; a query string cannot select another tenant.
export function platformHost(raw){
 const host=String(raw).toLowerCase();
 return host==='localhost'||host==='127.0.0.1'||host==='webflix-restaurant-os.vercel.app'||host==='webflix-restaurant-os-nexgen-c282.vercel.app'||/^webflix-restaurant(?:-os)?-[a-z0-9-]+-nexgen-c282\.vercel\.app$/.test(host);
}
export function storefrontTarget(host,search){
 if(!platformHost(host))return {kind:'host',hostname:String(host).toLowerCase()};
 const slug=new URLSearchParams(search).get('slug');
 return slug?{kind:'slug',slug}:{kind:'missing'};
}
