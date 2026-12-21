// Matte surfaces do not need a full environment BRDF on every fragment.
// Retain actual glass/metal/wet-reflector materials, the normal maps, all lights,
// and baked contact shading; high quality restores the original PBR materials.
const variants=new WeakMap();
const originals=new WeakMap();

function isMatte(material) {
  if(!material?.isMeshStandardMaterial)return false;
  if(material.transparent||material.opacity<.999)return false;
  if((material.roughness??1)<.45||(material.metalness??0)>=.4)return false;
  const light=material.emissive;
  if(light&&Math.max(light.r,light.g,light.b)*(material.emissiveIntensity??1)>.001)return false;
  // Transmission/clearcoat carry a view-dependent layer worth retaining.
  if((material.transmission??0)>0||(material.clearcoat??0)>0)return false;
  return true;
}

function fastMaterial(THREE,source) {
  let material=variants.get(source);
  if(material)return material;
  material=new THREE.MeshPhongMaterial();
  material.name=(source.name||'Matte surface')+' / responsive';
  material.color.copy(source.color);
  material.emissive.copy(source.emissive);
  material.emissiveIntensity=source.emissiveIntensity;
  material.specular.setRGB(.025,.025,.025);
  material.shininess=Math.max(1,Math.pow(1-source.roughness,2)*32);
  for(const key of [
    'map','normalMap','normalMapType','bumpMap','bumpScale','aoMap','aoMapIntensity',
    'emissiveMap','alphaMap','alphaTest','vertexColors','side','flatShading',
    'depthTest','depthWrite','depthFunc','colorWrite','dithering','fog',
    'polygonOffset','polygonOffsetFactor','polygonOffsetUnits','visible',
    'clipIntersection','clipShadows','clippingPlanes','premultipliedAlpha',
    'transparent','opacity','blending','blendSrc','blendDst','blendEquation',
    'shadowSide','toneMapped','wireframe','wireframeLinewidth'
  ])if(source[key]!==undefined)material[key]=source[key];
  if(source.normalScale)material.normalScale.copy(source.normalScale);
  // The PBR projector changes common map/normal chunks, also present in Phong.
  // Its roughness-specific replacement safely has no matching chunk here.
  material.onBeforeCompile=source.onBeforeCompile;
  material.customProgramCacheKey=source.customProgramCacheKey;
  material.userData={...source.userData,sourceSurfaceUuid:source.uuid};
  variants.set(source,material);originals.set(material,source);
  return material;
}

/** Call after model/texture loading or quality changes, not inside the frame loop. */
export function configureSurfaceQuality(THREE,scene,quality='auto') {
  const high=quality==='high',anisotropy=high?8:quality==='low'?1:2;
  const textures=new Set();
  const result={converted:0,retained:0,textures:0};
  function select(current) {
    if(!current)return current;
    const source=originals.get(current)||current;
    const target=!high&&isMatte(source)?fastMaterial(THREE,source):source;
    if(target!==source)result.converted++;else result.retained++;
    for(const key of ['map','normalMap','roughnessMap','aoMap','emissiveMap','bumpMap','alphaMap']){
      const texture=source[key];if(!texture||textures.has(texture))continue;
      textures.add(texture);
      if(texture.anisotropy!==anisotropy){texture.anisotropy=anisotropy;texture.needsUpdate=true;}
    }
    return target;
  }
  scene.traverse(object=>{
    if(!object.material)return;
    if(Array.isArray(object.material)) {
      // Reuse the array when no assignment changes; materials remain shared.
      let changed=false;const next=object.material.map(m=>{const selected=select(m);changed ||= selected!==m;return selected;});
      if(changed)object.material=next;
    }else object.material=select(object.material);
  });
  result.textures=textures.size;
  return result;
}
