import {fixtures,validateProfile} from '../studio/profile.mjs';
const additions=[
 [['Quesabirria','Street tacos','Melting cheese, braised beef, consommé',1499],['Elote asado','Sides','Roasted corn, lime and chile',599],['Guacamole','To share','Avocado, cilantro, tortilla chips',799],['Agua de jamaica','Drinks','Hibiscus and citrus',399]],
 [['Filet mignon','From the grill','Red wine jus, seasonal vegetables',4900],['Roasted mushrooms','Sides','Herbs and garlic',1200],['Caesar salad','Starters','Romaine, parmesan, croutons',1400],['Chocolate tart','Dessert','Dark chocolate and cream',1200],['Sparkling water','Drinks','Chilled mineral water',600]],
 [['Espresso','Coffee','House espresso blend',325],['Cold brew','Coffee','Slow steeped and served over ice',525],['Vanilla latte','Coffee','Espresso, milk and vanilla',575],['Butter croissant','Bakery','Flaky, golden pastry',450],['Chocolate loaf','Bakery','Dark chocolate and cocoa',495]]
];
export const demoProfiles=fixtures.map((p,i)=>validateProfile({...p,menu:[...p.menu,...additions[i].map(([name,category,description,priceMinor])=>({name,category,description,priceMinor,available:true}))]}));
export function demoRestaurant(profile){const p=validateProfile(profile);return {name:p.name,theme:p.brand.theme,cuisines:p.cuisines,tagline:p.brand.tagline,description:p.brand.description,currency:p.currency,demo:true,version:0,menu:p.menu.filter(x=>x.available).map(x=>({...x,menu:'Main menu'})),locations:p.locations.map(x=>({name:x.name,address:x.address,timezone:p.timezone,hours:[]}))};}
