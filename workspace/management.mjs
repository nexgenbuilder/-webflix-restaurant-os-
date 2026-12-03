import {mountDesigner} from '../design/editor.mjs';import {defaultDesign} from '../design/schema.mjs';
// Only public business data is edited here. All write targets are tenant-scoped.
const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
const field=(name,label,type='text',value='',opts={})=>({name,label,type,value,...opts});
export function parsePrice(raw){if(typeof raw!=='string'||!/^\d{1,7}(?:\.\d{1,2})?$/.test(raw.trim()))throw Error('Enter a nonnegative amount with at most two decimal places.');const [a,b='']=raw.trim().split('.');const cents=Number(a)*100+Number(b.padEnd(2,'0'));if(cents>999999999)throw Error('Price exceeds supported range.');return cents;}
export function renderManagement(root,{client,org,role,locations,products,run,refresh,extras}){
 root.replaceChildren();if(!['owner','admin'].includes(role)||!['active','draft'].includes(org.status))return;
 const id=org.id,{hours,menus,categories,entries,draft,versions,pub}=extras;
 const currentTheme=draft[0]?.configuration?.theme||'cantina';
 const weekdays=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
 const select=(n,l,v,options)=>field(n,l,'select',v,{options});
 const check=(n,l,v)=>field(n,l,'checkbox',v);
 function panel(title,desc){const p=node('section',undefined,'panel manage-panel');p.append(node('h2',title),node('p',desc,'footnote'));root.append(p);return p;}
 function form(parent,title,fields,action,button='Save'){
  const d=node('details',undefined,'edit-card');d.append(node('summary',title));const f=node('form');
  for(const spec of fields){
   const l=node('label',spec.label),i=node(spec.type==='select'?'select':spec.type==='textarea'?'textarea':'input');i.name=spec.name;
   if(spec.type==='select'){for(const [v,t] of spec.options){const o=node('option',t);o.value=v;i.append(o);}i.value=spec.value;}
   else if(spec.type==='checkbox'){i.type='checkbox';i.checked=!!spec.value;}
   else {if(spec.type!=='textarea')i.type=spec.type;i.value=spec.value??'';if(spec.max)i.maxLength=spec.max;if(spec.pattern)i.pattern=spec.pattern;}
   if(spec.type!=='checkbox')i.required=spec.required!==false;l.append(i);f.append(l);
  }
  const b=node('button',button);b.type='submit';f.append(b);d.append(f);parent.append(d);
  f.onsubmit=e=>{e.preventDefault();const data={};for(const spec of fields){const i=f.elements[spec.name];data[spec.name]=spec.type==='checkbox'?i.checked:i.value.trim();}run(async()=>{await action(data);await refresh(id);});};
 }
 const t=(n,l,v,max=120,required=true)=>field(n,l,'text',v,{max,required});
 const info=panel('Business identity','Changes update private organization records, not the public website.');
 form(info,'Edit name and cuisines',[t('name','Business name',org.name,100),t('cuisines','Cuisines (comma separated)',(org.cuisines||[]).join(', '),500)],i=>client.updateBusiness(id,{name:i.name,cuisines:i.cuisines.split(',').map(x=>x.trim()).filter(Boolean)}));
 const loc=panel('Locations and opening hours','Public visibility is a draft setting until the website is published.');
 const locationFields=(x,create)=>[...(create?[field('slug','Location slug','text','',{max:60,pattern:'[a-z0-9]+(-[a-z0-9]+)*'})]:[]),t('name','Location name',x.name),t('timezone','IANA time zone',x.timezone||org.settings?.timezone||'America/Chicago',100),t('address','Address line',x.address?.line1||'',300,false),check('is_public','Include in future public snapshot',x.is_public)];
 form(loc,'Add location',locationFields({},true),i=>client.addLocation(id,i),'Add location');
 for(const x of locations){
  form(loc,'Edit '+x.name,locationFields(x,false),i=>client.updateLocation(id,x.id,i));
  const box=node('div',undefined,'hours-block');box.append(node('strong',x.name+' hours'));if(x.settings?.importedHoursNote)box.append(node('p','Imported hours note: '+x.settings.importedHoursNote+' — confirm and create intervals below.','footnote'));loc.append(box);
  for(const h of hours.filter(h=>h.location_id===x.id)){const line=node('div',undefined,'hours-row');line.append(node('span',weekdays[h.weekday]+' · '+h.opens.slice(0,5)+'–'+h.closes.slice(0,5)+(h.closes_next_day?' (+1 day)':'')));const remove=node('button','Remove','secondary');remove.type='button';remove.onclick=()=>{if(confirm('Remove this opening-hours interval?'))run(async()=>{await client.removeHours(id,h);await refresh(id);});};line.append(remove);box.append(line);}
  form(box,'Add opening interval',[select('weekday','Day','1',weekdays.map((v,k)=>[String(k),v])),field('opens','Opens','time','09:00'),field('closes','Closes','time','17:00'),check('closes_next_day','Closes next day',false)],i=>{if(!i.closes_next_day&&i.closes<=i.opens)throw Error('Closing must be after opening or marked next day.');return client.addHours(id,{...i,weekday:Number(i.weekday),location_id:x.id});},'Add interval');
 }
 const menu=panel('Menus and categories','Create menus and reusable products. Menu visibility controls the next publication only.');
 form(menu,'Create menu',[t('name','Menu name','',100)],i=>client.addMenu(id,i.name),'Create menu');
 const productFields=x=>[t('name','Product name',x.name||''),field('description','Description','textarea',x.description||'',{max:500,required:false}),t('price','Price ('+(org.settings?.currency||'USD')+')',x.base_price_minor===undefined?'0.00':(Number(x.base_price_minor)/100).toFixed(2),12),check('available','Available',x.available!==false)];
 for(const m of menus){
  const box=node('section',undefined,'menu-block');box.append(node('h3',m.name));menu.append(box);
  form(box,'Edit menu',[t('name','Menu name',m.name,100),check('is_public','Include in future public snapshot',m.is_public)],i=>client.updateMenu(id,m.id,i));
  form(box,'Add category',[t('name','Category name','',100)],i=>client.addCategory(id,{menu_id:m.id,name:i.name}),'Add category');
  for(const c of categories.filter(c=>c.menu_id===m.id)){
   const items=entries.filter(e=>e.menu_id===m.id&&e.category_id===c.id).map(e=>products.find(p=>p.id===e.product_id)?.name).filter(Boolean);
   box.append(node('p',c.name+' · '+(items.join(', ')||'No products'),'category-label'));
   form(box,'Add product to '+c.name,productFields({}),i=>client.addProduct(id,{...i,menu_id:m.id,category_id:c.id,price:parsePrice(i.price)}),'Add product');
  }
 }
 const catalog=panel('Product catalog','Edit prices, descriptions and availability across all menu placements. Deletion is disabled.');
 for(const p of products)form(catalog,p.name+' · '+(Number(p.base_price_minor)/100).toFixed(2),productFields(p),i=>client.updateProduct(id,p.id,{...i,price:parsePrice(i.price)}));
 if(!products.length)catalog.append(node('p','Add a product inside a menu category to begin.'));
 if(draft.length){const d=panel('Universal Design Studio','Edit layout, section order and copy. Save changes before publishing.');d.classList.add('designer-panel');const mount=node('div');d.append(mount);const cfg=draft[0].configuration;const restaurant={name:org.name,theme:cfg.theme||'cantina',cuisines:org.cuisines||[],tagline:cfg.tagline||'',description:cfg.description||'',currency:org.settings?.currency||'USD',menu:entries.map(e=>{const p=products.find(x=>x.id===e.product_id),m=menus.find(x=>x.id===e.menu_id),c=categories.find(x=>x.id===e.category_id);return p?.available&&m?.is_public&&c?{menu:m.name,category:c.name,name:p.name,description:p.description,priceMinor:Number(p.base_price_minor)}:null;}).filter(Boolean),locations:locations.filter(l=>l.is_public).map(l=>({name:l.name,address:l.address?.line1||'',timezone:l.timezone,hours:hours.filter(h=>h.location_id===l.id).map(h=>({weekday:h.weekday,opens:h.opens.slice(0,5),closes:h.closes.slice(0,5),nextDay:h.closes_next_day}))}))};let expected=draft[0].updated_at;mountDesigner(mount,{initial:cfg.design||defaultDesign(cfg.theme),restaurant,onSave:async design=>{expected=await client.saveDesign(id,design,expected);}});}
 const domains=panel('Domain requests','Request a domain you control. A Webflix operator must verify ownership, provider configuration and launch approval before a mapping can become active.');
 form(domains,'Request custom domain',[t('hostname','Hostname (without https or paths)','',253)],i=>client.requestDomain(id,i.hostname),'Submit request');
 for(const r of extras.domainRequests||[]){const line=node('div',undefined,'hours-row');line.append(node('span',r.hostname+' · '+r.status));if(r.status==='pending'){const b=node('button','Withdraw','secondary');b.type='button';b.onclick=()=>run(async()=>{if(!confirm('Withdraw this domain request?'))return;await client.closeDomainRequest(id,r.hostname,'withdrawn');await refresh(id);});line.append(b);}domains.append(line);}
 if(!(extras.domainRequests||[]).length)domains.append(node('p','No domain requests.'));
 const website=panel('Website publishing','Publish only fictional development content. Drafts do not change the public snapshot until you publish.');
 const config=draft[0]?.configuration||{};
 website.append(node('p',pub.length?'Published version '+pub[0].version:'Not published'),node('p',locations.filter(x=>x.is_public).length+' public locations · '+menus.filter(x=>x.is_public).length+' public menus','footnote'));
 const actions=node('div',undefined,'actions');website.append(actions);
 function action(parent,label,fn){const b=node('button',label,'secondary');b.type='button';b.onclick=()=>run(async()=>{await fn();await refresh(id);});parent.append(b);}
 action(actions,pub.length?'Publish new version':'Publish website',async()=>{if(!confirm('Publish this restaurant’s public business fields, selected locations and menus to the development storefront?'))return;await client.publish(id);});
 if(pub.length){action(actions,'Unpublish',async()=>{if(!confirm('Withdraw the current public storefront?'))return;await client.unpublish(id);});const link=node('a','Open published website ↗','back');link.href='/site/?slug='+encodeURIComponent(org.slug);link.target='_blank';link.rel='noopener noreferrer';website.append(link);}
 website.append(node('h3','Publication history'));
 if(!versions.length)website.append(node('p','No publication history.'));
 for(const v of versions){const line=node('div',undefined,'hours-row');line.append(node('span','Version '+v.version+' · '+new Date(v.created_at).toLocaleString()));action(line,'Restore',async()=>{if(!confirm('Restore version '+v.version+' as a new published version? Your current draft will remain unchanged.'))return;await client.restore(id,Number(v.version));});website.append(line);}
}
