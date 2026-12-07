/* Kettlebell Club · real BVH motion retargeting, experimental.
   Preserves target bind lengths; source frame 0 is a calibration pose for CMU. */
export function createRetargeter(THREE, model, skin, bvh, options={}){
 const V=()=>new THREE.Vector3(), Q=()=>new THREE.Quaternion(), pos=b=>b.getWorldPosition(V()), quat=b=>b.getWorldQuaternion(Q());
 const norm=s=>s.toLowerCase().replace(/[^a-z0-9]/g,'');
 const sb=bvh.skeleton.bones,tb=skin.skeleton.bones,source=sb[0],srcMap=new Map(sb.map(b=>[norm(b.name),b])),targetMap=new Map(tb.map(b=>[norm(b.name),b]));
 const S=n=>srcMap.get(norm(n)),T=(...ns)=>ns.map(n=>targetMap.get(norm(n))).find(Boolean);
 const need=(b,n)=>{if(!b)throw Error('Articulación ausente: '+n);return b};
 const hip=need(T('pelvis','hips','hip'),'pelvis'),sh=need(S('Hips'),'Hips');
 const rest=tb.map(b=>({b,p:b.position.clone(),q:b.quaternion.clone()}));
 const mixer=new THREE.AnimationMixer(source);mixer.clipAction(bvh.clip).setLoop(THREE.LoopOnce,0).play();mixer.existingAction(bvh.clip).clampWhenFinished=true;
 const tracks=bvh.clip.tracks;const dt=tracks[0]?.times[1]-tracks[0]?.times[0];if(!Number.isFinite(dt)||dt<=0)throw Error('BVH sin fotogramas');
 const duration=bvh.clip.duration, start=options.referenceFrame===false?0:dt;
 function sourceAt(t){mixer.setTime(Math.max(0,Math.min(duration-1e-6,t)));source.updateMatrixWorld(true)}
 sourceAt(0);model.updateMatrixWorld(true);
 const ref=new Map(sb.map(b=>[b,{q:quat(b),p:pos(b)}]));
 const targetRef=new Map(tb.map(b=>[b,{q:quat(b),p:pos(b)}]));
 const links=[];
 function map(t,s,tc=null,sc=null){
  if(!t||!s)return;
  let base=targetRef.get(t).q.clone();
  // Rotate target reference limb direction to source reference direction before
  // applying source world-space delta; no changes to bone lengths.
  if(tc&&sc){const a=targetRef.get(tc).p.clone().sub(targetRef.get(t).p),b=ref.get(sc).p.clone().sub(ref.get(s).p);if(a.lengthSq()>1e-8&&b.lengthSq()>1e-8)base.premultiply(Q().setFromUnitVectors(a.normalize(),b.normalize()))}
  links.push({t,s,base,inv:ref.get(s).q.clone().invert()});
 }
 map(hip,sh);
 // Resolve spine chain from the actual mesh hierarchy rather than guessing
 // that a second armature has identical bone names.
 const shoulders=[T('upperarm.L'),T('upperarm.R')];if(shoulders.some(x=>!x))throw Error('Faltan hombros');
 const ancestors=b=>{const a=[];for(let p=b.parent;p;p=p.parent)a.push(p);return a};
 const common=ancestors(shoulders[0]).filter(b=>ancestors(shoulders[1]).includes(b)&&b.isBone);
 const trunk=common.slice(0,common.indexOf(hip)).reverse().filter(b=>!/twist/i.test(b.name));
 const spineSource=['LowerBack','Spine','Spine1'];trunk.forEach((b,i)=>map(b,S(spineSource[Math.min(2,Math.floor(i*3/Math.max(1,trunk.length)))])));
 const necks=tb.filter(b=>/^neck/i.test(b.name));necks.forEach((b,i)=>map(b,S(i?'Neck1':'Neck')));
 map(T('head'),S('Head'));
 for(const [side,full] of [['L','Left'],['R','Right']]){
  const upper=need(T('upperarm.'+side),'upperarm.'+side),fore=need(T('forearm.'+side),'forearm.'+side),hand=need(T('hand.'+side),'hand.'+side),thigh=need(T('thigh.'+side),'thigh.'+side),shin=need(T('shin.'+side),'shin.'+side),foot=need(T('foot.'+side),'foot.'+side);
  const su=need(S(full+'Arm'),full+'Arm'),sf=need(S(full+'ForeArm'),full+'ForeArm'),sw=need(S(full+'Hand'),full+'Hand'),st=need(S(full+'UpLeg'),full+'UpLeg'),sk=need(S(full+'Leg'),full+'Leg'),sa=need(S(full+'Foot'),full+'Foot');
  // CMU clavicle isn't captured independently; target clavicle remains attached
  // to the torso. Apply captured arm and forearm directions.
  map(upper,su,fore,sf);map(fore,sf,hand,sw);
  const twist=T('forearm_twist.'+side);if(twist)map(twist,sf,hand,sw);
  const finger=T('middle01'+side,'middle_01.'+side,'middle.01.'+side,'index01'+side);map(hand,sw,finger,S(full+'HandIndex1'));
  map(thigh,st,shin,sk);map(shin,sk,foot,sa);
  const toe=T('toe.'+side,'toes.'+side,'toe_base.'+side,'ball.'+side);map(foot,sa,toe,S(full+'ToeBase'));if(toe)map(toe,S(full+'ToeBase'));
 }
 const depth=b=>ancestors(b).length;links.sort((a,b)=>depth(a.t)-depth(b.t));
 const legLen=(a,b,c)=>pos(a).distanceTo(pos(b))+pos(b).distanceTo(pos(c));
 const scale=legLen(T('thigh.L'),T('shin.L'),T('foot.L'))/legLen(S('LeftUpLeg'),S('LeftLeg'),S('LeftFoot'));
 if(!Number.isFinite(scale)||scale<=0)throw Error('Escala no válida');
 const targetHip=targetRef.get(hip).p.clone(),sourceHip=ref.get(sh).p.clone();
 const srcFeet=['LeftFoot','RightFoot','LeftToeBase','RightToeBase'].map(S).filter(Boolean);
 const targetFeet=[T('foot.L'),T('foot.R'),T('toe.L','toes.L','ball.L'),T('toe.R','toes.R','ball.R')].filter(Boolean);
 const floorRef=Math.min(...targetFeet.map(b=>targetRef.get(b).p.y));
 const srcFloorRef=Math.min(...srcFeet.map(b=>ref.get(b).p.y));
 sourceAt(start);const first=pos(sh);let floor=Infinity;
 // Estimate original capture's floor from the measured feet; don't clamp a
 // jumping subject to ground at every sample.
 for(let t=start;t<duration;t+=Math.max(dt,1/60)){sourceAt(t);floor=Math.min(floor,...srcFeet.map(b=>pos(b).y))}
 if(!Number.isFinite(floor))floor=srcFloorRef;
 function setWorldQ(b,q){b.quaternion.copy(quat(b.parent).invert().multiply(q));b.updateWorldMatrix(true,true)}
 function translate(delta){const p=pos(hip).add(delta);hip.position.copy(hip.parent.worldToLocal(p));model.updateMatrixWorld(true)}
 function apply(time,inPlace=false,correctGround=true){
  sourceAt(Math.min(duration-1e-6,start+Math.max(0,time)));
  for(const r of rest){r.b.position.copy(r.p);r.b.quaternion.copy(r.q)}model.updateMatrixWorld(true);
  const p=pos(sh),travel=p.clone().sub(first).multiplyScalar(scale);
  const dest=targetHip.clone().add(new THREE.Vector3(inPlace?0:travel.x,(p.y-sourceHip.y)*scale,inPlace?0:travel.z));
  hip.position.copy(hip.parent.worldToLocal(dest));model.updateMatrixWorld(true);
  for(const {t,s,base,inv} of links)setWorldQ(t,quat(s).multiply(inv).multiply(base));
  // Approximate contact-height correction: preserve source foot lift while
  // compensating for different proportions. No full physics or foot locking.
  const sourceLow=Math.min(...srcFeet.map(b=>pos(b).y)),targetLow=Math.min(...targetFeet.map(b=>pos(b).y));
  const desired=floorRef+Math.max(0,(sourceLow-floor)*scale),error=desired-targetLow;
  if(correctGround)translate(new THREE.Vector3(0,Math.max(-.30,Math.min(.30,error)),0));
  model.updateMatrixWorld(true);skin.skeleton.update();
  return {root:pos(hip),correction:error,travel,sourceLow,scale};
 }
 return {apply,duration:Math.max(dt,duration-start),mapped:links.map(x=>[x.t.name,x.s.name]),scale,sourceBones:sb.length,targetBones:tb.length};
}