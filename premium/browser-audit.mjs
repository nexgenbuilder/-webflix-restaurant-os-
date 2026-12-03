export const viewports=[{name:'desktop',width:1440,height:1000},{name:'tablet',width:768,height:1024},{name:'phone',width:390,height:844}];
export function inspectDocument(doc=globalThis.document,win=globalThis.window){
 doc??=globalThis.document;win??=globalThis.window;
 const findings=[];const add=(severity,code,detail)=>findings.push({severity,code,detail:String(detail).slice(0,200)});
 const w=doc.documentElement.clientWidth;const h=doc.documentElement.scrollHeight;
 const visible=e=>{const r=e.getBoundingClientRect(),s=win.getComputedStyle(e);return r.width>0&&r.height>0&&s.display!=='none'&&s.visibility!=='hidden';};
 if(doc.documentElement.scrollWidth>w+2)add('error','horizontal-overflow','Document wider than viewport');
 const headings=[...doc.querySelectorAll('h1')];if(headings.length!==1)add('warning','heading-count','Expected one H1, found '+headings.length);
 const ids=new Set();for(const e of doc.querySelectorAll('[id]')){if(ids.has(e.id))add('error','duplicate-id',e.id);ids.add(e.id);}
 for(const e of doc.images){if(!e.complete||!e.naturalWidth)add('error','broken-image',e.alt||'Unnamed image');if(!e.hasAttribute('alt'))add('warning','missing-alt',e.getAttribute('src')?.slice(0,80)||'Image');}
 for(const e of doc.querySelectorAll('a[href]')){const href=e.getAttribute('href');if(href?.startsWith('#')&&href.length>1&&!doc.getElementById(href.slice(1)))add('error','broken-anchor',href);}
 for(const e of doc.querySelectorAll('h1,h2,h3,p,a,button')){
 if(!visible(e)||!e.textContent.trim())continue;const r=e.getBoundingClientRect(),s=win.getComputedStyle(e);if(r.left< -3||r.right>w+3)add('warning','offscreen-element',e.textContent.trim().slice(0,80));
 if(parseFloat(s.fontSize)<12&&e.textContent.trim().length>5)add('warning','small-text',e.textContent.trim().slice(0,80));
 if(e.clientWidth>0&&e.scrollWidth>e.clientWidth+3&&['hidden','clip'].includes(s.overflowX))add('warning','clipped-text',e.textContent.trim().slice(0,80));
 }
 return {viewport:{width:w,height:win.innerHeight},documentHeight:h,images:doc.images.length,findings:findings.slice(0,200),truncated:findings.length>200};
}
export function summarize(results){
 let errors=0,warnings=0,failed=0;for(const r of results){if(r.status!==200||!r.screenshot)failed++;errors+=(r.findings||[]).filter(x=>x.severity==='error').length+(r.errors||[]).length;warnings+=(r.findings||[]).filter(x=>x.severity==='warning').length;}
 return {runs:results.length,screenshots:results.filter(x=>x.screenshot).length,failed,errors:errors+failed,warnings};
}