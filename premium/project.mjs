import {validateDNA,similarity} from './schema.mjs';import {media} from './media.mjs';
export const layoutOptions={width:['full','wide','narrow'],spacing:['tight','normal','generous'],imagePosition:['center','top','bottom','left','right'],mobileOrder:['default','media-first','text-first'],motion:['none','fade','rise']};
export const defaultLayout={width:'full',spacing:'normal',imagePosition:'center',mobileOrder:'default',motion:'none'};
const key=/^[a-z0-9][a-z0-9-]{0,59}$/;
function exact(o,keys){if(!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).length!==keys.length||keys.some(k=>!Object.hasOwn(o,k)))throw Error('Unexpected or missing project fields');}
export function validateLayout(l){exact(l,Object.keys(layoutOptions));for(const [k,v] of Object.entries(l))if(!layoutOptions[k].includes(v))throw Error('Unsupported section '+k);return {...l};}
export function pageDNA(p,page){return validateDNA({version:2,slug:p.slug,brand:p.brand,tokens:page.tokens||p.tokens,navigation:p.navigation,sections:page.sections});}
export function validateProject(p){
 exact(p,['version','slug','brand','tokens','navigation','pages']);if(p.version!==3||typeof p.slug!=='string'||!key.test(p.slug))throw Error('Invalid project version or slug');if(!Array.isArray(p.pages)||p.pages.length<1||p.pages.length>12)throw Error('Use 1–12 pages');
 const seen=new Set();
 for(const page of p.pages){exact(page,['slug','label','title','tokens','sections','layouts']);if(typeof page.slug!=='string'||!key.test(page.slug)||seen.has(page.slug))throw Error('Duplicate or invalid page slug');seen.add(page.slug);if(typeof page.label!=='string'||!page.label.trim()||page.label.length>40||typeof page.title!=='string'||!page.title.trim()||page.title.length>120)throw Error('Invalid page title or label');pageDNA(p,page);if(!page.layouts||typeof page.layouts!=='object'||Array.isArray(page.layouts))throw Error('Invalid section layouts');for(const [id,l] of Object.entries(page.layouts)){if(!page.sections.some(s=>s.id===id))throw Error('Orphan section layout');validateLayout(l);}for(const s of page.sections)for(const id of s.media)if(!Object.hasOwn(media,id))throw Error('Unknown media reference: '+id);}
 if(!seen.has('home'))throw Error('Home page required');validateDNA({version:2,slug:p.slug,brand:p.brand,tokens:p.tokens,navigation:p.navigation,sections:p.pages[0].sections});return structuredClone(p);
}
export function projectSimilarity(a,b){a=validateProject(a);b=validateProject(b);let score=0;for(const x of a.pages)for(const y of b.pages)score=Math.max(score,similarity(pageDNA(a,x),pageDNA(b,y)));return score;}
export function newProject(d){d=validateDNA(d);return validateProject({version:3,slug:d.slug,brand:d.brand,tokens:d.tokens,navigation:d.navigation,pages:[{slug:'home',label:'Home',title:d.brand.name,tokens:null,sections:d.sections,layouts:{}}]});}
export function newSection(family,variant,id){return {id,family,variant,eyebrow:'',heading:'New '+family,body:'',media:[],surface:'base',align:'left',cta:'',target:''};}
export function removeSection(page,id){const s=page.sections.find(s=>s.id===id);if(!s||['hero','footer'].includes(s.family))throw Error('Keep the first hero and last footer');page.sections=page.sections.filter(s=>s.id!==id);delete page.layouts[id];for(const x of page.sections)if(x.target===id){x.target='';x.cta='';}return page;}
