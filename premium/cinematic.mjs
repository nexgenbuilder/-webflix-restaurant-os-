export const MAX_VIDEO=8000000,MAX_FONT=750000,MAX_BINARY_TOTAL=24000000;
export const kind=a=>a?.kind||'image';
export function inspectBinary(url,type){
 const max=type==='video'?MAX_VIDEO:MAX_FONT;
 if(typeof url!=='string'||url.length>max*1.34+100)throw Error('Media file exceeds size limit');
 const m=/^data:(video\/(?:mp4|webm)|font\/woff2);base64,([A-Za-z0-9+/]+={0,2})$/.exec(url);
 if(!m||m[2].length%4||(type==='video'?!m[1].startsWith('video/'):m[1]!=='font/woff2'))throw Error('Unsupported media format');
 let bytes;try{bytes=atob(m[2]);}catch{throw Error('Invalid media encoding');}
 if(bytes.length>max)throw Error('Media file exceeds size limit');
 const n=i=>bytes.charCodeAt(i);
 if(m[1]==='video/mp4'&&(bytes.length<16||bytes.slice(4,8)!=='ftyp'))throw Error('Invalid MP4 signature');
 if(m[1]==='video/webm'&&(bytes.length<16||![26,69,223,163].every((v,i)=>n(i)===v)))throw Error('Invalid WebM signature');
 if(m[1]==='font/woff2'&&(bytes.length<48||bytes.slice(0,4)!=='wOF2'||(n(8)*16777216+n(9)*65536+n(10)*256+n(11))!==bytes.length))throw Error('Invalid WOFF2 signature');
 return {bytes:bytes.length,mime:m[1]};
}
export const fontFamily=id=>'wf-'+id;
export function fontStyles(registry){return Object.values(registry).filter(a=>kind(a)==='font').map(a=>'@font-face{font-family:'+fontFamily(a.id)+';src:url("'+a.url+'") format("woff2");font-weight:'+a.weight+';font-style:'+a.fontStyle+';font-display:swap}').join('\n');}
