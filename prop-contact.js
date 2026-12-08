/* Prop System 1.1 — opt-in geometric contact refinement and diagnostics.
 * No force simulation, mesh collision, or clinical validation. */
export function closestOnSegment(point,a,b){
 const d=b.clone().sub(a),n=d.lengthSq();
 const t=n>1e-12?Math.max(0,Math.min(1,point.clone().sub(a).dot(d)/n)):0;
 return a.clone().addScaledVector(d,t);
}
export function createContactLab({THREE,scene,props,get,world,wq,setWorldQ,armIK,model,bones}){
 const v=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
 const curve=new THREE.CatmullRomCurve3([v(-.067,-.080,0),v(-.072,-.032,0),v(-.052,0,0),v(0,0,0),v(.052,0,0),v(.072,-.032,0),v(.067,-.080,0)]);
 const handle=Array.from({length:65},(_,i)=>curve.getPoint(i/64));
 const rods=Array.from({length:9},(_,i)=>v(-.066+i*.132/8,0,0));
 const localWorld=(obj,p)=>p.clone().applyQuaternion(obj.quaternion).add(obj.position);
 const lookup=n=>{try{return get(n)}catch{return null}};
 function target(obj,side,style,kind){
  const f=props.handFrame(side),isBell=obj.userData.propType!=='dumbbell';
  const center=localWorld(obj,v(0,-.125,0));
  if(style==='body'||style==='support'){
   const p=f.knuckle.clone().addScaledVector(f.palmNormal,.020);
   const d=p.clone().sub(center),length=d.length();
   const nearest=center.clone().addScaledVector(length>1e-8?d.normalize():v(side==='L'?1:-1,0,0),.080);
   return {point:p,nearest,error:p.distanceTo(nearest),kind:'bola'};
  }
  const point=style==='rack'?f.w.clone().lerp(f.knuckle,.52).addScaledVector(f.palmNormal,.018):props.grip(side);
  const permitted=p=>style==='horns'?((kind==='halo'?(side==='L'?p.x<0:p.x>0):(side==='L'?p.x>0:p.x<0))&&p.y<-.012):style==='two'?p.y>-.015:true;
  const samples=(isBell?handle:rods).filter(permitted).map(p=>localWorld(obj,p));
  if(!samples.length)return null;
  let nearest=samples[0],best=Infinity;
  for(let i=0;i<samples.length;i++){
   const q=i?closestOnSegment(point,samples[i-1],samples[i]):samples[0],d=q.distanceToSquared(point);
   if(d<best){nearest=q;best=d}
  }
  return {point,nearest,error:Math.sqrt(best),kind:'asa'};
 }
 // Body proxies use bone segments with conservative radii, not skinned mesh.
 function proxyHits(obj,holding,style,kind){
  const spheres=obj.userData.propType==='dumbbell'?[-.099,.099].map(x=>({p:localWorld(obj,v(x,0,0)),r:.052})):[{p:localWorld(obj,v(0,-.125,0)),r:.080}];
  const segments=[];
  function add(label,a,b,r){const x=lookup(a),y=lookup(b);if(x&&y)segments.push({label,a:world(x),b:world(y),r})}
  const pelvis=lookup('pelvis'),l=lookup('upperarm.L'),r=lookup('upperarm.R');
  // Goblet/support loads are intended to approach the torso; still report as
  // proximity only, with an explicit intended-contact label.
  if(pelvis&&l&&r)segments.push({label:'torso',a:world(pelvis),b:world(l).add(world(r)).multiplyScalar(.5),r:.095,intended:['body','support','rack','horns'].includes(style)});
  for(const s of ['L','R']){
   add('muslo '+s,'thigh.'+s,'shin.'+s,.065);add('pierna '+s,'shin.'+s,'foot.'+s,.045);
   add('brazo '+s,'upperarm.'+s,'forearm.'+s,.043);
   if(!holding.includes(s))add('antebrazo '+s,'forearm.'+s,'hand.'+s,.032);
  }
  const hits=[];
  for(const b of segments){let depth=0;for(const ball of spheres){const distance=closestOnSegment(ball.p,b.a,b.b).distanceTo(ball.p);depth=Math.max(depth,ball.r+b.r-distance)}if(depth>.012)hits.push({label:b.label,depth,intended:!!b.intended})}
  return hits;
 }
 function inspect(groups,kind){
  const contacts=[],hits=[],floors=[];
  for(const g of groups){
   for(const side of g.sides){const c=target(g.obj,side,g.style,kind);if(c)contacts.push({...c,side})}
   hits.push(...proxyHits(g.obj,g.sides,g.style,kind));floors.push(props.metrics(g.obj,g.sides).groundClearance);
  }
  const errors=contacts.map(c=>c.error);
  return {contacts,hits,ground:floors.length?Math.min(...floors):null,maxGap:errors.length?Math.max(...errors):null,meanGap:errors.length?errors.reduce((a,b)=>a+b,0)/errors.length:null,maxOverlap:Math.max(0,...hits.filter(h=>!h.intended).map(h=>h.depth))};
 }
 function refine(groups,kind){
  // Keep legacy rack/goblet-body/specialised profiles intact. Move the wrist
  // only for simple grips; never move the object or alter torso/leg motion.
  if(!['hinge','rdl','hold','row','swing','sumo','goblet'].includes(kind))return;
  for(const g of groups){
   if(!['single','two','horns'].includes(g.style))continue;
   for(const side of g.sides){
    const before=target(g.obj,side,g.style,kind);if(!before||before.error<.006)continue;
    const hand=get('hand.'+side),upper=get('upperarm.'+side),fore=get('forearm.'+side);
    const save=[...bones.values()].filter(b=>{for(let p=b;p;p=p.parent)if(p===upper)return true;return false}).map(b=>({b,q:b.quaternion.clone(),p:b.position.clone()}));
    const wristQ=wq(hand),start=world(hand),delta=before.nearest.clone().sub(before.point);
    // Bounded correction: max 25 mm with smooth gain near zero.
    delta.multiplyScalar(Math.min(.85,.025/delta.length()));
    const axis=start.clone().sub(world(upper)).normalize(),pole=world(fore).sub(world(upper));pole.addScaledVector(axis,-pole.dot(axis));
    if(pole.lengthSq()<1e-8)pole.set(side==='L'?.15:-.15,0,-1);
    const oldHits=proxyHits(g.obj,g.sides,g.style,kind),oldDepth=Math.max(0,...oldHits.filter(h=>!h.intended).map(h=>h.depth));
    armIK(side,start.clone().add(delta),pole);setWorldQ(hand,wristQ);model.updateMatrixWorld(true);
    const after=target(g.obj,side,g.style,kind),newDepth=Math.max(0,...proxyHits(g.obj,g.sides,g.style,kind).filter(h=>!h.intended).map(h=>h.depth));
    if(!after||after.error>=before.error-.0005||newDepth>oldDepth+.002){for(const r of save){r.b.position.copy(r.p);r.b.quaternion.copy(r.q)}model.updateMatrixWorld(true);continue}
    props.closeHand(side,g.obj,g.sides.length===2,g.style);
   }
  }
  model.updateMatrixWorld(true);
 }
 const markers=new THREE.Group();scene.add(markers);
 function marker(color,radius){return new THREE.Mesh(new THREE.SphereGeometry(radius,12,8),new THREE.MeshBasicMaterial({color,depthTest:false,transparent:true,opacity:.92}))}
 const slots=Array.from({length:4},()=>{const a=marker(0x2477cd,.012),b=marker(0x13ab77,.010),line=new THREE.Line(new THREE.BufferGeometry().setFromPoints([v(),v()]),new THREE.LineBasicMaterial({color:0xc98516,depthTest:false}));for(const o of [a,b,line]){o.renderOrder=10;markers.add(o)}return {a,b,line}});
 function show(report,visible){
  markers.visible=visible;if(!visible)return;
  slots.forEach((s,i)=>{const c=report.contacts[i];s.a.visible=s.b.visible=s.line.visible=!!c;if(!c)return;s.a.position.copy(c.point);s.b.position.copy(c.nearest);const attr=s.line.geometry.attributes.position;attr.setXYZ(0,c.point.x,c.point.y,c.point.z);attr.setXYZ(1,c.nearest.x,c.nearest.y,c.nearest.z);attr.needsUpdate=true;s.line.frustumCulled=false;s.line.material.color.setHex(c.error>.025?0xd64c40:c.error>.012?0xc98516:0x13ab77)});
 }
 markers.visible=false;
 return {inspect,refine,show};
}
