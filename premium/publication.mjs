import {validateBundle,assetRegistry} from './assets.mjs';
import {unpack,revisionPath} from './cloud.mjs';
import {review} from './agent.mjs';
import {renderProjectPage} from './project-render.mjs';
const slug=/^[a-z0-9][a-z0-9-]{0,59}$/;
export function publicRoute(restaurant,page='home'){if(!slug.test(restaurant)||!slug.test(page))throw Error('Invalid public route');return '/r/'+restaurant+'/'+(page==='home'?'':page+'/');}
export function pruneBundle(raw,name){
 const b=validateBundle(raw);if(b.project.brand.name!==name)throw Error('Design brand must match published restaurant name');
 const p=b.project;for(const k of ['personality','audience','promise','tone','artDirection'])p.brand[k]='Public website';
 const used=new Set(b.logo?[b.logo]:[]);
 for(const page of p.pages)for(const s of page.sections){const canvas=page.canvases?.[s.id];if(canvas){s.media=[];s.eyebrow='';s.heading='';s.body='';s.cta='';s.target='';for(const e of canvas.elements){for(const id of [e.asset,e.poster,e.fontAsset])if(id)used.add(id);if(!['heading','text','button'].includes(e.type))e.text='';}}else for(const id of s.media)used.add(id);}
 b.assets=b.assets.filter(a=>used.has(a.id)).map(a=>({...a,name:a.id}));
 return validateBundle(b);
}
export function publicProfile(catalog){
 if(!catalog||typeof catalog.name!=='string'||!['USD','MXN','CAD','EUR'].includes(catalog.currency)||!Array.isArray(catalog.menu)||!Array.isArray(catalog.locations))throw Error('Invalid public catalog');
 const str=(v,n)=>typeof v==='string'?v.slice(0,n):'';
 const days=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
 return {name:str(catalog.name,100),currency:catalog.currency,demo:catalog.demo===true,publicRelease:true,
 menu:catalog.menu.filter(x=>Number.isSafeInteger(x.priceMinor)&&x.priceMinor>=0&&x.priceMinor<=999999999).map(x=>({name:str(x.name,120),description:str(x.description,500),category:str(x.category,100),priceMinor:x.priceMinor,available:true})),
 locations:catalog.locations.map(l=>({name:str(l.name,120),address:['line1','city','region','postalCode','country'].map(k=>str(l.address?.[k],300)).filter(Boolean).join(', '),hours:(Array.isArray(l.hours)?l.hours:[]).filter(h=>Number.isInteger(h.weekday)&&h.weekday>=0&&h.weekday<=6).map(h=>days[h.weekday]+' '+str(h.opens,5)+'–'+str(h.closes,5)+(h.closesNextDay?' (+1 day)':'')).join(' · ')}))};
}
export async function compileRelease(bytes,manifest){
 const {request,row,org,catalog}=manifest;
 if(!request||request.state!=='pending'||request.org_id!==org.id||request.revision_id!==row.id||row.org_id!==org.id||row.state!=='ready'||row.object_path!==revisionPath(org.id,row.id)||request.source_digest!==row.digest||Number(request.catalog_version)!==Number(catalog.version)||catalog.slug!==org.slug)throw Error('Release manifest is stale or mismatched');
 const b=await unpack(bytes,row,org),profile=publicProfile(catalog.snapshot),qa=review(b);if(qa.blockers)throw Error('Resolve structural blockers before release');
 if(profile.name!==org.name)throw Error('Restaurant name changed; review catalog again');
 const payload=pruneBundle(b,profile.name);
 if(new TextEncoder().encode(JSON.stringify(payload)).length>6000000)throw Error('Compiled release exceeds storage limit');
 for(const page of payload.project.pages)renderPublished({slug:org.slug,catalogVersion:catalog.version,bundle:payload,catalog:catalog.snapshot},page.slug);
 return {requestId:request.id,sourceDigest:row.digest,payload,review:qa};
}
export function renderPublished(record,page='home'){
 if(!record||!slug.test(record.slug)||!Number.isSafeInteger(Number(record.catalogVersion))||Number(record.catalogVersion)<1)throw Error('Invalid release');
 const profile=publicProfile(record.catalog),b=validateBundle(record.bundle);
 if(b.project.slug!==record.slug||b.project.brand.name!==profile.name)throw Error('Public release identity mismatch');
 const approved=pruneBundle(b,profile.name);if(!approved.project.pages.some(p=>p.slug===page))return null;
 const registry=assetRegistry(approved.assets);return renderProjectPage(approved.project,page,profile,{registry,logo:approved.logo?registry[approved.logo]:null,routeBuilder:publicRoute});
}
