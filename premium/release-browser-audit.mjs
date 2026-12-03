import {inspectDocument,viewports} from './browser-audit.mjs';
export function auditCoverage(results,pages){
 const expected=new Set(pages.flatMap(p=>viewports.map(v=>p.slug+'/'+v.name)));
 const seen=new Set();let errors=0,warnings=0,valid=true;
 for(const r of results){const key=r.page+'/'+r.device;if(!expected.has(key)||seen.has(key)||!Array.isArray(r.findings)){valid=false;continue;}seen.add(key);errors+=r.findings.filter(x=>x.severity==='error').length;warnings+=r.findings.filter(x=>x.severity==='warning').length;if(r.truncated||r.findings.some(x=>x.code==='load-failed'))valid=false;}
 return {expected:expected.size,completed:seen.size,errors,warnings,complete:valid&&seen.size===expected.size,eligible:valid&&seen.size===expected.size&&errors===0};
}
// The isolated iframe can be inspected by its parent, but never executes scripts.
export async function auditFrame(frame,html,device){
 frame.style.width=device.width+'px';frame.style.height=device.height+'px';
 await new Promise((ok,fail)=>{const timer=setTimeout(()=>{frame.onload=null;fail(Error('Preview load timeout'));},20000);frame.onload=()=>{clearTimeout(timer);frame.onload=null;ok();};frame.srcdoc=html;});
 const doc=frame.contentDocument;if(!doc||!doc.querySelector('.restaurant'))throw Error('Expected restaurant preview missing');
 for(const i of doc.images)i.loading='eager';
 await Promise.race([Promise.allSettled([...doc.images].map(i=>i.decode())),new Promise(r=>setTimeout(r,8000))]);
 await Promise.race([doc.fonts.ready,new Promise(r=>setTimeout(r,3000))]);
 return inspectDocument(doc,frame.contentWindow);
}
