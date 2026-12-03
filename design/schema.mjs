export const palettes=['terracotta','midnight','botanical','citrus','ocean','paper'];
export const typography=['editorial','modern','classic'];
export const heroLayouts=['centered','editorial','split'];
export const menuLayouts=['list','grid'];
export const types=['hero','story','menu','locations','cta'];
export function validateDesign(p){
 const object=(v,keys)=>{if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).some(k=>!keys.includes(k)))throw Error('Unsupported design property');};
 object(p,['version','palette','typography','heroLayout','menuLayout','sections']);
 if(p.version!==1||!palettes.includes(p.palette)||!typography.includes(p.typography)||!heroLayouts.includes(p.heroLayout)||!menuLayouts.includes(p.menuLayout))throw Error('Unsupported design settings');
 if(!Array.isArray(p.sections)||p.sections.length<1||p.sections.length>5)throw Error('Invalid section count');
 const seen=new Set();
 for(const s of p.sections){object(s,['type','heading','body']);if(!types.includes(s.type)||seen.has(s.type))throw Error('Invalid or duplicate section');if(typeof s.heading!=='string'||s.heading.length>180||typeof s.body!=='string'||s.body.length>2000)throw Error('Invalid section copy');seen.add(s.type);}
 if(!seen.has('hero'))throw Error('Hero required');
 return JSON.parse(JSON.stringify(p));
}
const section=type=>({type,heading:'',body:''});
const make=(palette,typography,heroLayout,menuLayout,order)=>({version:1,palette,typography,heroLayout,menuLayout,sections:order.map(section)});
export const presets=[
 {name:'Cantina / bold',design:make('terracotta','modern','centered','grid',['hero','menu','story','locations','cta'])},
 {name:'Fine dining / editorial',design:make('midnight','classic','editorial','list',['hero','story','menu','locations'])},
 {name:'Coffee / botanical',design:make('botanical','modern','split','grid',['hero','menu','locations','story'])},
 {name:'Fast casual / citrus',design:make('citrus','modern','split','grid',['hero','menu','cta','locations'])},
 {name:'Coastal / ocean',design:make('ocean','editorial','centered','list',['hero','story','locations','menu'])},
 {name:'Bakery / paper',design:make('paper','editorial','editorial','grid',['hero','menu','story','cta','locations'])}
];
export const defaultDesign=theme=>validateDesign(presets[theme==='steakhouse'?1:theme==='coffee'?2:0].design);
