/* Prop System 1.0 — extracted from viewer-v68, preserving legacy kettlebell geometry and finger solvers. */
export const PROP_SPECS=Object.freeze({
 kettlebell:{label:'Pesa rusa',centerOfMass:[0,-.125,0],grips:['single','two','horns','body','rack','support'],handleRadius:.009,source:'viewer-v68'},
 dumbbell:{label:'Mancuerna',centerOfMass:[0,0,0],grips:['single'],handleRadius:.013,source:'procedural preview'}
});
export function createPropSystem({THREE,scene,v,world,wq,get,bones,setWorldQ,aim,getKind}){
 function kettlebell(){const g=new THREE.Group(),m=new THREE.MeshStandardMaterial({color:0x263e42,roughness:.47,metalness:.22});const ball=new THREE.Mesh(new THREE.SphereGeometry(.080,32,20),m);ball.scale.set(1,.89,1);ball.position.y=-.125;g.add(ball);const base=new THREE.Mesh(new THREE.CylinderGeometry(.052,.052,.012,32),m);base.position.y=-.188;g.add(base);
 const curve=new THREE.CatmullRomCurve3([v(-.067,-.080,0),v(-.072,-.032,0),v(-.052,0,0),v(0,0,0),v(.052,0,0),v(.072,-.032,0),v(.067,-.080,0)]);g.add(new THREE.Mesh(new THREE.TubeGeometry(curve,32,.009,12,false),m));g.userData.propType='kettlebell';scene.add(g);return g}

 const norm=s=>s.toLowerCase().replace(/[^a-z0-9]/g,'');
 const digitCache=new Map();function digit(side,finger,no){const k=side+finger+no;if(digitCache.has(k))return digitCache.get(k);const n=Number(no),aliases=finger==='pinky'?['pinky','little','pinkie']: [finger];const candidates=aliases.flatMap(f=>[f+no+side,f+n+side,f+'finger'+no+side,side+f+no,side+f+n,'f'+f+no+side,'mixamorig'+side+ 'hand'+f+n].map(norm));const found=[...bones.values()].find(b=>candidates.includes(norm(b.name)))||null;digitCache.set(k,found);return found}
 function handFrame(side){const hand=get('hand.'+side),w=world(hand),middle=digit(side,'middle','01'),index=digit(side,'index','01'),pinky=digit(side,'pinky','01'),knuckle=middle?world(middle):w.clone().add(v(0,-.075,0).applyQuaternion(wq(hand))),long=knuckle.clone().sub(w).normalize();let across=index&&pinky?world(index).sub(world(pinky)).normalize():v(1,0,0).applyQuaternion(wq(hand));across.addScaledVector(long,-across.dot(long)).normalize();const palmNormal=new THREE.Vector3().crossVectors(across,long).normalize();const thumb=digit(side,'thumb','01');if(thumb&&world(thumb).sub(w).dot(palmNormal)<0)palmNormal.negate();return {w,knuckle,long,across,palmNormal}}
 function grip(side){const f=handFrame(side);return f.knuckle.clone().addScaledVector(f.long,.010).addScaledVector(f.palmNormal,.020)}
 function alignGrip(side,normal){const hand=get('hand.'+side),frame=handFrame(side),axis=frame.long;const from=frame.palmNormal.clone().addScaledVector(axis,-frame.palmNormal.dot(axis)).normalize(),to=normal.clone().addScaledVector(axis,-normal.dot(axis));if(to.lengthSq()<1e-6)return;to.normalize();const angle=Math.atan2(axis.dot(new THREE.Vector3().crossVectors(from,to)),from.dot(to));const rotation=new THREE.Quaternion().setFromAxisAngle(axis,angle);setWorldQ(hand,rotation.multiply(wq(hand)))}
 // Grip follows the actual handle centerline. Each finger retains its own length.
 function closeHand(side,bell,shared,style='single'){
  const frame=handFrame(side),axis=v(1,0,0).applyQuaternion(bell.quaternion),origin=bell.position;
  const curve=[v(-.067,-.080,0),v(-.072,-.032,0),v(-.052,0,0),v(0,0,0),v(.052,0,0),v(.072,-.032,0),v(.067,-.080,0)];
  const handle=new THREE.CatmullRomCurve3(curve);
  const localSamples=bell.userData.propType==='dumbbell'?Array.from({length:41},(_,i)=>v(-.066+i*.132/40,0,0)):Array.from({length:41},(_,i)=>handle.getPoint(i/40));const samples=localSamples.filter(p=>style==='horns'?(getKind()==='halo'?(side==='L'?p.x<0:p.x>0):(side==='L'?p.x>0:p.x<0))&&p.y<-.012:style==='two'?p.y>-.015: true).map(p=>p.applyQuaternion(bell.quaternion).add(origin));if(!samples.length)return;
  for(const finger of ['index','middle','ring','pinky']){
   const root=digit(side,finger,'01'),mid=digit(side,finger,'02'),end=digit(side,finger,'03');if(!root||!mid||!end)continue;
   const p=world(root),l1=p.distanceTo(world(mid)),l2=world(mid).distanceTo(world(end));if(l1<.001||l2<.001)continue;
   const desired=p.clone().addScaledVector(frame.long,l1*(style==='rack'?.60:.7)).addScaledVector(frame.palmNormal,style==='rack'?.018:.016);
   let center=samples[0],best=Infinity;for(const point of samples){const d=point.distanceToSquared(desired);if(d<best){best=d;center=point}}
   const toward=center.clone().sub(p),distance=toward.length();if(distance<.002)continue;
   const direction=toward.normalize(),sideOffset=frame.long.clone().addScaledVector(direction,-frame.long.dot(direction));if(sideOffset.lengthSq()<1e-6)sideOffset.copy(frame.palmNormal).addScaledVector(direction,-frame.palmNormal.dot(direction));sideOffset.normalize();
   const radius=(bell.userData.propType==='dumbbell'?.013:.009)+.004;const target=center.clone().addScaledVector(direction,radius).addScaledVector(sideOffset,-radius*.65);
   const delta=target.clone().sub(p),len=Math.max(Math.abs(l1-l2)+.001,Math.min(delta.length(),l1+l2-.001)),along=(l1*l1-l2*l2+len*len)/(2*len),height=Math.sqrt(Math.max(0,l1*l1-along*along)),d=delta.normalize();
   const pole=sideOffset.clone().addScaledVector(d,-sideOffset.dot(d)).normalize();
   const joint=p.clone().addScaledVector(d,along).addScaledVector(pole,height);
   aim(root,mid,joint.sub(p));aim(mid,end,target.clone().sub(world(mid)));
   const curlAxis=frame.across.clone().normalize();const distal=v(0,0,0).copy(center).sub(world(end));if(distal.lengthSq()>1e-6){const prev=world(end).sub(world(mid)).normalize(),next=distal.normalize();const correction=new THREE.Quaternion().setFromUnitVectors(prev,next);const limited=new THREE.Quaternion().slerp(correction,.45);setWorldQ(end,limited.multiply(wq(end)))}
  }
  const thumb=digit(side,'thumb','01'),thumb2=digit(side,'thumb','02'),thumb3=digit(side,'thumb','03');if(thumb&&thumb2){const index=digit(side,'index','02'),anchor=index?world(index):grip(side);const target=anchor.clone().addScaledVector(frame.palmNormal,.008);aim(thumb,thumb2,target.clone().sub(world(thumb)));if(thumb3)aim(thumb2,thumb3,target.clone().addScaledVector(frame.long,.008).sub(world(thumb2)))}
 }
 // Cupped hand: finger directions follow the sphere rather than the handle.
 // Conservative collision clearance for each finger segment, using the bell ball
 // as a bounding sphere. This is a geometric approximation, not mesh collision.
 function cupBall(side,center,style){
  const f=handFrame(side),radius=.080,clearance=.010;
  function distanceSegment(a,b){const d=b.clone().sub(a),den=d.lengthSq();const t=den>1e-10?Math.max(0,Math.min(1,center.clone().sub(a).dot(d)/den)):0;return a.clone().addScaledVector(d,t).distanceTo(center)}
  function safeAim(a,b,desired){
   const p=world(a),len=p.distanceTo(world(b));if(len<.001)return;
   const radial=p.clone().sub(center);if(radial.lengthSq()<1e-10)return;radial.normalize();
   let dir=desired.clone().normalize();if(dir.lengthSq()<1e-10)return;
   // Preserve phalanx length and choose the least outward rotation that clears the ball.
   const safe=d=>distanceSegment(p,p.clone().addScaledVector(d,len))>=radius+clearance;
   if(!safe(dir)){let lo=0,hi=1;for(let i=0;i<12;i++){const mid=(lo+hi)/2,test=dir.clone().lerp(radial,mid).normalize();if(safe(test))hi=mid;else lo=mid}dir.lerp(radial,hi).normalize()}
   aim(a,b,dir);
  }
  for(const finger of ['index','middle','ring','pinky','thumb']){
   const a=digit(side,finger,'01'),b=digit(side,finger,'02'),c=digit(side,finger,'03');if(!a||!b)continue;
   for(const [joint,next] of [[a,b],[b,c]]){if(!next)continue;const p=world(joint),len=p.distanceTo(world(next)),radial=p.clone().sub(center);if(radial.lengthSq()<1e-10)continue;radial.normalize();const tangent=f.long.clone().addScaledVector(radial,-f.long.dot(radial));if(tangent.lengthSq()<1e-10)continue;tangent.normalize();const target=p.clone().addScaledVector(tangent,len).sub(center).normalize().multiplyScalar(radius+clearance).add(center);safeAim(joint,next,target.sub(p))}
  }
 }
 // Bridge support: fingers remain softly curved, not tightly wrapped around the ball.
 function supportHand(side,center){
  const f=handFrame(side);
  for(const finger of ['index','middle','ring','pinky','thumb']){
   const a=digit(side,finger,'01'),b=digit(side,finger,'02'),c=digit(side,finger,'03');if(!a||!b)continue;
   for(const [joint,next,flex] of [[a,b,.22],[b,c,.36]]){if(!next)continue;const p=world(joint),len=p.distanceTo(world(next));if(len<.001)continue;const radial=p.clone().sub(center);if(radial.lengthSq()<1e-8)continue;radial.normalize();const d=f.long.clone().addScaledVector(f.palmNormal,flex).normalize();const safe=dir=>{const t=Math.max(0,Math.min(len,center.clone().sub(p).dot(dir)));return p.clone().addScaledVector(dir,t).distanceTo(center)>=.088};if(!safe(d)){let lo=0,hi=1;for(let i=0;i<10;i++){const m=(lo+hi)/2;if(safe(d.clone().lerp(radial,m).normalize()))hi=m;else lo=m}d.lerp(radial,hi).normalize()}aim(joint,next,d)}
  }
 }

 function orientBell(bell,pos,axis,tilt=0){bell.position.copy(pos);const x=axis.clone().normalize();if(x.x<0)x.negate();let y=v(0,1,0).addScaledVector(x,-x.y);if(y.lengthSq()<.0001)y=v(0,0,1).addScaledVector(x,-x.z);y.normalize();const z=new THREE.Vector3().crossVectors(x,y).normalize();bell.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z));if(tilt)bell.rotateX(tilt)}

 function dumbbell(){
  const g=new THREE.Group(),m=new THREE.MeshStandardMaterial({color:0x34454a,roughness:.55,metalness:.18}),steel=new THREE.MeshStandardMaterial({color:0x939da0,metalness:.65,roughness:.3});
  const rod=new THREE.Mesh(new THREE.CylinderGeometry(.013,.013,.15,24),steel);rod.rotation.z=Math.PI/2;g.add(rod);
  for(const sign of [-1,1]){const head=new THREE.Mesh(new THREE.CylinderGeometry(.052,.052,.053,6),m);head.rotation.z=Math.PI/2;head.position.x=sign*.099;g.add(head)}
  g.userData.propType='dumbbell';scene.add(g);return g;
 }
 function create(type='kettlebell'){if(type==='kettlebell')return kettlebell();if(type==='dumbbell')return dumbbell();throw Error('Instrumento no compatible: '+type)}
 function metrics(obj,sides){obj.updateMatrixWorld(true);const spec=PROP_SPECS[obj.userData.propType||'kettlebell'];const center=v(...spec.centerOfMass).applyQuaternion(obj.quaternion).add(obj.position);return {type:obj.userData.propType,center,groundClearance:new THREE.Box3().setFromObject(obj).min.y,grips:sides.map(side=>({side,position:grip(side)}))}}
 return {create,kettlebell,digit,handFrame,grip,alignGrip,closeHand,cupBall,supportHand,orientBell,metrics};
}
