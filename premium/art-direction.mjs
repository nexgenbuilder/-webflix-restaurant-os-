// Optional, backward-compatible art-direction extension for canvas elements.
export const fonts={inherit:'inherit',editorial:'Georgia, "Times New Roman", serif',classic:'"Times New Roman", Georgia, serif',modern:'Arial, Helvetica, sans-serif',poster:'Impact, "Arial Black", sans-serif',mono:'"Courier New", monospace',humanist:'Verdana, Geneva, sans-serif'};
export const choices={font:Object.keys(fonts),case:['none','uppercase','lowercase','capitalize'],decoration:['none','underline'],shadow:['none','soft','hard','deep'],border:['none','fine','strong'],filter:['none','mono','warm','muted','contrast'],entrance:['none','fade','rise','slide','zoom'],trigger:['load','view'],easing:['ease-out','ease-in-out','linear'],hover:['none','lift','zoom','dim'],focus:['center','top','bottom','left','right']};
export const numbers={tracking:[-8,20],lineHeight:[85,200],weight:[100,900],opacity:[25,100],rotation:[-15,15],radius:[0,48],duration:[150,2000],delay:[0,1200]};
export const defaultEffects={font:'inherit',case:'none',decoration:'none',shadow:'none',border:'none',filter:'none',entrance:'none',trigger:'load',easing:'ease-out',hover:'none',focus:'center',tracking:0,lineHeight:112,weight:500,opacity:100,rotation:0,radius:0,duration:650,delay:0,scale:{desktop:100,tablet:100,phone:100},color:null,background:null};
function exact(x,ks){if(!x||typeof x!=='object'||Array.isArray(x)||Object.keys(x).length!==ks.length||ks.some(k=>!Object.hasOwn(x,k)))throw Error('Invalid art direction fields');}
function integer(x,a,b){if(!Number.isInteger(x)||x<a||x>b)throw Error('Art direction value out of range');}
export function validateEffects(x){
 exact(x,Object.keys(defaultEffects));for(const [k,opts] of Object.entries(choices))if(!opts.includes(x[k]))throw Error('Unsupported '+k);
 for(const [k,[min,max]] of Object.entries(numbers))integer(x[k],min,max);
 if(x.weight%100)throw Error('Weight must be in steps of 100');
 exact(x.scale,['desktop','tablet','phone']);for(const n of Object.values(x.scale))integer(n,60,150);
 for(const k of ['color','background'])if(x[k]!==null&&(typeof x[k]!=='string'||!/^#[0-9a-fA-F]{6}$/.test(x[k])))throw Error('Invalid custom color');
 return structuredClone(x);
}
export function makeEffects(patch={}){return validateEffects({...structuredClone(defaultEffects),...patch,scale:{...defaultEffects.scale,...patch.scale}});}
export function effectAttrs(raw){if(!raw)return {classes:'',vars:[]};const x=validateEffects(raw);
 const classes=' art-directed'+Object.entries(choices).map(([k])=>' fx-'+k+'-'+x[k]).join('');
 const vars=['--fx-font:'+fonts[x.font],'--fx-tracking:'+(x.tracking/100)+'em','--fx-leading:'+(x.lineHeight/100),'--fx-weight:'+x.weight,'--fx-opacity:'+(x.opacity/100),'--fx-rotation:'+x.rotation+'deg','--fx-radius:'+x.radius+'px','--fx-duration:'+x.duration+'ms','--fx-delay:'+x.delay+'ms',...Object.entries(x.scale).map(([k,v])=>'--fx-scale-'+k+':'+v/100)];
 if(x.color)vars.push('--fx-color:'+x.color);if(x.background)vars.push('--fx-background:'+x.background);
 return {classes,vars};
}
