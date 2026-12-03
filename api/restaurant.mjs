import {createClient} from '../workspace/client.mjs';import {platformHost} from '../site/host.mjs';import {renderPublished} from '../premium/publication.mjs';
const key=/^[a-z0-9][a-z0-9-]{0,59}$/;
const headers={'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; style-src 'self' 'unsafe-inline'; img-src https://images.unsplash.com data:; media-src data:; font-src data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"};
const reply=(status,body,method)=>new Response(method==='HEAD'?null:body,{status,headers});
const missing='<!doctype html><html lang="en"><meta charset="utf-8"><title>Website unavailable</title><h1>Website unavailable</h1><p>No approved website exists at this address.</p></html>';
export function createHandler(resolve){return async request=>{
 if(!['GET','HEAD'].includes(request.method))return reply(405,'Method not allowed',request.method);
 const url=new URL(request.url);if(!platformHost(url.hostname))return reply(404,missing,request.method);
 const path=url.pathname.split('/').filter(Boolean);let slug,page;
 if(path[0]==='r'&&path.length>=2&&path.length<=3){slug=path[1];page=path[2]||'home';}
 else if(path.join('/')==='api/restaurant'){if(url.searchParams.getAll('slug').length!==1||url.searchParams.getAll('page').length>1)return reply(404,missing,request.method);slug=url.searchParams.get('slug');page=url.searchParams.get('page')||'home';}
 if(typeof slug!=='string'||!key.test(slug)||typeof page!=='string'||!key.test(page))return reply(404,missing,request.method);
 try{const data=await resolve(slug);if(!data||data.slug!==slug)return reply(404,missing,request.method);const html=renderPublished(data,page);return html?reply(200,html,request.method):reply(404,missing,request.method);}catch{return reply(503,'<!doctype html><html lang="en"><meta charset="utf-8"><title>Temporarily unavailable</title><h1>Temporarily unavailable</h1></html>',request.method);}
};}
export default {fetch:async request=>createHandler(slug=>createClient({url:process.env.RESTAURANT_SUPABASE_URL,key:process.env.RESTAURANT_SUPABASE_PUBLISHABLE_KEY}).resolveRelease(slug))(request)};
