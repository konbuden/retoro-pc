// Thin glazing needs one reflected environment sample, not a full rough-metal
// BRDF. Preserve the exact PBR originals for the optional high-quality path.
const variants=new WeakMap(),originals=new WeakMap();

function isThinGlass(material){
  return Boolean(material?.isMeshStandardMaterial&&material.transparent&&
    material.opacity>.03&&material.opacity<.3&&
    (material.metalness??0)<.4&&(material.roughness??1)<.4);
}

function makeWindow(THREE,source,environment){
  let material=variants.get(source);
  if(material)return material;
  const uniforms=THREE.UniformsUtils.clone(THREE.UniformsLib.fog);
  Object.assign(uniforms,{
    environmentMap:{value:environment},
    environmentStrength:{value:1},
    glassTint:{value:source.color.clone()},
    absorption:{value:source.opacity*.25}
  });
  material=new THREE.ShaderMaterial({
    name:(source.name||'Thin window')+' / responsive reflection',
    uniforms,transparent:true,depthWrite:false,depthTest:source.depthTest,
    side:source.side,fog:source.fog,toneMapped:source.toneMapped,
    vertexShader:`
      #include <common>
      #include <fog_pars_vertex>
      varying vec3 windowPosition;
      varying vec3 windowNormal;
      void main(){
        #include <beginnormal_vertex>
        #include <defaultnormal_vertex>
        vec4 world=vec4(position,1.0);
        #ifdef USE_INSTANCING
          world=instanceMatrix*world;
        #endif
        world=modelMatrix*world;
        windowPosition=world.xyz;
        // normalMatrix and defaultnormal_vertex include inverse-transpose
        // correction for non-uniform object/instance scaling.
        windowNormal=inverseTransformDirection(transformedNormal,viewMatrix);
        vec4 mvPosition=viewMatrix*world;
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader:`
      #include <common>
      #include <fog_pars_fragment>
      uniform sampler2D environmentMap;
      uniform float environmentStrength;
      uniform vec3 glassTint;
      uniform float absorption;
      varying vec3 windowPosition;
      varying vec3 windowNormal;
      void main(){
        vec3 n=normalize(windowNormal);
        if(!gl_FrontFacing)n=-n;
        vec3 viewDirection=normalize(cameraPosition-windowPosition);
        float facing=clamp(abs(dot(n,viewDirection)),0.0,1.0);
        float fresnel=.04+.96*pow(1.0-facing,5.0);
        vec3 reflected=normalize(reflect(-viewDirection,n));
        vec2 uv=vec2(atan(reflected.z,reflected.x)*RECIPROCAL_PI2+.5,
          asin(clamp(reflected.y,-1.0,1.0))*RECIPROCAL_PI+.5);
        vec3 sky=texture2D(environmentMap,uv).rgb*environmentStrength;
        // Alpha represents reflected plus weakly absorbed light. Dividing the
        // foreground term by alpha keeps Fresnel from being applied twice.
        float filmAbsorption=clamp(absorption,0.0,.12)*(1.0-fresnel);
        float alpha=clamp(fresnel+filmAbsorption,.001,.96);
        vec3 foreground=(sky*fresnel+glassTint*filmAbsorption*.15)/alpha;
        gl_FragColor=vec4(max(foreground,vec3(0.0)),alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`
  });
  // A zero-thickness transparent pane does not need two separate draw passes.
  material.forceSinglePass=true;
  material.name=(source.name||'Thin window')+' / responsive reflection';
  material.visible=source.visible;
  material.polygonOffset=source.polygonOffset;
  material.polygonOffsetFactor=source.polygonOffsetFactor;
  material.polygonOffsetUnits=source.polygonOffsetUnits;
  material.userData={...source.userData,sourceWindowUuid:source.uuid};
  variants.set(source,material);originals.set(material,source);
  return material;
}

/** Call after the HDR/model load and after surface-quality changes. */
export function configureWindowQuality(THREE,scene,quality='auto'){
  const environment=scene.background;
  const available=Boolean(environment?.isTexture&&!environment.isCubeTexture);
  const high=quality==='high';
  const stats={replaced:0,restored:0,retained:0,environment:available};
  function select(current){
    if(!current)return current;
    const source=originals.get(current)||current;
    if(high||!available||!isThinGlass(source)){
      if(source!==current)stats.restored++;else stats.retained++;
      return source;
    }
    const material=makeWindow(THREE,source,environment);
    material.uniforms.environmentMap.value=environment;
    material.uniforms.environmentStrength.value=(scene.backgroundIntensity??1)*(source.envMapIntensity??1);
    material.uniforms.glassTint.value.copy(source.color);
    material.uniforms.absorption.value=source.opacity*.25;
    stats.replaced++;
    return material;
  }
  scene.traverse(object=>{
    if(!object.material||object.isSkinnedMesh)return;
    if(Array.isArray(object.material)){
      let changed=false;
      const next=object.material.map(material=>{const selected=select(material);changed ||= selected!==material;return selected;});
      if(changed)object.material=next;
    }else object.material=select(object.material);
  });
  return stats;
}
