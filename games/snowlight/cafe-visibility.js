// Build a bounded backdrop for the café study. This removes wholly unrelated
// legacy geometry, never slices a visible triangle or moves a scene object.
export function trimCafeBackdrop(THREE,worldGroup,bounds={minX:-23,maxX:23,minZ:18,maxZ:56}) {
  const stats={instancesBefore:0,instancesAfter:0,trianglesBefore:0,trianglesAfter:0,meshesHidden:0,groupsHidden:0,spritesHidden:0,segmentsRemoved:0,lightsHidden:0};
  if(!worldGroup)return stats;
  worldGroup.updateWorldMatrix(true,true);
  const matrix=new THREE.Matrix4(),instance=new THREE.Matrix4(),box=new THREE.Box3(),point=new THREE.Vector3(),scale=new THREE.Vector3();
  const intersects=b=>b.max.x>=bounds.minX&&b.min.x<=bounds.maxX&&b.max.z>=bounds.minZ&&b.min.z<=bounds.maxZ;
  const triangleCount=g=>Math.floor(Math.min(g.drawRange.count,(g.index?g.index.count:g.attributes.position?.count||0)-g.drawRange.start)/3);

  function copyAttribute(attribute,ids,instanced=false){
    const source=attribute.isInterleavedBufferAttribute?attribute.data.array:attribute.array;
    const array=new source.constructor(ids.length*attribute.itemSize);
    for(let i=0;i<ids.length;i++)for(let j=0;j<attribute.itemSize;j++){
      const index=attribute.isInterleavedBufferAttribute?ids[i]*attribute.data.stride+attribute.offset+j:ids[i]*attribute.itemSize+j;
      array[i*attribute.itemSize+j]=source[index];
    }
    const Attribute=instanced?THREE.InstancedBufferAttribute:attribute.isFloat16BufferAttribute?THREE.Float16BufferAttribute:THREE.BufferAttribute;
    const next=new Attribute(array,attribute.itemSize,attribute.normalized);
    next.name=attribute.name;next.setUsage(attribute.usage??attribute.data?.usage??THREE.StaticDrawUsage);
    if(attribute.gpuType!==undefined)next.gpuType=attribute.gpuType;
    return next;
  }

  function filterInstances(mesh){
    const count=mesh.count,triangles=triangleCount(mesh.geometry),kept=[];
    stats.instancesBefore+=count;stats.trianglesBefore+=triangles*count;
    if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();
    for(let i=0;i<count;i++){
      mesh.getMatrixAt(i,instance);matrix.multiplyMatrices(mesh.matrixWorld,instance);
      box.copy(mesh.geometry.boundingBox).applyMatrix4(matrix);
      if(intersects(box))kept.push(i);
    }
    stats.instancesAfter+=kept.length;stats.trianglesAfter+=triangles*kept.length;
    if(kept.length===count)return;
    if(!kept.length){mesh.visible=false;stats.meshesHidden++;return;}
    let geometry=mesh.geometry;
    // Shared per-instance custom values must follow the compacted matrix IDs.
    if(Object.values(geometry.attributes).some(a=>a.isInstancedBufferAttribute)){
      geometry=geometry.clone();
      for(const [name,attribute] of Object.entries(mesh.geometry.attributes))if(attribute.isInstancedBufferAttribute){
        geometry.setAttribute(name,copyAttribute(attribute,kept.map(i=>Math.floor(i/attribute.meshPerAttribute)),true));
      }
    }
    const next=new THREE.InstancedMesh(geometry,mesh.material,kept.length);
    THREE.Object3D.prototype.copy.call(next,mesh,false);
    next.name=mesh.name;next.onBeforeRender=mesh.onBeforeRender;next.onAfterRender=mesh.onAfterRender;
    next.instanceMatrix.setUsage(mesh.instanceMatrix.usage);
    for(let i=0;i<kept.length;i++){mesh.getMatrixAt(kept[i],instance);next.setMatrixAt(i,instance);}
    if(mesh.instanceColor)next.instanceColor=copyAttribute(mesh.instanceColor,kept,true);
    next.computeBoundingBox();next.computeBoundingSphere();
    mesh.parent.add(next);mesh.removeFromParent();
  }

  function filterPrimitives(object,primitiveSize){
    const geometry=object.geometry,position=geometry?.attributes.position;
    if(!position)return;
    const index=geometry.index,total=index?index.count:position.count;
    const start=Math.max(0,geometry.drawRange.start),end=Math.min(total,start+geometry.drawRange.count);
    const sourceGroups=geometry.groups.length?geometry.groups:[{start:0,count:total,materialIndex:0}];
    const world=new Float64Array(position.count*3);
    for(let i=0;i<position.count;i++){
      point.fromBufferAttribute(position,i).applyMatrix4(object.matrixWorld);
      world[i*3]=point.x;world[i*3+1]=point.y;world[i*3+2]=point.z;
    }
    const kept=[],groups=[];let primitivesBefore=0;
    for(const group of sourceGroups){
      const offset=kept.length,last=Math.min(end,group.start+group.count);
      for(let i=Math.max(start,group.start);i+primitiveSize-1<last;i+=primitiveSize){
        primitivesBefore++;
        let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
        for(let j=0;j<primitiveSize;j++){
          const vertex=index?index.getX(i+j):i+j;
          minX=Math.min(minX,world[vertex*3]);maxX=Math.max(maxX,world[vertex*3]);
          minZ=Math.min(minZ,world[vertex*3+2]);maxZ=Math.max(maxZ,world[vertex*3+2]);
        }
        if(maxX<bounds.minX||minX>bounds.maxX||maxZ<bounds.minZ||minZ>bounds.maxZ)continue;
        for(let j=0;j<primitiveSize;j++)kept.push(index?index.getX(i+j):i+j);
      }
      if(kept.length>offset)groups.push({start:offset,count:kept.length-offset,materialIndex:group.materialIndex});
    }
    const primitivesAfter=kept.length/primitiveSize;
    if(primitiveSize===3){stats.trianglesBefore+=primitivesBefore;stats.trianglesAfter+=primitivesAfter;}
    else stats.segmentsRemoved+=primitivesBefore-primitivesAfter;
    if(primitivesAfter===primitivesBefore)return;
    if(!kept.length){object.visible=false;stats.meshesHidden++;return;}
    const ids=[],remap=new Map(),indices=kept.map(id=>{if(!remap.has(id)){remap.set(id,ids.length);ids.push(id);}return remap.get(id);});
    const next=new THREE.BufferGeometry();next.name=geometry.name;
    for(const [name,attribute] of Object.entries(geometry.attributes))next.setAttribute(name,copyAttribute(attribute,ids));
    for(const [name,attributes] of Object.entries(geometry.morphAttributes))next.morphAttributes[name]=attributes.map(a=>copyAttribute(a,ids));
    next.morphTargetsRelative=geometry.morphTargetsRelative;next.setIndex(indices);
    if(geometry.groups.length)for(const g of groups)next.addGroup(g.start,g.count,g.materialIndex);
    next.userData={...geometry.userData};next.computeBoundingBox();next.computeBoundingSphere();
    object.geometry=next;
  }

  function countGroup(group){
    let triangles=0;
    group.traverse(o=>{if(o.isMesh&&o.visible)triangles+=triangleCount(o.geometry)*(o.isInstancedMesh?o.count:1);});
    return triangles;
  }
  function visit(object){
    if(!object.visible)return;
    // Root-child groups are the animated resident/car assemblies. Keep complete
    // nearby actors so an elbow or a wheel cannot disappear as it moves.
    if(object.isGroup&&object.parent===worldGroup){
      box.setFromObject(object);const triangles=countGroup(object);stats.trianglesBefore+=triangles;
      if(!intersects(box)){object.visible=false;stats.groupsHidden++;return;}
      stats.trianglesAfter+=triangles;return;
    }
    if(object.isInstancedMesh){filterInstances(object);return;}
    if(object.isSkinnedMesh){const triangles=triangleCount(object.geometry);stats.trianglesBefore+=triangles;stats.trianglesAfter+=triangles;return;}
    if(object.isMesh){filterPrimitives(object,3);return;}
    if(object.isLineSegments){filterPrimitives(object,2);return;}
    if(object.isSprite){
      object.getWorldPosition(point);object.getWorldScale(scale);
      const radius=Math.max(Math.abs(scale.x),Math.abs(scale.y),Math.abs(scale.z));
      if(point.x+radius<bounds.minX||point.x-radius>bounds.maxX||point.z+radius<bounds.minZ||point.z-radius>bounds.maxZ){object.visible=false;stats.spritesHidden++;}
      return;
    }
    if(object.isPointLight&&object.distance>0){
      object.getWorldPosition(point);const r=object.distance;
      if(point.x+r<bounds.minX||point.x-r>bounds.maxX||point.z+r<bounds.minZ||point.z-r>bounds.maxZ){object.visible=false;stats.lightsHidden++;}
      return;
    }
    for(const child of [...object.children])visit(child);
  }
  for(const child of [...worldGroup.children])visit(child);
  return stats;
}
