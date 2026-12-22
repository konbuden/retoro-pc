import {createDetailGeometry} from './detail-geometry.js';

const bayHandles=new WeakMap();

/**
 * A single recessed display bay to the left of the entrance.
 * Coordinates are in the glTF Scene's local space, not in its translated mesh.
 * Nothing in the original model, glazing, lighting or material set is mutated.
 */
export function createCafeWindowBay(THREE,heroRoot) {
  const existing=heroRoot.getObjectByName('CafeWindowBay_EntryLeft');
  if(existing&&bayHandles.has(existing))return bayHandles.get(existing);

  const sourceMaterials=new Map();
  heroRoot.traverse(object=>{
    for(const material of Array.isArray(object.material)?object.material:[object.material]){
      if(material&&!sourceMaterials.has(material.name))sourceMaterials.set(material.name,material);
    }
  });
  const materials=[],geometries=[],detail=createDetailGeometry(THREE);
  function copyMaterial(sourceName,suffix,fallback) {
    const source=sourceMaterials.get(sourceName);
    const material=source?.clone()||new THREE.MeshStandardMaterial(fallback);
    material.name=`${sourceName} / entry-left ${suffix}`;
    // The glTF's COLOR_0 is its baked AO; these small new meshes have no such
    // attribute. Their dark reveal colours provide a stable shadowed recess.
    material.vertexColors=false;
    materials.push(material);
    return material;
  }
  const reveal=copyMaterial('Smoked cedar joinery','reveal',{color:0x25221d,roughness:.95});
  reveal.color.multiplyScalar(.44);reveal.roughness=.95;reveal.metalness=0;
  const ceiling=reveal.clone();ceiling.name='CafeWindowBay / dark upper reveal';
  ceiling.color.multiplyScalar(.72);materials.push(ceiling);
  const frame=copyMaterial('Smoked cedar joinery','front mullion',{color:0x25231f,roughness:.83});
  const shelf=copyMaterial('Aged chestnut timber','shelf',{color:0x554331,roughness:.86});
  shelf.color.multiplyScalar(.65);shelf.roughness=.9;
  const shade=copyMaterial('Aged black enamel','pendant shade',{color:0x242a2d,roughness:.7,metalness:.25});
  shade.roughness=.7;
  const diffuser=copyMaterial('Warm frosted lamps','small diffuser',{color:0xd0ab73,emissive:0xffbb6e,emissiveIntensity:.65,roughness:.7});
  diffuser.emissiveIntensity=.62;diffuser.roughness=.7;
  const porcelain=copyMaterial('Glazed ivory porcelain','single cup',{color:0xbab09a,roughness:.35});
  porcelain.color.multiplyScalar(.6);porcelain.roughness=.48;
  const coffee=copyMaterial('Coffee brown leather','coffee surface',{color:0x251c14,roughness:.4});
  coffee.roughness=.42;

  const group=new THREE.Group();group.name='CafeWindowBay_EntryLeft';
  function mesh(name,geometry,material,x,y,z) {
    geometries.push(geometry);
    const object=new THREE.Mesh(geometry,material);object.name=name;
    object.position.set(x,y,z);object.receiveShadow=true;
    // Keep this local study from changing the exterior/other bays' shadow maps.
    object.castShadow=false;
    group.add(object);return object;
  }
  function box(name,material,x,y,z,w,h,d,r=.004) {
    const bevel=Math.min(r,w*.2,h*.2,d*.2);
    // ExtrudeGeometry grows its outline by the bevel radius. Keep the given
    // width/height as the final outer dimensions of this window-only insert.
    return mesh(name,detail.beveledBox(w-2*bevel,h-2*bevel,d,bevel),material,x,y,z);
  }
  const x=-2.48;
  // The back is opaque and the four reveals occupy only this glazed opening.
  // Furniture/light in the common room cannot be seen through this little box.
  // Keep the shared room's neighbouring pendant fully behind the insert;
  // its diffuser extends forward of its centre at Z=2.0.
  box('CafeWindowBay_BackBoard',reveal,x,1.925,2.235,1.43,1.75,.045);
  box('CafeWindowBay_LeftReveal',reveal,-3.181,1.925,2.93,.028,1.75,1.70);
  box('CafeWindowBay_RightReveal',reveal,-1.779,1.925,2.93,.028,1.75,1.70);
  box('CafeWindowBay_TopReveal',ceiling,x,2.80,2.93,1.43,.035,1.70);
  box('CafeWindowBay_BottomReveal',reveal,x,1.05,2.93,1.43,.035,1.70);

  // Align the front mullion with the pendant in X. A lateral viewpoint exposes
  // more of the diffuser while the fixed front joinery moves across it.
  box('CafeWindowBay_FrontMullion',frame,x,1.93,3.88,.040,1.80,.070,.006);

  const pendant=new THREE.Group();pendant.name='CafeWindowBay_Pendant';group.add(pendant);
  function pendantMesh(name,geometry,material,px,py,pz) {
    const object=mesh(name,geometry,material,px,py,pz);
    pendant.attach(object);return object;
  }
  pendantMesh('CafeWindowBay_PendantCord',new THREE.CylinderGeometry(.003,.003,.20,8),shade,x,2.685,2.45);
  pendantMesh('CafeWindowBay_PendantShade',new THREE.CylinderGeometry(.080,.160,.14,20),shade,x,2.515,2.45);
  const face=pendantMesh('CafeWindowBay_LampDiffuser',new THREE.CircleGeometry(.108,24),diffuser,x,2.438,2.45);
  face.rotation.x=Math.PI/2;

  box('CafeWindowBay_BackShelf',shelf,x,1.245,2.28,1.18,.035,.39);
  const cupX=x+.24,cupZ=2.33;
  mesh('CafeWindowBay_Cup',new THREE.CylinderGeometry(.052,.047,.10,20,1,true),porcelain,cupX,1.3125,cupZ);
  const coffeeFace=mesh('CafeWindowBay_Coffee',new THREE.CircleGeometry(.047,20),coffee,cupX,1.359,cupZ);
  coffeeFace.rotation.x=-Math.PI/2;
  mesh('CafeWindowBay_CupHandle',new THREE.TorusGeometry(.025,.0065,6,14),porcelain,cupX+.060,1.315,cupZ);

  const light=new THREE.SpotLight(0xffc38b,4.6,1.18,.49,.5,2);
  light.name='CafeWindowBay_LocalSpot';light.position.set(x,2.420,2.45);light.castShadow=false;
  const target=new THREE.Object3D();target.name='CafeWindowBay_LocalSpotTarget';
  target.position.set(x,1.67,2.25);light.target=target;
  group.add(light,target);heroRoot.add(group);

  const handle={
    group,light,
    bounds:{minX:-3.195,maxX:-1.765,minY:1.03,maxY:2.83,minZ:2.0325,maxZ:3.915},
    dispose(){
      group.removeFromParent();
      for(const geometry of geometries)geometry.dispose();
      for(const material of materials)material.dispose();
    }
  };
  group.userData.windowBay={...handle.bounds,lightDistance:light.distance,lightAngle:light.angle};
  bayHandles.set(group,handle);
  return handle;
}
