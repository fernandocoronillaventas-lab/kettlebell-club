/* KB Club history v2. Pure helpers; no network or credentials. */
(function(root){
 const fields=['rpe','hr','minutes','calories','hrmax','load','reps','notes','date','source','garminId','garminName','garminSyncedAt','updatedAt'];
 const obj=x=>x&&typeof x==='object'&&!Array.isArray(x)?x:{};
 const validNum=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
 function cleanRecord(x){const out={};x=obj(x);if(typeof x.done==='boolean')out.done=x.done;for(const k of fields){const v=x[k];if(typeof v==='string')out[k]=v.slice(0,1000);else if(typeof v==='number'&&Number.isFinite(v))out[k]=v}return out}
 function mergeLogs(...sources){
  const out={};for(const src of sources)for(const [week,rows] of Object.entries(obj(src))){if(!/^[a-zA-Z0-9_-]{1,40}$/.test(week)||['__proto__','constructor','prototype'].includes(week))continue;const dest=out[week]||(out[week]={});for(let i=0;i<7;i++){const row=cleanRecord(obj(rows)[i]);if(!Object.keys(row).length)continue;dest[i]={...(dest[i]||{}),...row}}}return out;
 }
 function activityDate(a){const d=String(a?.date||'').slice(0,10);if(!/^\d{4}-\d{2}-\d{2}$/.test(d))return null;const t=new Date(d+'T12:00:00Z');return Number.isFinite(+t)&&t.toISOString().slice(0,10)===d?d:null}
 function activityKey(a){const id=a?.activityId??a?.id;return (typeof id==='string'&&id.trim()||typeof id==='number'&&Number.isFinite(id))?'id:'+String(id).slice(0,150):'sig:'+JSON.stringify([String(a?.date||'').slice(0,35),String(a?.name||'').slice(0,150),Number(a?.duration)||0])}
 function strength(a){const text=[a?.name,a?.activityType,a?.type].filter(v=>typeof v==='string').join(' ');return /kettlebell|\bKB\b|hiit|strength|fuerza|pesas rusas|entrenamiento funcional/i.test(text)&&!/(nataci[oó]n|swim|cycling|ciclismo|running|carrera|walk|caminata)/i.test(text)&&validNum(a?.duration)&&a.duration>=600}
 function named(a){return /kettlebell|\bKB\b|pesas rusas/i.test(String(a?.name||''))}
 function unique(rows){const m=new Map();for(const a of rows||[]){if(!activityDate(a)||!validNum(a.duration)||a.duration<=0)continue;m.set(activityKey(a),a)}return [...m.values()]}
 function matchDay(rows,date){return unique(rows).filter(a=>activityDate(a)===date&&strength(a))}
 function applyActivity(old,a,now){const next={...cleanRecord(old),done:true,date:activityDate(a),source:'garmin',garminId:activityKey(a),garminName:String(a.name||'Actividad Garmin').slice(0,250),garminSyncedAt:now};next.minutes=Math.round(a.duration/60);for(const [key,values] of [['calories',[a.calories]],['hr',[a.avgHR]],['hrmax',[a.maxHR]],['load',[a.trainingLoad]]]){const v=values.find(validNum);if(v!==undefined)next[key]=Math.round(v);else if(old?.source==='garmin'&&old.garminId!==next.garminId)delete next[key]}return next}
 function chooseAutomatic(rows,date,old,allowGeneric,used){const candidates=matchDay(rows,date).filter(a=>!used.has(activityKey(a))||old?.garminId===activityKey(a));if(old?.garminId){return candidates.find(a=>activityKey(a)===old.garminId)||null}if(candidates.length!==1)return null;return named(candidates[0])||allowGeneric?candidates[0]:null}
 function openDB(){return new Promise((resolve,reject)=>{if(!root.indexedDB){reject(Error('IndexedDB no disponible'));return}const q=root.indexedDB.open('kbClubHistory',1);q.onupgradeneeded=()=>{if(!q.result.objectStoreNames.contains('archive'))q.result.createObjectStore('archive')};q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);q.onblocked=()=>reject(Error('Respaldo bloqueado'))})}
 async function readBackup(){const db=await openDB();try{return await new Promise((resolve,reject)=>{const q=db.transaction('archive','readonly').objectStore('archive').get('logs');q.onsuccess=()=>resolve(q.result||{});q.onerror=()=>reject(q.error)})}finally{db.close()}}
 async function writeBackup(logs){const db=await openDB();try{await new Promise((resolve,reject)=>{const t=db.transaction('archive','readwrite'),store=t.objectStore('archive'),q=store.get('logs');q.onsuccess=()=>store.put(mergeLogs(q.result,logs),'logs');t.oncomplete=resolve;t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error)})}finally{db.close()}}
 root.KB_HISTORY={cleanRecord,mergeLogs,activityDate,activityKey,strength,named,unique,matchDay,applyActivity,chooseAutomatic,readBackup,writeBackup};
})(typeof window==='undefined'?globalThis:window);
