import {mkdir,writeFile,copyFile,rm,cp} from 'node:fs/promises';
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
 const html='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Webflix Restaurant OS | Development preview</title><link rel="stylesheet" href="/style.css"></head><body><header class="bar"><a class="logo" href="/">WEBFLIX<span> / RESTAURANT OS</span></a><nav>DEVELOPMENT PREVIEW</nav></header><main class="workspace"><section class="intro"><p class="eyebrow">PRODUCT LAB / 01</p><h1>One engine.<br>Every restaurant.</h1><p>Explore three fictional restaurant brands rendered by the same engine. Read-only storefront preview. No live ordering or accounts.</p><a class="cta" href="/studio/">Open business profile studio ↗</a></section><div class="demo-grid">'+[['maizybrasa','cantina','Maíz &amp; Brasa','Mexican'],['hierro','steakhouse','Hierro Steakhouse','Steakhouse'],['grano','coffee','Grano Coffee Lab','Specialty coffee']].map(([slug,theme,name,type])=>'<a class="demo-card '+theme+'" href="/s/'+slug+'/"><span>'+type+'</span><h2>'+name+'</h2><strong>Explore storefront ↗</strong></a>').join('')+'</div></main></body></html>';
 await writeFile(new URL('index.html',out),html);
 await copyFile(new URL('../src/style.css',import.meta.url),new URL('style.css',out));
 await cp(new URL('../studio/',import.meta.url),new URL('studio/',out),{recursive:true});
 console.log('Rendered six storefront pages, preview index and business profile studio.');
} finally {await new Promise(r=>server.close(r));db.close();}
