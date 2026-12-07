/* Procedural burpee beta; same muscle rig and IK as jump 2.3. Not MoCap. */
import {solveLimb} from './mocap-retarget.js?v=23';
export function createBurpeeRig(THREE,model,skin){
 const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z), Q=()=>new THREE.Quaternion(), pos=b=>b.getWorldPosition(V()), quat=b=>b.getWorldQuaternion(Q());
 const norm=s=>s.toLowerCase().replace(/[^a-z0-9]/g,'');
 const bones=skin.skeleton.bones,map=new Map(bones.map(b=>[norm(b.name),b]));
 const get=(...n)=>n.map(x=>map.get(norm(x))).find(Boolean),need=n=>{const b=get(n);if(!b)throw Error('Burpee: falta '+n);return b};
 const hip=get('pelvis','hips','hip');if(!hip)throw Error('Burpee: falta pelvis');
 model.updateMatrixWorld(true);
 const rest=bones.map(b=>({b,p:b.position.clone(),q:b.quaternion.clone(),wq:quat(b),wp:pos(b)})),ref=new Map(rest.map(x=>[x.b,x]));
 const unit=x=>x.lengthSq()>1e-9?x.normalize():null,project=(a,b)=>a.clone().addScaledVector(b,-a.dot(b)),rad=Math.PI/180;
 const worldQ=(b,q)=>{b.quaternion.copy(quat(b.parent).invert().multiply(q));b.updateWorldMatrix(true,true)};
 const aim=(b,c,d)=>{const a=unit(pos(c).sub(pos(b))),t=unit(d.clone());if(a&&t)worldQ(b,Q().setFromUnitVectors(a,t).multiply(quat(b)))};
 const rootTo=p=>{hip.position.copy(hip.parent.worldToLocal(p.clone()));model.updateMatrixWorld(true)};
 const ancestors=b=>{const out=[];for(let p=b.parent;p;p=p.parent)out.push(p);return out};
 const sides=['L','R'].map(s=>{
  const thigh=need('thigh.'+s),shin=need('shin.'+s),foot=need('foot.'+s),upper=need('upperarm.'+s),fore=need('forearm.'+s),hand=need('hand.'+s),toe=get('toe.'+s,'toes.'+s,'toe_base.'+s,'ball.'+s);
  function digit(f){return get(f+'01'+s,f+'1'+s,'finger'+f+'01'+s,'f'+f+'01'+s)||bones.find(b=>ancestors(b).includes(hand)&&norm(b.name).includes(f)&&/(01|proximal|1)$/.test(norm(b.name).replace(new RegExp(s.toLowerCase()+'$'),'')))}
  const middle=digit('middle')||digit('index'),index=digit('index'),little=digit('pinky')||digit('little')||digit('pinkie');
  const handLong=middle?unit(pos(middle).sub(pos(hand))):unit(pos(hand).sub(pos(fore)));
  const across=index&&little&&handLong?unit(project(pos(index).sub(pos(little)),handLong)):null;
  return {s,sign:s==='L'?1:-1,thigh,shin,foot,upper,fore,hand,toe,handLong,across,leg:[pos(thigh).distanceTo(pos(shin)),pos(shin).distanceTo(pos(foot))],arm:[pos(upper).distanceTo(pos(fore)),pos(fore).distanceTo(pos(hand))],ankle:pos(foot),toeOffset:toe?pos(toe).sub(pos(foot)):V(0,-.045,.12)};
 });
 const center=pos(hip),up=V(0,1,0),side=unit(pos(sides[0].upper).sub(pos(sides[1].upper)))||V(1,0,0);
 const forward=unit(V().crossVectors(side,up))||V(0,0,1);if(forward.z<0)forward.negate();
 const pitchAxis=unit(V().crossVectors(up,forward));
 const shoulderMid=()=>pos(sides[0].upper).add(pos(sides[1].upper)).multiplyScalar(.5);
 const torso=shoulderMid().sub(center),L=(sides[0].leg[0]+sides[0].leg[1]+sides[1].leg[0]+sides[1].leg[1])/2,A=(sides[0].arm[0]+sides[0].arm[1]+sides[1].arm[0]+sides[1].arm[1])/2;
 if(!Number.isFinite(L+A)||L<.2||A<.2)throw Error('Proporciones de rig no compatibles');
 const floor=Math.min(...sides.map(s=>s.toe?pos(s.toe).y:s.ankle.y-.045)),ankleY=(sides[0].ankle.y+sides[1].ankle.y)/2,standY=center.y;
 const wristY=floor+.055,plankPitch=77,plankQ=Q().setFromAxisAngle(pitchAxis,plankPitch*rad),torsoPlank=torso.clone().applyQuaternion(plankQ);
 const plankY=wristY+A*.95-torsoPlank.y,plankZ=-.28*L,plankAnkleY=ankleY+.075,legDrop=Math.max(.02,plankY-plankAnkleY);
 const backZ=plankZ-Math.sqrt(Math.max(.05,L*L*.94-legDrop*legDrop))+.035,handZ=plankZ+torsoPlank.dot(forward)+.018;
 const shoulderWidth=pos(sides[0].upper).distanceTo(pos(sides[1].upper))/2;
 const mix=(a,b,t)=>a+(b-a)*t;
 // t, pelvis height, forward displacement, pitch, foot travel, lift,
 // toe roll, hand contact, free arm swing, stance width.
 const keys=[
 [0,standY,0,0,0,0,0,0,0,0],
 [.13,ankleY+.53*L,-.14*L,31,0,0,0,0,-.25,.055],
 [.22,ankleY+.32*L,-.11*L,53,0,0,0,1,0,.055],
 [.31,plankY,plankZ,plankPitch,.52,.10,42,1,0,.025],
 [.39,plankY,plankZ,plankPitch,1,0,65,1,0,.018],
 [.49,Math.max(floor+.20,plankY-.20),plankZ+.065,86,1,0,65,1,0,.018],
 [.60,plankY,plankZ,plankPitch,1,0,65,1,0,.018],
 [.69,plankY,plankZ,plankPitch,.5,.11,35,1,0,.035],
 [.76,ankleY+.32*L,-.11*L,53,0,0,0,1,0,.055],
 [.82,ankleY+.50*L,-.12*L,30,0,0,0,0,-.30,.055],
 [.88,standY+.01,0,3,0,.035,18,0,.45,.025],
 [.92,standY+.17,0,0,0,.17,20,0,.78,.025],
 [.96,ankleY+.61*L,-.07*L,22,0,0,0,0,.15,.025],
 [1,standY,0,0,0,0,0,0,0,0]];
 const names=['Inicio','Sentadilla','Manos al suelo','Piernas atrás','Plancha','Flexión','Plancha','Regreso de pies','Sentadilla','Carga','Impulso','Vuelo','Aterrizaje','Inicio'];
 function sample(t){t=Math.max(0,Math.min(1,t));let i=1;while(i<keys.length-1&&t>keys[i][0])i++;const a=keys[i-1],b=keys[i],x=(t-a[0])/(b[0]-a[0]),u=x*x*(3-2*x);return {k:a.map((v,j)=>mix(v,b[j],u)),phase:t===0?'Inicio':names[i]}}
 function solve(a,b,c,target,pole,length){
  const root=pos(a),ik=solveLimb(THREE,root,target,pole,length[0],length[1]);
  aim(a,b,ik.joint.clone().sub(root));aim(b,c,ik.end.clone().sub(pos(b)));return pos(c).distanceTo(target);
 }
 function orientHand(s,contact){
  const f=unit(pos(s.hand).sub(pos(s.fore)));if(!f||!s.handLong)return;
  const long=unit(f.clone().lerp(forward,contact))||forward.clone(),initial=s.handLong.clone().applyQuaternion(quat(s.hand).multiply(ref.get(s.hand).wq.clone().invert()));
  worldQ(s.hand,Q().setFromUnitVectors(initial,long).multiply(quat(s.hand)));
  if(s.across){
   const desired=unit(project(side.clone().multiplyScalar(-s.sign),long)),free=unit(V().crossVectors(long,side));
   const goal=desired&&free?unit(free.lerp(desired,contact))||desired:desired||free;
   const current=unit(project(s.across.clone().applyQuaternion(quat(s.hand).multiply(ref.get(s.hand).wq.clone().invert())),long));
   if(goal&&current){const angle=Math.atan2(long.dot(V().crossVectors(current,goal)),current.dot(goal));worldQ(s.hand,Q().setFromAxisAngle(long,angle).multiply(quat(s.hand)))}
  }
 }
 function apply(time){
  const {k,phase}=sample(time/5.4),[,y,z,pitch,back,lift,roll,contact,swing,width]=k;
  for(const r of rest){r.b.position.copy(r.p);r.b.quaternion.copy(r.q)}model.updateMatrixWorld(true);
  const root=center.clone().addScaledVector(forward,z);root.y=y;rootTo(root);
  worldQ(hip,Q().setFromAxisAngle(pitchAxis,pitch*rad).multiply(ref.get(hip).wq.clone()));
  const targets=sides.map(s=>{
   const fq=Q().setFromAxisAngle(pitchAxis,roll*rad),p=s.ankle.clone().addScaledVector(side,s.sign*width);
   p.addScaledVector(forward,back*(backZ-s.ankle.clone().sub(center).dot(forward)));
   p.y=s.ankle.y+lift+(s.toeOffset.y-s.toeOffset.clone().applyQuaternion(fq).y);
   const handTarget=center.clone().addScaledVector(forward,handZ).addScaledVector(side,s.sign*shoulderWidth);handTarget.y=wristY;
   return {s,p,handTarget,fq};
  });
  // Lower pelvis modestly if requested hand contacts exceed measured arm reach.
  if(contact>.01)for(let n=0;n<6;n++){
   let correction=0;for(const {s,handTarget} of targets){const d=pos(s.upper).sub(handTarget),max=s.arm[0]+s.arm[1]-.006;if(d.length()>max&&d.y>0)correction=Math.max(correction,Math.min(.05,(d.length()-max)*contact))}
   if(correction<.001)break;const p=pos(hip);p.y-=correction;rootTo(p);
  }
  const errors=[];
  for(const {s,p,handTarget,fq} of targets){
   const kneePole=forward.clone().addScaledVector(side,s.sign*.13);
   // In plank, knees bend toward the ground, not sideways or upward.
   if(back>.1)kneePole.lerp(V(0,-1,0),back);
   errors.push(solve(s.thigh,s.shin,s.foot,p,kneePole,s.leg));worldQ(s.foot,fq.multiply(ref.get(s.foot).wq.clone()));
   const shoulder=pos(s.upper),reach=s.arm[0]+s.arm[1],free=shoulder.clone().addScaledVector(side,s.sign*.06).addScaledVector(up,-reach*.90+Math.max(0,swing)*reach*.55).addScaledVector(forward,swing*reach*.85);
   const target=free.lerp(handTarget,contact),pole=forward.clone().negate().addScaledVector(side,s.sign*(.25+.35*contact));
   errors.push(solve(s.upper,s.fore,s.hand,target,pole,s.arm));orientHand(s,contact);
  }
  model.updateMatrixWorld(true);skin.skeleton.update();
  return {root:pos(hip),correction:0,upperDiagnostics:[],phase,ikError:Math.max(...errors),contact,scale:1};
 }
 return {apply,duration:5.4,mapped:[],scale:1,targetBones:bones.length,spineBones:[],procedural:true};
}
