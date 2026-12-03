export const models=["fast-casual","fine-dining","coffee-shop","food-truck","catering","ghost-kitchen","bakery"];
export const themes=["cantina","steakhouse","coffee"];
export const currencies=["USD","MXN","CAD","EUR"];
export function validateProfile(input){
 const fail=m=>{throw new Error(m)};
 const object=(v,allowed,label)=>{if(!v||typeof v!=='object'||Array.isArray(v))fail(label+' must be an object');for(const k of Object.keys(v))if(!allowed.includes(k))fail(label+' contains unsupported field: '+k);return v;};
 const str=(v,label,max,required=true)=>{if(typeof v!=='string'||v.length>max||(required&&!v.trim()))fail(label+' is invalid');return v.trim();};
 const enumeration=(v,options,label)=>{if(!options.includes(v))fail('Unsupported '+label);return v;};
 const array=(v,label,max)=>{if(!Array.isArray(v)||v.length>max)fail(label+' must be an array with at most '+max+' entries');return v;};
 const slug=v=>{if(typeof v!=='string'||!/^[a-z0-9]([a-z0-9-]{0,58}[a-z0-9])?$/.test(v))fail('Slug must be 1–60 lowercase letters, digits or hyphens');return v;};
 const unique=(a,label)=>{if(new Set(a).size!==a.length)fail('Duplicate '+label);return a;};
 object(input,['schemaVersion','name','slug','cuisines','businessModels','currency','language','timezone','brand','locations','menu'],'Profile');
 if(input.schemaVersion!==1)fail('Unsupported profile schema version');
 const timezone=str(input.timezone,'Time zone',100);
 try{new Intl.DateTimeFormat('en',{timeZone:timezone}).format();}catch{fail('Invalid IANA time zone');}
 const b=object(input.brand,['theme','tagline','description'],'Brand');
 const locations=array(input.locations,'Locations',50).map((v,i)=>{object(v,['slug','name','address','hours'],'Location');return{slug:slug(v.slug),name:str(v.name,'Location '+(i+1),120),address:str(v.address,'Public address',300,false),hours:str(v.hours,'Public hours',200,false)};});
 if(!locations.length)fail('At least one location is required');
 unique(locations.map(x=>x.slug),'location slug');
 const menu=array(input.menu,'Menu',500).map(v=>{object(v,['name','category','description','priceMinor','available'],'Menu item');if(!Number.isSafeInteger(v.priceMinor)||v.priceMinor<0||v.priceMinor>999999999)fail('Invalid integer minor-unit price');if(typeof v.available!=='boolean')fail('Availability must be boolean');return{name:str(v.name,'Item name',120),category:str(v.category,'Category',80),description:str(v.description,'Description',500,false),priceMinor:v.priceMinor,available:v.available};});
 const cuisines=unique(array(input.cuisines,'Cuisines',20).map(v=>str(v,'Cuisine',100)),'cuisine');
 const businessModels=unique(array(input.businessModels,'Business models',7).map(v=>enumeration(v,models,'business model')),'business model');
 if(!cuisines.length||!businessModels.length)fail('Choose at least one cuisine and business model');
 return {schemaVersion:1,name:str(input.name,'Business name',100),slug:slug(input.slug),cuisines,businessModels,currency:enumeration(input.currency,currencies,'currency'),language:enumeration(input.language,['en','es'],'language'),timezone,brand:{theme:enumeration(b.theme,themes,'theme'),tagline:str(b.tagline,'Tagline',180,false),description:str(b.description,'Description',2000,false)},locations,menu};
}
export const fixtures=[
  {
    "schemaVersion": 1,
    "name": "Maíz & Brasa",
    "slug": "maizybrasa",
    "cuisines": [
      "Mexican"
    ],
    "businessModels": [
      "fast-casual"
    ],
    "currency": "USD",
    "language": "en",
    "timezone": "America/Chicago",
    "brand": {
      "theme": "cantina",
      "tagline": "Fire. Corn. Soul.",
      "description": "A modern kitchen built around the flavors of Mexico."
    },
    "locations": [
      {
        "slug": "main",
        "name": "Demo location",
        "address": "Fictional address",
        "hours": "Daily · 9 AM–9 PM"
      }
    ],
    "menu": [
      {
        "name": "Tacos al pastor",
        "category": "Street tacos",
        "description": "Pineapple, chile, cilantro",
        "priceMinor": 1299,
        "available": true
      },
      {
        "name": "Birria de res",
        "category": "House specialties",
        "description": "Slow-braised beef, consommé",
        "priceMinor": 1699,
        "available": true
      }
    ]
  },
  {
    "schemaVersion": 1,
    "name": "Hierro Steakhouse",
    "slug": "hierro",
    "cuisines": [
      "Steakhouse"
    ],
    "businessModels": [
      "fine-dining"
    ],
    "currency": "USD",
    "language": "en",
    "timezone": "America/Chicago",
    "brand": {
      "theme": "steakhouse",
      "tagline": "An evening worth remembering.",
      "description": "A considered expression of fire and seasonality."
    },
    "locations": [
      {
        "slug": "main",
        "name": "Demo location",
        "address": "Fictional address",
        "hours": "Daily · 5 PM–10 PM"
      }
    ],
    "menu": [
      {
        "name": "Dry-aged ribeye",
        "category": "From the grill",
        "description": "Charcoal, herb butter",
        "priceMinor": 5800,
        "available": true
      }
    ]
  },
  {
    "schemaVersion": 1,
    "name": "Grano Coffee Lab",
    "slug": "grano",
    "cuisines": [
      "Coffee & pastries"
    ],
    "businessModels": [
      "coffee-shop"
    ],
    "currency": "USD",
    "language": "en",
    "timezone": "America/Chicago",
    "brand": {
      "theme": "coffee",
      "tagline": "Good mornings start here.",
      "description": "Small-batch coffee and things made with care."
    },
    "locations": [
      {
        "slug": "main",
        "name": "Demo location",
        "address": "Fictional address",
        "hours": "Daily · 7 AM–5 PM"
      }
    ],
    "menu": [
      {
        "name": "Flat white",
        "category": "Coffee",
        "description": "Double espresso, silky milk",
        "priceMinor": 475,
        "available": true
      }
    ]
  }
];
