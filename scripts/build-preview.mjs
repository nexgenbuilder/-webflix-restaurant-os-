import {mkdir,writeFile,copyFile,rm,cp} from 'node:fs/promises';
import {artSamples} from '../premium/art-samples.mjs';
import {canvasSamples} from '../premium/canvas-samples.mjs';
import {projects} from '../premium/projects.mjs';
import {renderProjectPage,route} from '../premium/project-render.mjs';
import {designs} from '../premium/designs.mjs';
import {pageDocument} from '../premium/render.mjs';
import {demoProfiles} from '../showcase/fixtures.mjs';
import {openDb} from '../src/db.mjs';
import {createApp} from '../src/server.mjs';
const out=new URL('../dist/',import.meta.url);
await rm(out,{recursive:true,force:true});
await mkdir(out,{recursive:true});
const db=openDb(); const server=createApp(db);
await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
try {
 const base='http://127.0.0.1:'+server.address().port;
 for(const slug of ['maizybrasa','hierro','grano']){
  for(const suffix of ['', '/menu']){
   const path='s/'+slug+suffix;
   const r=await fetch(base+'/'+path);
   if(!r.ok)throw new Error('Preview render failed: '+path);
   const dir=new URL(path+'/',out);
   await mkdir(dir,{recursive:true});
   await writeFile(new URL('index.html',dir),await r.text());
  }
 }
 const html='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Webflix Restaurant OS | Development preview</title><script type="module" src="/site/root-host.mjs"></script><link rel="stylesheet" href="/style.css"></head><body><header class="bar"><a class="logo" href="/">WEBFLIX<span> / RESTAURANT OS</span></a><nav>DEVELOPMENT PREVIEW</nav></header><main class="workspace"><section class="intro"><p class="eyebrow">PRODUCT LAB / 01</p><h1>One engine.<br>Every restaurant.</h1><p>Explore three fictional restaurant brands rendered by the same engine. Read-only storefront preview. No live ordering. Development test accounts are available.</p><a class="cta" href="/studio/">Open business profile studio ↗</a> <a class="cta" href="/workspace/">Restaurant workspace ↗</a> <a class="cta" href="/platform/">Webflix Command Center ↗</a> <a class="cta" href="/design/">Design Studio ↗</a> <a class="cta" href="/showcase/">Expanded demo collection ↗</a> <a class="cta" href="/premium/">V2 design references ↗</a></section><div class="demo-grid">'+[['maizybrasa','cantina','Maíz &amp; Brasa','Mexican'],['hierro','steakhouse','Hierro Steakhouse','Steakhouse'],['grano','coffee','Grano Coffee Lab','Specialty coffee']].map(([slug,theme,name,type])=>'<a class="demo-card '+theme+'" href="/s/'+slug+'/"><span>'+type+'</span><h2>'+name+'</h2><strong>Explore storefront ↗</strong></a>').join('')+'</div></main></body></html>';
 await writeFile(new URL('index.html',out),html);
 await copyFile(new URL('../src/style.css',import.meta.url),new URL('style.css',out));
 await cp(new URL('../studio/',import.meta.url),new URL('studio/',out),{recursive:true});
 await cp(new URL('../workspace/',import.meta.url),new URL('workspace/',out),{recursive:true});
 await cp(new URL('../platform/',import.meta.url),new URL('platform/',out),{recursive:true});
 await cp(new URL('../site/',import.meta.url),new URL('site/',out),{recursive:true});
 await cp(new URL('../design/',import.meta.url),new URL('design/',out),{recursive:true});
 await cp(new URL('../showcase/',import.meta.url),new URL('showcase/',out),{recursive:true});
 await cp(new URL('../premium/',import.meta.url),new URL('premium/',out),{recursive:true});
 for(const [i,d] of designs.entries()){const dir=new URL('premium/'+d.slug+'/',out);await mkdir(dir,{recursive:true});await writeFile(new URL('index.html',dir),pageDocument(d,demoProfiles[i]));}
 for(const [i,p] of projects.entries())for(const page of p.pages){const dir=new URL(route(p.slug,page.slug).slice(1),out);await mkdir(dir,{recursive:true});await writeFile(new URL('index.html',dir),renderProjectPage(p,page.slug,demoProfiles[i]));}
 for(const [i,p] of canvasSamples.entries()){const dir=new URL('premium/canvas/'+p.slug+'/',out);await mkdir(dir,{recursive:true});await writeFile(new URL('index.html',dir),renderProjectPage(p,'home',demoProfiles[i]));}
 for(const [i,p] of artSamples.entries()){const dir=new URL('premium/art/'+p.slug+'/',out);await mkdir(dir,{recursive:true});await writeFile(new URL('index.html',dir),renderProjectPage(p,'home',demoProfiles[i]));}
 console.log('Generated reference websites, canvas samples, three art-direction examples and composer.');
 const url=process.env.RESTAURANT_SUPABASE_URL||'',key=process.env.RESTAURANT_SUPABASE_PUBLISHABLE_KEY||'';
 if((url||key)&&(!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url)||!/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)))throw Error('Invalid public backend config');
 await writeFile(new URL('workspace/config.mjs',out),'export default '+JSON.stringify({url,key})+';\n');
 console.log('Backend configuration: '+(url&&key?'configured (publishable key only)':'not configured'));
 console.log('Rendered all development workspaces and expanded demo collection.');
} finally {await new Promise(r=>server.close(r));db.close();}
