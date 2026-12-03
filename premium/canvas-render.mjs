import {fontFamily} from './cinematic.mjs';
import {effectAttrs} from './art-direction.mjs';
import {validateCanvas,breakpoints} from './canvas.mjs';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function renderCanvas(raw,s,page,profile,registry){
 const c=validateCanvas(raw,s,page,registry);let firstHeading=true;
 const content=e=>{
 if(e.type==='heading'){const tag=s.family==='hero'&&firstHeading?'h1':'h2';firstHeading=false;return '<'+tag+'>'+esc(e.text)+'</'+tag+'>';}
 if(e.type==='text')return '<p>'+esc(e.text)+'</p>';
 if(e.type==='image'){const a=registry[e.asset];return '<img src="'+esc(a.url)+'" alt="'+esc(a.alt)+'" decoding="async" loading="'+(s.family==='hero'?'eager':'lazy')+'" referrerpolicy="no-referrer">';}
 if(e.type==='video'){const a=registry[e.asset],poster=registry[e.poster];return '<video controls playsinline preload="none" muted poster="'+esc(poster.url)+'" aria-label="'+esc(a.alt)+'"><source src="'+esc(a.url)+'" type="'+(a.url.startsWith('data:video/mp4;')?'video/mp4':'video/webm')+'">Your browser does not support this video.</video>';}
 if(e.type==='button')return '<a class="canvas-button" href="#'+esc(e.target)+'">'+esc(e.text)+' ↗</a>';
 if(e.type==='shape'||e.type==='divider')return '<span aria-hidden="true" class="canvas-decoration"></span>';
 const fmt=new Intl.NumberFormat('en-US',{style:'currency',currency:profile.currency});
 return '<div class="canvas-menu">'+profile.menu.filter(x=>x.available).map(x=>'<article><strong>'+esc(x.name)+'</strong><span>'+esc(fmt.format(x.priceMinor/100))+'</span><p>'+esc(x.description)+'</p></article>').join('')+'</div>';
 };
 return '<div class="canvas-grid gap-'+c.gap+'">'+c.elements.map((e,i)=>{
 const vars=[];for(const bp of Object.keys(breakpoints)){const p=e.placement[bp];for(const [k,v] of Object.entries(p))vars.push('--'+bp+'-'+k+':'+v);}vars.push('--layer:'+(i+1));const fx=effectAttrs(e.effects);vars.push(...fx.vars);if(e.fontAsset)vars.push('--custom-font:'+fontFamily(e.fontAsset),'--custom-weight:'+registry[e.fontAsset].weight,'--custom-style:'+registry[e.fontAsset].fontStyle);
 return '<div class="canvas-element element-'+e.type+' tone-'+e.style.tone+' size-'+e.style.size+' text-'+e.style.align+' fit-'+e.style.fit+' shape-'+e.style.shape+' weight-'+e.style.weight+fx.classes+(e.fontAsset?' custom-font':'')+'" style="'+esc(vars.join(';'))+'">'+(e.effects?'<div class="fx-motion"><div class="fx-content">'+content(e)+'</div></div>':content(e))+'</div>';}).join('')+'</div>';
}
