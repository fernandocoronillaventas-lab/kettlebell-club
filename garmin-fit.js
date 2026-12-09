/* Garmin FIT workout export, using published FIT profile fields. */
(function(root){
'use strict';
const ascii=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^\x20-\x7e]/g,' ');
const raw=s=>Array.from(ascii(s),c=>c.charCodeAt(0));
const b=(n,k)=>Array.from({length:k},(_,i)=>(n>>>(8*i))&255);
const fixed=(s,n)=>{let a=new Uint8Array(n);a.set(raw(s).slice(0,n-1));return [...a]};
const crc16=a=>{let c=0;for(const x of a){c^=x;for(let j=0;j<8;j++)c=(c&1)?(c>>>1)^0xa001:c>>>1}return c};
const crc32=a=>{let c=0xffffffff;for(const x of a){c^=x;for(let j=0;j<8;j++)c=(c>>>1)^((c&1)?0xedb88320:0)}return (c^0xffffffff)>>>0};
const join=(...parts)=>{const a=new Uint8Array(parts.reduce((n,x)=>n+x.length,0));let p=0;for(const x of parts){a.set(x,p);p+=x.length}return a};
function steps(day,ex){
 const out=[];const time=(name,sec,intensity,notes='')=>{if(!Number.isInteger(sec)||sec<0||sec>3600)throw Error('Duracion no valida');if(sec)out.push({name,sec,intensity,notes,type:0,target:0})};
 if(day.warmupSteps?.length){for(const [name,sec,note] of day.warmupSteps)time(name,sec,2,note)}else time(day.structure==='v3'?'Movilidad articular':'Calentamiento',day.warmup??300,2,'Movilidad suave y ensayo sin carga');
 for(let i=0;i<day.blocks.length;i++){const x=day.blocks[i];if(i)time('Transicion',day.transition,4);const start=out.length;
 if(['interval','emom','tabata','series'].includes(x.mode)){if(x.mode==='emom'&&(![60,120,180].includes(x.work)||x.rest!==0))throw Error('EMOM invalido');if(x.mode==='tabata'&&(x.work!==20||x.rest!==10||x.rounds*x.items.length!==8))throw Error('Tabata invalido');for(const [name,reps] of x.items){time((x.mode==='emom'?(x.work===60?'EMOM ':'E'+x.work/60+'MOM '):x.mode==='tabata'?'Tabata ':x.mode==='series'?'Serie ':'')+name,x.work,x.stage==='activation'?2:0,(ex[name]?.es||name)+' | '+reps+' | '+(x.stage==='activation'?'Sin pesa; esfuerzo suave':(ex[name]?.eq||''))+(x.mode==='emom'?' | Descansa el resto del intervalo.':''));time('Descanso',x.rest,1)}}
 else if(x.mode==='ladder'){if(!Array.isArray(x.ladder)||x.ladder.length!==x.rounds)throw Error('Ladder invalido');for(const reps of x.ladder){time('Ladder '+reps+' reps',x.work,0,x.items.map(([n])=>n+' '+reps+' reps').join('; '));time('Descanso',x.rest,1)}}
 else if(x.mode==='complex'||x.mode==='amrap'){time(x.mode==='complex'?'Complex '+(i+1):'AMRAP '+(i+1),x.work,0,x.items.map(([n,r])=>n+' '+r).join('; ')+'; '+(x.mode==='complex'?'Descansa el tiempo restante.':'Repite a ritmo tecnico.'));time('Descanso',x.rest,1)}else throw Error('Bloque no compatible');
 if(!Number.isInteger(x.rounds)||x.rounds<1||x.rounds>30||out.length===start)throw Error('Rondas no validas');
 if(x.rounds>1&&x.mode!=='ladder')out.push({name:'Repetir x'+x.rounds,sec:start,intensity:0,notes:'Repite el bloque '+x.rounds+' veces',type:6,target:x.rounds});}
 time('Vuelta a la calma',day.cooldown??300,3,'Respiracion y movilidad suave');return out;
}
function totalSeconds(a){const sums=[];for(let i=0;i<a.length;i++){const s=a[i];sums.push(s.type===6?(s.target-1)*sums.slice(s.sec,i).reduce((x,y)=>x+y,0):s.sec)}return sums.reduce((x,y)=>x+y,0)}
function encode(day,ex,name,stamp=Math.floor(Date.now()/1000)-631065600,sport=62){
 return encodeSteps(steps(day,ex),name,day.date,stamp,sport)}
function encodeSteps(a,name,date,stamp=Math.floor(Date.now()/1000)-631065600,sport=62){if(a.length>50)throw Error('Mas de 50 pasos FIT');const payload=[];
 const def=(local,global,fields)=>payload.push(0x40|local,0,0,...b(global,2),fields.length,...fields.flat());
 const row=(local,...fields)=>payload.push(local,...fields.flat());
 def(0,0,[[0,1,0],[1,2,0x84],[4,4,0x86],[5,2,0x84]]);row(0,[5],b(255,2),b(stamp,4),b(date||1,2));
 def(1,26,[[4,1,0],[6,2,0x84],[8,32,7],[11,1,0]]);row(1,[sport],b(a.length,2),fixed(name,32),[sport===62?70:0]);
 def(2,27,[[254,2,0x84],[0,32,7],[1,1,0],[2,4,0x86],[3,1,0],[4,4,0x86],[7,1,0],[8,192,7]]);
 a.forEach((s,i)=>row(2,b(i,2),fixed(s.name,32),[s.type],b(s.type===6?s.sec:s.sec*1000,4),[2],b(s.target,4),[s.intensity],fixed(s.notes,192)));
 const head=[14,0x10,...b(2100,2),...b(payload.length,4),46,70,73,84];head.push(...b(crc16(head),2));const file=join(head,payload);return {data:join(file,b(crc16(file),2)),steps:a,total:totalSeconds(a)};
}
function zip(files){const local=[],central=[];let pos=0;for(const f of files){const name=raw(f.name),data=f.data,crc=crc32(data),size=data.length;const h=join(b(0x04034b50,4),b(20,2),b(0,2),b(0,2),b(0,2),b(33,2),b(crc,4),b(size,4),b(size,4),b(name.length,2),b(0,2),name);local.push(h,data);central.push(join(b(0x02014b50,4),b(20,2),b(20,2),b(0,2),b(0,2),b(0,2),b(33,2),b(crc,4),b(size,4),b(size,4),b(name.length,2),b(0,2),b(0,2),b(0,2),b(0,2),b(0,4),b(pos,4),name));pos+=h.length+size}const c=join(...central);return join(...local,c,join(b(0x06054b50,4),b(0,2),b(0,2),b(files.length,2),b(files.length,2),b(c.length,4),b(pos,4),b(0,2)))}
root.KB_FIT={steps,totalSeconds,encode,encodeSteps,zip,crc16,crc32};
})(typeof window==='undefined'?globalThis:window);
