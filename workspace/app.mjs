import {mountProfileImport} from '../showcase/import.mjs';
import {createClient} from './client.mjs';import config from './config.mjs';import {renderManagement} from './management.mjs';
const $=id=>document.getElementById(id);let client,user=null,orgs=[],roles=[],selected=null,busy=false;
function msg(t,error=false){$('message').textContent=t;$('message').className=error?'error':''}
function row(parent,t,s){const n=document.createElement('div'),a=document.createElement('strong'),b=document.createElement('span');n.className='data-row';a.textContent=t;b.textContent=s;n.append(a,b);$(parent).append(n);}
function clear(){$('management').replaceChildren();selected=null;for(const id of ['locations','products','modules'])$(id).replaceChildren();$('selected').textContent='Select a business';$('meta').textContent='';$('publication').textContent='';$('loc-count').textContent='—';$('prod-count').textContent='—';}
function signedOut(){user=null;orgs=[];roles=[];clear();$('businesses').replaceChildren();$('account').textContent='Not signed in';$('org-count').textContent='0';$('auth').hidden=false;$('dashboard').hidden=true;$('logout').hidden=true;$('refresh').hidden=true;}
async function run(fn){if(busy||!client)return;busy=true;const buttons=[...document.querySelectorAll('button')];buttons.forEach(b=>b.disabled=true);try{await fn()}catch(e){if(user&&!client.signedIn())signedOut();msg(e.message,true)}finally{busy=false;buttons.forEach(b=>b.disabled=false)}}
async function select(id){const o=orgs.find(x=>x.id===id);if(!o)return;clear();selected=id;$('selected').textContent=o.name;$('meta').textContent=(roles.find(x=>x.org_id===id)?.role||'member')+' · '+o.status+' · '+o.slug;
 const [loc,prod,mod,pub]=await Promise.all([client.locations(id),client.products(id),client.modules(id),client.publication(id)]);$('loc-count').textContent=loc.length;$('prod-count').textContent=prod.length;
 for(const x of loc)row('locations',x.name,x.timezone+(x.is_public?' · public':' · draft'));if(!loc.length)row('locations','No accessible locations','');
 const fmt=new Intl.NumberFormat('en',{style:'currency',currency:['USD','MXN','CAD','EUR'].includes(o.settings?.currency)?o.settings.currency:'USD'});
 for(const x of prod)row('products',x.name,fmt.format(Number(x.base_price_minor)/100)+(x.available?' · available':' · unavailable'));if(!prod.length)row('products','No accessible products','');
 for(const x of mod)row('modules',x.module,x.enabled?'Enabled':'Disabled');if(!mod.length)row('modules','No accessible entitlements','');
 $('publication').textContent=pub.length?'Published version '+pub[0].version:'No published version';
 const role=roles.find(x=>x.org_id===id)?.role;
 if(['owner','admin'].includes(role)&&['draft','active'].includes(o.status)){
 const [hours,menus,categories,entries,draft,versions,domainRequests]=await Promise.all([client.hours(id),client.menus(id),client.categories(id),client.entries(id),client.draft(id),client.versions(id),client.domainRequests(id)]);
 renderManagement($('management'),{client,org:o,role,locations:loc,products:prod,run,refresh:async id=>{await refresh(id);msg('Saved to Supabase.');},extras:{hours,menus,categories,entries,draft,versions,pub,domainRequests}});
 }
}
async function refresh(preferred){[orgs,roles]=await Promise.all([client.organizations(),client.memberships()]);$('org-count').textContent=orgs.length;$('businesses').replaceChildren();clear();for(const o of orgs){const b=document.createElement('button');b.className='secondary';b.textContent=o.name;b.onclick=()=>run(()=>select(o.id));$('businesses').append(b);}if(orgs.length)await select(orgs.some(x=>x.id===preferred)?preferred:orgs[0].id);}
function credentials(){const f=$('auth-form');return f.reportValidity()?{email:f.elements.email.value.trim(),password:f.elements.password.value}:null;}
if(location.hash||location.search){history.replaceState(null,'',location.pathname);msg('If you confirmed your email, sign in below.');}
try{client=createClient(config);}catch{msg('Backend not configured for this build.',true);for(const b of $('auth-form').querySelectorAll('button'))b.disabled=true;}
$('auth-form').onsubmit=e=>{e.preventDefault();run(async()=>{const c=credentials();if(!c)return;try{user=await client.login(c.email,c.password);$('account').textContent=user.email||'Signed in';$('auth').hidden=true;$('dashboard').hidden=false;$('logout').hidden=false;$('refresh').hidden=false;await refresh();msg('Signed in to Supabase.');}finally{$('auth-form').elements.password.value='';}})};
$('register').onclick=()=>run(async()=>{const c=credentials();if(!c)return;try{if(c.password.length<12)throw Error('Use at least 12 characters.');const r=await client.register(c.email,c.password);msg(r.confirmationRequired?'Account request accepted. Check your email and return here.':'Account created. Sign in to continue.');}finally{$('auth-form').elements.password.value='';}});
$('logout').onclick=()=>run(async()=>{try{await client.logout();msg('Signed out.');}finally{signedOut();}});
$('refresh').onclick=()=>run(()=>refresh(selected));
$('onboard').onsubmit=e=>{e.preventDefault();const f=e.currentTarget;run(async()=>{const i=Object.fromEntries(new FormData(f));for(const k of Object.keys(i))i[k]=i[k].trim();const id=await client.createRestaurant(i);f.reset();await refresh(id);msg('Restaurant created in Supabase.');});};

mountProfileImport($('profile-import'),{submit:async profile=>run(async()=>{const id=await client.importProfile(profile);await refresh(id);msg('Profile imported as a private draft.');})});
