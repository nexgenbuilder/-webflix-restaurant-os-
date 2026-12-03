import {validateBundle,assetRegistry,libraryBytes} from './assets.mjs';
import {variants,navModes,fontPairs,densityModes} from './schema.mjs';
import {validateProject,layoutOptions} from './project.mjs';
import {breakpoints,styles,elementTypes,allowedFamilies,canvasSignature} from './canvas.mjs';
import {choices,numbers,defaultEffects} from './art-direction.mjs';
import {kind} from './cinematic.mjs';
import {digest} from './cloud.mjs';
export const CONTRACT='webflix-design-agent-v1';
const encode=x=>new TextEncoder().encode(JSON.stringify(x));
const exact=(o,keys)=>{if(!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).length!==keys.length||keys.some(k=>!Object.hasOwn(o,k)))throw Error('Invalid agent document fields');};
const text=(v,n)=>{if(typeof v!=='string'||!v.trim()||v.length>n)throw Error('Invalid proposal text');return v;};
export async function baseFingerprint(raw){return digest(encode(validateBundle(raw)));}
export function capabilities(){return {contract:CONTRACT,projectVersion:3,sectionVariants:variants,navModes,fontPairs,densityModes,layoutOptions,canvas:{families:allowedFamilies,elementTypes,breakpoints,styles,maxElements:24,maxRows:24},effects:{choices,numbers,defaults:defaultEffects},limits:{pages:12,sectionsPerPage:20,proposalBytes:500000},rules:['Return a complete validated project, not executable code.','Keep the restaurant slug unchanged. Use existing asset IDs only.','Do not invent menus, opening hours, awards, bookings, prices or contact details.','Do not reuse a reference brand name or copy for a different restaurant.','Every proposal is a draft; no publish, domain, storage or billing action.']};}
export async function createBrief(raw,profile,{includeBusiness=false,goal=''}={}){
 const b=validateBundle(raw),registry=assetRegistry(b.assets);if(typeof goal!=='string'||goal.length>2000)throw Error('Brief goal too long');
 return {contract:CONTRACT,baseFingerprint:await baseFingerprint(b),goal,capabilities:capabilities(),project:b.project,logo:b.logo,assets:Object.entries(registry).map(([id,a])=>({id,kind:kind(a),name:a.name||a.alt,alt:a.alt,category:a.category||'reference',reference:!b.assets.some(x=>x.id===id),...(a.width?{width:a.width,height:a.height}:{}),...(a.durationMs?{durationMs:a.durationMs}:{}),...(a.weight?{weight:a.weight,fontStyle:a.fontStyle}:{})})),business:includeBusiness?{currency:profile.currency,menu:profile.menu.map(x=>({name:x.name,category:x.category,description:x.description,priceMinor:x.priceMinor,available:x.available})),locations:profile.locations.map(x=>({name:x.name,hours:x.hours}))}:null};
}
export function validateProposal(raw,base){
 exact(raw,['contract','baseFingerprint','summary','rationale','project','logo']);if(raw.contract!==CONTRACT||typeof raw.baseFingerprint!=='string'||!/^[a-f0-9]{64}$/.test(raw.baseFingerprint))throw Error('Unsupported proposal contract or fingerprint');
 if(encode(raw).length>500000)throw Error('Proposal exceeds 500 KB');text(raw.summary,300);text(raw.rationale,3000);
 const b=validateBundle(base);const next=validateBundle({...b,project:raw.project,logo:raw.logo});if(next.project.slug!==b.project.slug)throw Error('Proposal cannot switch restaurant');return next;
}
export async function prepareProposal(raw,base){const next=validateProposal(raw,base);if(raw.baseFingerprint!==await baseFingerprint(base))throw Error('Stale proposal: export a new brief before editing');return next;}
const luminance=h=>{const c=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*c[0]+.7152*c[1]+.0722*c[2];};
export function contrast(a,b){const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
function intersect(a,b){return a.column<b.column+b.span&&b.column<a.column+a.span&&a.row<b.row+b.rows&&b.row<a.row+a.rows;}
export function review(raw){
 const b=validateBundle(raw),p=b.project,issues=[],add=(level,code,where,message)=>issues.push({level,code,where,message});
 for(const page of p.pages){const t=page.tokens||p.tokens;for(const [label,fg,bg] of [['base',t.ink,t.background],['accent',t.accentInk,t.accent],['muted',t.ink,t.muted]])if(contrast(fg,bg)<4.5)add('review','contrast',page.slug+'/'+label,'Token contrast '+contrast(fg,bg).toFixed(2)+':1; check actual text size and surfaces.');
 for(const s of page.sections){const where=page.slug+'/'+s.id,c=page.canvases?.[s.id];if(!c&&s.family==='hero'&&!s.heading.trim())add('blocker','headline',where,'Hero needs a headline.');if(!c&&s.cta&&!s.target)add('review','cta',where,'CTA has no destination.');if(!c&&/\b(new (hero|story|menu|statement|gallery|visit)|your headline|tell your story)\b/i.test(s.heading))add('review','placeholder',where,'Replace placeholder heading.');
 if(c){for(const e of c.elements){if(['heading','text','button'].includes(e.type)&&!e.text.trim())add('review','empty-text',where+'/'+e.id,'Empty text element.');if(e.type==='video')add('review','video-accessibility',where+'/'+e.id,'Verify captions or an equivalent for meaningful audio.');if(e.effects?.color&&e.effects?.background&&contrast(e.effects.color,e.effects.background)<4.5)add('review','element-contrast',where+'/'+e.id,'Custom foreground/background contrast below 4.5:1.');}
 for(const bp of Object.keys(breakpoints)){const readable=c.elements.filter(e=>['heading','text','button','menu','video'].includes(e.type));for(let i=0;i<readable.length;i++)for(let j=i+1;j<readable.length;j++)if(intersect(readable[i].placement[bp],readable[j].placement[bp]))add('review','overlap',where+'/'+bp,readable[i].id+' overlaps '+readable[j].id+'; verify legibility and controls.');}
 }
 }}
 const refIds=new Set(b.assets.map(x=>x.id));let referenceUses=0;
 for(const page of p.pages)for(const s of page.sections){referenceUses+=s.media.filter(id=>!refIds.has(id)).length;for(const e of page.canvases?.[s.id]?.elements||[])for(const id of [e.asset,e.poster])if(id&&!refIds.has(id))referenceUses++;}
 if(referenceUses)add('review','reference-media','site',referenceUses+' reference media assignments; verify relevance and rights before client use.');
 const bytes=encode(b).length;if(bytes>6000000)add('review','cloud-size','site','Bundle exceeds current cloud revision limit; local export still available.');
 return {contract:CONTRACT,pages:p.pages.length,sections:p.pages.reduce((n,x)=>n+x.sections.length,0),customSections:p.pages.reduce((n,x)=>n+Object.keys(x.canvases||{}).length,0),assetBytes:libraryBytes(b.assets),bundleBytes:bytes,blockers:issues.filter(x=>x.level==='blocker').length,issues:issues.slice(0,250),truncated:issues.length>250,requiresVisualReview:true};
}
// Fingerprints include the actual custom grid and element types, excluding color/copy/photo swaps.
export function structuralTokens(raw){const b=validateBundle(raw),p=b.project;return p.pages.map(page=>[p.navigation.mode,...page.sections.map(s=>s.family+':'+(page.canvases?.[s.id]?'canvas:'+canvasSignature(page.canvases[s.id]):s.variant))]);}
export function compareStructure(a,b){const A=structuralTokens(a),B=structuralTokens(b);let highest=0;for(const x of A)for(const y of B){const dp=Array.from({length:x.length+1},(_,i)=>[i]);for(let j=0;j<=y.length;j++)dp[0][j]=j;for(let i=1;i<=x.length;i++)for(let j=1;j<=y.length;j++)dp[i][j]=Math.min(dp[i-1][j]+1,dp[i][j-1]+1,dp[i-1][j-1]+(x[i-1]===y[j-1]?0:1));highest=Math.max(highest,1-dp[x.length][y.length]/Math.max(x.length,y.length));}return highest;}
export function changeSummary(before,after){const a=validateBundle(before),b=validateBundle(after);const pages=new Map(a.project.pages.map(x=>[x.slug,x]));return {added:b.project.pages.filter(x=>!pages.has(x.slug)).map(x=>x.slug),removed:a.project.pages.filter(x=>!b.project.pages.some(y=>y.slug===x.slug)).map(x=>x.slug),changed:b.project.pages.filter(x=>pages.has(x.slug)&&JSON.stringify(pages.get(x.slug))!==JSON.stringify(x)).map(x=>x.slug),brandChanged:JSON.stringify(a.project.brand)!==JSON.stringify(b.project.brand),tokensChanged:JSON.stringify(a.project.tokens)!==JSON.stringify(b.project.tokens),navigationChanged:JSON.stringify(a.project.navigation)!==JSON.stringify(b.project.navigation),logoChanged:a.logo!==b.logo};}
