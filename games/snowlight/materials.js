// World-scaled PBR textures: a metre of snow stays a metre on every instance.
// Source images and licensing are documented in CREDITS.md.
import {RGBELoader} from './vendor/RGBELoader.js';

function projectMaterial(THREE,material,maps,{scale=1,normal=.4,turn=false,kind=0,wash=0}={}) {
  material.map=maps.color;
  material.normalMap=maps.normal;
  material.roughnessMap=maps.roughness;
  material.normalScale=new THREE.Vector2(normal,normal);
  material.onBeforeCompile=shader=>{
    shader.uniforms.surfaceScale={value:scale};shader.uniforms.surfaceTurn={value:turn?1:0};shader.uniforms.surfaceKind={value:kind};shader.uniforms.surfaceWash={value:wash};
    const vary='varying vec3 vSurfacePosition; varying vec3 vSurfaceNormal;\n';
    shader.vertexShader=vary+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <worldpos_vertex>',`#include <worldpos_vertex>
      vec4 surfacePosition=vec4(transformed,1.0);
      vec3 surfaceNormal=objectNormal;
      #ifdef USE_INSTANCING
        surfacePosition=instanceMatrix*surfacePosition;
        surfaceNormal/=vec3(dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),dot(instanceMatrix[1].xyz,instanceMatrix[1].xyz),dot(instanceMatrix[2].xyz,instanceMatrix[2].xyz));
        surfaceNormal=mat3(instanceMatrix)*surfaceNormal;
      #endif
      vSurfacePosition=(modelMatrix*surfacePosition).xyz;
      vSurfaceNormal=normalize(mat3(modelMatrix)*surfaceNormal);
    `);
    shader.fragmentShader=vary+`uniform float surfaceScale;uniform float surfaceTurn;uniform float surfaceKind;uniform float surfaceWash;
      vec2 surfaceRotate(vec2 p){return surfaceTurn>.5?p.yx:p;}
      vec3 surfaceWeights(){ vec3 w=pow(abs(normalize(vSurfaceNormal)),vec3(6.0));return w/max(dot(w,vec3(1.0)),.001); }
      vec4 surfaceSample(sampler2D tex){vec3 p=vSurfacePosition*surfaceScale;vec3 w=surfaceWeights();return texture2D(tex,surfaceRotate(p.zy))*w.x+texture2D(tex,surfaceRotate(p.xz))*w.y+texture2D(tex,surfaceRotate(p.xy))*w.z;}
      vec2 surfaceUV(){vec3 p=vSurfacePosition*surfaceScale;vec3 n=abs(vSurfaceNormal);if(n.y>=n.x&&n.y>=n.z)return surfaceRotate(p.xz);if(n.x>=n.z)return surfaceRotate(p.zy);return surfaceRotate(p.xy);}
    `+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#ifdef USE_MAP
      vec4 sampledSurface=surfaceSample(map);
      float surfaceLuma=dot(sampledSurface.rgb,vec3(.2126,.7152,.0722));
      if(surfaceKind>2.5){
        float baseDirt=1.0-smoothstep(.1,1.4,vSurfacePosition.y);
        float grey=mix(.69,surfaceLuma,.28+baseDirt*.27);
        sampledSurface.rgb=vec3(grey)*vec3(1.0,.99,.96);
      }else if(surfaceKind>1.5){
        sampledSurface.rgb=mix(sampledSurface.rgb,vec3(surfaceLuma),.82)*.62;
      }else if(surfaceKind>.5){
        sampledSurface.rgb=mix(sampledSurface.rgb,vec3(.89,.91,.93),surfaceWash);
      }
      diffuseColor *= sampledSurface;
    #endif`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`float roughnessFactor=roughness;
      #ifdef USE_ROUGHNESSMAP
        roughnessFactor=clamp(roughnessFactor*surfaceSample(roughnessMap).g,.065,1.0);
      #endif`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`#ifdef USE_NORMALMAP_TANGENTSPACE
      vec2 surfaceUv=surfaceUV();
      vec3 detailNormal=texture2D(normalMap,surfaceUv).xyz*2.0-1.0;
      detailNormal.xy*=normalScale;
      normal=normalize(getTangentFrame(-vViewPosition,normal,surfaceUv)*detailNormal);
    #endif`);
  };
  material.customProgramCacheKey=()=>`snowlight-world-pbr-${scale}-${normal}`;
  material.needsUpdate=true;
}

export async function loadPhotographicMaterials(THREE,renderer,scene,surfaces,onProgress=()=>{}) {
  const response=await fetch(new URL('./asset-manifest.json',import.meta.url));
  if(!response.ok)throw new Error('Surface manifest could not be loaded');
  const manifest=await response.json(),loader=new THREE.TextureLoader();
  let completed=0;
  const failed=[];
  const specifications={
    snow:{keys:['snow','snowDark','packed'],scale:.65,normal:.26},
    road:{keys:['road','wet'],scale:.34,normal:.4},
    wood:{keys:['wood','woodLight'],scale:.55,normal:.48},
    plaster:{keys:['plaster','wall'],scale:.65,normal:.4}
  };
  const total=13;
  const load=async(path,color=false)=>{
    try {
      const texture=await loader.loadAsync(new URL(path,import.meta.url).href);
      texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
      texture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
      texture.colorSpace=color?THREE.SRGBColorSpace:THREE.NoColorSpace;
      return texture;
    }catch(error){failed.push(path);return null;}
    finally{onProgress(++completed,total);}
  };
  await Promise.all(Object.entries(specifications).map(async([name,spec])=>{
    const entry=manifest[name];if(!entry){failed.push(name);return;}
    const [color,normal,roughness]=await Promise.all([load(entry.color,true),load(entry.normal),load(entry.roughness)]);
    if(!color||!normal||!roughness){for(const texture of [color,normal,roughness])texture?.dispose();return;}
    for(const key of spec.keys){const material=surfaces?.[key];if(!material)continue;
      material.color.set(key==='snowDark'?0xc5ced1:key==='packed'?0xe5e9e9:key==='woodLight'?0xb4aba0:0xffffff);
      material.roughness=key==='wet'?.55:1;
      material.metalness=0;
      material.envMapIntensity=key==='wet'?.65:.7;
      projectMaterial(THREE,material,{color,normal,roughness},{scale:key==='packed'?1.1:spec.scale,normal:spec.normal,turn:name==='wood',kind:name==='plaster'?3:name==='road'?2:name==='snow'?1:0,wash:key==='packed'?.62:.8});
    }
  }));
  try {
    const path=typeof manifest.environment==='string'?manifest.environment:manifest.environment.hdr;
    const hdr=await new RGBELoader().loadAsync(new URL(path,import.meta.url).href);
    hdr.mapping=THREE.EquirectangularReflectionMapping;
    const pmrem=new THREE.PMREMGenerator(renderer);pmrem.compileEquirectangularShader();
    scene.environment=pmrem.fromEquirectangular(hdr).texture;
    scene.background=hdr;scene.backgroundBlurriness=.13;scene.backgroundIntensity=.5;
    pmrem.dispose();
  }catch(error){failed.push('environment');}
  finally{onProgress(++completed,total);}
  return {failed};
}
