import {validateDNA} from './schema.mjs';import {media} from './media.mjs';
export const escapeHTML=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const e=escapeHTML;
const lines=s=>e(s).replace(/\n/g,'<br>');
const label=s=>s.eyebrow?'<p class="kicker">'+e(s.eyebrow)+'</p>':'';
const copy=s=>s.body?'<p class="copy">'+e(s.body)+'</p>':'';
const heading=(s,tag='h2')=>'<'+tag+'>'+lines(s.heading)+'</'+tag+'>';
const cta=s=>s.cta&&s.target?'<a class="cta" href="#'+e(s.target)+'">'+e(s.cta)+' <span aria-hidden="true">↗</span></a>':'';
function image(id,cls='',eager=false,registry=media){const m=registry[id];if(!m)throw Error('Unregistered photo: '+id);return '<figure class="photo '+cls+'"><img src="'+e(m.url)+'" alt="'+e(m.alt)+'" loading="'+(eager?'eager':'lazy')+'" decoding="async" referrerpolicy="no-referrer"></figure>';}
const images=(s,registry)=>s.media.map(id=>image(id,'',false,registry)).join('');
function menu(p,s,registry){
 const categories=[...new Set(p.menu.filter(x=>x.available).map(x=>x.category))];
 const fmt=new Intl.NumberFormat('en-US',{style:'currency',currency:p.currency});
 const groups=categories.map((category,i)=>'<div class="menu-group"><p class="group-index">0'+(i+1)+' / '+e(category)+'</p>'+p.menu.filter(x=>x.category===category&&x.available).map(x=>'<article class="menu-item"><div><h3>'+e(x.name)+'</h3><p>'+e(x.description)+'</p></div><span class="price">'+e(fmt.format(x.priceMinor/100))+'</span></article>').join('')+'</div>').join('');
 return '<div class="menu-heading">'+label(s)+heading(s)+copy(s)+'</div><div class="menu-body">'+(s.media.length?'<div class="menu-photo">'+images(s,registry)+'</div>':'')+'<div class="menu-groups">'+groups+'</div></div>';
}
function content(d,p,s,options={}){const registry=options.registry||media;
 const text='<div class="text-block">'+label(s)+heading(s)+copy(s)+cta(s)+'</div>';
 if(s.family==='hero')return '<div class="hero-media">'+s.media.map(id=>image(id,'',true,registry)).join('')+'</div><div class="hero-content">'+label(s)+heading(s,'h1')+copy(s)+cta(s)+'</div>'+(s.variant==='poster'?'<span class="stamp" aria-hidden="true">✳<small>'+e(s.eyebrow.split('•')[0].slice(0,30)||d.brand.name.slice(0,24))+'</small></span>':'');
 if(s.family==='statement')return label(s)+heading(s)+copy(s);
 if(s.family==='menu')return menu(p,s,registry);
 if(s.family==='story'||s.family==='gallery')return '<div class="visuals">'+images(s,registry)+'</div>'+text;
 if(s.family==='visit')return text+'<div class="visit-card">'+p.locations.map(l=>'<p class="visit-name">'+e(l.name)+'</p>'+(l.address?'<p>'+e(l.address)+'</p>':'')+'<p>'+e(l.hours)+'</p>').join('')+'<p class="demo-note">'+(p.publicRelease?(p.demo?'Fictional restaurant concept · no bookings':''):p.privateDraft?'Private restaurant preview · no bookings':'Fictional restaurant concept · no bookings')+'</p></div>'+(s.media.length?'<div class="visit-photo">'+images(s,registry)+'</div>':'');
 return '<div>'+heading(s)+copy(s)+'</div><div class="footer-links">'+d.sections.filter(x=>['menu','story','visit'].includes(x.family)).map(x=>'<a href="#'+e(x.id)+'">'+e(x.family==='visit'?'Visit':x.family==='menu'?'Menu':'Our story')+'</a>').join('')+'</div><div class="credits">'+(p.publicRelease?(p.demo?'Concept website by Webflix · Fictional brand':'Website by Webflix'):p.privateDraft?'Private draft by Webflix':'Concept website by Webflix · Fictional brand')+'<br>'+[...new Set(d.sections.flatMap(x=>x.media))].filter(id=>Object.hasOwn(media,id)).map(id=>'<a href="'+e(media[id].source)+'" target="_blank" rel="noopener noreferrer">'+e(media[id].credit)+'</a>').join(' · ')+'</div>';
}
export function renderPage(raw,p,options={}){const d=validateDNA(raw);if(!p||!Array.isArray(p.menu)||!Array.isArray(p.locations))throw Error('Invalid restaurant content');for(const s of d.sections)for(const id of s.media)if(!Object.hasOwn(options.registry||media,id))throw Error('Unregistered media');const t=d.tokens;
 const nav=options.links?options.links.map(l=>'<a href="'+e(l.href)+'"'+(l.active?' aria-current="page"':'')+'>'+e(l.label)+'</a>').join(''):d.sections.filter(s=>['menu','story','visit'].includes(s.family)).map(s=>'<a href="#'+e(s.id)+'">'+e(s.family==='visit'?'Visit':s.family==='menu'?'Menu':'Our story')+'</a>').join('');
 const visit=d.sections.find(s=>s.family==='visit');
 const navHtml='<header class="nav nav-'+d.navigation.mode+'"><a class="wordmark" href="'+e(options.homeHref||'#'+d.sections[0].id)+'">'+(options.logo?'<img class="brand-logo" src="'+e(options.logo.url)+'" alt="'+e(options.logo.alt)+'">':e(d.navigation.label))+'</a><nav aria-label="Site navigation">'+nav+'</nav>'+(visit?'<a class="nav-cta" href="#'+e(visit.id)+'">'+e(d.navigation.cta)+' ↗</a>':'')+'</header>';
 const css=['--bg:'+t.background,'--ink:'+t.ink,'--accent:'+t.accent,'--accent-ink:'+t.accentInk,'--muted:'+t.muted,'--radius:'+t.radius+'px'].join(';');
 return '<div class="restaurant font-'+t.font+' density-'+t.density+'" style="'+css+'">'+navHtml+'<main>'+d.sections.map(s=>'<section id="'+e(s.id)+'" class="block family-'+s.family+' variant-'+s.variant+' surface-'+s.surface+' align-'+s.align+(options.canvasHTML?.[s.id]?' custom-canvas':'')+(options.sectionClasses?.[s.id]?' '+e(options.sectionClasses[s.id]):'')+'">'+(options.canvasHTML?.[s.id]||content(d,p,s,options))+'</section>').join('')+'</main></div>';
}
export function pageDocument(d,p){return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>'+e(d.brand.name)+' — Concept by Webflix</title><link rel="stylesheet" href="/premium/site.css"></head><body>'+renderPage(d,p)+'</body></html>';}
