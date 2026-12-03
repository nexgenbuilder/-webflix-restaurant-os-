import {inspectDataURL,MAX_ASSET} from './assets.mjs';
export async function prepareImage(file,category){
 if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>16000000)throw Error('Select a PNG, JPEG or WebP image under 16 MB');
 const bitmap=await createImageBitmap(file);try{
 if(bitmap.width*bitmap.height>50000000)throw Error('Image dimensions are too large');
 const ratio=Math.min(1,2400/Math.max(bitmap.width,bitmap.height));const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*ratio));canvas.height=Math.max(1,Math.round(bitmap.height*ratio));const ctx=canvas.getContext('2d');if(!ctx)throw Error('Image processing unavailable');ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
 let url=canvas.toDataURL('image/webp',.86);if(!url.startsWith('data:image/webp;'))url=canvas.toDataURL('image/png');if(url.length>MAX_ASSET*1.34)url=canvas.toDataURL('image/webp',.65);inspectDataURL(url);
 const name=file.name.replace(/\.[^.]+$/,'').slice(0,120)||'Imported image';return {id:'asset-'+crypto.randomUUID(),name,alt:name.slice(0,200),category,url,width:canvas.width,height:canvas.height};
 }finally{bitmap.close();}
}
export async function verifyDecoded(assets){for(const a of assets){const image=new Image();image.src=a.url;await image.decode();if(image.naturalWidth!==a.width||image.naturalHeight!==a.height)throw Error('Image dimensions do not match the manifest: '+a.name);}}
const DB='webflix-design-bundles';
function db(){return new Promise((resolve,reject)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore('drafts');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
async function transact(mode,fn){const d=await db();try{return await new Promise((resolve,reject)=>{const tx=d.transaction('drafts',mode),req=fn(tx.objectStore('drafts'));tx.oncomplete=()=>resolve(req.result);tx.onabort=()=>reject(tx.error||Error('Local save aborted'));tx.onerror=()=>reject(tx.error);});}finally{d.close();}}
export const saveLocal=(key,value)=>transact('readwrite',s=>s.put(value,key));
export const loadLocal=key=>transact('readonly',s=>s.get(key));
