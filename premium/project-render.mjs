import {fontStyles} from './cinematic.mjs';
import {renderCanvas} from './canvas-render.mjs';
import {validateProject,pageDNA,defaultLayout,validateLayout} from './project.mjs';import {media} from './media.mjs';import {renderPage,escapeHTML} from './render.mjs';
export const route=(slug,page)=>'/premium/sites/'+slug+'/'+(page==='home'?'':page+'/');
export function renderProjectPage(raw,slug,profile,{preview=false,registry=media,logo=null,routeBuilder=route}={}){
 const p=validateProject(raw,registry),page=p.pages.find(x=>x.slug===slug);if(!page)throw Error('Unknown page');
 const sectionClasses=Object.fromEntries(page.sections.map(s=>{const l=validateLayout(page.layouts[s.id]||defaultLayout);return [s.id,'width-'+l.width+' space-'+l.spacing+' focus-'+l.imagePosition+' mobile-'+l.mobileOrder+' motion-'+l.motion];}));
 const canvasHTML=Object.fromEntries(Object.entries(page.canvases||{}).map(([id,c])=>[id,renderCanvas(c,page.sections.find(s=>s.id===id),page,profile,registry)]));
 const href=x=>preview?'#'+page.sections[0].id:routeBuilder(p.slug,x.slug);
 const links=p.pages.map(x=>({label:x.label,href:href(x),active:x.slug===slug}));
 const fonts=fontStyles(registry);return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>'+escapeHTML(page.title)+' | '+escapeHTML(p.brand.name)+'</title><link rel="stylesheet" href="/premium/site.css">'+(fonts?'<style>'+fonts+'</style>':'')+'</head><body>'+renderPage(pageDNA(p,page),profile,{sectionClasses,links,registry,logo,canvasHTML,homeHref:href(p.pages.find(x=>x.slug==='home'))})+'</body></html>';
}
