import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {resolve,relative,extname,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {inspectDocument, summarize, viewports} from '../premium/browser-audit.mjs';
const root=resolve('dist');
const slugs=['maizybrasa','hierro','grano'];
export const routes=slugs.flatMap(s=>['/premium/sites/'+s+'/','/premium/sites/'+s+'/menu/','/premium/sites/'+s+'/about/','/premium/art/'+s+'/']);
const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.mjs':'text/javascript','.js':'text/javascript','.json':'application/json','.png':'image/png','.webp':'image/webp'};
export async function runBrowserQA({output='qa-output',browserType,targets=routes,devices=viewports}={}){
 if(!browserType){try{browserType=(await import('playwright')).chromium;}catch{throw Error('Install Playwright locally: npm install --no-save playwright; npx playwright install chromium');}}
 const out=resolve(output);await mkdir(out,{recursive:true});
 // Local static server serves only the generated build. No private credentials or API calls.
 const server=createServer(async(req,res)=>{try{const p=new URL(req.url,'http://localhost').pathname;let file=resolve(root,'.'+decodeURIComponent(p));if(relative(root,file).startsWith('..'))throw Error('path');if(!extname(file))file=join(file,'index.html');const bytes=await readFile(file);res.writeHead(200,{'content-type':mime[extname(file)]||'application/octet-stream','cache-control':'no-store','x-content-type-options':'nosniff'});res.end(bytes);}catch{res.writeHead(404);res.end('Not found');}});
 await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok);});
 const base='http://127.0.0.1:'+server.address().port;let browser;const results=[];
 try{
 browser=await browserType.launch({headless:true});
 for(const device of devices){
 const context=await browser.newContext({viewport:{width:device.width,height:device.height},deviceScaleFactor:1,reducedMotion:'reduce',serviceWorkers:'block'});
 try{for(const route of targets){
 const page=await context.newPage();const errors=[],network=[];const file=route.split('/').filter(Boolean).join('-')+'-'+device.name+'.png';
 // Block arbitrary external requests; only the current public reference-photo CDN is allowed.
 await page.route('**/*',r=>{const u=new URL(r.request().url());return u.origin===base||u.protocol==='data:'||(u.protocol==='https:'&&u.hostname==='images.unsplash.com')?r.continue():r.abort();});
 page.on('pageerror',e=>errors.push(String(e.message).slice(0,200)));
 page.on('requestfailed',r=>{if(r.resourceType()==='image'||r.resourceType()==='stylesheet')network.push({type:r.resourceType(),reason:r.failure()?.errorText||'failed'});});
 try{
 const response=await page.goto(base+route,{waitUntil:'load',timeout:25000});
 // Eagerly load lazy images, then wait on their decode and font readiness with bounded time.
 await page.evaluate(async()=>{for(const i of document.images)i.loading='eager';await Promise.race([Promise.allSettled([...document.images].map(i=>i.decode())),new Promise(r=>setTimeout(r,8000))]);await Promise.race([document.fonts.ready,new Promise(r=>setTimeout(r,3000))]);});
 const audit=await page.evaluate(inspectDocument);
 await page.screenshot({path:join(out,file),fullPage:true,animations:'disabled',timeout:15000});
 results.push({route,device:device.name,status:response?.status()||0,screenshot:file,...audit,errors,network});
 }catch(e){results.push({route,device:device.name,status:0,screenshot:null,findings:[{severity:'error',code:'browser-failure',detail:String(e.message).slice(0,200)}],errors,network});}finally{await page.close();}
 }}finally{await context.close();}
 }
 const report={version:1,generatedAt:new Date().toISOString(),summary:summarize(results),results};
 await writeFile(join(out,'report.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify(report.summary,null,2));return report;
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)runBrowserQA().then(r=>{if(r.summary.errors)process.exitCode=1;}).catch(e=>{console.error(e.message);process.exitCode=1;});