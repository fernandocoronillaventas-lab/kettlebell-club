/* Static FIT download worker for Cloudflare. No credentials or personal data. */
const ROOT="https://fernandocoronillaventas-lab.github.io/kettlebell-club/";
export default {async fetch(request){
 const url=new URL(request.url);
 if(request.method!=="GET")return new Response("Method not allowed",{status:405});
 if(!/^\/(week\.json|day[1-5]\.fit)$/.test(url.pathname))return new Response("Not found",{status:404});
 try{
 const response=await fetch(ROOT+"garmin-sync/latest.json",{cache:"no-store"});
 if(!response.ok)throw Error("Catalog unavailable");
 const m=await response.json();
 if(m.schema!==1||!Array.isArray(m.files)||m.files.length!==5)throw Error("Invalid catalog");
 if(url.pathname==="/week.json")return Response.json({week:m.week,label:m.label,files:m.files.map(({hex,...f})=>f)},{headers:{"Cache-Control":"no-store"}});
 const i=Number(url.pathname[4])-1,h=m.files[i].hex;
 if(typeof h!=="string"||h.length>100000||! /^(?:[0-9a-f]{2})+$/.test(h))throw Error("Invalid FIT");
 const data=Uint8Array.from(h.match(/../g),x=>parseInt(x,16));
 return new Response(data,{headers:{"Content-Type":"application/fit","Cache-Control":"no-store","Content-Disposition":'attachment; filename="KB_'+m.week+'_'+(i+1)+'.fit"'}});
 }catch(e){return new Response("FIT unavailable",{status:503})}
}};
