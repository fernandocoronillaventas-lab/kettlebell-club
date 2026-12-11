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
 const fingerprint=o=>{let h=2166136261;for(const c of JSON.stringify(o)){h=Math.imul(h^c.charCodeAt(0),16777619)>>>0}return h.toString(16).padStart(8,'0')};
 const rev=first?9:(Number.isInteger(week.revision)&&week.revision>0?week.revision:1);
 const titleFor=(slot,label,steps)=>{const day=iso(slot<=7?slot-1:slot-3).slice(5);const tag=' R'+rev+'-'+fingerprint(steps).slice(0,5);return ascii('KB '+day+' '+ascii(label).slice(0,31-9-tag.length)+tag)};
 const fitStamp=(slot,steps)=>stamp+slot*86400+(parseInt(fingerprint(steps).slice(0,6),16)%86399);
 const hex=a=>Array.from(a,x=>x.toString(16).padStart(2,'0')).join('');
 function active(d){for(const b of d.blocks)for(const [n] of b.items)if(ex[n]?.status!=='active')throw Error('Inactive exercise '+n)}
 function entry(slot,day,title,expected,r){if(r.total!==expected||F.crc16(r.data)!==0||r.data.length>50000)throw Error('Invalid FIT '+slot);return {slot,day,name:title,seconds:r.total,date:iso(slot<=7?slot-1:slot-3),hex:hex(r.data)}}
 if(!Array.isArray(week.days)||week.days.length!==5)throw Error('Expected 5 days');
 const files=week.days.map((d,i)=>{
  if(d.day!==names[i]||d.date!==Number(iso(i).slice(-2))||d.total<35||d.total>40)throw Error('Invalid day '+i);
  active(d);
  const steps=F.steps(d,ex),title=titleFor(i+1,d.name,steps);
  return entry(i+1,d.day,title,d.total*60,F.encode(d,ex,title,fitStamp(i+1,steps),62));
 });
 const weekend=week.weekend===undefined?W.DEFAULT:week.weekend;
 if(!W.valid(weekend,ex))throw Error('Invalid weekend');
 const optional=[];
 weekend.forEach((d,i)=>{
  const home=d.home,day={day:d.day,date:100+i,name:home.name,warmup:180,cooldown:180,transition:0,blocks:[{label:home.name,mode:'interval',work:home.work,rest:home.rest,rounds:home.rounds,items:home.items}]};
  const seconds=360+(home.work+home.rest)*home.rounds*home.items.length;
  const homeSteps=F.steps(day,ex),title=titleFor(i+6,'Casa',homeSteps);
  optional.push(entry(i+6,d.day,title,seconds,F.encode(day,ex,title,fitStamp(i+6,homeSteps),62)));
  const steps=[{name:'Calentamiento',sec:180,intensity:2,notes:'Caminata suave',type:0,target:0},{name:'Trote o caminata',sec:(d.run.minutes-6)*60,intensity:0,notes:d.run.cue+' Distancia orientativa.',type:0,target:0},{name:'Vuelta a la calma',sec:180,intensity:3,notes:'Camina suave',type:0,target:0}];
  const runTitle=titleFor(i+8,'Trote',steps);
  optional.push(entry(i+8,d.day,runTitle,d.run.minutes*60,F.encodeSteps(steps,runTitle,110+i,fitStamp(i+8,steps),1)));
 });
 optional.sort((a,b)=>a.slot-b.slot);
 return {schema:1,week:(first?'2026w01':week.id)+'-r'+rev+'-'+fingerprint([...files,...optional].map(f=>f.hex)),label:week.label,start,end:iso(6),files,optional};
}
if(typeof module!=='undefined'){module.exports=build;if(require.main===module){
 const fs=require('fs'),vm=require('vm'),w={};for(const p of ['garmin-fit.js','exercise-library.js','weekend.js'])vm.runInNewContext(fs.readFileSync(p,'utf8'),{window:w,Uint8Array,Date});
 const app=fs.readFileSync('index.html','utf8'),days=JSON.parse(app.match(/let DAYS=(\[.*?\]);/s)[1]),weeks=JSON.parse(fs.readFileSync('weeks.json','utf8'));
 const firstWeekend=JSON.parse(app.match(/const FIRST=\{id:'2026w01',label:'[^']+',days:DAYS,weekend:(\[[\s\S]*?\])\};/)[1]);
 const first={id:'2026w01',label:'7–13 diciembre 2026 · revisión 9',days,weekend:firstWeekend};
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Mexico_City',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const now=new Date(today+'T12:00:00Z');now.setUTCDate(now.getUTCDate()-((now.getUTCDay()+6)%7));const monday=now.toISOString().slice(0,10);
 const id=process.argv[2]||(monday==='2026-12-07'?first.id:monday);
 const week=id===first.id?first:weeks.find(x=>x.id===id);if(!week)throw Error('Week not published: '+id);
 const path='garmin-sync/latest.json',previous=fs.existsSync(path)?JSON.parse(fs.readFileSync(path,'utf8')):null;
 const m=build({week,first:id===first.id,ex:w.KB_LIBRARY.exercises,F:w.KB_FIT,W:w.KB_WEEKEND,previous});
 fs.mkdirSync('garmin-sync',{recursive:true});fs.writeFileSync(path,JSON.stringify(m)+'\n');console.log(m.week,m.files.length,m.optional.length);
}}
