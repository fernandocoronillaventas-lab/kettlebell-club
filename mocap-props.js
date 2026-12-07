/* Kettlebell Club · Prop System 1.0 · geometric constraints, not physics. */
import {solveLimb} from './mocap-retarget.js?v=23';
export const OBJECTS={
 kettlebell:{label:'Pesa rusa',massKg:20.4,com:[0,-.145,0],bottom:-.235,grips:{single:{p:[0,0,0],axis:[1,0,0]},twoL:{p:[.058,0,0],axis:[1,0,0]},twoR:{p:[-.058,0,0],axis:[1,0,0]},hornL:{p:[.112,-.043,0],axis:[0,1,0]},hornR:{p:[-.112,-.043,0],axis:[0,1,0]}}},
 dumbbell:{label:'Mancuerna',massKg:10,com:[0,0,0],bottom:-.065,grips:{single:{p:[0,0,0],axis:[1,0,0]}}},
 barbell:{label:'Barra',massKg:20,com:[0,0,0],bottom:-.15,grips:{twoL:{p:[.26,0,0],axis:[1,0,0]},twoR:{p:[-.26,0,0],axis:[1,0,0]}}},
 ball:{label:'Balón medicinal',massKg:5,com:[0,0,0],bottom:-.125,grips:{hornL:{p:[.116,0,0],axis:[0,1,0],surface:true},hornR:{p:[-.116,0,0],axis:[0,1,0],surface:true}}},
 box:{label:'Caja',massKg:5,com:[0,0,0],bottom:-.12,grips:{hornL:{p:[.15,0,0],axis:[0,1,0],surface:true},hornR:{p:[-.15,0,0],axis:[0,1,0],surface:true}}}
};
export const PROP_MOVES={
 'prop-hold':{name:'Sostén unilateral',type:'kettlebell',pattern:'hold',grip:'single',seconds:3,main:'forearms hands',assist:'abs shoulders upper_back'},
 'prop-deadlift':{name:'Peso muerto doble',type:'kettlebell',pattern:'hinge',grip:'double',seconds:3.8,main:'glutes hamstrings quads',assist:'lower_back abs forearms'},
 'prop-goblet':{name:'Sentadilla goblet',type:'kettlebell',pattern:'squat',grip:'horns',seconds:3.8,main:'quads glutes',assist:'abs adductors upper_back'},
 'prop-swing':{name:'Swing ruso a dos manos',type:'kettlebell',pattern:'swing',grip:'two',seconds:2,main:'glutes hamstrings',assist:'abs lower_back shoulders forearms'},
 'prop-rack':{name:'Rack unilateral',type:'kettlebell',pattern:'rack',grip:'single',seconds:3,main:'abs shoulders',assist:'forearms upper_back'},
 'prop-press':{name:'Press unilateral',type:'kettlebell',pattern:'press',grip:'single',seconds:3.8,main:'shoulders triceps',assist:'abs forearms upper_back'},
 'prop-row':{name:'Remo doble',type:'kettlebell',pattern:'row',grip:'double',seconds:3.6,main:'lats upper_back biceps',assist:'abs lower_back forearms'},
 'prop-dumbbell':{name:'Sostén con mancuerna',type:'dumbbell',pattern:'hold',grip:'single',seconds:3,main:'forearms hands',assist:'abs shoulders'},
 'prop-bar':{name:'Peso muerto con barra',type:'barbell',pattern:'hinge',grip:'two',seconds:3.8,main:'glutes hamstrings quads',assist:'lower_back abs forearms'},
 'prop-ball':{name:'Sentadilla con balón',type:'ball',pattern:'squat',grip:'horns',seconds:3.8,main:'quads glutes',assist:'abs shoulders'},
 'prop-box':{name:'Levantar caja',type:'box',pattern:'box',grip:'horns',seconds:4,main:'glutes quads hamstrings',assist:'abs upper_back forearms'}
};
export function createPropRig(THREE,model,skin,scene,id,options={}){
 const cfg=PROP_MOVES[id];if(!cfg)throw Error('Movimiento de objeto desconocido');const desc=OBJECTS[cfg.type];
 const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),Q=()=>new THREE.Quaternion(),pos=b=>b.getWorldPosition(V()),quat=b=>b.getWorldQuaternion(Q());
 const unit=v=>v.lengthSq()>1e-10?v.normalize():null,project=(a,n)=>a.clone().addScaledVector(n,-a.dot(n)),clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),rad=Math.PI/180;
 const norm=s=>s.toLowerCase().replace(/[^a-z0-9]/g,''),bones=skin.skeleton.bones,by=new Map(bones.map(b=>[norm(b.name),b]));
 const get=(...ns)=>ns.map(n=>by.get(norm(n))).find(Boolean),need=n=>{const b=get(n);if(!b)throw Error('Falta hueso '+n);return b};
 const hip=get('pelvis','hips','hip');if(!hip)throw Error('Falta pelvis');
 model.updateMatrixWorld(true);
 const rest=bones.map(b=>({b,p:b.position.clone(),q:b.quaternion.clone(),w:quat(b)})),ref=new Map(rest.map(x=>[x.b,x]));
 const worldQ=(b,q)=>{b.quaternion.copy(quat(b.parent).invert().multiply(q));b.updateWorldMatrix(true,true)};
 const aim=(b,c,d)=>{const a=unit(pos(c).sub(pos(b))),t=unit(d.clone());if(a&&t)worldQ(b,Q().setFromUnitVectors(a,t).multiply(quat(b)))};
 const rootTo=p=>{hip.position.copy(hip.parent.worldToLocal(p.clone()));model.updateMatrixWorld(true)};
 function digit(s,f,n){const k=Number(n),aliases=f==='pinky'?['pinky','little','pinkie']:[f];return get(...aliases.flatMap(x=>[x+n+s,x+k+s,x+'finger'+n+s,'finger'+x+n+s,s+x+n,s+x+k,'f'+x+n+s,'mixamorig'+s+'hand'+x+k]))}
 const up=V(0,1,0),side=unit(pos(need('upperarm.L')).sub(pos(need('upperarm.R'))))||V(1,0,0),forward=unit(V().crossVectors(side,up))||V(0,0,1);if(forward.z<0)forward.negate();
 const pitchAxis=unit(V().crossVectors(up,forward)),center=pos(hip);
 const sides=['L','R'].map(s=>{
  const a=need('upperarm.'+s),b=need('forearm.'+s),h=need('hand.'+s),tw=get('forearm_twist.'+s),th=need('thigh.'+s),kn=need('shin.'+s),ft=need('foot.'+s),toe=get('toe.'+s,'toes.'+s,'toe_base.'+s,'ball.'+s);
  const m=digit(s,'middle','01'),ix=digit(s,'index','01'),pk=digit(s,'pinky','01'),thumb=digit(s,'thumb','01'),w=pos(h);
  const knuckle=m?pos(m):w.clone().add(pos(h).sub(pos(b)).normalize().multiplyScalar(.075));
  const long=unit(knuckle.clone().sub(w));if(!long)throw Error('Mano sin eje longitudinal');
  let across=ix&&pk?unit(project(pos(ix).sub(pos(pk)),long)):unit(project(side,long));if(!across)across=unit(project(forward,long));if(!across)throw Error('Mano sin eje transversal');
  const cross=V().crossVectors(across,long).normalize();
  const palmSign=thumb&&pos(thumb).sub(w).dot(cross)<0?-1:1,palm=cross.clone().multiplyScalar(palmSign);
  const inv=quat(h).invert(),localLong=long.clone().applyQuaternion(inv),localAcross=across.clone().applyQuaternion(inv),localCross=cross.clone().applyQuaternion(inv);
  const localFrame=Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(localAcross,localLong,localCross));
  const gripOffset=knuckle.clone().sub(w).addScaledVector(long,.010).addScaledVector(palm,.020).applyQuaternion(inv);
  return {s,sign:s==='L'?1:-1,a,b,h,tw,th,kn,ft,toe,arm:[pos(a).distanceTo(pos(b)),pos(b).distanceTo(pos(h))],leg:[pos(th).distanceTo(pos(kn)),pos(kn).distanceTo(pos(ft))],ankle:pos(ft),localLong,localAcross,localFrame,palmSign,gripOffset,fingers:['index','middle','ring','pinky','thumb'].map(f=>({f,a:digit(s,f,'01'),b:digit(s,f,'02'),c:digit(s,f,'03')})).filter(x=>x.a&&x.b)};
 });
 const shoulderMid=()=>pos(sides[0].a).add(pos(sides[1].a)).multiplyScalar(.5);
 const L=sides.reduce((n,s)=>n+s.leg[0]+s.leg[1],0)/2,A=sides.reduce((n,s)=>n+s.arm[0]+s.arm[1],0)/2;
 const floor=Math.min(...sides.map(s=>s.toe?pos(s.toe).y:s.ankle.y-.045));if(!Number.isFinite(L+A+floor)||L<.2||A<.2)throw Error('Rig fuera de escala');
 const group=new THREE.Group();scene.add(group);
 const mat=new THREE.MeshStandardMaterial({color:0x263737,roughness:.58,metalness:.24}),metal=new THREE.MeshStandardMaterial({color:0x869594,roughness:.35,metalness:.65}),markerMat=new THREE.MeshBasicMaterial({color:0xe4b72f}),gripMat=new THREE.MeshBasicMaterial({color:0x3aaed2});
 function mesh(g,geo,m,p){const o=new THREE.Mesh(geo,m);if(p)o.position.copy(p);g.add(o);return o}
 function cylinder(g,r,h,p,material=metal){const o=mesh(g,new THREE.CylinderGeometry(r,r,h,20),material,p);o.rotation.z=Math.PI/2;return o}
 function build(){
  const g=new THREE.Group();group.add(g);
  let handleCurve=null;
  if(cfg.type==='kettlebell'){
   mesh(g,new THREE.SphereGeometry(.09,28,20),mat,V(0,-.145,0)).scale.y=.96;
   mesh(g,new THREE.CylinderGeometry(.052,.058,.016,24),mat,V(0,-.227,0));
   handleCurve=new THREE.CatmullRomCurve3([V(-.074,-.10,0),V(-.112,-.045,0),V(-.093,0,0),V(0,0,0),V(.093,0,0),V(.112,-.045,0),V(.074,-.10,0)]);
   mesh(g,new THREE.TubeGeometry(handleCurve,40,.013,12,false),metal);
  }else if(cfg.type==='dumbbell'||cfg.type==='barbell'){
   const bar=cfg.type==='barbell',half=bar?.76:.14;
   cylinder(g,.013,2*half,V());
   for(const sign of [-1,1]){cylinder(g,bar?.15:.065,bar?.075:.052,V(sign*(half-.04),0,0),mat)}
  }else if(cfg.type==='ball'){mesh(g,new THREE.SphereGeometry(.125,32,24),mat,V())}
  else{mesh(g,new THREE.BoxGeometry(.30,.24,.22),mat,V())}
  const com=mesh(g,new THREE.SphereGeometry(.017,12,8),markerMat,V(...desc.com));com.visible=false;
  const points=Object.fromEntries(Object.entries(desc.grips).map(([name,s])=>{const m=mesh(g,new THREE.SphereGeometry(.009,10,8),gripMat,V(...s.p));m.visible=false;return [name,m]}));
  return {g,com,points,handleCurve};
 }
 const props=Array.from({length:cfg.grip==='double'?2:1},build);
 function basis(x,y){x=x.clone().normalize();y=unit(project(y,x))||unit(project(forward,x));return Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,V().crossVectors(x,y).normalize()))}
 const singleQ=()=>basis(forward,up),sharedQ=()=>basis(side,up);
 function solve(a,b,c,target,pole,length){const ik=solveLimb(THREE,pos(a),target,pole,length[0],length[1]);aim(a,b,ik.joint.clone().sub(pos(a)));aim(b,c,ik.end.clone().sub(pos(b)));return pos(c).distanceTo(target)}
 function handQ(s,axis,f,palmHint){
  const long=unit(project(f,axis))||unit(project(up,axis))||unit(project(forward,axis));
  const across=axis.clone().normalize(),normal=V().crossVectors(across,long).multiplyScalar(s.palmSign);
  if(normal.dot(palmHint)<0)across.negate();
  const cross=V().crossVectors(across,long).normalize();
  return Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(across,long,cross)).multiply(s.localFrame.clone().invert());
 }
 function curl(s,p,gripName){
  const socket=desc.grips[gripName],origin=p.g.localToWorld(V(...socket.p)),axis=V(...socket.axis).applyQuaternion(p.g.quaternion).normalize();
  const palm=V().crossVectors(s.localAcross,s.localLong).multiplyScalar(s.palmSign).applyQuaternion(quat(s.h)),long=s.localLong.clone().applyQuaternion(quat(s.h));
  for(const finger of s.fingers){
   const {a,b,c,f}=finger;
   if(socket.surface){for(const [u,v,degrees] of [[a,b,12],[b,c,16]]){if(!v)continue;const dir=unit(pos(v).sub(pos(u))),bend=dir&&unit(project(palm,dir));if(bend)aim(u,v,dir.multiplyScalar(Math.cos(degrees*rad)).addScaledVector(bend,Math.sin(degrees*rad)))}continue}
   const root=pos(a),l1=root.distanceTo(pos(b));if(l1<.001)continue;
   if(!c||f==='thumb'){aim(a,b,origin.clone().addScaledVector(axis,.012).sub(root));continue}
   const l2=pos(b).distanceTo(pos(c));if(l2<.001)continue;
   let on=origin.clone().addScaledVector(axis,clamp(root.clone().sub(origin).dot(axis),-.045,.045));
   if(p.handleCurve){let best=Infinity;for(let i=0;i<=32;i++){const t=i/32,k=p.handleCurve.getPoint(t);if(gripName.startsWith('horn')&&(gripName.endsWith('L')?k.x<.065:k.x>-.065))continue;const w=p.g.localToWorld(k),d=w.distanceToSquared(root.clone().addScaledVector(long,l1*.7));if(d<best){best=d;on=w}}}
   const inward=unit(on.clone().sub(root))||palm,wrap=unit(project(long,inward))||unit(project(palm,inward));
   if(!wrap)continue;
   const target=on.clone().addScaledVector(inward,.017).addScaledVector(wrap,-.008);
   solve(a,b,c,target,wrap,[l1,l2]);
  }
 }
 function attach(s,p,name,palmHint,pole){
  const socket=desc.grips[name],anchor=p.g.localToWorld(V(...socket.p)),axis=V(...socket.axis).applyQuaternion(p.g.quaternion).normalize(),shoulder=pos(s.a);
  let f=unit(anchor.clone().sub(shoulder))||up.clone().negate(),q=handQ(s,axis,f,palmHint);
  for(let i=0;i<5;i++){
   const wrist=anchor.clone().sub(s.gripOffset.clone().applyQuaternion(q));
   const ik=solveLimb(THREE,shoulder,wrist,pole,s.arm[0],s.arm[1]);
   f=unit(ik.end.clone().sub(ik.joint))||f;q=handQ(s,axis,f,palmHint);
  }
  const wrist=anchor.clone().sub(s.gripOffset.clone().applyQuaternion(q)),err=solve(s.a,s.b,s.h,wrist,pole,s.arm);worldQ(s.h,q);curl(s,p,name);
  const contact=pos(s.h).add(s.gripOffset.clone().applyQuaternion(quat(s.h)));
  return Math.max(err,contact.distanceTo(anchor));
 }
 function place(p,at,q){p.g.position.copy(at);p.g.quaternion.copy(q);p.g.updateMatrixWorld(true)}
 function apply(time){
  const t=clamp(time/cfg.seconds,0,1),u=.5-.5*Math.cos(t*2*Math.PI),swing=cfg.pattern==='swing',squat=cfg.pattern==='squat',hinge=cfg.pattern==='hinge'||cfg.pattern==='box',row=cfg.pattern==='row',press=cfg.pattern==='press';
  for(const r of rest){r.b.position.copy(r.p);r.b.quaternion.copy(r.q)}model.updateMatrixWorld(true);
  let depth=0,back=0,pitch=0;
  if(squat){depth=.37*L*u;back=.17*L*u;pitch=20*u}
  else if(hinge){depth=.28*L*u;back=.28*L*u;pitch=55*u}
  else if(row){depth=.16*L;back=.24*L;pitch=49}
  else if(swing){depth=.13*L*(1-u);back=.25*L*(1-u);pitch=48*(1-u)}
  const root=center.clone().addScaledVector(up,-depth).addScaledVector(forward,-back);rootTo(root);
  worldQ(hip,Q().setFromAxisAngle(pitchAxis,pitch*rad).multiply(ref.get(hip).w.clone()));
  const errors=[],gripErrors=[];
  for(const s of sides){
   const ankle=s.ankle.clone().addScaledVector(side,s.sign*(squat||swing||hinge?.045:.015));
   errors.push(solve(s.th,s.kn,s.ft,ankle,forward.clone().addScaledVector(side,s.sign*.14),s.leg));worldQ(s.ft,ref.get(s.ft).w.clone());
  }
  const mid=shoulderMid(),active=cfg.grip==='double'||cfg.grip==='two'||cfg.grip==='horns'?sides:[sides[1]];
  function lowerClamp(at,q){const bottom=desc.bottom;if(cfg.type==='kettlebell'){const c=V(...desc.com).applyQuaternion(q).add(at);if(c.y-.09<floor)at.y+=floor-(c.y-.09)}else if(at.y+bottom<floor)at.y=floor-bottom;return at}
  if(cfg.grip==='two'||cfg.grip==='horns'){
   let at,q=sharedQ(),hint=forward.clone().negate(),phase;
   if(swing){const angle=(-31+115*u)*rad;at=mid.clone().addScaledVector(up,-A*.97*Math.cos(angle)).addScaledVector(forward,A*.97*Math.sin(angle));q=Q().setFromAxisAngle(pitchAxis,-angle).multiply(q);phase=u<.25?'Bisagra y retorno':u>.8?'Flotación':'Impulso de cadera'}
   else if(squat){at=mid.clone().addScaledVector(up,-.15).addScaledVector(forward,.24);hint=side.clone();phase=u>.8?'Sentadilla inferior':'Sentadilla'}
   else if(cfg.pattern==='box'){at=mid.clone().addScaledVector(up,-A*.87).addScaledVector(forward,.20);phase=u>.8?'Recogida':'Elevación'}
   else {at=mid.clone().addScaledVector(up,-A*.94).addScaledVector(forward,.13);phase=u>.8?'Bisagra inferior':'Peso muerto'}
   place(props[0],lowerClamp(at,q),q);
   for(const s of active){const name=(cfg.grip==='horns'?'horn':'two')+s.s,palm=cfg.grip==='horns'?side.clone().multiplyScalar(-s.sign):hint;gripErrors.push(attach(s,props[0],name,palm,forward.clone().negate().addScaledVector(side,s.sign*.55)))}
   return finish(phase,errors,gripErrors);
  }
  for(const [i,s] of active.entries()){
   const shoulder=pos(s.a),reach=s.arm[0]+s.arm[1],out=side.clone().multiplyScalar(s.sign);let at,q=singleQ(),hint=out.clone().negate(),pole=forward.clone().negate().addScaledVector(out,.35);
   if(cfg.pattern==='rack'||press){const rack=shoulder.clone().addScaledVector(forward,.19).addScaledVector(up,-.09).addScaledVector(out,.025),top=shoulder.clone().addScaledVector(up,reach*.89).addScaledVector(out,.035).addScaledVector(forward,.015);at=rack.lerp(top,press?u:0);
    q=basis(forward.clone().multiplyScalar(.55).addScaledVector(side,.83),up.clone().addScaledVector(forward,.45).addScaledVector(out,-.42));hint=forward.clone().negate();pole=out.clone().addScaledVector(forward,.20).addScaledVector(up,-.60);
   }else if(row){at=shoulder.clone().addScaledVector(up,-reach*(.92-.47*u)).addScaledVector(forward,-.13*u).addScaledVector(out,.09);pole=out.clone().multiplyScalar(.25).addScaledVector(forward,-1)}
   else {at=shoulder.clone().addScaledVector(up,-reach*.99).addScaledVector(out,.095).addScaledVector(forward,hinge?.025:0)}
   place(props[i],lowerClamp(at,q),q);gripErrors.push(attach(s,props[i],'single',hint,pole));
  }
  for(const s of sides.filter(x=>!active.includes(x))){const sh=pos(s.a),reach=s.arm[0]+s.arm[1];solve(s.a,s.b,s.h,sh.clone().addScaledVector(up,-reach*.97).addScaledVector(side,s.sign*.07),forward.clone(),s.arm)}
  return finish(cfg.pattern==='hold'?'Sostén':cfg.pattern==='rack'?'Rack':press?(u>.8?'Extensión':'Press'):row?(u>.8?'Contracción':'Remo'):'Bisagra',errors,gripErrors);
 }
 function finish(phase,errors,gripErrors){
  for(const p of props){p.com.visible=!!options.markers;for(const [name,m] of Object.entries(p.points))m.visible=!!options.markers&&(cfg.grip==='horns'?name.startsWith('horn'):cfg.grip==='two'?name.startsWith('two'):name==='single')}
  model.updateMatrixWorld(true);skin.skeleton.update();
  return {root:pos(hip),correction:0,upperDiagnostics:[],phase,ikError:Math.max(...errors,...gripErrors),gripError:Math.max(0,...gripErrors),object:desc.label,mass:desc.massKg,scale:1};
 }
 function dispose(){scene.remove(group);group.traverse(o=>{if(o.geometry)o.geometry.dispose()});for(const m of [mat,metal,markerMat,gripMat])m.dispose()}
 return {apply,dispose,duration:cfg.seconds,mapped:[],scale:1,targetBones:bones.length,spineBones:[],procedural:true,prop:true,config:cfg};
}
