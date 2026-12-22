/**
 * Extend the approved café crossing only as far as the existing south neighbour.
 * Existing source meshes/materials are left intact; filtered clones replace only
 * the superseded snow faces. dispose() restores those original mesh references.
 */
const START=37.25,END=55.8;
const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const bell=(v,r)=>Math.exp(-v*v/(r*r));
const noise=(x,z)=>Math.sin(x*2.13+z*.71)*.50+Math.sin(x*5.61-z*2.17)*.23+Math.cos(z*1.61+x*.37)*.27;
const windEdge=z=>(Math.sin(z*.74)*.082+Math.sin(z*1.71+.8)*.024)*smooth(24,26,z)*(1-smooth(43,45,z));
const west=z=>-8.1-.6*smooth(START,START+1,z);
const divide=z=>-5.34+windEdge(z);
const east=z=>-3.73+windEdge(z);
const inSection=(x,z)=>z>START&&z<=END+1e-5&&x>=west(z)-1e-5&&x<=east(z)+1e-5;
const ROUTE=[[-5.75,36.1],[-5.75,37.7],[-5.75,40.3],[-5.75,51.5],[-5.75,54.2],[-8.2,54.2]];
const SIDE_ROUTE=[[-8.42,48.5],[-7.5,48.42],[-5.75,48.3]];

function polyline(points){
  let total=0;const segments=[];
  for(let i=1;i<points.length;i++){
    const [x,z]=points[i-1],[bx,bz]=points[i],dx=bx-x,dz=bz-z,len=Math.hypot(dx,dz);
    segments.push({x,z,dx,dz,len,start:total,tx:dx/len,tz:dz/len});total+=len;
  }
  function at(s){
    const t=clamp(s,0,total),seg=segments.find(q=>t<=q.start+q.len)||segments[segments.length-1],u=clamp((t-seg.start)/seg.len);
    return {x:seg.x+seg.dx*u,z:seg.z+seg.dz*u,tx:seg.tx,tz:seg.tz};
  }
  function near(x,z){
    let best=null;
    for(const s of segments){const u=clamp(((x-s.x)*s.dx+(z-s.z)*s.dz)/(s.len*s.len)),qx=s.x+s.dx*u,qz=s.z+s.dz*u,d=Math.hypot(x-qx,z-qz);if(!best||d<best.distance)best={distance:d,s:s.start+s.len*u,x:qx,z:qz,tx:s.tx,tz:s.tz};}
    return best;
  }
  return {at,near,total};
}

function makeTraffic(main,side){
  let seed=61529;const rand=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;};
  const prints=[],bins=new Map();
  for(const [route,passes]of [[main,3],[side,2]])for(let pass=0;pass<passes;pass++){
    let s=.12+pass*.13,step=0;
    while(s<route.total-.03){
      const p=route.at(s),lateral=(pass-(passes-1)/2)*.055+(step%2?1:-1)*(.10+rand()*.026)+(rand()-.5)*.055;
      const a=Math.atan2(p.tz,p.tx)+(rand()-.5)*.43;
      const f={x:p.x-p.tz*lateral,z:p.z+p.tx*lateral,c:Math.cos(a),s:Math.sin(a),length:.266+rand()*.048,width:.115+rand()*.022,depth:.0125+rand()*.0044};
      prints.push(f);s+=.38+rand()*.16;step++;
    }
  }
  for(const f of prints){for(let ix=Math.floor((f.x-.32)/.5);ix<=Math.floor((f.x+.32)/.5);ix++)for(let iz=Math.floor((f.z-.32)/.5);iz<=Math.floor((f.z+.32)/.5);iz++){const key=ix+','+iz;if(!bins.has(key))bins.set(key,[]);bins.get(key).push(f);}}
  function sample(x,z){
    let dent=0,rim=0;
    for(const f of bins.get(Math.floor(x/.5)+','+Math.floor(z/.5))||[]){
      const dx=x-f.x,dz=z-f.z,u=dx*f.c+dz*f.s,v=-dx*f.s+dz*f.c;
      const a=Math.pow((u-f.length*.17)/(f.length*.4),2)+Math.pow(v/(f.width*.54),2);
      const b=Math.pow((u+f.length*.31)/(f.length*.24),2)+Math.pow((v+.006)/(f.width*.43),2),r=Math.min(a,b);
      dent=Math.max(dent,(1-smooth(.18,1.03,r))*f.depth);
      if(r<1.9)rim=Math.max(rim,Math.exp(-Math.pow((Math.sqrt(Math.max(0,r))-.98)/.16,2))*.0021);
    }
    return {dent,rim};
  }
  return {sample,count:prints.length};
}

function copyMaterial(source,name){
  const m=source.clone();m.onBeforeCompile=source.onBeforeCompile;m.customProgramCacheKey=source.customProgramCacheKey;
  m.name=name;m.vertexColors=true;m.needsUpdate=true;return m;
}

function indexAt(geometry,i){return geometry.index?geometry.index.getX(i):i;}

function filteredGeometry(source,keep){
  const copy=source.clone(),p=source.attributes.position,index=[],groups=source.groups.length?source.groups:[{start:0,count:source.index?source.index.count:p.count,materialIndex:0}];
  let removed=0,offset=0;copy.clearGroups();
  for(const group of groups){const start=index.length;
    for(let at=group.start;at<group.start+group.count;at+=3){const a=indexAt(source,at),b=indexAt(source,at+1),c=indexAt(source,at+2);if(keep(a,b,c,group.materialIndex))index.push(a,b,c);else removed++;}
    copy.addGroup(offset,index.length-start,group.materialIndex);offset+=index.length-start;
  }
  copy.setIndex(index);copy.computeBoundingBox();copy.computeBoundingSphere();return {geometry:copy,removed};
}

export function createCafeStreetSection(THREE,scene,world,cafeGround){
  const originalTerrain=scene.getObjectByName('Continuous foot-contact surface');
  if(!originalTerrain||!Array.isArray(originalTerrain.material))throw new Error('The approved café terrain must be installed first');
  const originalHeight=cafeGround.heightAt,sourceQuery=(x,z)=>originalHeight.call(cafeGround,x,z);
  const sourceGeometry=originalTerrain.geometry,sourcePosition=sourceGeometry.attributes.position;
  const originalMaterials=originalTerrain.material,restorations=[];
  const sourceBoundary=[];
  for(let i=0;i<sourcePosition.count;i++)if(Math.abs(sourcePosition.getZ(i)-START)<1e-5&&sourcePosition.getX(i)<=east(START)+1e-5){sourceBoundary.push({index:i,x:sourcePosition.getX(i)});}
  sourceBoundary.sort((a,b)=>a.x-b.x);
  if(sourceBoundary.length<3)throw new Error('The approved source seam was not found');
  const sourceNormals=sourceGeometry.attributes.normal,sourceUV=sourceGeometry.attributes.uv,sourceColor=sourceGeometry.attributes.color;
  const retained=filteredGeometry(sourceGeometry,(a,b,c,material)=>material===2||Math.min(sourcePosition.getZ(a),sourcePosition.getZ(b),sourcePosition.getZ(c))<START-1e-5);
  originalTerrain.geometry=retained.geometry;restorations.push({mesh:originalTerrain,source:sourceGeometry,clone:retained.geometry});

  // Remove only the old two low west snow banks. All instanced base sheets,
  // roofs, opposite-bank snow, road materials and approved café meshes survive.
  let removedBankTriangles=0;scene.updateMatrixWorld(true);
  const town=scene.getObjectByName('Snowlight town'),v=[new THREE.Vector3(),new THREE.Vector3(),new THREE.Vector3()];
  if(town)town.traverse(mesh=>{
    if(!mesh.isMesh||mesh.isInstancedMesh||mesh.material!==world.surfaces.snow)return;
    const old=mesh.geometry,p=old.attributes.position;
    const result=filteredGeometry(old,(a,b,c)=>{
      for(let k=0;k<3;k++)v[k].fromBufferAttribute(p,[a,b,c][k]).applyMatrix4(mesh.matrixWorld);
      const xs=v.map(q=>q.x),ys=v.map(q=>q.y),zs=v.map(q=>q.z);
      const inBox=Math.min(...xs)>=-8.8-1e-5&&Math.max(...xs)<=-3.6+1e-5&&Math.min(...zs)>=44.9-1e-5&&Math.max(...zs)<=55.5+1e-5;
      const lowDrift=Math.max(...ys)>.077&&Math.max(...ys)<.7&&Math.min(...ys)>-.015;
      return !(inBox&&lowDrift);
    });
    if(result.removed){mesh.geometry=result.geometry;restorations.push({mesh,source:old,clone:result.geometry});removedBankTriangles+=result.removed;}else result.geometry.dispose();
  });

  const main=polyline(ROUTE),side=polyline(SIDE_ROUTE),traffic=makeTraffic(main,side);
  function target(x,z){
    const path=main.near(x,z),cross=side.near(x,z),closest=path.distance<cross.distance?path:cross;
    const width=.415+.026*Math.sin(closest.s*4.2)+.018*Math.sin(closest.s*8.9+.7);
    const walked=1-smooth(width-.05,width+.105,closest.distance),f=traffic.sample(x,z);
    const wall=west(z),shelter=1-smooth(wall+.2,wall+.95,x);
    const base=.165+.016*noise(x*.8,z*.65)+.022*bell(x+4.55,.42);
    const thin=base+(.095-base)*shelter;
    const tread=.106+.0028*noise(x*1.1,z*.83);
    let h=thin+(tread-thin)*walked-f.dent+f.rim;
    const broken=smooth(-.5,.42,Math.sin(closest.s*6.7)*.65+Math.sin(closest.s*12.1+.4)*.35);
    h+=.046*bell(closest.distance-width-.055,.105)*broken;
    // The neighbour entrance is cleared across the path, with displaced snow
    // at the jambs, not a high uniform bank blocking its opening.
    const sideClear=1-smooth(.31,.47,cross.distance);
    h=h+(.096+noise(x,z)*.0015-h)*sideClear;
    h-=f.dent*sideClear;
    h+=bell(x+8.37,.25)*(.103*bell(z-47.74,.27)+.114*bell(z-49.21,.28));
    h=clamp(h,.077,.30);
    // Beyond the existing neighbour's end, the snow tapers to the old base on
    // its unwalkable west margin; it does not hover as a floating paving slab.
    const open=smooth(52.55,53.15,z),edge=smooth(wall,wall+.38,x);
    h=h+(-.004-h)*open*(1-edge);
    h=h+(.077-h)*smooth(55.45,END,z);
    return {height:h,shade:1-.12*clamp(f.dent/.017)};
  }
  function query(x,z){
    if(!inSection(x,z))return sourceQuery(x,z);
    const fresh=target(x,z).height;
    if(z>=START+1)return fresh;
    const old=sourceQuery(clamp(x,-8.1,4),z);
    return old+(fresh-old)*smooth(START,START+1,z);
  }
  function shade(x,z){
    const old=(1-.24*Math.exp(-Math.max(0,x+8.18)/.42))*(1-.055*bell(x+7.64,.6)*bell(z-35,5.5));
    const wall=(1-.22*Math.exp(-Math.max(0,x-west(z))/.38));
    const fresh=wall*target(x,z).shade,t=smooth(START,START+1,z);
    return old+(fresh-old)*t;
  }

  const group=new THREE.Group();group.name='Café south neighbour walk and existing end corner';scene.add(group);
  const packed=copyMaterial(originalMaterials[0],'South neighbour: trodden snow');
  const snow=copyMaterial(originalMaterials[1],'South neighbour: remaining snow');
  const positions=[],uv=[],colors=[],rows=[],indices=[[],[]],seamIds=[];
  function addVertex(x,z,seam){
    const id=positions.length/3;
    if(seam!==undefined){
      positions.push(sourcePosition.getX(seam),sourcePosition.getY(seam),sourcePosition.getZ(seam));
      uv.push(sourceUV.getX(seam),sourceUV.getY(seam));colors.push(sourceColor.getX(seam),sourceColor.getY(seam),sourceColor.getZ(seam));
      seamIds.push([id,seam]);
    }else{x=Math.fround(x);z=Math.fround(z);positions.push(x,query(x,z),z);uv.push(x*.65,z*.65);const c=shade(x,z);colors.push(c,c,c);}
    return id;
  }
  const first=sourceBoundary.map(q=>({x:q.x,id:addVertex(q.x,START,q.index)}));rows.push({z:START,points:first});
  const zValues=[];
  for(let z=START+.04;z<END-.02;z+=.04)zValues.push(z);zValues.push(END);
  for(const rawZ of zValues){
    const z=Math.fround(rawZ),w=west(z),p=divide(z),e=east(z),xs=[w,p,e];
    for(let x=w+.24;x<e;x+=.24)xs.push(x);
    // About four centimetres only where the actual line is trodden.
    const mainNear=main.near(-5.75,z),center=mainNear.x;
    for(let x=Math.max(w,center-.59);x<Math.min(e,center+.59);x+=.04)xs.push(x);
    if(Math.abs(z-48.4)<.60)for(let x=w+.02;x<Math.min(e,-5.05);x+=.04)xs.push(x);
    if(z>53.65&&z<54.75)for(let x=w+.02;x<Math.min(e,-5.05);x+=.04)xs.push(x);
    if(Math.abs(z-47.74)<.5||Math.abs(z-49.21)<.5)for(let x=w+.02;x<w+.57;x+=.055)xs.push(x);
    const snapped=xs.map(x=>Math.abs(x-p)<.001?p:Math.abs(x-w)<.001?w:Math.abs(x-e)<.001?e:x).sort((a,b)=>a-b);
    const unique=snapped.filter((x,i)=>i===0||x-snapped[i-1]>.00001);
    rows.push({z,points:unique.map(x=>({x,id:addVertex(x,z)}))});
  }
  function stitch(a,b,material){
    const cutA=divide(a.z),cutB=divide(b.z);
    const aa=a.points.filter(q=>material===0?q.x<=cutA+1e-5:q.x>=cutA-1e-5),bb=b.points.filter(q=>material===0?q.x<=cutB+1e-5:q.x>=cutB-1e-5);
    const normalize=list=>list.map(q=>(q.x-list[0].x)/(list[list.length-1].x-list[0].x));
    const au=normalize(aa),bu=normalize(bb),out=indices[material];let i=0,j=0;
    while(i<aa.length-1||j<bb.length-1){
      if(j===bb.length-1||(i<aa.length-1&&au[i+1]<=bu[j+1])){out.push(aa[i].id,bb[j].id,aa[i+1].id);i++;}
      else{out.push(aa[i].id,bb[j].id,bb[j+1].id);j++;}
    }
  }
  for(let i=1;i<rows.length;i++){stitch(rows[i-1],rows[i],0);stitch(rows[i-1],rows[i],1);}
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  const all=[];for(let i=0;i<indices.length;i++){const start=all.length;for(const n of indices[i])all.push(n);geometry.addGroup(start,indices[i].length,i);}geometry.setIndex(all);geometry.computeVertexNormals();
  const normal=geometry.attributes.normal;
  for(const [id,source]of seamIds)normal.setXYZ(id,sourceNormals.getX(source),sourceNormals.getY(source),sourceNormals.getZ(source));
  geometry.computeBoundingBox();geometry.computeBoundingSphere();
  const terrain=new THREE.Mesh(geometry,[packed,snow]);terrain.name='Neighbour walk: continuous physical snow contact';terrain.receiveShadow=true;group.add(terrain);
  // Close the snow volumes at their external edges. The start seam has no skirt.
  const skirtPositions=[];
  function skirt(a,b,baseA,baseB){const pa=new THREE.Vector3().fromBufferAttribute(geometry.attributes.position,a),pb=new THREE.Vector3().fromBufferAttribute(geometry.attributes.position,b);skirtPositions.push(pa.x,pa.y,pa.z,pb.x,pb.y,pb.z,pa.x,baseA,pa.z,pb.x,pb.y,pb.z,pb.x,baseB,pb.z,pa.x,baseA,pa.z);}
  for(let i=1;i<rows.length;i++){
    const a=rows[i-1],b=rows[i];skirt(a.points[0].id,b.points[0].id,-.005,-.005);skirt(a.points[a.points.length-1].id,b.points[b.points.length-1].id,.032,.032);
  }
  const last=rows[rows.length-1];for(let i=1;i<last.points.length;i++)skirt(last.points[i-1].id,last.points[i].id,.065,.065);
  const skirtGeometry=new THREE.BufferGeometry();skirtGeometry.setAttribute('position',new THREE.Float32BufferAttribute(skirtPositions,3));skirtGeometry.setAttribute('uv',new THREE.Float32BufferAttribute(skirtPositions.flatMap((_,i)=>i%3===0?[skirtPositions[i]*.65,skirtPositions[i+2]*.65]:[]),2));
  skirtGeometry.setAttribute('color',new THREE.Float32BufferAttribute(Array(skirtPositions.length).fill(.94),3));skirtGeometry.computeVertexNormals();
  const skirtMaterial=copyMaterial(originalMaterials[1],'South neighbour: snow volume edges');skirtMaterial.side=THREE.DoubleSide;
  const sides=new THREE.Mesh(skirtGeometry,skirtMaterial);sides.name='Closed snow edge on original ground';sides.receiveShadow=true;group.add(sides);
  const wrappedHeight=(x,z)=>z<=START?sourceQuery(x,z):query(x,z);cafeGround.heightAt=wrappedHeight;
  const stats={removedCafeTriangles:retained.removed,removedOldBankTriangles:removedBankTriangles,newTriangles:all.length/3,edgeTriangles:skirtPositions.length/9,vertices:positions.length/3,seamVertices:seamIds.length,footprints:traffic.count,startZ:START,endZ:END};
  group.userData.sectionStats=stats;
  return {group,stats,heightAt:wrappedHeight,bounds:{minX:-8.7,maxX:east(END),minZ:START,maxZ:END},
    dispose(){if(cafeGround.heightAt===wrappedHeight)cafeGround.heightAt=originalHeight;scene.remove(group);geometry.dispose();skirtGeometry.dispose();for(const m of [packed,snow,skirtMaterial])m.dispose();for(const r of restorations){if(r.mesh.geometry===r.clone)r.mesh.geometry=r.source;r.clone.dispose();}}
  };
}
