import {validateBundle} from './assets.mjs';
export const MAX_CLOUD=6000000;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function digest(bytes){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');}
export function revisionPath(org,revision){if(!uuid.test(org)||!uuid.test(revision))throw Error('Invalid revision identifiers');return org.toLowerCase()+'/'+revision.toLowerCase()+'.json';}
export async function pack(raw,org){const b=validateBundle(raw);if(b.project.slug!==org.slug)throw Error('Bind the design to this restaurant before saving');const bytes=new TextEncoder().encode(JSON.stringify(b));if(bytes.length>MAX_CLOUD)throw Error('Cloud revision exceeds 6 MB. Export a local bundle or reduce media.');return {bytes,digest:await digest(bytes)};}
export async function unpack(bytes,row,org){if(!(bytes instanceof Uint8Array)||bytes.length!==row.bytes||bytes.length>MAX_CLOUD||await digest(bytes)!==row.digest)throw Error('Cloud revision integrity check failed');const b=validateBundle(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)));if(b.project.slug!==org.slug)throw Error('Revision does not belong to this restaurant slug');return b;}
export async function saveRevision(client,org,expected,bundle){
 const data=await pack(bundle,org),r=await client.reserveCloud(org.id,expected,data.bytes.length,data.digest);
 if(!r||r.object_path!==revisionPath(org.id,r.id)||r.state!=='pending'||r.version!==expected+1)throw Error('Unexpected reservation response');
 // A retry may encounter the already-uploaded immutable object. Never upsert.
 let uploadError=null;try{await client.uploadCloud(org.id,r.id,data.bytes);}catch(e){uploadError=e;}
 let bytes;try{bytes=await client.downloadCloud(org.id,r.id);}catch(e){throw uploadError||e;}
 await unpack(bytes,{bytes:data.bytes.length,digest:data.digest},org);
 const result=await client.commitCloud(org.id,r.id);
 if(result?.state!=='ready'||result.version!==r.version||result.id!==r.id)throw Error('Commit not confirmed; refresh revision history');
 return result;
}
export async function loadRevision(client,org,row){if(row.org_id!==org.id||row.object_path!==revisionPath(org.id,row.id)||!['ready','pending'].includes(row.state))throw Error('Invalid revision record');return unpack(await client.downloadCloud(org.id,row.id),row,org);}
export async function tenantPreview(client,org){
 const [locations,products,menus,categories,entries,hours]=await Promise.all([client.locations(org.id),client.products(org.id),client.menus(org.id),client.categories(org.id),client.entries(org.id),client.hours(org.id)]);
 const prod=new Map(products.map(x=>[x.id,x])),cat=new Map(categories.map(x=>[x.id,x])),m=new Map(menus.map(x=>[x.id,x]));
 const menu=[];for(const e of entries){const item=prod.get(e.product_id),category=cat.get(e.category_id),menuRecord=m.get(e.menu_id);if(!item||!category||!menuRecord||category.menu_id!==e.menu_id||!item.available)continue;const price=Number(item.base_price_minor);if(!Number.isSafeInteger(price)||price<0)continue;menu.push({name:item.name,description:item.description||'',category:category.name,priceMinor:price,available:true});}
 const day=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
 return {currency:['USD','MXN','CAD','EUR'].includes(org.settings?.currency)?org.settings.currency:'USD',menu,locations:locations.map(l=>({name:l.name,hours:hours.filter(h=>h.location_id===l.id).map(h=>(day[h.weekday]||'')+' '+String(h.opens).slice(0,5)+'–'+String(h.closes).slice(0,5)+(h.closes_next_day?' (+1 day)':'')).join(' · ')||'Hours not configured'})),privateDraft:true};
}
