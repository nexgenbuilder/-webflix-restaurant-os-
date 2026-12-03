import {canvasSamples} from './canvas-samples.mjs';import {makeEffects} from './art-direction.mjs';import {validateProject} from './project.mjs';
export const artSamples=canvasSamples.map((raw,i)=>{const p=structuredClone(raw),c=p.pages[0].canvases.home;for(const e of c.elements){
 if(e.type==='heading')e.effects=makeEffects(i===0?{font:'poster',weight:900,tracking:-3,lineHeight:92,case:'uppercase',rotation:-2,entrance:'slide',shadow:'hard',scale:{phone:85}}:i===1?{font:'editorial',weight:400,tracking:-3,lineHeight:100,entrance:'fade',duration:1100,scale:{desktop:105,phone:85}}:{font:'modern',weight:800,tracking:-6,lineHeight:96,case:'lowercase',entrance:'rise',scale:{desktop:115,phone:95}});
 if(e.type==='image')e.effects=makeEffects(i===0?{shadow:'hard',rotation:2,border:'strong',filter:'warm',hover:'zoom'}:i===1?{filter:'muted',opacity:85,entrance:'fade',duration:1200}:{radius:22,filter:'warm',hover:'lift',shadow:'soft'});
 if(e.type==='text')e.effects=makeEffects({font:i===1?'editorial':'humanist',weight:400,lineHeight:150,entrance:'rise',delay:180,scale:{phone:90}});
 if(e.type==='button')e.effects=makeEffects({font:'modern',weight:700,entrance:'fade',delay:300,hover:'lift',radius:i===2?24:0});
 }return validateProject(p);});
