const BASE = 'https://personal.connectapi.garmin.com';
const APP = 'https://fernandocoronillaventas-lab.github.io';
const security = {
  'Cache-Control': 'private, no-store',
  'Referrer-Policy': 'same-origin',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"
};
const cors = {
  'Access-Control-Allow-Origin': APP,
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Vary': 'Origin'
};
const esc = x => String(x ?? '').replace(/[&<>"']/g,c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const n = (...v) => {for(const x of v){if(typeof x!=='number'&&!(typeof x==='string'&&x.trim()!==''))continue;const y=Number(x);if(Number.isFinite(y)&&y>=0)return y}return null};
const hr = (...v) => n(...v.filter(x=>Number(x)>0&&Number(x)<=250));
function json(data,status=200,allowed=false) {
  return Response.json(data,{status,headers:{...security,...(allowed?cors:{})}});
}
function page(message,status=200,data=null) {
  const metrics = data ? Object.entries(data.metrics).map(([k,v]) => `<li>${esc(k)}: ${esc(v ?? 'Sin datos')}</li>`).join('') : '';
  const activities = data ? data.activities.map(a=>`<li>${esc(a.name)} · ${esc(a.date)} · ${esc(a.duration==null?'Sin datos':Math.round(a.duration/60)+' min')}</li>`).join('') : '';
  return new Response(`<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Garmin · Kettlebell Club</title><style>body{background:#101b1b;color:#f2f7f4;font:16px system-ui;padding:24px}main{max-width:580px;margin:auto}h2,a{color:#d9f29a}input,button{box-sizing:border-box;width:100%;padding:14px;margin:8px 0;border-radius:10px;font:inherit}button{background:#d9f29a;color:#101b1b;border:0;font-weight:bold}li{margin:8px 0}</style><main><h2>● KETTLEBELL CLUB</h2><h1>Garmin · Panel privado v7</h1><p>${esc(message)}</p>${data?`<ul>${metrics}</ul><h3>Actividades</h3><ul>${activities}</ul>`:''}<form method="POST" action="/"><input type="password" name="token" placeholder="Clave privada de Kettlebell" required autocomplete="off" maxlength="512"><button>Sincronizar Garmin</button></form><p><a href="${APP}/kettlebell-club/anatomia.html?v=81">Volver a Kettlebell Club</a></p></main></html>`,{status,headers:{...security,'Content-Type':'text/html; charset=utf-8'}});
}
function dateMX(offset=0) {
  const p=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Mexico_City',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
  const get=k=>p.find(x=>x.type===k).value;
  const d=new Date(`${get('year')}-${get('month')}-${get('day')}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate()+offset);return d.toISOString().slice(0,10);
}
async function authorized(token,secret) {
  if(typeof token!=='string'||token.length>512)return false;
  const e=new TextEncoder();
  const [a,b]=await Promise.all([crypto.subtle.digest('SHA-256',e.encode(token)),crypto.subtle.digest('SHA-256',e.encode(secret))]);
  return crypto.subtle.timingSafeEqual(a,b);
}
async function read(path,token,timeout=20000) {
  try {
    const r=await fetch(BASE+path,{headers:{Authorization:'Bearer '+token,Accept:'application/json'},redirect:'manual',signal:AbortSignal.timeout(timeout)});
    return {status:r.status,data:r.ok&&r.status!==204?await r.json():null};
  }catch{return {status:502,data:null};}
}
// Garmin's directWorkoutRpe stores the user's 1–10 rating times ten.
function recordedRpe(...values){for(const x of values){const v=n(x);if(v!==null&&v>=10&&v<=100&&v%10===0)return v/10}return null}
function dailyCalories(d){
 const total=n(d.totalKilocalories,d.totalCalories),rest=n(d.bmrKilocalories,d.restingKilocalories,d.restingCalories);
 const active=n(...[d.activeKilocalories,d.activeCalories].filter(x=>n(x)>0),d.activeKilocalories,d.activeCalories);
 const derived=total!==null&&rest!==null&&total>=rest?total-rest:null;
 // Never substitute total activity calories for active daily calories.
 return {calories:total,restingCalories:rest,activeCalories:active===null?derived:active,activeCaloriesSource:active!==null?'garmin':derived!==null?'derived':null,activeCaloriesDerived:derived};
}
function activityRecord(x,detail={}){
 const z=detail.summaryDTO||detail||{};
 const total=n(x.calories,z.calories),active=n(x.activeKilocalories,x.activeCalories,z.activeKilocalories,z.activeCalories),rest=n(x.bmrKilocalories,x.restingCalories,z.bmrKilocalories,z.restingCalories);
 return {name:String(x.activityName||x.activityType?.typeKey||'Actividad').slice(0,200),date:String(x.startTimeLocal||'').slice(0,40),duration:n(x.duration,z.duration),calories:total,activeCalories:active===null&&total!==null&&rest!==null&&total>=rest?total-rest:active,avgHR:hr(x.averageHR,x.averageHeartRate,x.avgHR,x.averageHeartRateInBeatsPerMinute,z.averageHR,z.averageHeartRate),maxHR:hr(x.maxHR,x.maxHeartRate,x.maximumHeartRate,x.maxHeartRateInBeatsPerMinute,z.maxHR,z.maxHeartRate),trainingLoad:n(x.activityTrainingLoad,x.trainingLoad,z.activityTrainingLoad,z.trainingLoad),rpe:recordedRpe(x.directWorkoutRpe,z.directWorkoutRpe),activityType:String(x.activityType?.typeKey||x.activityType||'').slice(0,100)};
}
async function stats(key) {
  const r=await fetch(BASE+'/personalapitoken-service/personal-api/personal-api-key/token',{method:'POST',headers:{Authorization:'ApiKey '+key.trim(),Accept:'*/*'},redirect:'manual',signal:AbortSignal.timeout(20000)});
  if(!r.ok)throw Error('Garmin autenticación HTTP '+r.status);
  const token=(await r.text()).trim();
  if(!/^[\w-]+\.[\w-]+\.[\w-]+$/.test(token))throw Error('Formato de token no válido');
  const today=dateMX(),from=dateMX(-6);
  const [daily,sleep,hrv,activity]=await Promise.all([
    read('/usersummary-service/usersummary/daily?calendarDate='+today,token),
    read('/sleep-service/sleep/dailySleep?date='+today,token),
    read('/hrv-service/hrv/'+today,token),
    read('/activitylist-service/activities/search/activities?start=0&limit=10&startDate='+from+'&endDate='+today,token)
  ]);
  const d=daily.data||{},s=sleep.data?.dailySleepDTO||sleep.data||{},h=hrv.data?.hrvSummary||{};
  const metrics={bodyBattery:n(d.bodyBatteryMostRecentValue),stress:n(d.averageStressLevel),restingHR:n(d.restingHeartRate),sleepSeconds:n(s.sleepTimeSeconds),hrv:n(h.lastNightAvg),steps:n(d.totalSteps),...dailyCalories(d)};
  const rows=(Array.isArray(activity.data)?activity.data:[]).slice(0,10);
  // Detail reads are restricted to recent KB/strength activities. A denied or
  // unavailable detail endpoint must not block the original summary.
  const eligible=rows.filter(x=>/kettlebell|\bKB\b|hiit|strength|fuerza|pesas rusas/i.test(String(x.activityName||'')+' '+String(x.activityType?.typeKey||''))&&/^\d+$/.test(String(x.activityId||''))).slice(0,5);
  const details=await Promise.all(eligible.map(async x=>[x.activityId,(await read('/activity-service/activity/'+String(x.activityId),token,8000)).data||{}]));
  const byId = new Map();
  for (const [id, detail] of details) byId.set(id, detail);
  const activities=rows.map(x=>activityRecord(x,byId.get(x.activityId)||{}));
  return {schema:7,date:today,metrics,activities,partial:[daily,sleep,hrv,activity].some(x=>x.status!==200)||Object.values(metrics).some(x=>x===null)};
}
export default {async fetch(request,env) {
  const url=new URL(request.url),api=url.pathname==='/api/garmin',origin=request.headers.get('Origin'),allowed=origin===APP;
  if(api&&!allowed)return json({error:'Origen no permitido'},403);
  if(api&&request.method==='OPTIONS')return new Response(null,{status:204,headers:{...security,...cors}});
  if(!api&&url.pathname!=='/')return page('Ruta no disponible.',404);
  if(!api&&request.method==='GET')return page('Introduce tu clave privada para consultar Garmin.');
  const reply=(message,status)=>api?json({error:message},status,true):page(message,status);
  if(request.method!=='POST')return reply('Método no permitido.',405);
  if(!api&&origin!==url.origin)return reply('Origen no permitido. Abre directamente en Chrome o Safari.',403);
  if(!env.GARMIN_API_KEY||!env.KB_ACCESS_TOKEN)return reply('Faltan variables secretas.',503);
  let token;
  try{token=api?(await request.json()).token:(await request.formData()).get('token');}catch{return reply('Solicitud incorrecta.',400);}
  if(!await authorized(token,env.KB_ACCESS_TOKEN))return reply('Clave privada incorrecta.',401);
  try{const result=await stats(env.GARMIN_API_KEY);return api?json(result,200,true):page('Consulta Garmin completada.',200,result);}catch{return reply('No se pudo consultar Garmin.',502);}
}};