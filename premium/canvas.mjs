import {kind} from './cinematic.mjs';
import {validateEffects} from './art-direction.mjs';
// Responsive spatial composition. All CSS values are generated from constrained data.
export const breakpoints={desktop:12,tablet:8,phone:4};
export const elementTypes=['heading','text','image','video','button','shape','divider','menu'];
export const allowedFamilies=['hero','story','statement','gallery','menu','visit'];
export const styles={tone:['inherit','accent','ink','base','muted'],size:['small','medium','large','display'],align:['left','center','right'],fit:['cover','contain'],shape:['rectangle','circle','pill'],weight:['regular','bold']};
const slug=/^[a-z0-9][a-z0-9-]{0,59}$/;
function keys(o,k){if(!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).length!==k.length||k.some(x=>!Object.hasOwn(o,x)))throw Error('Invalid canvas fields');}
function int(v,a,b){if(!Number.isInteger(v)||v<a||v>b)throw Error('Invalid grid placement');}
export function validateCanvas(c,section,page,registry){
 keys(c,['version','gap','elements']);if(c.version!==1||!['none','small','medium','large'].includes(c.gap)||!Array.isArray(c.elements)||c.elements.length<1||c.elements.length>24||!allowedFamilies.includes(section.family))throw Error('Invalid canvas');
 const seen=new Set();
 for(const el of c.elements){
 keys(el,['id','type','text','asset','target','style','placement',...(Object.hasOwn(el,'effects')?['effects']:[]),...(Object.hasOwn(el,'poster')?['poster']:[]),...(Object.hasOwn(el,'fontAsset')?['fontAsset']:[])]);if(Object.hasOwn(el,'effects'))validateEffects(el.effects);if(typeof el.id!=='string'||!slug.test(el.id)||seen.has(el.id)||!elementTypes.includes(el.type))throw Error('Invalid element ID or type');seen.add(el.id);
 if(typeof el.text!=='string'||el.text.length>2000||typeof el.asset!=='string'||typeof el.target!=='string')throw Error('Invalid element content');
 if(['image','video'].includes(el.type)){if(!Object.hasOwn(registry,el.asset)||kind(registry[el.asset])!==el.type)throw Error('Wrong or unknown canvas media type');}else if(el.asset!=='')throw Error('Only media elements reference media');
 if(el.type==='video'){if(typeof el.poster!=='string'||!Object.hasOwn(registry,el.poster)||kind(registry[el.poster])!=='image')throw Error('Video requires a registered poster image');}else if(Object.hasOwn(el,'poster'))throw Error('Poster only applies to videos');
 if(Object.hasOwn(el,'fontAsset')&&(!['heading','text','button'].includes(el.type)||typeof el.fontAsset!=='string'||!Object.hasOwn(registry,el.fontAsset)||kind(registry[el.fontAsset])!=='font'))throw Error('Invalid custom font assignment');
 if(el.type==='button'){if(!el.text.trim()||!page.sections.some(s=>s.id===el.target))throw Error('Button requires text and a valid destination');}else if(el.target!=='')throw Error('Only buttons have targets');
 keys(el.style,Object.keys(styles));for(const k of Object.keys(styles))if(!styles[k].includes(el.style[k]))throw Error('Invalid element style');
 keys(el.placement,Object.keys(breakpoints));for(const [bp,cols] of Object.entries(breakpoints)){const p=el.placement[bp];keys(p,['column','span','row','rows']);int(p.column,1,cols);int(p.span,1,cols-p.column+1);int(p.row,1,24);int(p.rows,1,25-p.row);}
 }
 if(section.family==='hero'&&!c.elements.some(x=>x.type==='heading'&&x.text.trim()))throw Error('Hero canvas requires a heading');
 return structuredClone(c);
}
export function element(type,id,{text='',asset='',target='',placement}={}){
 return {id,type,text,asset,target,style:{tone:'inherit',size:'medium',align:'left',fit:'cover',shape:'rectangle',weight:'regular'},placement:placement||{desktop:{column:1,span:12,row:1,rows:1},tablet:{column:1,span:8,row:1,rows:1},phone:{column:1,span:4,row:1,rows:1}}};
}
const at=(column,span,row,rows)=>({column,span,row,rows});
export function starterCanvas(s,page){
 const items=[];const make=(type,id,content,desk,tab,phone)=>items.push(element(type,id,{...content,placement:{desktop:desk,tablet:tab,phone}}));
 let row=1;
 if(s.media.length){make('image','photo',{asset:s.media[0]},at(7,6,1,6),at(5,4,1,6),at(1,4,1,4));row=5;}
 make('heading','headline',{text:s.heading||'Your headline'},at(1,s.media.length?6:12,1,2),at(1,s.media.length?4:8,1,2),at(1,4,row,2));
 items.at(-1).style.size='display';items.at(-1).style.weight='bold';
 if(s.body)make('text','description',{text:s.body},at(1,s.media.length?6:12,3,2),at(1,s.media.length?4:8,3,2),at(1,4,row+2,2));
 if(s.cta&&s.target)make('button','action',{text:s.cta,target:s.target},at(1,5,5,1),at(1,4,5,1),at(1,4,row+4,1));
 if(s.family==='menu')make('menu','catalog',{},at(1,12,7,4),at(1,8,7,4),at(1,4,row+6,4));
 return {version:1,gap:'medium',elements:items};
}
export function nextPlacement(canvas,type){const placement={};for(const [bp,cols] of Object.entries(breakpoints)){let row=Math.max(0,...canvas.elements.map(e=>e.placement[bp].row+e.placement[bp].rows-1))+1;const rows=['image','video'].includes(type)?3:1;if(row+rows>25)throw Error('Canvas grid is full; reposition existing elements first');placement[bp]={column:1,span:cols,row,rows};}return placement;}
export function clearTarget(page,id){for(const c of Object.values(page.canvases||{}))c.elements=c.elements.filter(x=>!(x.type==='button'&&x.target===id));}
export function canvasSignature(c){return c.elements.map(e=>[e.type,...Object.values(breakpoints).map((_,i)=>{const p=e.placement[Object.keys(breakpoints)[i]];return [p.column,p.span,p.row,p.rows].join(':');})].join('/')).join('|');}
