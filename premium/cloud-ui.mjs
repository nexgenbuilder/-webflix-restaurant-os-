import {createClient} from '../workspace/client.mjs';import config from '../workspace/config.mjs';import {saveRevision,loadRevision,tenantPreview} from './cloud.mjs';import {verifyDecoded} from './asset-browser.mjs';
const el=(tag,t)=>{const n=document.createElement(tag);if(t!==undefined)n.textContent=t;return n;};
export function mountCloud(root,{getBundle,onAttach,onLoad,onDetach}){
 let client;try{client=createClient(config);}catch{root.textContent='Cloud backend is not configured in this build.';return;}
 let orgs=[],org=null,rows=[],base=null,busy=false;
 const message=el('p','Sign in with your existing restaurant workspace account.');message.setAttribute('role','status');
 const form=el('form'),email=el('input'),password=el('input'),login=el('button','Sign in'),logout=el('button','Sign out and clear cloud draft'),select=el('select'),list=el('div'),controls=el('div');
 email.type='email';email.placeholder='Email';email.autocomplete='email';email.required=true;password.type='password';password.placeholder='Password';password.autocomplete='current-password';password.required=true;login.type='submit';logout.type='button';form.append(email,password,login);
 root.append(message,form,logout,select,controls,list);logout.hidden=true;select.hidden=true;
 const status=t=>message.textContent=t;
 const btn=(parent,label,fn,disabled=false)=>{const b=el('button',label);b.type='button';b.disabled=disabled||busy;b.onclick=()=>run(fn);parent.append(b);};
 function latest(){return Math.max(0,...rows.filter(r=>r.state==='ready').map(r=>r.version));}
 async function refresh(){rows=org?await client.cloudRevisions(org.id):[];}
 async function run(fn){if(busy)return;busy=true;root.setAttribute('aria-busy','true');render();try{await fn();}catch(e){status(e.message);}finally{busy=false;root.removeAttribute('aria-busy');render();}}
 async function attach(selected){const profile=await tenantPreview(client,selected);onAttach(selected,profile);org=selected;await refresh();base=null;status('Selected '+org.name+'. Load a saved revision or explicitly start a private draft.');}
 async function open(row){if(!confirm('Replace local draft with '+org.name+' revision '+row.version+'? Export local work first.'))return;const b=await loadRevision(client,org,row);await verifyDecoded(b.assets);if(row.state==='pending'){const result=await client.commitCloud(org.id,row.id);if(result.state!=='ready')throw Error('Recovery not confirmed');await refresh();}await onLoad(b);base=latest();status('Loaded revision '+row.version+' for '+org.name+'. Save creates a new private revision.');}
 function render(){const signed=client.signedIn();form.hidden=signed;logout.hidden=!signed;select.hidden=!signed;login.disabled=busy;logout.disabled=busy;select.disabled=busy;controls.replaceChildren();list.replaceChildren();
 if(!signed)return;if(!org){list.append(el('p',orgs.length?'Select a restaurant.':'No editable restaurants. Create a test restaurant in the workspace.'));return;}
 const current=latest(),pending=rows.find(r=>r.state==='pending');list.append(el('p','Private draft · '+org.name+' · '+rows.length+' / 5 revision slots'));
 btn(controls,'Refresh history',async()=>{await refresh();status('History refreshed; reload latest if another editor saved.');});
 if(!current&&!pending&&base===null)btn(controls,'Start from current local design',async()=>{if(!confirm('Use current local artwork and copy as a private starting design for '+org.name+'? Review all copy and assets.'))return;const b=getBundle();b.project.slug=org.slug;b.project.brand.name=org.name;b.project.navigation.label=org.name;await onLoad(b);base=0;status('Draft linked to '+org.name+'. Review all sample content before saving.');});
 btn(controls,pending?'Retry same pending upload':'Save new private revision',async()=>{if(!confirm('Save an immutable private design revision for '+org.name+'? This does not publish.'))return;const result=await saveRevision(client,org,base,getBundle());await refresh();base=result.version;status('Saved private revision '+result.version+' for '+org.name+'.');},base===null||base!==current||current>=5);
 for(const row of rows){const card=el('div');card.className='cloud-revision';card.append(el('strong','Revision '+row.version+' · '+row.state),el('small',(row.bytes/1000000).toFixed(2)+' MB · '+new Date(row.created_at).toLocaleString()));btn(card,row.state==='pending'?'Recover uploaded revision':'Load revision',()=>open(row));list.append(card);}
 if(pending)list.append(el('p','An unfinished upload reserves its slot. Retry with the unchanged bundle or recover the uploaded object. An unrecoverable reservation needs operator cleanup.'));
 }
 form.onsubmit=e=>{e.preventDefault();run(async()=>{try{await client.login(email.value.trim(),password.value);const [all,roles]=await Promise.all([client.organizations(),client.memberships()]);orgs=all.filter(x=>['active','draft'].includes(x.status)&&roles.some(r=>r.org_id===x.id&&['owner','admin'].includes(r.role)));select.replaceChildren();const o=el('option','Select a restaurant');o.value='';select.append(o);for(const x of orgs){const o=el('option',x.name+' / '+x.slug);o.value=x.id;select.append(o);}status('Signed in. Choose an editable restaurant.');}finally{password.value='';}});};
 select.onchange=()=>run(async()=>{const next=orgs.find(x=>x.id===select.value);if(!next){select.value=org?.id||'';return;}if(org&&!confirm('Switch restaurant? Unsaved changes will be cleared. Export first.')){select.value=org.id;return;}if(org){onDetach();org=null;rows=[];base=null;}try{await attach(next);}catch(e){select.value='';org=null;rows=[];base=null;onDetach();throw e;}});
 logout.onclick=()=>run(async()=>{if(!confirm('Sign out and clear the private preview? Export unsaved work first.'))return;try{await client.logout();}finally{org=null;rows=[];base=null;orgs=[];onDetach();status('Signed out. Private draft cleared from the active composer.');}});
 render();
}
