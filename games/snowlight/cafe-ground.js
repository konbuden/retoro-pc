import {Reflector} from './vendor/Reflector.js';
import {sample,relief,snowFinish,water} from './thaw.js';
const BOUNDS={minX:-8.1,maxX:4,minZ:24,maxZ:45};
const inside=(x,z)=>x>=-8.10001&&x<=4&&z>=24&&z<=45;
function groundSurface(x,z){
  const {wet,packed,bank}=sample(x,z);
  return wet>.55?'slush':packed>.27&&bank<.25?'packed':'snow';
}

function cloneSurface(source,name){
  const material=source.clone();
  // Material.clone deliberately does not copy shader callbacks in Three.js.
  material.onBeforeCompile=source.onBeforeCompile;
  material.customProgramCacheKey=source.customProgramCacheKey;
  material.name=name;material.vertexColors=true;material.needsUpdate=true;
  return material;
}

export function createCafeGround(THREE,scene,surfaces,{mobile=false}={}){
  const group=new THREE.Group();group.name='Café frontage: compact snow, drift and thaw';scene.add(group);
  const fresh=cloneSurface(surfaces.snow,'Café snow and thaw');
  snowFinish(fresh,surfaces.road);
  const terrain=new THREE.Mesh(relief(THREE),fresh);
  terrain.name='Continuous foot-contact surface';terrain.receiveShadow=true;group.add(terrain);

  const shader={
    name:'Local café reflection in a thin rough water film',
    uniforms:{color:{value:new THREE.Color(0x111c21)},tDiffuse:{value:null},textureMatrix:{value:new THREE.Matrix4()},texel:{value:new THREE.Vector2(1/512,1/512)}},
    vertexShader:`
      uniform mat4 textureMatrix;attribute float wetness;
      varying vec4 reflectedUV;varying vec3 worldPoint;varying float filmWeight;
      #include <logdepthbuf_pars_vertex>
      void main(){reflectedUV=textureMatrix*vec4(position,1.0);worldPoint=(modelMatrix*vec4(position,1.0)).xyz;filmWeight=wetness;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader:`
      uniform vec3 color;uniform sampler2D tDiffuse;uniform vec2 texel;
      varying vec4 reflectedUV;varying vec3 worldPoint;varying float filmWeight;
      #include <logdepthbuf_pars_fragment>
      void main(){
        #include <logdepthbuf_fragment>
        if(filmWeight<.015) discard;
        vec2 uv=reflectedUV.xy/reflectedUV.w;
        // A millimetric water film catches a broad reflection, not a perfect mirror.
        vec2 rough=texel*.88;
        vec3 reflection=texture2D(tDiffuse,uv).rgb*.40;
        reflection+=texture2D(tDiffuse,uv+vec2(rough.x,0.)).rgb*.15;
        reflection+=texture2D(tDiffuse,uv-vec2(rough.x,0.)).rgb*.15;
        reflection+=texture2D(tDiffuse,uv+vec2(0.,rough.y)).rgb*.15;
        reflection+=texture2D(tDiffuse,uv-vec2(0.,rough.y)).rgb*.15;
        float facing=abs(normalize(cameraPosition-worldPoint).y);
        float fresnel=pow(1.-clamp(facing,0.,1.),4.);
        float alpha=mix(.32,.76,fresnel)*filmWeight;
        gl_FragColor=vec4(mix(color,reflection,.88),alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  };
  const size=mobile?256:512;
  const reflector=new Reflector(relief(THREE,true),{textureWidth:size,textureHeight:size,color:0x111c21,clipBias:.002,multisample:0,shader});
  reflector.name='Reflected café and its windows in the eave meltwater';
  reflector.rotation.x=-Math.PI/2;reflector.position.y=water;
  reflector.material.transparent=true;reflector.material.depthWrite=false;
  reflector.material.uniforms.texel.value.set(1/size,1/size);
  reflector.renderOrder=1;group.add(reflector);
  const originalRender=reflector.onBeforeRender;
  let elapsed=0,lastRefresh=-100,quality='auto',rendered=false,forceRefresh=true,checkedFormat=false;
  const lastCamera=new THREE.Vector3(1e5,1e5,1e5),lastOrientation=new THREE.Quaternion();
  let cameraMoved=true,urgentTurn=false;
  reflector.onBeforeRender=function(renderer,renderScene,camera){
    if(!checkedFormat){
      checkedFormat=true;
      if(!renderer.extensions.has('EXT_color_buffer_float')){
        const target=reflector.getRenderTarget();target.dispose();target.texture.type=THREE.UnsignedByteType;
      }
    }
    const interval=quality==='low'?.38:mobile?.26:.18;
    const minimum=quality==='low'?.08:mobile?.055:.033;
    if(rendered&&!forceRefresh&&!urgentTurn&&elapsed-lastRefresh<minimum)return;
    if(rendered&&!forceRefresh&&!cameraMoved&&elapsed-lastRefresh<interval)return;
    originalRender.call(this,renderer,renderScene,camera);
    rendered=true;forceRefresh=false;cameraMoved=false;lastRefresh=elapsed;
    lastCamera.copy(camera.position);lastOrientation.copy(camera.quaternion);
  };

  return {
    bounds:BOUNDS,
    heightAt(x,z){return inside(x,z)?sample(x,z).h:null;},
    surfaceAt(x,z){return inside(x,z)?groundSurface(x,z):null;},
    update(dt,time,camera){
      elapsed=Number.isFinite(time)?time:elapsed+dt;
      if(camera){const angle=lastOrientation.angleTo(camera.quaternion);cameraMoved=lastCamera.distanceToSquared(camera.position)>.0004||angle>.004;urgentTurn=angle>.06;}
    },
    setQuality(value){
      quality=value;
      const dimension=value==='low'?192:mobile?256:512;
      reflector.getRenderTarget().setSize(dimension,dimension);
      reflector.material.uniforms.texel.value.set(1/dimension,1/dimension);forceRefresh=true;
    },
    dispose(){scene.remove(group);terrain.geometry.dispose();fresh.dispose();reflector.geometry.dispose();reflector.dispose();}
  };
}
