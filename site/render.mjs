import {validateDesign} from '../design/schema.mjs';
export const THEMES=['cantina','steakhouse','coffee'];
export function normalizeSnapshot(record,slug){
 const p=record?.snapshot;
 if(!p||p.schemaVersion!==1||p.slug!==slug||record.slug!==slug||typeof p.name!=='string'||!Number.isSafeInteger(Number(record.version))||Number(record.version)<1)throw Error('Unsupported storefront data');
 const str=(v,max=500)=>typeof v==='string'?v.slice(0,max):'';
 const currency=['USD','MXN','CAD','EUR'].includes(p.currency)?p.currency:'USD';
 let design=null;if(p.design)design=validateDesign(p.design);return {design,name:str(p.name,100),slug,version:Number(record.version),demo:p.demo===true,theme:THEMES.includes(p.theme)?p.theme:'cantina',tagline:str(p.tagline,180),description:str(p.description,2000),currency,cuisines:Array.isArray(p.cuisines)?p.cuisines.filter(x=>typeof x==='string').map(x=>str(x,100)):[],locations:Array.isArray(p.locations)?p.locations.map(l=>({name:str(l.name,120),address:['line1','city','region','postalCode','country'].map(k=>str(l.address?.[k],300)).filter(Boolean).join(', '),timezone:str(l.timezone,100),hours:Array.isArray(l.hours)?l.hours.filter(h=>Number.isInteger(h.weekday)&&h.weekday>=0&&h.weekday<=6).map(h=>({weekday:h.weekday,opens:str(h.opens,5),closes:str(h.closes,5),nextDay:h.closesNextDay===true})):[]})):[],menu:Array.isArray(p.menu)?p.menu.filter(x=>Number.isSafeInteger(x.priceMinor)&&x.priceMinor>=0&&x.priceMinor<=999999999).map(x=>({menu:str(x.menu,100),category:str(x.category,100),name:str(x.name,120),description:str(x.description,500),priceMinor:x.priceMinor})):[]};
}
export function groupMenu(items){const menus=new Map();for(const item of items){if(!menus.has(item.menu))menus.set(item.menu,new Map());const categories=menus.get(item.menu);if(!categories.has(item.category))categories.set(item.category,[]);categories.get(item.category).push(item);}return menus;}
