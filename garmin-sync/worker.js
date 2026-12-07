// Kettlebell Club Sync 1.1. Public workouts only. Backward-compatible v1 endpoints.
const ROOT="https://fernandocoronillaventas-lab.github.io/kettlebell-club/";
export default {async fetch(request){
 const url=new URL(request.url),p=url.pathname,headers={"Cache-Control":"no-store"};
 if(request.method!=="GET")return new Response("Method not allowed",{status:405});
 if(p==="/")return Response.json({application:"Kettlebell Club Sync",version:"1.1",status:"online"},{headers});
 const v2=p==="/v2/week.json",v1=p==="/week.json",match=p.match(/^\/day([1-9])\.fit$/);
 if(!v1&&!v2&&!match)return new Response("Not found",{status:404});
 try{
  const r=await fetch(ROOT+"garmin-sync/latest.json",{cache:"no-store"});if(!r.ok)throw Error("Catalog unavailable");
  const m=await r.json();if(m.schema!==1||!Array.isArray(m.files)||m.files.length!==5)throw Error("Invalid catalog");
  const pub=({hex,...f})=>f;
  if(v1)return Response.json({week:m.week,label:m.label,files:m.files.map(pub)},{headers});
  if(v2){
   if(!m.start||!m.end||!Array.isArray(m.optional)||m.optional.length!==4)throw Error("V2 not ready");
   return Response.json({week:m.week,start:m.start,end:m.end,files:[...m.files,...m.optional].map(pub)},{headers});
  }
  if(url.searchParams.has("week")&&url.searchParams.get("week")!==m.week)return new Response("Week changed",{status:409,headers});
  const i=Number(match[1]),f=i<=5?m.files[i-1]:m.optional?.find(f=>f.slot===i),h=f?.hex;
  if(typeof h!=="string"||h.length>100000||!/^(?:[0-9a-f]{2})+$/.test(h))return new Response("FIT unavailable",{status:404,headers});
  const bytes=Uint8Array.from(h.match(/../g),x=>parseInt(x,16));
  return new Response(bytes,{headers:{...headers,"Content-Type":"application/fit","Content-Disposition":'attachment; filename="KB_'+m.week+'_'+i+'.fit"'}});
 }catch(e){return new Response("FIT unavailable",{status:503,headers})}
}};
