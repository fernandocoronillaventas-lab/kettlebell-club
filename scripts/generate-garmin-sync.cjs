// Run from repository root: node scripts/generate-garmin-sync.cjs
const fs=require('fs'),vm=require('vm');const w={};for(const p of ['garmin-fit.js','exercise-library.js'])vm.runInNewContext(fs.readFileSync(p,'utf8'),{window:w,Uint8Array,Date});
const html=fs.readFileSync('app-v68.html','utf8'),days=JSON.parse(html.match(/let DAYS=(\[.*?\]);/s)[1]);const weeks=JSON.parse(fs.readFileSync('weeks.json','utf8'));
const week=weeks.length?weeks.slice().sort((a,b)=>a.id.localeCompare(b.id)).at(-1):{id:'2026w01',label:'7–11 diciembre 2026',days};
if(!/^[a-zA-Z0-9_-]+$/.test(week.id)||week.days.length!==5)throw Error('Invalid week');
const manifest={schema:1,week:week.id,label:week.label,files:week.days.map((d,i)=>{for(const b of d.blocks)for(const [n] of b.items)if(w.KB_LIBRARY.exercises[n]?.status!=='active')throw Error('Inactive exercise '+n);const r=w.KB_FIT.encode(d,w.KB_LIBRARY.exercises,'KB '+d.day+' '+d.name,Math.floor(Date.now()/1000)-631065600,62);if(r.total!==d.total*60||w.KB_FIT.crc16(r.data)!==0)throw Error('Invalid FIT');return {day:d.day,name:'KB '+d.day+' '+d.name,seconds:r.total,hex:Buffer.from(r.data).toString('hex')}})};
fs.mkdirSync('garmin-sync',{recursive:true});fs.writeFileSync('garmin-sync/latest.json',JSON.stringify(manifest)+'\n');
for(let i=0;i<5;i++)fs.writeFileSync('garmin-sync/day'+(i+1)+'.fit',Buffer.from(manifest.files[i].hex,'hex'));
