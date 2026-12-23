import {mergeGeometries} from './vendor/BufferGeometryUtils.js';

/** Open the existing model's own door and its furnished front room. */
const interiors=new WeakMap();
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));

function triangleComponents(THREE,geometry,toLocal) {
  const position=geometry.attributes.position,count=position.count;
  const local=new Float64Array(count*3),parent=new Int32Array(count);
  const welded=new Map(),point=new THREE.Vector3();
  const find=i=>{let root=i;while(parent[root]!==root)root=parent[root];while(parent[i]!==i){const next=parent[i];parent[i]=root;i=next;}return root;};
  const union=(a,b)=>{a=find(a);b=find(b);if(a!==b)parent[b]=a;};
  for(let i=0;i<count;i++) {
    parent[i]=i;point.fromBufferAttribute(position,i).applyMatrix4(toLocal);
    local.set([point.x,point.y,point.z],i*3);
    const key=`${Math.round(point.x*1e5)},${Math.round(point.y*1e5)},${Math.round(point.z*1e5)}`;
    const previous=welded.get(key);if(previous===undefined)welded.set(key,i);else union(i,previous);
  }
  const index=geometry.index,total=index?index.count:count;
  const vertex=i=>index?index.getX(i):i;
  for(let at=0;at<total;at+=3){const a=vertex(at),b=vertex(at+1),c=vertex(at+2);union(a,b);union(b,c);}
  const groups=new Map();
  for(let at=0;at<total;at+=3) {
    const a=vertex(at),b=vertex(at+1),c=vertex(at+2),id=find(a);
    let component=groups.get(id);
    if(!component){component={triangles:[],min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]};groups.set(id,component);}
    component.triangles.push(a,b,c);
    for(const i of [a,b,c])for(let axis=0;axis<3;axis++){
      component.min[axis]=Math.min(component.min[axis],local[i*3+axis]);
      component.max[axis]=Math.max(component.max[axis],local[i*3+axis]);
    }
  }
  return [...groups.values()];
}

function subsetGeometry(THREE,source,indices,compact=false) {
  const geometry=new THREE.BufferGeometry();
  if(!compact){
    for(const [name,attribute]of Object.entries(source.attributes))geometry.setAttribute(name,attribute);
    geometry.setIndex(indices);
  }else{
    const remap=new Map(),vertices=[],remapped=[];
    for(const index of indices){if(!remap.has(index)){remap.set(index,vertices.length);vertices.push(index);}remapped.push(remap.get(index));}
    for(const [name,attribute]of Object.entries(source.attributes)){
      const original=attribute.isInterleavedBufferAttribute?attribute.data.array:attribute.array;
      const stride=attribute.isInterleavedBufferAttribute?attribute.data.stride:attribute.itemSize;
      const offset=attribute.isInterleavedBufferAttribute?attribute.offset:0;
      const array=new original.constructor(vertices.length*attribute.itemSize);
      for(let i=0;i<vertices.length;i++)for(let c=0;c<attribute.itemSize;c++)array[i*attribute.itemSize+c]=original[vertices[i]*stride+offset+c];
      geometry.setAttribute(name,new THREE.BufferAttribute(array,attribute.itemSize,attribute.normalized));
    }
    geometry.setIndex(remapped);
  }
  geometry.computeBoundingBox();geometry.computeBoundingSphere();return geometry;
}

function belongsToInsert(object,root){
  for(let p=object;p&&p!==root;p=p.parent)if(p.name==='CafeWindowBay_EntryLeft'||p.name==='CafeInterior')return true;
  return false;
}

export function createCafeInterior(THREE,heroRoot,world) {
  if(interiors.has(heroRoot))return interiors.get(heroRoot);
  heroRoot.updateWorldMatrix(true,true);
  const inverseRoot=heroRoot.matrixWorld.clone().invert(),localMatrix=new THREE.Matrix4();
  const localPoint=new THREE.Vector3(),worldPoint=new THREE.Vector3();
  const group=new THREE.Group();group.name='CafeInterior';
  const door=new THREE.Group();door.name='CafeInterior_InwardDoor';door.position.set(-1.27,0,3.61);group.add(door);
  const restorations=[],ownedGeometry=[],ownedMaterials=[],doorParts=[],materials=new Map(),counterBatches=new Map();
  const extraction={doorTriangles:0,doorComponents:0,counterTriangles:0,counterComponents:0,counterMeshes:0,counterParts:{},materials:{}};
  const sources=[];
  heroRoot.traverse(object=>{
    if(!object.isMesh||object.isSkinnedMesh||belongsToInsert(object,heroRoot))return;
    if(Array.isArray(object.material))return; // This glTF has one primitive/material per child mesh.
    materials.set(object.material.name,object.material);
    sources.push(object);
  });
  function isDoor(component,name){
    if(!/^(Old clear glass|Smoked cedar joinery|Aged chestnut timber|Lettering aged brass|Unbleached curtains)/.test(name))return false;
    const a=component.min,b=component.max,t=.003;
    return a[0]>=-1.29-t&&b[0]<=-.10+t&&a[1]>=.235-t&&b[1]<=2.89+t&&a[2]>=3.49-t&&b[2]<=3.78+t;
  }
  function counterRepair(component,name){
    const a=component.min,b=component.max,c=a.map((value,i)=>(value+b[i])*.5),size=a.map((value,i)=>b[i]-value);
    if(name.startsWith('Aged chestnut timber')){
      if(Math.abs(c[0])<.025&&size[0]>4.1&&size[0]<4.45&&Math.abs(c[1]-.53)<.025&&Math.abs(c[2]-.72)<.025)
        return {kind:'CounterFront',z:.625,y:0};
      if(Math.abs(c[0])<.025&&size[0]>4.45&&size[0]<4.7&&Math.abs(c[1]-.94)<.025&&Math.abs(c[2]-.84)<.025)
        return {kind:'CounterTop',z:.25,y:0};
    }
    if(name.startsWith('Aged black enamel')){
      if(Math.abs(c[0]+.55)<.025&&Math.abs(c[1]-1.26)<.025&&Math.abs(c[2]-.80)<.025&&size[0]>.70&&size[0]<.80)
        return {kind:'MachineBody',z:.35,y:-.020};
      if(a[0]>-.83&&b[0]<-.28&&a[1]>1.14&&b[1]<1.26&&a[2]>1.01&&b[2]<1.25&&size[0]<.06)
        return {kind:'MachinePortafilter',z:.35,y:-.020};
    }
    if(name.startsWith('Weathered copper gutter')&&Math.abs(c[0]+.55)<.025&&Math.abs(c[1]-1.27)<.025&&Math.abs(c[2]-1.04)<.025&&size[0]>.60&&size[0]<.70)
      return {kind:'MachineFront',z:.35,y:-.020};
    if(name.startsWith('Glazed ivory porcelain')&&Math.abs(c[0]-.70)<.025&&Math.abs(c[2]-.88)<.025&&a[1]>1.02&&b[1]<1.17)
      return {kind:'StackedSaucers',z:.25,y:-.031};
    // These are the existing back-bar shelves, bottles, labels, books and menu.
    // Their original Z=.13..20 placed them inside the solid rear wall's face.
    if(/^(Aged chestnut timber|Smoked cedar joinery|Winter houseplant|Muted books and labels|Glazed ivory porcelain)/.test(name)&&
      a[0]>-3.82&&b[0]<3.82&&a[1]>.80&&b[1]<2.71&&a[2]>-.015&&b[2]<.40)
      return {kind:name.startsWith('Aged chestnut timber')?'BackBarShelf':name.startsWith('Smoked cedar joinery')?'BackBarMenu':'BackBarContents',z:.85,y:0};
    return null;
  }
  for(const source of sources){
    const name=source.material.name;
    if(!/^(Old clear glass|Smoked cedar joinery|Aged chestnut timber|Lettering aged brass|Unbleached curtains|Aged black enamel|Weathered copper gutter|Glazed ivory porcelain|Winter houseplant|Muted books and labels)/.test(name))continue;
    localMatrix.multiplyMatrices(inverseRoot,source.matrixWorld);
    const components=triangleComponents(THREE,source.geometry,localMatrix),keep=[];
    let changed=false;
    for(const component of components){
      const moving=isDoor(component,name),counter=counterRepair(component,name);
      if(!moving&&!counter){keep.push(...component.triangles);continue;}
      const geometry=subsetGeometry(THREE,source.geometry,component.triangles,true);
      geometry.applyMatrix4(localMatrix);
      const mesh=new THREE.Mesh(geometry,source.material);
      mesh.castShadow=source.castShadow;mesh.receiveShadow=source.receiveShadow;mesh.renderOrder=source.renderOrder;
      if(moving){
        ownedGeometry.push(geometry);
        geometry.translate(1.27,0,-3.61);
        mesh.name=`CafeInterior_DoorPart_${doorParts.length}_${name}`;door.add(mesh);doorParts.push(mesh);
        extraction.doorTriangles+=component.triangles.length/3;extraction.doorComponents++;
        extraction.materials[name]=(extraction.materials[name]||0)+component.triangles.length/3;
      }else{
        geometry.translate(0,counter.y,counter.z);
        let batch=counterBatches.get(source.material);
        if(!batch){batch={geometry:[],castShadow:source.castShadow,receiveShadow:source.receiveShadow,renderOrder:source.renderOrder};counterBatches.set(source.material,batch);}
        batch.geometry.push(geometry);
        extraction.counterTriangles+=component.triangles.length/3;extraction.counterComponents++;
        extraction.counterParts[counter.kind]=(extraction.counterParts[counter.kind]||0)+1;
      }
      geometry.computeBoundingBox();geometry.computeBoundingSphere();changed=true;
    }
    if(changed){
      const replacement=subsetGeometry(THREE,source.geometry,keep);
      restorations.push({mesh:source,original:source.geometry,replacement});source.geometry=replacement;
    }
  }
  // Reuse the original attributes/materials but keep shelves and their many
  // bottles/books to one additional draw per material, not one per component.
  for(const [material,batch]of counterBatches){
    const geometry=mergeGeometries(batch.geometry,false);
    if(!geometry)throw new Error('Counter material geometry could not be merged');
    geometry.computeBoundingBox();geometry.computeBoundingSphere();ownedGeometry.push(geometry);
    const mesh=new THREE.Mesh(geometry,material);mesh.name=`CafeInterior_ExistingCounter_${material.name}`;
    mesh.castShadow=batch.castShadow;mesh.receiveShadow=batch.receiveShadow;mesh.renderOrder=batch.renderOrder;
    group.add(mesh);extraction.counterMeshes++;
    for(const source of batch.geometry)source.dispose();
  }
  if(!doorParts.length){
    for(const r of restorations){r.mesh.geometry=r.original;r.replacement.dispose();}
    for(const geometry of ownedGeometry)geometry.dispose();
    throw new Error('The existing café door could not be identified');
  }

  // One quiet threshold mat; the room, counter, tables, chairs, glazing and
  // previously approved display niche all remain the same physical scene.
  const matSource=materials.get('Aged black enamel')||materials.values().next().value;
  if(matSource){
    const material=matSource.clone();material.name='CafeInterior / entrance mat';material.vertexColors=false;
    material.color.setRGB(.025,.024,.021);material.roughness=1;material.metalness=0;ownedMaterials.push(material);
    const geometry=new THREE.BoxGeometry(.98,.012,.43);ownedGeometry.push(geometry);
    const mat=new THREE.Mesh(geometry,material);mat.name='CafeInterior_EntranceMat';mat.position.set(-.70,.237,3.29);mat.receiveShadow=true;group.add(mat);
  }
  function pendantLight(name,x,z,targetX,targetZ,intensity){
    const light=new THREE.SpotLight(0xffca91,intensity,2.0,.64,.72,2);
    light.name=name;light.position.set(x,2.30,z);light.castShadow=false;
    const target=new THREE.Object3D();target.position.set(targetX,.94,targetZ);target.name=name+'_target';
    light.target=target;group.add(light,target);return light;
  }
  pendantLight('CafeInterior_CounterPendant',-.25,2.0,-.25,1.16,4.0);
  pendantLight('CafeInterior_WindowSeatPendant',2.8,2.0,2.2,2.2,2.6);
  heroRoot.add(group);heroRoot.updateWorldMatrix(true,true);

  const toLocal=(x,z)=>localPoint.set(x,0,z).applyMatrix4(inverseRoot);
  const toWorld=(x,z,y=0)=>{worldPoint.set(x,y,z);heroRoot.localToWorld(worldPoint);return {x:worldPoint.x,y:worldPoint.y,z:worldPoint.z};};
  const originalColliders=world.colliders,oldMinX=world.bounds.minX;
  const additions=[];
  function rect(name,x,z,hx,hz){
    const p=[toWorld(x-hx,z-hz),toWorld(x+hx,z-hz),toWorld(x-hx,z+hz),toWorld(x+hx,z+hz)];
    const minX=Math.min(...p.map(q=>q.x)),maxX=Math.max(...p.map(q=>q.x)),minZ=Math.min(...p.map(q=>q.z)),maxZ=Math.max(...p.map(q=>q.z));
    const collider={x:(minX+maxX)/2,z:(minZ+maxZ)/2,hx:(maxX-minX)/2,hz:(maxZ-minZ)/2,name};additions.push(collider);return collider;
  }
  const centre=toWorld(0,0);
  const retained=originalColliders.filter(b=>!(Math.abs(b.x-centre.x)<.01&&Math.abs(b.z-centre.z)<.01&&Math.abs(b.hx-4.05)<.02&&Math.abs(b.hz-5.45)<.02));
  // Opaque front wall/glazing remain solid except the real 1.17m doorway.
  rect('CafeInterior / left front glazing',(-5.45-1.28)/2,3.80,(5.45-1.28)/2,.25);
  rect('CafeInterior / right front glazing',(-.11+5.45)/2,3.80,(5.45+.11)/2,.25);
  rect('CafeInterior / left side wall',-5.18,1.74,.17,2.15);
  rect('CafeInterior / right side wall',5.18,1.74,.17,2.15);
  // Keep the solid rear plaster mass and the behind-counter area inaccessible.
  // The rear guard follows the actual shell. Only the counter's central span
  // projects to Z=1.41; the entire room is not narrowed to its front edge.
  rect('CafeInterior / rear shell',0,(-3.9+.90)/2,5.45,(.90+3.9)/2);
  rect('CafeInterior / existing counter',0,1.09,2.30,.32);
  rect('CafeInterior / existing back-bar shelves',0,1.05,3.76,.17);
  rect('CafeInterior / approved display niche',-2.48,(2.08+3.915)/2,.715,(3.915-2.08)/2);
  for(const [x,z]of [[-3.45,2.15],[2.2,2.2],[3.95,1.25]]){
    rect('CafeInterior / existing round table',x,z,.53,.53);
    for(const side of [-1,1])rect('CafeInterior / existing chair',x+side*.72,z,.25,.25);
  }
  const cafeMinZ=toWorld(5.45,0).z,cafeMaxZ=toWorld(-5.45,0).z;
  const minWest=toWorld(0,.80).x;
  world.bounds.minX=Math.min(oldMinX,minWest);
  function westGuard(name,minZ,maxZ){
    if(maxZ<=minZ)return;
    const minX=world.bounds.minX-.5,maxX=-8.6;
    additions.push({name,x:(minX+maxX)/2,z:(minZ+maxZ)/2,hx:(maxX-minX)/2,hz:(maxZ-minZ)/2});
  }
  westGuard('CafeInterior / west boundary before café',world.bounds.minZ-.5,cafeMinZ);
  westGuard('CafeInterior / west boundary after café',cafeMaxZ,world.bounds.maxZ+.5);

  const doorCollider={name:'CafeInterior / moving door',x:0,z:0,hx:0,hz:0};additions.push(doorCollider);
  world.colliders=[...retained,...additions];
  const doorBox=new THREE.Box3();
  function updateDoorCollider(){
    door.updateWorldMatrix(true,true);doorBox.setFromObject(door);
    doorCollider.x=(doorBox.min.x+doorBox.max.x)/2;doorCollider.z=(doorBox.min.z+doorBox.max.z)/2;
    doorCollider.hx=Math.max(.025,(doorBox.max.x-doorBox.min.x)/2);doorCollider.hz=Math.max(.025,(doorBox.max.z-doorBox.min.z)/2);
  }
  updateDoorCollider();
  let angle=0,hold=0,state='closed',lastNear=false;
  const openAngle=100*Math.PI/180;
  const waypoints={
    outside:toWorld(-.70,4.65),threshold:toWorld(-.70,3.72),inside:toWorld(-.70,2.95),
    counter:toWorld(-.70,1.82),windowView:toWorld(2.40,3.10),
    windowSeat:toWorld(1.48,2.20,.52),windowLookAt:toWorld(2.70,4.40,1.45)
  };
  function contains(x,z){
    const p=toLocal(x,z);
    return p.x>-5.01&&p.x<5.01&&p.z>1.16&&p.z<3.56;
  }
  function heightAt(x,z){
    const p=toLocal(x,z);
    // Actual existing stone block: top .255, with a 55mm bevel at its front.
    if(p.x>=-1.55&&p.x<=.15&&p.z>=3.68&&p.z<=4.38){
      const u=clamp((4.38-p.z)/.055,0,1);
      return .20+.055*Math.sqrt(Math.max(0,1-(1-u)*(1-u)));
    }
    if(p.x>-5.01&&p.x<5.01&&p.z>1.16&&p.z<=3.82)return .23;
    return null;
  }
  function update(dt,position){
    const delta=clamp(Number(dt)||0,0,.1),p=toLocal(position.x,position.z);
    const near=Math.abs(p.x+.70)<.95&&Math.abs(p.z-3.61)<1.65;
    const inSweep=angle>.02&&Math.abs(p.x+.70)<1.28&&p.z>2.05&&p.z<4.65;
    if(near||inSweep)hold=1.0;else hold=Math.max(0,hold-delta);
    const target=hold>0?openAngle:0,speed=target>angle?openAngle/.48:openAngle/.78;
    const next=angle+clamp(target-angle,-speed*delta,speed*delta);
    if(Math.abs(next-angle)>1e-6){angle=next;door.rotation.y=angle;updateDoorCollider();}
    state=angle<.001?'closed':angle>openAngle-.001?'open':target>angle?'opening':'closing';lastNear=near;
  }
  const api={group,door,waypoints,colliders:additions,contains,heightAt,update,
    diagnostics:()=>({state,doorAngle:angle,doorAngleDegrees:angle*180/Math.PI,nearDoor:lastNear,holdSeconds:hold,
      extracted:{...extraction,counterParts:{...extraction.counterParts},materials:{...extraction.materials}},
      doorway:{localX:[-1.28,-.11],localZ:3.61,world:toWorld(-.70,3.61),width:1.17},
      waypoints:Object.fromEntries(Object.entries(waypoints).map(([key,value])=>[key,{...value}])),
      floorHeight:.23,stepHeight:.255,rearMassFrontLocalZ:.9,bounds:{...world.bounds}}),
    dispose(){
      for(const r of restorations){if(r.mesh.geometry===r.replacement)r.mesh.geometry=r.original;r.replacement.dispose();}
      group.removeFromParent();for(const geometry of ownedGeometry)geometry.dispose();for(const material of ownedMaterials)material.dispose();
      if(world.colliders.includes(doorCollider))world.colliders=originalColliders;
      world.bounds.minX=oldMinX;interiors.delete(heroRoot);
    }
  };
  interiors.set(heroRoot,api);return api;
}
