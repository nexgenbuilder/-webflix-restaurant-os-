import {auditCoverage,auditFrame} from './release-browser-audit.mjs';
import {viewports} from './browser-audit.mjs';
import {compileRelease,publicProfile} from './publication.mjs';
import {renderProjectPage} from './project-render.mjs';
import {assetRegistry} from './assets.mjs';
import {fingerprint,validateIndex,assess,merge} from './portfolio.mjs';
import {projects} from './projects.mjs';
const $=id=>document.getElementById(id);
const el=(tag,t)=>{const n=document.createElement(tag);if(t!==undefined)n.textContent=t;return n;};
let packet=null,compiled=null,index={version:1,sites:[]},comparison=null,busy=false,auditResults=[],auditBusy=false,stopAudit=false;
const checks=['Brand and copy accurately represent this restaurant','All photos, video and fonts are approved for use','Desktop, tablet and phone views checked','Navigation, menu, prices, hours and locations checked','Contrast, readability, keyboard access and media accessibility checked','Portfolio similarities reviewed and visual identity is distinct'];
function status(t){$('status').textContent=t;}
function download(data,name){const u=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=el('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}
async function read(file,limit){if(!file||file.size>limit)throw Error('File missing or too large');return JSON.parse(await file.text());}
async function run(fn){if(busy||auditBusy)return;busy=true;try{await fn();}catch(e){status(e.message);}finally{busy=false;update();}}
function clearChecks(){for(const x of $('checks').querySelectorAll('input'))x.checked=false;$('decision').value='';}
function update(){const ready=!!compiled&&!!comparison;const coverage=compiled?auditCoverage(auditResults,compiled.payload.project.pages):null;$('audit-release').disabled=!compiled||auditBusy||busy;$('stop-audit').disabled=!auditBusy;$('packet').disabled=auditBusy;$('page').disabled=auditBusy;for(const b of document.querySelectorAll('[data-width]'))b.disabled=auditBusy;$('export-review').disabled=!ready||auditBusy||!coverage?.eligible||!Array.from($('checks').querySelectorAll('input')).every(x=>x.checked)||!$('decision').value.trim()||comparison.duplicateHomes>0;$('export-fingerprint').disabled=!compiled;$('add-reference').disabled=!compiled;$('count').textContent=index.sites.length+' indexed designs (manual inventory; completeness not verified)';}
function preview(){if(!compiled)return;const b=compiled.payload,registry=assetRegistry(b.assets);$('preview').srcdoc=renderProjectPage(b.project,$('page').value,publicProfile(packet.manifest.catalog.snapshot),{preview:true,registry,logo:b.logo?registry[b.logo]:null});}
async function compare(){comparison=null;clearChecks();const root=$('matches');root.replaceChildren();if(!compiled)return;comparison=assess(await fingerprint(compiled.payload),index);root.append(el('p','Compared with '+comparison.compared+' other sites. '+comparison.duplicateHomes+' identical homepage structures; '+comparison.highSimilarity+' high-similarity sites.'));for(const m of comparison.matches.slice(0,20)){const card=el('div');card.className='match';card.append(el('strong',m.slug+' · '+m.risk),el('p','Home '+Math.round(m.homepage*100)+'% · average '+Math.round(m.average*100)+'% · closest page '+Math.round(m.max*100)+'%'));for(const x of m.pageMatches)card.append(el('small',x.page+' → '+x.existingPage+' · '+Math.round(x.score*100)+'%'));root.append(card);}if(!comparison.compared)root.append(el('p','No other sites indexed. Import the approved portfolio before relying on this result.'));}
for(const label of checks){const l=el('label',label),c=el('input');c.type='checkbox';c.onchange=update;l.prepend(c);$('checks').append(l);}
$('decision').oninput=update;
$('packet').onchange=()=>run(async()=>{compiled=null;packet=null;comparison=null;auditResults=[];$('audit-results').replaceChildren();$('audit-status').textContent='Run the candidate viewport audit before reviewer handoff.';clearChecks();$('preview').srcdoc='';$('findings').replaceChildren();$('matches').replaceChildren();try{const p=await read($('packet').files[0],15000000);if(typeof p.source!=='string')throw Error('Invalid source packet');const r=await compileRelease(new TextEncoder().encode(p.source),p.manifest);packet=p;compiled=r;$('page').replaceChildren();for(const x of r.payload.project.pages){const o=el('option',x.label);o.value=x.slug;$('page').append(o);}$('page').value='home';$('findings').append(el('strong',r.payload.project.brand.name),el('p',r.review.pages+' pages · '+r.review.sections+' sections · '+r.review.blockers+' blockers'));for(const x of r.review.issues) $('findings').append(el('p',x.code+' · '+x.where+' · '+x.message));preview();await compare();status('Compiled locally. Nothing published.');}finally{$('packet').value='';}});
$('index-file').onchange=()=>run(async()=>{try{index=validateIndex(await read($('index-file').files[0],12000000));await compare();status('Portfolio index loaded.');}finally{$('index-file').value='';}});
$('examples').onclick=()=>run(async()=>{for(const p of projects)index=merge(index,await fingerprint({version:1,project:p,assets:[],logo:null}));await compare();status('Added three fictional references. These are not approved client websites.');});
$('export-index').onclick=()=>download(validateIndex(index),'webflix-portfolio-index.json');
$('export-fingerprint').onclick=()=>run(async()=>download({version:1,sites:[await fingerprint(compiled.payload)]},compiled.payload.project.slug+'.fingerprint.json'));
$('add-reference').onclick=()=>run(async()=>{if(!confirm('Add this design to the manual comparison inventory? This does not certify approval or publication.'))return;index=merge(index,await fingerprint(compiled.payload));await compare();});
$('page').onchange=preview;
for(const b of document.querySelectorAll('[data-width]'))b.onclick=()=>{$('preview').style.width=b.dataset.width;};
$('export-review').onclick=()=>run(async()=>{if(!compiled||!comparison||!auditCoverage(auditResults,compiled.payload.project.pages).eligible||comparison.duplicateHomes||!Array.from($('checks').querySelectorAll('input')).every(x=>x.checked)||!$('decision').value.trim())throw Error('Review incomplete');if(!confirm('Export a private reviewer handoff? This is not publication approval in the database.'))return;download({version:1,compiled,comparison,browserAudit:{coverage:auditCoverage(auditResults,compiled.payload.project.pages),results:auditResults},attestation:{checks,notes:$('decision').value.slice(0,2000),reviewedAt:new Date().toISOString(),inventoryCount:index.sites.length}},compiled.payload.project.slug+'.reviewed-release.json');status('Reviewer handoff exported. Trusted operator must verify live request and approve separately.');});
$('stop-audit').onclick=()=>stopAudit=true;
$('audit-release').onclick=async()=>{
 if(!compiled||busy||auditBusy)return;auditBusy=true;stopAudit=false;auditResults=[];clearChecks();$('audit-results').replaceChildren();update();
 const b=compiled.payload,registry=assetRegistry(b.assets),profile=publicProfile(packet.manifest.catalog.snapshot),frame=$('preview');
 try{for(const page of b.project.pages){for(const d of viewports){if(stopAudit)break;$('page').value=page.slug;$('audit-status').textContent='Checking '+page.label+' / '+d.name+' ('+(auditResults.length+1)+' of '+b.project.pages.length*viewports.length+')';let result;
 try{const html=renderProjectPage(b.project,page.slug,profile,{preview:true,registry,logo:b.logo?registry[b.logo]:null});result=await auditFrame(frame,html,d);}
 catch(e){result={findings:[{severity:'error',code:'load-failed',detail:String(e.message).slice(0,200)}]};}
 const r={page:page.slug,device:d.name,...result};auditResults.push(r);const block=el('details');block.append(el('summary',page.label+' / '+d.name+' · '+r.findings.length+' findings'));for(const x of r.findings)block.append(el('p',x.severity+' · '+x.code+' · '+x.detail));$('audit-results').append(block);
 }if(stopAudit)break;}
 const c=auditCoverage(auditResults,b.project.pages);$('audit-status').textContent=(stopAudit?'Stopped. ':'')+c.completed+'/'+c.expected+' checks · '+c.errors+' errors · '+c.warnings+' warnings. '+(c.eligible?'Eligible for human review, not visually approved.':'Resolve errors and complete all checks before handoff.');
 }finally{auditBusy=false;update();}
};
update();
