import {viewports,inspectDocument} from './browser-audit.mjs';
const $=id=>document.getElementById(id),frame=$('frame'),routes=['maizybrasa','hierro','grano'].flatMap(s=>['/premium/sites/'+s+'/','/premium/sites/'+s+'/menu/','/premium/sites/'+s+'/about/','/premium/art/'+s+'/']);
const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
for(const route of routes){const o=el('option',route.replace('/premium/',''));o.value=route;$('page').append(o);}
for(const d of viewports){const o=el('option',d.name+' · '+d.width+' × '+d.height);o.value=d.name;$('device').append(o);}
let busy=false,stop=false,results=[];
function show(r){const f=$('findings');f.replaceChildren();f.append(el('p',r.route+' · '+r.device));if(!r.findings.length)f.append(el('p','No issues detected by these checks. Visual review still required.'));for(const x of r.findings){const p=el('p',x.severity.toUpperCase()+' · '+x.code+' · '+x.detail);p.className=x.severity;f.append(p);}}
function update(){const h=$('history');h.replaceChildren();for(const r of results){const b=el('button',r.device+' / '+r.route.split('/').filter(Boolean).slice(2).join('/')+' · '+r.findings.length+' findings');b.onclick=()=>show(r);h.append(b);}$('export').disabled=!results.length;}
async function audit(route,d){frame.style.width=d.width+'px';frame.style.height=d.height+'px';
 await new Promise((ok,fail)=>{const t=setTimeout(()=>{frame.onload=null;fail(Error('Page load timed out'));},20000);frame.onload=()=>{clearTimeout(t);frame.onload=null;ok();};frame.src=route;});
 const doc=frame.contentDocument;if(!doc||frame.contentWindow.location.origin!==location.origin||!doc.querySelector('.restaurant'))throw Error('Expected reference page not loaded');
 for(const i of doc.images)i.loading='eager';
 await Promise.race([Promise.allSettled([...doc.images].map(i=>i.decode())),new Promise(r=>setTimeout(r,8000))]);
 await Promise.race([doc.fonts.ready,new Promise(r=>setTimeout(r,3000))]);
 // Explicit document/window injection avoids executing scripts inside sandboxed frames.
 return {route,device:d.name,...inspectDocument(doc,frame.contentWindow)};
}
async function run(all){if(busy)return;busy=true;stop=false;results=[];update();$('run').disabled=$('all').disabled=true;$('stop').disabled=false;const list=all?viewports.flatMap(d=>routes.map(route=>[route,d])):[[$('page').value,viewports.find(d=>d.name===$('device').value)]];
 try{for(const [i,[route,d]] of list.entries()){if(stop)break;$('status').textContent='Checking '+(i+1)+' of '+list.length+' — '+d.name;let r;try{r=await audit(route,d);}catch(e){r={route,device:d.name,findings:[{severity:'error',code:'load-failed',detail:e.message}]};}results.push(r);show(r);update();} $('status').textContent=(stop?'Stopped. ':'Complete. ')+results.length+' viewport checks; '+results.flatMap(r=>r.findings).filter(x=>x.severity==='error').length+' errors; '+results.flatMap(r=>r.findings).filter(x=>x.severity==='warning').length+' warnings.';}finally{busy=false;$('run').disabled=$('all').disabled=false;$('stop').disabled=true;}}
$('run').onclick=()=>run(false);$('all').onclick=()=>run(true);$('stop').onclick=()=>stop=true;$('export').onclick=()=>{const u=URL.createObjectURL(new Blob([JSON.stringify({version:1,generatedAt:new Date().toISOString(),results},null,2)],{type:'application/json'})),a=el('a');a.href=u;a.download='webflix-browser-audit.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);};