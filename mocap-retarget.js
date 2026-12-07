/* Kettlebell Club · real BVH motion retargeting 2.3, experimental.
   Preserves target bind lengths; source frame 0 is a calibration pose for CMU. */
// Shared analytic two-link IK: fixed segment lengths, reachable endpoint,
// explicit bend plane. Used for the deeper jump and procedural burpee.
export function solveLimb(THREE,root,target,pole,l1,l2){
 const d=target.clone().sub(root),dist=d.length();
 if(dist<1e-8)d.set(0,-1,0);else d.divideScalar(dist);
 const len=Math.max(Math.abs(l1-l2)+.001,Math.min(l1+l2-.001,dist));
 const along=(l1*l1-l2*l2+len*len)/(2*len);
 const bend=pole.clone().addScaledVector(d,-pole.dot(d));
 if(bend.lengthSq()<1e-8){bend.set(0,0,1).addScaledVector(d,-d.z);if(bend.lengthSq()<1e-8)bend.set(1,0,0).addScaledVector(d,-d.x)}
 bend.normalize();
 return {joint:root.clone().addScaledVector(d,along).addScaledVector(bend,Math.sqrt(Math.max(0,l1*l1-along*along))),end:root.clone().addScaledVector(d,len),error:Math.abs(dist-len)};
}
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
 const hipIndex=common.indexOf(hip);const trunk=(hipIndex>=0?common.slice(0,hipIndex):common.filter(b=>b!==hip&&/spine|lumbar|thorax|chest|back/i.test(b.name))).reverse().filter(b=>!/twist/i.test(b.name));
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
 // Upper-body calibration from anatomical axes, not arbitrary Euler offsets.
 const upperChains=[];
 const safeNorm=x=>x.lengthSq()>1e-10?x.normalize():null;
 const project=(x,axis)=>x.clone().addScaledVector(axis,-x.dot(axis));
 const dir=(a,b)=>safeNorm(pos(b).sub(pos(a)));
 const refDir=(a,b)=>safeNorm(targetRef.get(b).p.clone().sub(targetRef.get(a).p));
 const sourceDelta=b=>quat(b).multiply(ref.get(b).q.clone().invert());
 const refSide=refDir(shoulders[1],shoulders[0])||new THREE.Vector3(1,0,0);
 const refUp=new THREE.Vector3(0,1,0),refForward=V().crossVectors(refSide,refUp).normalize();
 if(refForward.z<0)refForward.negate();
 for(const [side,full] of [['L','Left'],['R','Right']]){
  const upper=T('upperarm.'+side),fore=T('forearm.'+side),hand=T('hand.'+side),twist=T('forearm_twist.'+side);
  const su=S(full+'Arm'),sf=S(full+'ForeArm'),sw=S(full+'Hand');
  const clav=ancestors(upper).find(b=>b.isBone&&/clav|collar|shoulder/i.test(b.name)&&!trunk.includes(b)&&b!==hip);
  const scap=ancestors(upper).find(b=>b.isBone&&/scapula/i.test(b.name)&&!trunk.includes(b)&&b!==hip&&b!==clav);
  const digit=(f)=>T(f+'01'+side,f+'1'+side,'f'+f+'01'+side,f+'finger01'+side,'finger'+f+'01'+side,f+'proximal'+side,'proximal'+f+side,side+f+'01',side+f+'1')||tb.find(b=>ancestors(b).includes(hand)&&norm(b.name).includes(f)&&/(01|proximal|1)$/.test(norm(b.name).replace(new RegExp(side.toLowerCase()+'$'),'')));
  const mid=digit('middle')||digit('index'),index=digit('index'),pinky=digit('pinky')||digit('little')||digit('pinkie');
  const uRef=refDir(upper,fore),fRef=refDir(fore,hand);
  const handLong=mid?refDir(hand,mid):fRef;
  let handAcross=index&&pinky?refDir(pinky,index):null;
  // Without named fingers, preserve captured wrist rotation rather than
  // guess a palm orientation. Geometry remains unchanged.
  const bendRef=uRef&&safeNorm(project(refForward,uRef));
  if(handAcross&&handLong)handAcross=safeNorm(project(handAcross,handLong));
  // Resolve only actual phalanx chains; missing digits are left unchanged.
  const fingerChains=['index','middle','ring','pinky','little','pinkie'].map(f=>{
   const a=digit(f);if(!a)return null;
   const next=b=>b.children.find(x=>x.isBone&&targetRef.has(x)&&refDir(b,x));
   const b=next(a),c=b&&next(b);return b?{a,b,c}:null;
  }).filter(Boolean).filter((x,i,arr)=>arr.findIndex(y=>y.a===x.a)===i);
  upperChains.push({side,upper,fore,twist,hand,su,sf,sw,clav,scap,uRef,fRef,handLong,handAcross,bendRef,fingerChains});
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
 // Signed twist around an already aligned segment. This cannot alter its
 // direction or length. Near a straight elbow, reduce roll to avoid flips.
 function twistToward(b,axis,from,to,weight=1,limit=Math.PI,soft=false){
  const a=safeNorm(project(from,axis)),c=safeNorm(project(to,axis));if(!a||!c)return;
  const angle=Math.atan2(axis.dot(V().crossVectors(a,c)),Math.max(-1,Math.min(1,a.dot(c))));
  const amount=soft?Math.sin(angle)*limit*weight:Math.max(-limit,Math.min(limit,angle))*weight;
  setWorldQ(b,Q().setFromAxisAngle(axis,amount).multiply(quat(b)));
 }
 function align(b,child,target){const a=dir(b,child);if(a&&target)setWorldQ(b,Q().setFromUnitVectors(a,target).multiply(quat(b)))}
 function rotateLocalReference(b,referenceVector){return referenceVector.clone().applyQuaternion(quat(b).multiply(targetRef.get(b).q.clone().invert()))}
 // Jump-only relaxation: a neutral hand frame follows the measured forearm.
 // Inward palms are inferred, since CMU does not capture individual fingers.
 function refineJumpHand(c,lateral,forward){
  const {hand,fore,twist,handLong,handAcross,fingerChains}=c;
  const f=dir(fore,hand);if(!f||!handLong||!handAcross)return null;
  const measured=rotateLocalReference(hand,handLong).normalize();
  const angle=Math.acos(Math.max(-1,Math.min(1,measured.dot(f))));
  const limit=12*Math.PI/180;
  // Quaternion interpolation limits wrist bend even near opposite directions.
  const offset=Q().setFromUnitVectors(f,measured);
  const long=f.clone().applyQuaternion(Q().slerp(offset,angle>1e-7?Math.min(.40,limit/angle):0)).normalize();
  const inward=lateral.clone().multiplyScalar(c.side==='L'?-1:1);
  const projected=project(inward,long);
  const strength=Math.min(1,projected.length()/.24);
  // If the arm points laterally, the inward direction is ill-defined.
  // Fade roll toward the measured posture rather than use a discontinuous axis.
  const palm=safeNorm(projected);
  if(palm&&strength>0){
   const edge=safeNorm(V().crossVectors(long,lateral));
   if(edge){
    const axis=dir(fore,hand);
    if(axis)twistToward(fore,axis,rotateLocalReference(hand,handAcross),edge,.30*strength,.90,true);
    if(twist&&twist!==fore&&ancestors(hand).includes(twist)){
     const a=dir(twist,hand);if(a)twistToward(twist,a,rotateLocalReference(hand,handAcross),edge,.35*strength,.75,true);
    }
    const actual=rotateLocalReference(hand,handLong).normalize();
    setWorldQ(hand,Q().setFromUnitVectors(actual,long).multiply(quat(hand)));
    twistToward(hand,long,rotateLocalReference(hand,handAcross),edge,strength,Math.PI);
   }
  }else{
   setWorldQ(hand,Q().setFromUnitVectors(rotateLocalReference(hand,handLong).normalize(),long).multiply(quat(hand)));
  }
  // Mild flexion only, around each finger's own measured segment direction.
  // The thumb is not forced into a grip; no changes to phalanx lengths.
  const curlToward=(a,b,degrees)=>{
   const d=dir(a,b);if(!d||!palm)return;
   const toward=safeNorm(project(palm,d));if(!toward)return;
   const theta=degrees*Math.PI/180*strength;
   const target=d.clone().multiplyScalar(Math.cos(theta)).addScaledVector(toward,Math.sin(theta)).normalize();
   align(a,b,target);
  };
  for(const {a,b,c:tip} of fingerChains){curlToward(a,b,8);if(tip)curlToward(b,tip,11)}
  const actual=rotateLocalReference(hand,handLong).normalize(),finalF=dir(fore,hand);
  return {wristAngle:Math.acos(Math.max(-1,Math.min(1,actual.dot(finalF))))*180/Math.PI, fingers:fingerChains.length};
 }
 function correctedUpper(mode,jumpRefinement=true){
  // Sample actual source torso rotations across the full target spine,
  // including thorax at its upper end. The pelvis and leg transforms stay
  // as in 2.0. No fabricated counter-swing is added to the chest.
  const chain=['LowerBack','Spine','Spine1'].map(S).filter(Boolean);
  if(chain.length)trunk.forEach((b,i)=>{
   const x=trunk.length===1?chain.length-1:i*(chain.length-1)/(trunk.length-1),a=Math.floor(x),c=Math.min(chain.length-1,a+1);
   const delta=sourceDelta(chain[a]).slerp(sourceDelta(chain[c]),x-a);
   setWorldQ(b,delta.multiply(targetRef.get(b).q.clone()));
  });
  // Keep the head and neck linked to the captured motion after updating the thorax.
  for(const l of links)if(/^neck|^head/i.test(l.t.name))setWorldQ(l.t,quat(l.s).multiply(l.inv).multiply(l.base));
  const thorax=trunk.at(-1)||hip, chestDelta=quat(thorax).multiply(targetRef.get(thorax).q.clone().invert());
  const lateral=refSide.clone().applyQuaternion(chestDelta).normalize(),forward=refForward.clone().applyQuaternion(chestDelta).normalize(),up=refUp.clone().applyQuaternion(chestDelta).normalize();
  const locomotion=mode==='walk'||mode==='run',jump=mode==='jump'&&jumpRefinement;
  const results=[];
  for(const c of upperChains){
   const {upper,fore,twist,hand,su,sf,sw,clav,scap,bendRef,handLong,handAcross}=c;
   const u=dir(su,sf),f=dir(sf,sw);if(!u||!f)continue;
   const originalU=u.clone();
   const sign=c.side==='L'?1:-1;
   // Small inferred scapuloclavicular accommodation. CMU has no independent
   // measured scapula/clavicle channels; infer only a bounded contribution.
   // Small lateral clearance during the jump, proportional to hanging-arm
   // alignment. Keep the captured forward/backward arm swing and timing.
   if(jump){
    const outward=lateral.clone().multiplyScalar(sign),nearBody=Math.max(0,-u.dot(up));
    const clearance=Math.min(.065,nearBody*.065)*Math.max(0,1-Math.max(0,u.dot(outward))/.24);
    u.addScaledVector(outward,clearance).normalize();
   }
   const excursion=u.dot(forward),raise=Math.max(0,u.dot(up)+.25);
   const yaw=Math.max(-.10,Math.min(.10,-sign*excursion*.12));
   const lift=Math.max(-.04,Math.min(.19,raise*.18+(jump?Math.max(0,excursion)*.025:0)));
   for(const [b,factor] of [[scap,.55],[clav,scap?.45:1]]){
    if(!b)continue;
    const q=Q().setFromAxisAngle(up,yaw*factor).multiply(Q().setFromAxisAngle(forward,sign*lift*factor));
    setWorldQ(b,q.multiply(quat(b)));
   }
   // Reapply the measured arm rotation relative to the new shoulder position.
   // Preserve measured upper/lower arm directions and anatomical bone lengths.
   for(const b of [upper,fore,twist,hand]){if(!b)continue;const l=links.find(x=>x.t===b);if(l)setWorldQ(b,quat(l.s).multiply(l.inv).multiply(l.base))}
   align(upper,fore,u);
   const bend=project(f,u),bendMag=bend.length();
   if(bendRef&&bendMag>.035){
    const weight=Math.min(1,(bendMag-.035)/.25);
    twistToward(upper,u,rotateLocalReference(upper,bendRef),bend,weight,Math.PI*.65,true);
   }
   align(fore,hand,f);
   // Correct roll of the anatomical hand using its actual finger landmarks.
   // During gait the thumb edge faces forward/down-to-up as the forearm swings,
   // instead of the palms being forced upward by an incompatible bind pose.
   if(locomotion&&handLong&&handAcross){
    const measuredLong=rotateLocalReference(hand,handLong).normalize();
    const measuredWrist=Math.acos(Math.max(-1,Math.min(1,measuredLong.dot(f))));
    const maxWrist=.20;const keep=measuredWrist>1e-6?Math.min(.55,maxWrist/measuredWrist):0;
    const long=f.clone().lerp(measuredLong,keep).normalize();
    const thumbEdge=safeNorm(V().crossVectors(long,lateral));
    if(thumbEdge){
     // Forearm roll follows the hand but is distributed conservatively;
     // a final wrist correction keeps the thumb edge natural. Rotate around
     // the wrist axis only, so elbow and wrist targets are not moved.
     const foreAxis=dir(fore,hand);
     if(foreAxis)twistToward(fore,foreAxis,rotateLocalReference(hand,handAcross),thumbEdge,.38,Math.PI*.50,true);
     if(twist&&twist!==fore&&ancestors(hand).includes(twist)){
      const axis=dir(twist,hand);if(axis)twistToward(twist,axis,rotateLocalReference(hand,handAcross),thumbEdge,.45,Math.PI*.45,true);
     }
     const now=rotateLocalReference(hand,handLong).normalize();
     setWorldQ(hand,Q().setFromUnitVectors(now,long).multiply(quat(hand)));
     twistToward(hand,long,rotateLocalReference(hand,handAcross),thumbEdge,1,Math.PI);
    }
   }
   const jumpHand=jump?refineJumpHand(c,lateral,forward):null;
   const deg=x=>Math.acos(Math.max(-1,Math.min(1,x)))*180/Math.PI;
   results.push({side:c.side,upperError:deg(dir(upper,fore).dot(originalU)),foreError:deg(dir(fore,hand).dot(f)),palmCalibrated:!!((locomotion||jump)&&handLong&&handAcross),jumpHand,clavicle:clav?.name||null,scapula:scap?.name||null});
  }
  return results;
 }
 // Grounded flexion correction, driven by captured knee angles and foot lift.
 // Keeps the ankles at their captured locations, changes hip translation and
 // solves knees with the same two-link solver used by the burpee.
 function deepenJump(amount){
  const legs=['L','R'].map(side=>{
   const a=T('thigh.'+side),b=T('shin.'+side),c=T('foot.'+side);
   const h=pos(a),k=pos(b),ankle=pos(c),q=quat(c);
   const d=ankle.clone().sub(h).normalize();
   const pole=k.clone().sub(h).addScaledVector(d,-k.clone().sub(h).dot(d));
   const u=k.clone().sub(h).normalize(),v=ankle.clone().sub(k).normalize();
   const bend=Math.acos(Math.max(-1,Math.min(1,u.dot(v))))*180/Math.PI;
   return {a,b,c,ankle,q,pole,bend,l1:h.distanceTo(k),l2:k.distanceTo(ankle)};
  });
  const bend=(legs[0].bend+legs[1].bend)/2;
  const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
  const lift=Math.max(0,(Math.min(...srcFeet.map(b=>pos(b).y))-floor)*scale);
  const w=smooth((bend-12)/36)*(1-smooth((lift-.025)/.065))*Math.max(0,Math.min(1,amount));
  if(w<.001)return {depth:0,knee:bend};
  const lower=.15*w,back=.075*w;
  const heading=refForward.clone().applyQuaternion(sourceDelta(sh));heading.y=0;heading.normalize();
  translate(new THREE.Vector3(0,-lower,0).addScaledVector(heading,-back));
  for(const l of legs){
   const h=pos(l.a),pole=l.pole.lengthSq()>1e-8?l.pole:heading;
   const ik=solveLimb(THREE,h,l.ankle,pole,l.l1,l.l2);
   align(l.a,l.b,ik.joint.clone().sub(h).normalize());
   align(l.b,l.c,ik.end.clone().sub(pos(l.b)).normalize());
   setWorldQ(l.c,l.q);
  }
  return {depth:lower,knee:legs.reduce((sum,l)=>sum+Math.acos(Math.max(-1,Math.min(1,dir(l.a,l.b).dot(dir(l.b,l.c)))))*180/Math.PI,0)/2};
 }
 function apply(time,inPlace=false,correctGround=true,upperCorrection=true,jumpRefinement=true,jumpDepth=1){
  sourceAt(Math.min(duration-1e-6,start+Math.max(0,time)));
  for(const r of rest){r.b.position.copy(r.p);r.b.quaternion.copy(r.q)}model.updateMatrixWorld(true);
  const p=pos(sh),travel=p.clone().sub(first).multiplyScalar(scale);
  const dest=targetHip.clone().add(new THREE.Vector3(inPlace?0:travel.x,(p.y-sourceHip.y)*scale,inPlace?0:travel.z));
  hip.position.copy(hip.parent.worldToLocal(dest));model.updateMatrixWorld(true);
  for(const {t,s,base,inv} of links)setWorldQ(t,quat(s).multiply(inv).multiply(base));
  const jumpLoad=options.mode==='jump'&&jumpDepth>0?deepenJump(jumpDepth):null;
  const upperDiagnostics=upperCorrection?correctedUpper(options.mode||'generic',jumpRefinement):[];
  // Approximate contact-height correction: preserve source foot lift while
  // compensating for different proportions. No full physics or foot locking.
  const sourceLow=Math.min(...srcFeet.map(b=>pos(b).y)),targetLow=Math.min(...targetFeet.map(b=>pos(b).y));
  const desired=floorRef+Math.max(0,(sourceLow-floor)*scale),error=desired-targetLow;
  if(correctGround)translate(new THREE.Vector3(0,Math.max(-.30,Math.min(.30,error)),0));
  model.updateMatrixWorld(true);skin.skeleton.update();
  return {root:pos(hip),correction:error,travel,sourceLow,scale,upperDiagnostics,jumpLoad};
 }
 return {apply,duration:Math.max(dt,duration-start),mapped:links.map(x=>[x.t.name,x.s.name]),scale,sourceBones:sb.length,targetBones:tb.length,spineBones:trunk.map(b=>b.name),upperChains:upperChains.map(c=>({side:c.side,clavicle:c.clav?.name||null,scapula:c.scap?.name||null,handLandmarks:!!(c.handLong&&c.handAcross)}))};
}