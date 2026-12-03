import {kind,inspectBinary,MAX_VIDEO,MAX_FONT} from './cinematic.mjs';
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
export async function verifyDecoded(assets){for(const a of assets){if(kind(a)==='video'){const info=await videoInfo(a.url);if(info.width!==a.width||info.height!==a.height||Math.abs(info.durationMs-a.durationMs)>250)throw Error('Video metadata mismatch');continue;}if(kind(a)==='font'){await new FontFace('wf-check', 'url('+a.url+')').load();continue;}const image=new Image();image.src=a.url;await image.decode();if(image.naturalWidth!==a.width||image.naturalHeight!==a.height)throw Error('Image dimensions do not match the manifest: '+a.name);}}
const DB='webflix-design-bundles';
function db(){return new Promise((resolve,reject)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore('drafts');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
async function transact(mode,fn){const d=await db();try{return await new Promise((resolve,reject)=>{const tx=d.transaction('drafts',mode),req=fn(tx.objectStore('drafts'));tx.oncomplete=()=>resolve(req.result);tx.onabort=()=>reject(tx.error||Error('Local save aborted'));tx.onerror=()=>reject(tx.error);});}finally{d.close();}}
export const saveLocal=(key,value)=>transact('readwrite',s=>s.put(value,key));
export const loadLocal=key=>transact('readonly',s=>s.get(key));

function dataURL(file,mime){return new Promise((resolve,reject)=>{const r=new FileReader();r.onerror=()=>reject(r.error);r.onload=()=>{const value=String(r.result);resolve('data:'+mime+';base64,'+value.slice(value.indexOf(',')+1));};r.readAsDataURL(file);});}
function videoInfo(url){return new Promise((resolve,reject)=>{const v=document.createElement('video');v.preload='metadata';v.muted=true;let done=false;const finish=(err,info)=>{if(done)return;done=true;clearTimeout(timer);v.removeAttribute('src');v.load();err?reject(err):resolve(info);};const timer=setTimeout(()=>finish(Error('Video metadata timed out')),10000);v.onerror=()=>finish(Error('Browser cannot decode this video'));v.onloadedmetadata=()=>{const info={width:v.videoWidth,height:v.videoHeight,durationMs:Math.round(v.duration*1000)};if(!Number.isFinite(info.durationMs)||info.durationMs<1||info.durationMs>30000||info.width<1||info.height<1||info.width>1920||info.height>1920)finish(Error('Video must be at most 30 seconds and 1920px'));else finish(null,info);};v.src=url;});}
export async function prepareBinary(file,category){const ext=file.name.toLowerCase().split('.').at(-1),type=ext==='woff2'?'font':'video',mime=ext==='woff2'?'font/woff2':ext==='mp4'?'video/mp4':ext==='webm'?'video/webm':'';
 if(!mime||file.size>(type==='font'?MAX_FONT:MAX_VIDEO))throw Error('Use WOFF2 under 750 KB or MP4/WebM under 8 MB');
 const url=await dataURL(file,mime);inspectBinary(url,type);const name=file.name.replace(/\.[^.]+$/,'').slice(0,120)||'Imported media';const base={id:'asset-'+crypto.randomUUID(),kind:type,name,alt:name,category:type==='font'?'brand':category,url};
 if(type==='font'){await new FontFace('wf-check','url('+url+')').load();return {...base,weight:400,fontStyle:'normal'};}
 return {...base,...await videoInfo(url)};
}
