import {projects} from './projects.mjs';import {starterCanvas,element} from './canvas.mjs';import {validateProject} from './project.mjs';
const pos=(column,span,row,rows)=>({column,span,row,rows});
export const canvasSamples=projects.map((raw,i)=>{
 const p=structuredClone(raw),page=p.pages[0],s=page.sections[0],c=starterCanvas(s,page),photo=c.elements.find(e=>e.type==='image'),h=c.elements.find(e=>e.type==='heading'),body=c.elements.find(e=>e.type==='text'),button=c.elements.find(e=>e.type==='button');
 if(i===0){photo.placement.desktop=pos(6,7,1,7);h.placement.desktop=pos(1,8,2,2);h.style.tone='accent';body.placement.desktop=pos(1,5,4,2);button.placement.desktop=pos(1,5,6,1);}
 if(i===1){photo.placement.desktop=pos(1,12,1,8);photo.placement.tablet=pos(1,8,1,8);h.placement.desktop=pos(3,8,3,2);h.placement.tablet=pos(2,6,3,2);h.style.tone='ink';h.style.align='center';body.placement.desktop=pos(4,6,5,1);body.placement.tablet=pos(2,6,5,1);body.style.tone='ink';body.style.align='center';button.placement.desktop=pos(5,4,6,1);button.placement.tablet=pos(3,4,6,1);button.style.tone='ink';button.style.align='center';}
 if(i===2){photo.placement.desktop=pos(1,5,1,7);h.placement.desktop=pos(6,7,2,2);body.placement.desktop=pos(7,6,4,2);button.placement.desktop=pos(7,5,6,1);h.style.size='large';}
 page.canvases={home:c};return validateProject(p);
});
