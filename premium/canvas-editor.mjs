import {kind} from './cinematic.mjs';
import {choices as fxChoices,numbers as fxNumbers,makeEffects} from './art-direction.mjs';
import {allowedFamilies,breakpoints,elementTypes,styles,element,nextPlacement,starterCanvas} from './canvas.mjs';
const el=(tag,t,cls)=>{const n=document.createElement(tag);if(t!==undefined)n.textContent=t;if(cls)n.className=cls;return n;};
let bp='desktop',selected=null,context='';
export function mountCanvasEditor(root,{page,section,registry,change}){
 const id=section.id;if(!allowedFamilies.includes(section.family))return;
 const wrap=el('div',undefined,'canvas-editor');root.append(wrap);wrap.append(el('h3','Custom composition'));
 const canvas=page.canvases?.[id];
 const button=(parent,t,f,disabled=false)=>{const b=el('button',t);b.type='button';b.disabled=disabled;b.onclick=f;parent.append(b);return b;};
 const select=(parent,label,options,value,fn)=>{const l=el('label',label),s=el('select');for(const opt of options){const [v,t]=Array.isArray(opt)?opt:[opt,opt];const o=el('option',t);o.value=v;s.append(o);}s.value=value;s.onchange=()=>fn(s.value);l.append(s);parent.append(l);};
 const input=(parent,label,value,fn,type='text',min,max)=>{const l=el('label',label),i=el(type==='textarea'?'textarea':'input');if(type!=='textarea')i.type=type;i.value=value;if(min!==undefined)i.min=min;if(max!==undefined)i.max=max;i.onchange=()=>fn(type==='number'?Number(i.value):i.value);l.append(i);parent.append(l);};
 if(!canvas){wrap.append(el('p','Replace this section’s layout with your own responsive grid of elements. Original variant is preserved for reverting.'));button(wrap,'Enable custom canvas',()=>change(p=>{p.canvases||={};p.canvases[id]=starterCanvas(section,p);}));return;}
 if(context!==page.slug+'/'+id){context=page.slug+'/'+id;selected=null;}if(!canvas.elements.some(e=>e.id===selected))selected=canvas.elements[0].id;
 const edit=fn=>change(p=>fn(p.canvases[id]));
 button(wrap,'Return to original variant',()=>{if(confirm('Remove custom canvas? The original section will be restored.'))change(p=>delete p.canvases[id]);});
 select(wrap,'Grid gap',['none','small','medium','large'],canvas.gap,v=>edit(c=>c.gap=v));
 select(wrap,'Responsive grid',Object.keys(breakpoints),bp,v=>{bp=v;change(()=>{},true);});
 const cols=breakpoints[bp],rows=Math.max(6,...canvas.elements.map(e=>e.placement[bp].row+e.placement[bp].rows-1));
 const grid=el('div',undefined,'mini-grid');grid.style.setProperty('--cols',cols);grid.style.setProperty('--rows',rows);wrap.append(grid);
 for(const e of canvas.elements){const p=e.placement[bp],b=el('button',e.type, 'mini-element'+(e.id===selected?' selected':''));b.type='button';b.style.gridColumn=p.column+' / span '+p.span;b.style.gridRow=p.row+' / span '+p.rows;grid.append(b);b.onclick=()=>{selected=e.id;change(()=>{},true);};
 let drag=null;b.onpointerdown=ev=>{if(ev.button!==0)return;drag={x:ev.clientX,y:ev.clientY,rect:grid.getBoundingClientRect()};b.setPointerCapture(ev.pointerId);};b.onpointerup=ev=>{if(!drag)return;const dx=Math.round((ev.clientX-drag.x)/(drag.rect.width/cols)),dy=Math.round((ev.clientY-drag.y)/(drag.rect.height/rows));drag=null;if(!dx&&!dy)return;ev.preventDefault();selected=e.id;edit(c=>{const x=c.elements.find(x=>x.id===e.id).placement[bp];x.column=Math.max(1,Math.min(cols-x.span+1,x.column+dx));x.row=Math.max(1,Math.min(25-x.rows,x.row+dy));});};b.onpointercancel=()=>drag=null;
 }
 const list=el('div',undefined,'canvas-layer-list');wrap.append(list);for(const [i,e] of canvas.elements.entries()){const b=button(list,(i+1)+' · '+e.type+' / '+e.id,()=>{selected=e.id;change(()=>{},true);});if(e.id===selected)b.className='active-layer';}
 const type=el('select');for(const k of elementTypes.filter(t=>t!=='video'||Object.values(registry).some(a=>kind(a)==='video'))){const o=el('option',k);o.value=k;type.append(o);}wrap.append(type);
 button(wrap,'+ Add element',()=>edit(c=>{const t=type.value,eid='element-'+crypto.randomUUID();const asset=['image','video'].includes(t)?Object.keys(registry).find(id=>kind(registry[id])===t):'';const target=t==='button'?(page.sections.find(s=>s.id!==id)||section).id:'';const item=element(t,eid,{text:t==='heading'?'Headline':t==='text'?'Your copy':t==='button'?'Explore':'',asset,target,placement:nextPlacement(c,t)});if(t==='video')item.poster=Object.keys(registry).find(id=>kind(registry[id])==='image');c.elements.push(item);selected=eid;}),canvas.elements.length>=24);
 const e=canvas.elements.find(e=>e.id===selected),update=fn=>edit(c=>fn(c.elements.find(x=>x.id===e.id)));
 wrap.append(el('h4','Selected '+e.type+' · '+bp));
 if(['heading','text','button'].includes(e.type))input(wrap,'Content',e.text,v=>update(x=>x.text=v),'textarea');
 if(e.type==='image')select(wrap,'Photo',Object.entries(registry).filter(([,a])=>kind(a)==='image').map(([id,a])=>[id,a.name||a.alt||id]),e.asset,v=>update(x=>x.asset=v));
 if(e.type==='video'){select(wrap,'Video',Object.entries(registry).filter(([,a])=>kind(a)==='video').map(([id,a])=>[id,a.name]),e.asset,v=>update(x=>x.asset=v));select(wrap,'Poster image',Object.entries(registry).filter(([,a])=>kind(a)==='image').map(([id,a])=>[id,a.name||a.alt]),e.poster,v=>update(x=>x.poster=v));wrap.append(el('p','Playback is user-initiated, muted initially, with native controls.'));}
 if(['heading','text','button'].includes(e.type)){select(wrap,'Uploaded font',[['','System font'],...Object.entries(registry).filter(([,a])=>kind(a)==='font').map(([id,a])=>[id,a.name+' / '+a.weight+' '+a.fontStyle])],e.fontAsset||'',v=>update(x=>{if(v)x.fontAsset=v;else delete x.fontAsset;}));}
 if(e.type==='button')select(wrap,'Destination',page.sections.map(s=>[s.id,s.id]),e.target,v=>update(x=>x.target=v));
 for(const [k,options] of Object.entries(styles))select(wrap,k,options,e.style[k],v=>update(x=>x.style[k]=v));
 const art=el('details',undefined,'art-inspector');const summary=el('summary','Advanced art direction');art.append(summary);wrap.append(art);
 const fx=e.effects;if(!fx){button(art,'Customize typography & effects',()=>update(x=>x.effects=makeEffects()));}else{
 art.open=true;button(art,'Reset art direction',()=>update(x=>delete x.effects));
 const pick=(k,v)=>update(x=>x.effects=makeEffects({...x.effects,[k]:v}));
 for(const [k,opts] of Object.entries(fxChoices)){if(['filter','focus','hover'].includes(k)&&e.type!=='image'&&k!=='hover')continue;select(art,k,opts,fx[k],v=>pick(k,v));}
 for(const [k,[min,max]] of Object.entries(fxNumbers)){const l=el('label',k),i=el('input');i.type='number';i.min=min;i.max=max;i.step=k==='weight'?100:1;i.value=fx[k];i.onchange=()=>pick(k,Number(i.value));l.append(i);art.append(l);}
 for(const device of Object.keys(breakpoints))input(art,device+' type scale (%)',fx.scale[device],v=>update(x=>x.effects=makeEffects({...x.effects,scale:{...x.effects.scale,[device]:v}})),'number',60,150);
 for(const k of ['color','background']){const line=el('div');art.append(line);input(line,'Custom '+k,fx[k]||'#222222',v=>pick(k,v),'color');button(line,'Use inherited '+k,()=>pick(k,null),fx[k]===null);}
 art.append(el('p','Use the live page preview to check contrast, legibility and overlap. View-triggered motion uses CSS scroll timelines where supported; otherwise it remains visible.'));
 }
 const pos=e.placement[bp];for(const k of ['column','span','row','rows'])input(wrap,k,pos[k],v=>update(x=>x.placement[bp][k]=v),'number',1,k==='column'||k==='span'?cols:24);
 const idx=canvas.elements.indexOf(e);for(const [label,d] of [['Send backward',-1],['Bring forward',1]])button(wrap,label,()=>edit(c=>{[c.elements[idx],c.elements[idx+d]]=[c.elements[idx+d],c.elements[idx]];}),idx+d<0||idx+d>=canvas.elements.length);
 button(wrap,'Duplicate element',()=>edit(c=>{const x=structuredClone(e);x.id='element-'+crypto.randomUUID();c.elements.splice(idx+1,0,x);selected=x.id;}),canvas.elements.length>=24);
 button(wrap,'Remove element',()=>edit(c=>c.elements=c.elements.filter(x=>x.id!==e.id)),canvas.elements.length===1);
}
