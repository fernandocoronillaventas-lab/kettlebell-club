/* Human pilot: original adapter, CC0 model assets by CharacterCreator/MakeHuman. */
(function(root){'use strict';
const SOURCE='https://cdn.jsdelivr.net/gh/kblood/CharacterCreator@852e48f316b90a0937234886630e4fb4cdfd1f78/output/';
const FILES=['base_body','clothing_briefs','clothing_shorts','clothing_tshirt','clothing_shoes','hair_short02'];
const normalize=n=>n.toLowerCase().replace(/[^a-z0-9]/g,'');
const aliases={forearm:'lowerarm',shin:'calf'};
function boneKey(n){const m=n.match(/^(.+)\.([LR])$/);return m?normalize((aliases[m[1]]||m[1])+'_'+m[2]):normalize(n)}
function maskTriangles(index,zones,mask){const out=[];for(let i=0;i<index.length;i+=3){const a=index[i],b=index[i+1],c=index[i+2];if((zones[a]&mask)&&(zones[b]&mask)&&(zones[c]&mask))continue;out.push(a,b,c)}return out}
async function load(THREE,Loader){const loader=new Loader();const [models,joints]=await Promise.all([Promise.all(FILES.map(f=>loader.loadAsync(SOURCE+f+'.glb'))),fetch(SOURCE+'base_body.joints.json').then(r=>{if(!r.ok)throw Error('Datos del esqueleto no disponibles');return r.json()})]);const group=new THREE.Group();group.name='Human pilot';group.visible=false;
 const parts=[];for(let i=0;i<models.length;i++){const meshes=[];models[i].scene.traverse(o=>{if(o.isSkinnedMesh)meshes.push(o)});if(!meshes.length)throw Error('Malla sin articulaciones: '+FILES[i]);group.add(models[i].scene);parts.push(meshes)}group.updateMatrixWorld(true);
 const body=parts[0].find(m=>m.name==='Body')||parts[0].find(m=>m.geometry.getAttribute('_cczone'));if(!body)throw Error('No se encontró el cuerpo');
 const skeleton=body.skeleton,dict=new Map(skeleton.bones.map((b,i)=>[normalize(b.name),i]));if(skeleton.bones.length!==53)throw Error('Esqueleto inesperado');
 const weights={gender_male:1,muscle_max:.42,corr_gender_male__muscle_max:.42};
 for(const mesh of parts.flat()){const g=mesh.geometry.clone();mesh.geometry=g;const names=mesh.morphTargetDictionary||{};for(const key of ['position','normal']){const base=g.getAttribute(key),targets=g.morphAttributes[key];if(!base||!targets)continue;const dst=new Float32Array(base.count*3);for(let i=0;i<base.count;i++){let x=base.getX(i),y=base.getY(i),z=base.getZ(i);for(const [n,w] of Object.entries(weights)){const a=targets[names[n]];if(!a)continue;x+=w*(a.getX(i)-(g.morphTargetsRelative?0:base.getX(i)));y+=w*(a.getY(i)-(g.morphTargetsRelative?0:base.getY(i)));z+=w*(a.getZ(i)-(g.morphTargetsRelative?0:base.getZ(i)))}if(key==='normal'){const l=Math.hypot(x,y,z)||1;x/=l;y/=l;z/=l}dst.set([x,y,z],i*3)}g.setAttribute(key,new THREE.BufferAttribute(dst,3))}g.morphAttributes={};mesh.morphTargetInfluences=undefined;mesh.morphTargetDictionary=undefined;mesh.frustumCulled=false;mesh.castShadow=true;mesh.receiveShadow=false;g.computeBoundingSphere();
 if(mesh.skeleton!==skeleton){const own=mesh.skeleton,attr=g.getAttribute('skinIndex');for(let i=0;i<attr.count;i++){const v=[attr.getX(i),attr.getY(i),attr.getZ(i),attr.getW(i)].map(n=>dict.get(normalize(own.bones[n]?.name||'')));if(v.some(n=>n===undefined))throw Error('Huesos incompatibles en '+mesh.name);attr.setXYZW(i,...v)}attr.needsUpdate=true;mesh.bind(skeleton,mesh.bindMatrix.clone())}
 }
 const positions=new Map();for(const b of skeleton.bones){const p=b.getWorldPosition(new THREE.Vector3());for(const [n,w] of Object.entries(weights)){const off=joints.morphs?.[n]?.[b.name];if(off)p.addScaledVector(new THREE.Vector3(...off),w)}positions.set(b,p)}
 const depth=b=>{let i=0;while(b.parent){i++;b=b.parent}return i};
 for(const b of [...skeleton.bones].sort((a,b)=>depth(a)-depth(b))){b.parent.updateWorldMatrix(true,false);b.position.copy(b.parent.worldToLocal(positions.get(b).clone()));b.updateWorldMatrix(true,true)}
 group.updateMatrixWorld(true);skeleton.calculateInverses();skeleton.update();
 function hide(mesh,mask){const g=mesh.geometry,z=g.getAttribute('_cczone')||g.getAttribute('_CCZONE');if(!z||!g.index)throw Error('Falta máscara de prendas en '+mesh.name);const zones=Array.from({length:z.count},(_,i)=>z.getX(i));g.setIndex(maskTriangles(g.index.array,zones,mask));}
 hide(body,1|8|32|256);for(const m of parts[1])hide(m,256|8);
 const colors={clothing_shorts:0x26343e,clothing_tshirt:0x526872,clothing_shoes:0x4a4a4a,hair_short02:0x382a21,clothing_briefs:0x21272d};
 for(let i=1;i<parts.length;i++)for(const m of parts[i]){for(const mat of [].concat(m.material)){if(mat.color&&colors[FILES[i]])mat.color.setHex(colors[FILES[i]]);mat.roughness=.85;mat.metalness=0}}
 return {root:group,skin:body};
}
root.KB_HUMAN={SOURCE,FILES,boneKey,maskTriangles,load};
})(typeof window==='undefined'?globalThis:window);