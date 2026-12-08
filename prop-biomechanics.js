/* Prop System 1.2 — reusable movement profiles and conservative geometry. */
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export const PATTERNS=Object.freeze({
 hinge:{family:'Bisagra',values:[61,19,57,.185]},
 rdl:{family:'Bisagra',values:[38,6,65,.025]},
 row:{family:'Tracción / bisagra',values:[42,12,59,.045]},
 gorilla:{family:'Tracción / bisagra',values:[56,19,55,.17]},
 swing:{family:'Bisagra dinámica',values:[45,12,50,.075]},
 singleSwing:{family:'Bisagra dinámica',values:[43,12,55,.13]},
 clean:{family:'Bisagra / rack',values:[59,19,55,.10]},
 press:{family:'Bisagra / empuje',values:[59,19,55,.10]},
 bst:{family:'Bisagra asimétrica',values:[40,8,60,.035]},
 goblet:{family:'Sentadilla',values:[94,38,15,.13]},
 rackSquat:{family:'Sentadilla',values:[90,35,18,.12]},
 sumo:{family:'Bisagra amplia',values:[64,26,40,.21]},
 reverse:{family:'Zancada',values:[78,24,8,.045]},
 lateral:{family:'Zancada lateral',values:[70,29,30,.10]}
});
export function movementProfile(kind,base,enabled=true){
 const p=PATTERNS[kind];return enabled&&p?p.values.slice():base;
}
export function framingBounds(points,aspect,margin=.13){
 if(!points.length)return null;
 let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
 for(const p of points){if(!Number.isFinite(p.x+p.y))continue;const r=p.r||0;x0=Math.min(x0,p.x-r);x1=Math.max(x1,p.x+r);y0=Math.min(y0,p.y-r);y1=Math.max(y1,p.y+r)}
 if(!Number.isFinite(x0+y0+x1+y1))return null;
 const half=Math.max(.55,(y1-y0)/2+margin,((x1-x0)/2+margin)/Math.max(.1,aspect));
 return {x:(x0+x1)/2,y:(y0+y1)/2,half};
}
export function createAutoFrame({THREE,camera,bones,bells,stage}){
 const points=[],box=new THREE.Box3();
 const names=/pelvis|head|neck|upperarm|forearm|hand|thigh|shin|foot|toe|spine|chest|finger|thumb|index|middle|ring|pinky/i;
 function fit(){
  camera.updateMatrixWorld(true);points.length=0;
  for(const b of bones.values()){
   if(!names.test(b.name))continue;
   const p=b.getWorldPosition(new THREE.Vector3()).applyMatrix4(camera.matrixWorldInverse);
   const r=/head/i.test(b.name)?.14:/pelvis|chest|spine/i.test(b.name)?.18:/hand|foot|toe|finger|thumb|index|middle|ring|pinky/i.test(b.name)?.09:.10;
   points.push({x:p.x,y:p.y,r});
  }
  for(const bell of Object.values(bells)){
   if(!bell.visible)continue;bell.updateMatrixWorld(true);box.setFromObject(bell);
   for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z]){
    const p=new THREE.Vector3(x,y,z).applyMatrix4(camera.matrixWorldInverse);points.push({x:p.x,y:p.y,r:.015});
   }
  }
  const aspect=stage.clientWidth/Math.max(1,stage.clientHeight),f=framingBounds(points,aspect);if(!f)return;
  // Fixed minimum standing extent, with an immediate expansion if needed.
  // Zoom below 1 remains useful; zoom above 1 is capped in auto mode.
  const h=Math.max(f.half, .98);camera.left=f.x-h*aspect;camera.right=f.x+h*aspect;camera.top=f.y+h;camera.bottom=f.y-h;camera.zoom=Math.min(1,camera.zoom);camera.updateProjectionMatrix();
 }
 return {fit};
}
// Reach projection applies a bounded translation to the pelvis. The caller
// then resolves the original ankle targets and all object/arm targets.
export function fitPlantedLegs({THREE,sides,feet,targets,get,world,pelvis,model,maxShift=.08}){
 const total=new THREE.Vector3();
 for(let i=0;i<8;i++){
  let moved=false;
  for(const s of sides){
   const d=world(get('thigh.'+s)).sub(targets[s]),len=d.length(),limit=feet[s].l1+feet[s].l2-.006;
   if(len<=limit||len<1e-8)continue;
   const remaining=maxShift-total.length();if(remaining<=.0001)return total.length();
   const shift=d.multiplyScalar(-Math.min(remaining,len-limit)/len);total.add(shift);
   pelvis.position.add(shift.applyQuaternion(pelvis.parent.getWorldQuaternion(new THREE.Quaternion()).invert()));model.updateMatrixWorld(true);moved=true;
  }
  if(!moved)break;
 }
 return total.length();
}
export function groundOffset(bottom,requested=false){
 if(!Number.isFinite(bottom))return 0;
 return clamp(requested?.004-bottom:Math.max(0,.004-bottom),-.05,.05);
}
