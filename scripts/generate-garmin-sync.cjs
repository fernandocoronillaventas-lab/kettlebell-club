/* Deterministic weekly FIT feed. v1 keeps exactly five files; v2 includes optional sessions. */
function build({week,first,ex,F,W,previous}){
 const start=first?'2026-12-07':week.id;
 if(!/^\d{4}-\d{2}-\d{2}$/.test(start))throw Error('Week must use ISO Monday');
 const date=new Date(start+'T12:00:00Z');
 if(!Number.isFinite(+date)||date.toISOString().slice(0,10)!==start||date.getUTCDay()!==1)throw Error('Invalid Monday');
 const names=['Lunes','Martes','Miércoles','Jueves','Viernes'];
 const iso=i=>new Date(+date+i*86400000).toISOString().slice(0,10);
 const stamp=Math.floor(+date/1000)-631065600;
 const ascii=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^\x20-\x7e]/g,' ').slice(0,31);
 const hex=a=>Array.from(a,x=>x.toString(16).padStart(2,'0')).join('');
 function active(d){for(const b of d.blocks)for(const [n] of b.items)if(ex[n]?.status!=='active')throw Error('Inactive exercise '+n)}
 function entry(slot,day,title,expected,r){if(r.total!==expected||F.crc16(r.data)!==0||r.data.length>50000)throw Error('Invalid FIT '+slot);return {slot,day,name:title,seconds:r.total,date:iso(slot<=7?slot-1:slot-3),hex:hex(r.data)}}
 if(!Array.isArray(week.days)||week.days.length!==5)throw Error('Expected 5 days');
 const files=week.days.map((d,i)=>{
  if(d.day!==names[i]||d.date!==Number(iso(i).slice(-2))||d.total<35||d.total>40)throw Error('Invalid day '+i);
  active(d);
  if(first&&((i<3&&['2026w01-r2','2026w01-r3','2026w01-r4','2026w01-r5','2026w01-r6','2026w01-r7','2026w01-r8'].includes(previous?.week))||(i===3&&['2026w01-r7','2026w01-r8'].includes(previous?.week)))&&previous.files?.length===5){
   const f=previous.files[i],bytes=Uint8Array.from(f.hex.match(/../g),v=>parseInt(v,16));
   if(F.crc16(bytes)!==0||f.seconds!==d.total*60)throw Error('Invalid first-week FIT');
   return {...f,slot:i+1,date:iso(i),name:ascii(f.name)};
  }
  if(first&&i<3)throw Error('Completed Mon–Wed FIT must be preserved');
  const title=ascii(first?'KB '+String(d.date)+' Dic '+['','','Upper body','Full body flow','HYROX'][i]+' R8':'KB '+start+' '+d.day+' '+d.name);
  return entry(i+1,d.day,title,d.total*60,F.encode(d,ex,title,stamp+i+(first?21600:0),62));
 });
 const weekend=week.weekend===undefined?W.DEFAULT:week.weekend;
 if(!W.valid(weekend,ex))throw Error('Invalid weekend');
 const optional=[];
 weekend.forEach((d,i)=>{
  const home=d.home,day={day:d.day,date:100+i,name:home.name,warmup:180,cooldown:180,transition:0,blocks:[{label:home.name,mode:'interval',work:home.work,rest:home.rest,rounds:home.rounds,items:home.items}]};
  const seconds=360+(home.work+home.rest)*home.rounds*home.items.length;
  const title=ascii('KB '+iso(i+5)+' Casa'+(first?' R2':''));
  optional.push(entry(i+6,d.day,title,seconds,F.encode(day,ex,title,stamp+5+i+(first?3600:0),62)));
  const runTitle=ascii('KB '+iso(i+5)+' Trote');
  const steps=[{name:'Calentamiento',sec:180,intensity:2,notes:'Caminata suave',type:0,target:0},{name:'Trote o caminata',sec:(d.run.minutes-6)*60,intensity:0,notes:d.run.cue+' Distancia orientativa.',type:0,target:0},{name:'Vuelta a la calma',sec:180,intensity:3,notes:'Camina suave',type:0,target:0}];
  const oldRun=first?previous?.optional?.find(x=>x.slot===i+8&&x.name===runTitle&&x.seconds===d.run.minutes*60):null;
  if(oldRun&&F.crc16(Uint8Array.from(oldRun.hex.match(/../g),v=>parseInt(v,16)))===0)optional.push(oldRun);else optional.push(entry(i+8,d.day,runTitle,d.run.minutes*60,F.encodeSteps(steps,runTitle,110+i,stamp+7+i,1)));
 });
 optional.sort((a,b)=>a.slot-b.slot);
 return {schema:1,week:first?'2026w01-r8':week.id,label:week.label,start,end:iso(6),files,optional};
}
if(typeof module!=='undefined'){module.exports=build;if(require.main===module){
 const fs=require('fs'),vm=require('vm'),w={};for(const p of ['garmin-fit.js','exercise-library.js','weekend.js'])vm.runInNewContext(fs.readFileSync(p,'utf8'),{window:w,Uint8Array,Date});
 const app=fs.readFileSync('app-v68.html','utf8'),days=JSON.parse(app.match(/let DAYS=(\[.*?\]);/s)[1]),weeks=JSON.parse(fs.readFileSync('weeks.json','utf8'));
 const firstWeekend=JSON.parse(app.match(/const FIRST=\{id:'2026w01',label:'[^']+',days:DAYS,weekend:(\[[\s\S]*?\])\};/)[1]);
 const first={id:'2026w01',label:'7–13 diciembre 2026 · revisión 8',days,weekend:firstWeekend};
 const id=process.argv[2]||weeks.map(x=>x.id).filter(x=>/^\d{4}-\d{2}-\d{2}$/.test(x)).sort().at(-1)||first.id;
 const week=id===first.id?first:weeks.find(x=>x.id===id);if(!week)throw Error('Week not published: '+id);
 const path='garmin-sync/latest.json',previous=fs.existsSync(path)?JSON.parse(fs.readFileSync(path,'utf8')):null;
 const m=build({week,first:id===first.id,ex:w.KB_LIBRARY.exercises,F:w.KB_FIT,W:w.KB_WEEKEND,previous});
 fs.mkdirSync('garmin-sync',{recursive:true});fs.writeFileSync(path,JSON.stringify(m)+'\n');console.log(m.week,m.files.length,m.optional.length);
}}
