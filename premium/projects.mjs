import {designs} from './designs.mjs';import {newProject,newSection,validateProject,defaultLayout} from './project.mjs';
const clone=x=>structuredClone(x);
export const projects=designs.map((d,i)=>{
 const p=newProject(d);const home=p.pages[0];const hero=home.sections[0],menu=home.sections.find(s=>s.family==='menu'),footer=home.sections.at(-1),story=home.sections.find(s=>s.id==='story'),visit=home.sections.find(s=>s.family==='visit');
 const H=(variant,heading,body,media)=>({...newSection('hero',variant,'home'),heading,body,media,eyebrow:'THE MENU',surface:i===1?'ink':'base'});
 const titles=['Street favorites.','A considered selection.','The daily brew.'];
 const menuPage={slug:'menu',label:'Menu',title:'Menu',tokens:null,sections:[H(['masthead','gallery','split'][i],titles[i],['Corn, chile, fire.','From our kitchen to your table.','Coffee, pastry, a little pause.'][i],hero.media),{...clone(menu),id:'menu',variant:['ledger','tasting','tiles'][i],heading:'Explore the menu',media:[]},clone(footer)],layouts:{home:{...defaultLayout,spacing:'tight'},menu:{...defaultLayout,width:i===1?'narrow':'wide'}}};
 const aboutHero={...H(['gallery','masthead','split'][i],['Made to share.','The warmth of hospitality.','A space for curiosity.'][i],d.brand.promise,story?.media?.length?story.media:hero.media),eyebrow:'OUR STORY'};
 const aboutPage={slug:'about',label:i===2?'Our space':'Our story',title:'Our story',tokens:null,sections:[aboutHero,{...clone(story),id:'story',variant:story.family==='story'?'feature':story.variant},clone(visit),clone(footer)],layouts:{story:{...defaultLayout,width:'wide',spacing:'generous',mobileOrder:'text-first'}}};
 p.pages.push(menuPage,aboutPage);return validateProject(p);
});
