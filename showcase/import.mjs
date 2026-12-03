import {validateProfile} from '../studio/profile.mjs';import {demoProfiles} from './fixtures.mjs';
const node=(tag,t)=>{const n=document.createElement(tag);if(t!==undefined)n.textContent=t;return n;};
export function mountProfileImport(root,{submit,platform=false}){
 let profile=null;const summary=node('p','Select a profile JSON file or fictional template.');const controls=node('div');controls.className='actions';const file=node('input');file.type='file';file.accept='.json,application/json';const slug=node('input');slug.placeholder='New restaurant slug';slug.maxLength=60;slug.required=true;const owner=node('input');owner.placeholder='Verified owner account UUID';owner.maxLength=36;const demo=node('input');demo.type='checkbox';demo.checked=true;const ownerLabel=node('label','Verified owner UUID');ownerLabel.append(owner);ownerLabel.hidden=true;demo.onchange=()=>{ownerLabel.hidden=demo.checked;};
 const button=node('button','Import as new draft');button.type='button';button.disabled=true;
 function load(raw){profile=validateProfile(raw);slug.value=profile.slug;summary.textContent=profile.name+' · '+profile.locations.length+' locations · '+profile.menu.length+' products · '+profile.currency;button.disabled=false;}
 for(const p of demoProfiles){const b=node('button',p.name);b.type='button';b.className='secondary';b.onclick=()=>{load(p);slug.value='demo-'+p.slug;};controls.append(b);}
 file.onchange=async()=>{try{if(!file.files[0])return;if(file.files[0].size>1000000)throw Error('Profile exceeds 1 MB');load(JSON.parse(await file.files[0].text()));}catch(e){profile=null;button.disabled=true;summary.textContent=e.message;}finally{file.value='';}};
 const label=node('label','New unique slug');label.append(slug);root.append(controls,file,summary,label);
 if(platform){const d=node('label',' Fictional demo (owned by you)');d.prepend(demo);root.append(d,ownerLabel);}
 root.append(node('p','Creates a new private draft; no website is published. Free-form hours are preserved as a note and require manual scheduling.'),button);
 button.onclick=async()=>{if(!profile)return;try{const p=validateProfile({...profile,slug:slug.value.trim()});if(!confirm('Create a new private draft for '+p.name+'?'))return;button.disabled=true;await submit(p,platform?demo.checked:false,owner.value.trim());}catch(e){summary.textContent=e.message;}finally{button.disabled=!profile;}};
}
