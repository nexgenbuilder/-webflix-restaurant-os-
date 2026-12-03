export const themes = ['cantina','steakhouse','coffee'];
export const models = ['fast-casual','fine-dining','coffee-shop','food-truck','catering','ghost-kitchen','bakery'];
export const modules = ['ordering','reservations','catering','rewards','pos','kds','foh','delivery','gift-cards'];
const defaults = {'fast-casual':['ordering','pos','kds','rewards'],'fine-dining':['reservations','foh','pos'],'coffee-shop':['ordering','pos','rewards'],'food-truck':['ordering','pos'],'catering':['catering'],'ghost-kitchen':['ordering','delivery','kds'],'bakery':['ordering','pos']};
export const preset = model => [...(defaults[model] || [])];
export const currencies = ['USD','MXN','CAD','EUR'];
export const slugify = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60).replace(/-$/,'');
export function money(minor,currency,lang='en'){return new Intl.NumberFormat(lang,{style:'currency',currency}).format(minor/100)}
export function parseMinor(s){if(!/^\d{1,7}(\.\d{1,2})?$/.test(String(s))) throw new Error('Enter a valid price, with up to two decimal places.');const [a,b='']=String(s).split('.');return Number(a)*100+Number(b.padEnd(2,'0'));}
export function effectiveSettings(org,location={}){return {...org,...Object.fromEntries(Object.entries(location).filter(([,v])=>v!==null&&v!==undefined))};}
export function normalizedHost(host){return String(host||'').toLowerCase().replace(/:\d+$/,'').replace(/\.$/,'');}
