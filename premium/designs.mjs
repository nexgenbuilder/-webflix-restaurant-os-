import {validateDNA} from './schema.mjs';
const S=(id,family,variant,heading,body='',media=[],surface='base',align='left',eyebrow='',cta='',target='')=>({id,family,variant,eyebrow,heading,body,media,surface,align,cta,target});
export const designs=[
{version:2,slug:'maizybrasa',brand:{name:'Maíz & Brasa',personality:'Loud, generous, convivial, rooted in Mexican street food',audience:'Friends sharing plates; neighborhood regulars',promise:'Big flavor, real fire, good company',tone:'Direct, playful, bilingual accents',artDirection:'Street-food poster graphics, warm corn paper, chili red, giant compressed type, food close-ups'},tokens:{background:'#F5E8CB',ink:'#201D14',accent:'#A92319',accentInk:'#FFF4DC',muted:'#E8C766',font:'poster',density:'compact',radius:0},navigation:{mode:'ticker',label:'MAÍZ & BRASA',cta:'Find your table'},sections:[
 S('home','hero','poster','GOOD FOOD.\nREAL FIRE.','Mexican roots. Bold flavors. Always room for one more.',['taco'],'accent','left','MAÍZ • FUEGO • FAMILIA','Explore the menu','menu'),
 S('rally','statement','banner','HECHO CON FUEGO  ✳  MADE TO SHARE','','','ink','center'),
 S('menu','menu','columns','The good stuff.','Street classics, slow-cooked favorites and something to wash it all down.',['asada'],'base','left','01 / THE MENU'),
 S('story','story','offset','From the comal\nto the table.','Corn, chile and fire are at the heart of our kitchen. Pull up a chair, pass the salsa and make a night of it.',['table'],'muted','left','02 / OUR ROOTS'),
 S('visit','visit','ticket','¡Aquí te esperamos!','Gather your people. Come hungry. Leave happy.',[],'accent','center','03 / FIND US'),
 S('footer','footer','stacked','MAÍZ & BRASA','Comida con alma.',[],'ink','left')
]},
{version:2,slug:'hierro',brand:{name:'Hierro Steakhouse',personality:'Understated, meticulous, warm, intimate',audience:'Celebrations and memorable evenings',promise:'An evening worth remembering',tone:'Restrained, evocative, sophisticated',artDirection:'Cinematic dining room, amber highlights, high-contrast serif, quiet editorial rhythm'},tokens:{background:'#161814',ink:'#EEE6D5',accent:'#C4A46B',accentInk:'#171914',muted:'#242820',font:'heritage',density:'spacious',radius:0},navigation:{mode:'centered',label:'H I E R R O',cta:'Plan your evening'},sections:[
 S('home','hero','cinema','The art of\nthe evening.','Fire. Seasonality. The pleasure of taking your time.',['dining'],'ink','center','HIERRO / STEAKHOUSE','Discover Hierro','story'),
 S('story','story','diptych','An intentional approach.','A considered expression of the grill: carefully selected cuts, patient preparation and the warmth of a beautifully set table.',['steak','plate'],'base','center','THE PHILOSOPHY'),
 S('menu','menu','tasting','From the fire.','A selection from our fictional dining menu.',[],'muted','center','THE MENU'),
 S('visit','visit','invitation','Make an evening of it.','A table for good conversation, celebrations and the moments in between.',[],'base','center','YOUR NEXT OCCASION'),
 S('footer','footer','classic','H I E R R O','Steakhouse · A study in hospitality.',[],'base','center')
]},
{version:2,slug:'grano',brand:{name:'Grano Coffee Lab',personality:'Curious, relaxed, creative, welcoming',audience:'Coffee enthusiasts, creatives and daily commuters',promise:'A better everyday ritual',tone:'Conversational, quietly playful',artDirection:'Independent magazine, cream and green, bold lowercase type, graphic numbers, daylight photography'},tokens:{background:'#F5F2E9',ink:'#233B30',accent:'#254936',accentInk:'#F7F1DB',muted:'#E5E0CE',font:'studio',density:'balanced',radius:16},navigation:{mode:'rail',label:'grano.',cta:'Come say hi'},sections:[
 S('home','hero','split','coffee for\nthe curious.','A little pause, a really good cup, and a place to make yourself at home.',['latte'],'base','left','01 / YOUR DAILY RITUAL','What’s brewing?','menu'),
 S('menu','menu','tiles','Good things brewing.','Espresso, slow mornings and something fresh from the bakery.',[],'base','left','02 / THE LAB'),
 S('visit','visit','split','Stay a little longer.','A sunny corner, a shared table and a cup made with care.',['cafe'],'muted','left','03 / THE SPACE'),
 S('story','statement','manifesto','Make time for the good stuff.','Coffee is a small moment. We think it deserves a little more attention.',[],'accent','center','THE GRANO WAY'),
 S('footer','footer','compact','grano.','See you for the next cup.',[],'base','left')
]}].map(d=>{for(const s of d.sections)if(s.media==='')s.media=[];return validateDNA(d);});
