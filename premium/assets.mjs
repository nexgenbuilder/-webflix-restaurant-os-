import {kind,inspectBinary,MAX_BINARY_TOTAL} from './cinematic.mjs';
import {media} from './media.mjs';import {validateProject} from './project.mjs';
export const categories=['food','drinks','interior','people','brand','texture','other'];
export const MAX_ASSET=1500000,MAX_TOTAL=12000000,MAX_FILES=60;
const idPattern=/^asset-[a-z0-9-]{1,52}$/;
function exact(o,keys){if(!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).length!==keys.length||keys.some(k=>!Object.hasOwn(o,k)))throw Error('Unexpected asset fields');}
function str(v,max){if(typeof v!=='string'||!v.trim()||v.length>max)throw Error('Invalid asset metadata');return v;}
export function inspectDataURL(url){
 if(typeof url!=='string'||url.length>MAX_ASSET*1.34+100)throw Error('Image exceeds size limit');
 const m=/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(url);if(!m||m[2].length%4)throw Error('Use PNG, JPEG or WebP image data');
 let b;try{b=atob(m[2]);}catch{throw Error('Invalid image encoding');}
 if(b.length>MAX_ASSET)throw Error('Image exceeds size limit');
 const code=i=>b.charCodeAt(i);let valid=false;
 if(m[1]==='png')valid=b.length>=33&&[137,80,78,71,13,10,26,10].every((v,i)=>code(i)===v)&&b.slice(12,16)==='IHDR';
 if(m[1]==='jpeg')valid=b.length>=4&&code(0)===255&&code(1)===216&&code(2)===255&&code(b.length-2)===255&&code(b.length-1)===217;
 if(m[1]==='webp')valid=b.length>=16&&b.slice(0,4)==='RIFF'&&b.slice(8,12)==='WEBP'&&['VP8 ','VP8L','VP8X'].includes(b.slice(12,16));
 if(!valid)throw Error('Image signature does not match its format');
 return {bytes:b.length,type:'image/'+m[1]};
}
export function validateAssets(assets){
 if(!Array.isArray(assets)||assets.length>MAX_FILES)throw Error('Asset library limit exceeded');
 const seen=new Set();let bytes=0,images=0;
 for(const a of assets){
 const k=kind(a);
 if(k==='image'){exact(a,['id','name','alt','category','url','width','height']);if(!Number.isInteger(a.width)||!Number.isInteger(a.height)||a.width<1||a.height<1||a.width>2400||a.height>2400)throw Error('Invalid image dimensions');const n=inspectDataURL(a.url).bytes;images+=n;bytes+=n;}
 else if(k==='video'){exact(a,['id','kind','name','alt','category','url','width','height','durationMs']);if(!Number.isInteger(a.width)||!Number.isInteger(a.height)||a.width<1||a.height<1||a.width>1920||a.height>1920||!Number.isInteger(a.durationMs)||a.durationMs<1||a.durationMs>30000)throw Error('Use a video of up to 30 seconds and 1920px');bytes+=inspectBinary(a.url,k).bytes;}
 else if(k==='font'){exact(a,['id','kind','name','alt','category','url','weight','fontStyle']);if(a.category!=='brand'||![100,200,300,400,500,600,700,800,900].includes(a.weight)||!['normal','italic'].includes(a.fontStyle))throw Error('Invalid font face metadata');bytes+=inspectBinary(a.url,k).bytes;}
 else throw Error('Unknown asset type');
 if(typeof a.id!=='string'||!idPattern.test(a.id)||seen.has(a.id))throw Error('Invalid or duplicate asset ID');seen.add(a.id);str(a.name,120);str(a.alt,200);if(!categories.includes(a.category))throw Error('Invalid asset category');
 if(images>MAX_TOTAL||bytes>MAX_BINARY_TOTAL)throw Error('Asset capacity exceeded (12 MB images, 24 MB combined)');
 }
 return structuredClone(assets);
}
export function assetRegistry(assets){return Object.assign(Object.create(null),media,Object.fromEntries(validateAssets(assets).map(a=>[a.id,a])));}
export function validateBundle(b){
 exact(b,['version','project','assets','logo']);if(b.version!==1)throw Error('Unsupported bundle version');const assets=validateAssets(b.assets);const registry=assetRegistry(assets);const project=validateProject(b.project,registry);
 if(b.logo!==null&&(typeof b.logo!=='string'||!assets.some(a=>a.id===b.logo&&a.category==='brand'&&kind(a)==='image')))throw Error('Logo must reference an imported brand asset');
 return {version:1,project,assets,logo:b.logo};
}
export function usage(bundle,id){const refs=[];for(const p of bundle.project.pages)for(const s of p.sections)if(s.media.includes(id))refs.push({page:p.slug,section:s.id});for(const p of bundle.project.pages)for(const [section,c] of Object.entries(p.canvases||{}))for(const e of c.elements)if(e.asset===id||e.poster===id||e.fontAsset===id)refs.push({page:p.slug,section,element:e.id});if(bundle.logo===id)refs.push({page:'all',section:'logo'});return refs;}
export function deleteAsset(bundle,id){if(usage(bundle,id).length)throw Error('Remove all section and logo references before deleting this asset');return validateBundle({...bundle,assets:bundle.assets.filter(a=>a.id!==id)});}
export function libraryBytes(assets){return assets.reduce((n,a)=>n+(kind(a)==='image'?inspectDataURL(a.url):inspectBinary(a.url,kind(a))).bytes,0);}
