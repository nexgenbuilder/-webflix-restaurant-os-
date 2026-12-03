import {validateBundle} from './assets.mjs';
import {canvasSignature} from './canvas.mjs';
import {digest} from './cloud.mjs';
const slug=/^[a-z0-9][a-z0-9-]{0,59}$/;
const hash=/^[a-f0-9]{64}$/;
const exact=(o,keys)=>{if(!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).length!==keys.length||keys.some(k=>!Object.hasOwn(o,k)))throw Error('Invalid portfolio record');};
async function token(s){return digest(new TextEncoder().encode(s));}
export async function fingerprint(raw){
 const p=validateBundle(raw).project;
 return {version:1,slug:p.slug,pages:await Promise.all(p.pages.map(async page=>({slug:page.slug,tokens:await Promise.all([p.navigation.mode,...page.sections.map(s=>s.family+':'+(page.canvases?.[s.id]?'canvas:'+canvasSignature(page.canvases[s.id]):s.variant))].map(token))})))};
}
export function validateIndex(index){
 exact(index,['version','sites']);if(index.version!==1||!Array.isArray(index.sites)||index.sites.length>1000)throw Error('Invalid portfolio index');
 const ids=new Set();for(const s of index.sites){exact(s,['version','slug','pages']);if(s.version!==1||typeof s.slug!=='string'||!slug.test(s.slug)||ids.has(s.slug)||!Array.isArray(s.pages)||s.pages.length<1||s.pages.length>12)throw Error('Invalid or duplicate portfolio site');ids.add(s.slug);
 const pages=new Set();for(const p of s.pages){exact(p,['slug','tokens']);if(typeof p.slug!=='string'||!slug.test(p.slug)||pages.has(p.slug)||!Array.isArray(p.tokens)||p.tokens.length<4||p.tokens.length>21||p.tokens.some(x=>typeof x!=='string'||!hash.test(x)))throw Error('Invalid portfolio page');pages.add(p.slug);}if(!pages.has('home'))throw Error('Portfolio home page required');}
 return structuredClone(index);
}
export function score(a,b){const row=Array.from({length:b.length+1},(_,i)=>i);for(let i=1;i<=a.length;i++){let prev=row[0];row[0]=i;for(let j=1;j<=b.length;j++){const old=row[j];row[j]=Math.min(row[j]+1,row[j-1]+1,prev+(a[i-1]===b[j-1]?0:1));prev=old;}}return 1-row[b.length]/Math.max(a.length,b.length);}
export function assess(candidate,index){
 const c=validateIndex({version:1,sites:[candidate]}).sites[0],all=validateIndex(index).sites.filter(s=>s.slug!==c.slug);
 const home=c.pages.find(p=>p.slug==='home');
 const matches=all.map(site=>{
  const homepage=score(home.tokens,site.pages.find(p=>p.slug==='home').tokens);
  const pageMatches=c.pages.map(p=>{const ranked=site.pages.map(q=>({existingPage:q.slug,score:score(p.tokens,q.tokens)})).sort((a,b)=>b.score-a.score);return {page:p.slug,...ranked[0]};});
  const average=pageMatches.reduce((n,p)=>n+p.score,0)/pageMatches.length;
  const max=Math.max(...pageMatches.map(p=>p.score));
  const risk=homepage===1?'duplicate-home':homepage>=.75||average>=.8?'high-similarity':max===1?'shared-page':'review';
  return {slug:site.slug,homepage,average,max,risk,pageMatches};
 }).sort((a,b)=>Math.max(b.homepage,b.average)-Math.max(a.homepage,a.average)||b.max-a.max);
 return {compared:all.length,duplicateHomes:matches.filter(x=>x.risk==='duplicate-home').length,highSimilarity:matches.filter(x=>x.risk==='high-similarity').length,matches,requiresVisualReview:true};
}
export function merge(index,site){const x=validateIndex(index);return validateIndex({version:1,sites:[...x.sites.filter(s=>s.slug!==site.slug),site]});}
