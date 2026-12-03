// A design document describes a composition, not a restaurant archetype.
export const variants={hero:['poster','cinema','split','masthead','gallery'],statement:['banner','manifesto'],story:['offset','diptych','sidecar','feature'],menu:['columns','tasting','tiles','ledger'],gallery:['ribbon','mosaic','panorama'],visit:['ticket','invitation','split'],footer:['stacked','classic','compact']};
export const fontPairs=['poster','heritage','studio'];
export const navModes=['ticker','centered','rail'];
export const densityModes=['compact','balanced','spacious'];
const slug=/^[a-z0-9][a-z0-9-]{0,59}$/;
const hex=/^#[0-9a-fA-F]{6}$/;
function obj(v,keys){if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).some(k=>!keys.includes(k))||keys.some(k=>!Object.hasOwn(v,k)))throw Error('Unknown or missing design field');}
function str(v,max,required=true){if(typeof v!=='string'||v.length>max||(required&&!v.trim()))throw Error('Invalid design text');return v;}
function one(v,allowed){if(!allowed.includes(v))throw Error('Unsupported design option');return v;}
export function validateDNA(d){
 obj(d,['version','slug','brand','tokens','navigation','sections']);
 if(d.version!==2||!slug.test(d.slug))throw Error('Invalid version or slug');
 obj(d.brand,['name','personality','audience','promise','tone','artDirection']);
 for(const k of Object.keys(d.brand))str(d.brand[k],k==='name'?100:400);
 obj(d.tokens,['background','ink','accent','accentInk','muted','font','density','radius']);
 for(const k of ['background','ink','accent','accentInk','muted'])if(typeof d.tokens[k]!=='string'||!hex.test(d.tokens[k]))throw Error('Invalid color token');
 one(d.tokens.font,fontPairs);one(d.tokens.density,densityModes);if(!Number.isInteger(d.tokens.radius)||d.tokens.radius<0||d.tokens.radius>32)throw Error('Invalid radius');
 obj(d.navigation,['mode','label','cta']);one(d.navigation.mode,navModes);str(d.navigation.label,100);str(d.navigation.cta,60);
 if(!Array.isArray(d.sections)||d.sections.length<3||d.sections.length>20)throw Error('Invalid composition length');
 const ids=new Set();
 for(const s of d.sections){obj(s,['id','family','variant','eyebrow','heading','body','media','surface','align','cta','target']);if(!slug.test(s.id)||ids.has(s.id))throw Error('Duplicate or invalid section ID');ids.add(s.id);if(!Object.hasOwn(variants,s.family))throw Error('Unknown family');one(s.variant,variants[s.family]);for(const k of ['eyebrow','heading','body','cta'])str(s[k],k==='body'?2000:180,false);if(!Array.isArray(s.media)||s.media.length>6||s.media.some(x=>typeof x!=='string'||!slug.test(x)))throw Error('Invalid media reference');one(s.surface,['base','accent','ink','muted']);one(s.align,['left','center','right']);str(s.target,60,false);if(s.target&&!slug.test(s.target))throw Error('Invalid anchor');}
 if(d.sections.filter(s=>s.family==='hero').length!==1||d.sections[0].family!=='hero'||d.sections.at(-1).family!=='footer')throw Error('Composition needs first hero and last footer');
 if(d.sections.some(s=>s.target&&!ids.has(s.target)))throw Error('Unknown CTA destination');
 return JSON.parse(JSON.stringify(d));
}
// Structural distance deliberately excludes color, copy, images and brand name.
export function compositionSignature(d){d=validateDNA(d);return [d.navigation.mode,...d.sections.map(s=>s.family+':'+s.variant)].join('|');}
export function similarity(a,b){const x=compositionSignature(a).split('|'),y=compositionSignature(b).split('|');const n=x.length,m=y.length,dp=Array.from({length:n+1},(_,i)=>[i]);for(let j=1;j<=m;j++)dp[0][j]=j;for(let i=1;i<=n;i++)for(let j=1;j<=m;j++)dp[i][j]=Math.min(dp[i-1][j]+1,dp[i][j-1]+1,dp[i-1][j-1]+(x[i-1]===y[j-1]?0:1));return 1-dp[n][m]/Math.max(n,m);}
