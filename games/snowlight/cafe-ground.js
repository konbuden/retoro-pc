import {Reflector} from './vendor/Reflector.js';
import {entrySnowHeight,buildEntrySnowGeometry} from './entry-snow.js';

// This local patch is deliberately limited to the café frontage. Its height and
// surface queries use the exact functions from which the visible mesh is built.
const BOUNDS=Object.freeze({minX:-8.1,maxX:4,minZ:24,maxZ:45});
const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
const gaussian=(v,width)=>Math.exp(-(v*v)/(width*width));
const noise=(x,z)=>Math.sin(x*2.13+z*.71)*.53+Math.sin(x*5.9-z*2.17)*.21+Math.cos(z*1.61+x*.37)*.26;
// The ploughed margin wanders by a few centimetres with the bank, rather than
// cutting a ruler line through snow. It eases back into the old street at ends.
const windEdge=z=>(Math.sin(z*.74)*.082+Math.sin(z*1.71+.8)*.024)*smooth(24,26,z)*(1-smooth(43,45,z));
const inside=(x,z)=>x>=BOUNDS.minX-1e-5&&x<=BOUNDS.maxX+1e-5&&z>=BOUNDS.minZ-1e-5&&z<=BOUNDS.maxZ+1e-5;

function groundHeight(x,z){
  const road=.069+noise(x,z)*.003;
  const packed=.103+noise(x*.75,z*.95)*.007;
  const edgeX=x-windEdge(z);
  // The cleared walking line is lower than the soft edge pushed up by a plough.
  const frontage=smooth(29.4,30.4,z)*(1-smooth(40.3,41.5,z));
  // Clearing the shop entrance leaves a low crossing, with the removed snow
  // pushed to its two sides. These are volumes, not markings on a white strip.
  const crossing=gaussian(z-35.7,.85);
  const nearHeap=gaussian(z-37.45,.78),farHeap=gaussian(z-33.85,.67);
  const originalWidth=.55*(1+Math.sin(z*1.1+.4)*.075);
  const bankWidth=originalWidth+(.40+.18*nearHeap+.13*farHeap-originalWidth)*frontage;
  const originalHeight=.17+.035*Math.sin(z*.53);
  const clearedHeight=(.135+.13*nearHeap+.105*farHeap)*(1-.74*crossing);
  const bankHeight=originalHeight+(clearedHeight-originalHeight)*frontage;
  const bank=bankHeight*gaussian(edgeX+4.63,bankWidth);
  const edge=.087+bank+noise(x*1.4,z*1.2)*.009;
  let y=packed+(edge-packed)*smooth(-5.6,-4.9,edgeX);
  y=y+(road-y)*smooth(-4.18,-3.72,edgeX);
  // Under the café canopy the snow is thinner, not a uniform wall of white.
  y=y+(.078-y)*(1-smooth(-7.7,-7.0,x));
  if(x>-3.72){
    const ruts=gaussian(x+2.8,.31)+gaussian(x+1.92,.26);
    y-=ruts*.009*(.8+.2*Math.sin(z*.7));
  }
  // At either end the patch meets the existing street without a vertical lip.
  const ends=smooth(24,25.1,z)*(1-smooth(43.9,45,z));
  const existing=.066-.022*smooth(-4.2,-3.8,x);
  return entrySnowHeight(x,z,existing+(y-existing)*ends);
}

function groundSurface(x,z){
  const edgeX=x-windEdge(z);
  if(edgeX>-3.73)return 'slush';
  if(edgeX>-5.34&&edgeX<-3.73)return 'snow';
  return 'packed';
}

function cloneSurface(source,name){
  const material=source.clone();
  // Material.clone deliberately does not copy shader callbacks in Three.js.
  material.onBeforeCompile=source.onBeforeCompile;
  material.customProgramCacheKey=source.customProgramCacheKey;
  material.name=name;material.vertexColors=true;material.needsUpdate=true;
  return material;
}

function terrainGeometry(THREE){
  const nx=97,nz=84;
  // Keep the original material-aligned grid. Only the entrance crossing is
  // subdivided; its fine edges are stitched into neighbouring coarse faces.
  const rowX=(i,z)=>{
    const packedEnd=-5.34+windEdge(z),snowEnd=-3.73+windEdge(z);
    if(i<=22)return BOUNDS.minX+(packedEnd-BOUNDS.minX)*i/22;
    if(i<=38)return packedEnd+(snowEnd-packedEnd)*(i-22)/16;
    return snowEnd+(BOUNDS.maxX-snowEnd)*(i-38)/59;
  };
  return buildEntrySnowGeometry(THREE,{
    bounds:BOUNDS,nx,nz,rowX,heightAt:groundHeight,
    materialIndex:i=>i<22?0:i<38?1:2,
    shadeAt:(x,z)=>{
      const baseShade=1-.24*Math.exp(-Math.max(0,x+8.18)/.42);
      const sheltered=1-.055*gaussian(x+7.64,.6)*gaussian(z-35,5.5);
      return baseShade*sheltered;
    }
  });
}

function puddleGeometry(THREE){
  const positions=[],wetness=[],indexes=[];
  // Two short disconnected water films sit in the lower ruts. Their ends and
  // margins wander independently, so no painted ruler-straight band is created.
  for(let strip=0;strip<2;strip++){
    const start=positions.length/3,nx=6,nz=32;
    const minZ=strip===0?29.6:32.1,maxZ=strip===0?38.8:40.0;
    for(let j=0;j<=nz;j++){
      const t=j/nz,z=minZ+(maxZ-minZ)*t;
      const center=(strip===0?-2.82:-1.93)+Math.sin(z*1.1+strip)*.075;
      const end=Math.pow(Math.sin(t*Math.PI),.6);
      const width=(strip===0?.29:.22)*end*(.88+.12*Math.sin(z*2.7));
      for(let i=0;i<=nx;i++){
        const across=i/nx,x=center+(across-.5)*2*width;
        // Reflector's plane is local XY; rotating -PI/2 makes +Y world height.
        positions.push(x,-z,0);
        const feather=Math.pow(Math.max(0,Math.sin(across*Math.PI)),.65);
        const islands=.65+.35*smooth(-.75,.45,Math.sin(z*3.1+strip)*.65+Math.sin(z*1.3)*.35);
        wetness.push(feather*end*islands);
      }
    }
    for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
      const a=start+j*(nx+1)+i,b=a+1,c=a+nx+1,d=c+1;
      // -localY is increasing worldZ. Face normal must point local +Z.
      indexes.push(a,c,b,b,c,d);
    }
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute('wetness',new THREE.Float32BufferAttribute(wetness,1));g.setIndex(indexes);g.computeVertexNormals();g.computeBoundingSphere();return g;
}

export function createCafeGround(THREE,scene,surfaces,{mobile=false}={}){
  const group=new THREE.Group();group.name='Café frontage: compact snow, drift and thaw';scene.add(group);
  const packed=cloneSurface(surfaces.packed,'Café compacted snow');
  const fresh=cloneSurface(surfaces.snow,'Café fresh edge snow');
  const slush=cloneSurface(surfaces.road,'Café compressed wet road');
  packed.roughness=.96;fresh.roughness=.99;slush.roughness=.72;
  slush.envMapIntensity=.6;
  const terrain=new THREE.Mesh(terrainGeometry(THREE),[packed,fresh,slush]);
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
        vec2 uv=reflectedUV.xy/reflectedUV.w;
        // A millimetric water film catches a broad reflection, not a perfect mirror.
        vec2 rough=texel*1.3;
        vec3 reflection=texture2D(tDiffuse,uv).rgb*.40;
        reflection+=texture2D(tDiffuse,uv+vec2(rough.x,0.)).rgb*.15;
        reflection+=texture2D(tDiffuse,uv-vec2(rough.x,0.)).rgb*.15;
        reflection+=texture2D(tDiffuse,uv+vec2(0.,rough.y)).rgb*.15;
        reflection+=texture2D(tDiffuse,uv-vec2(0.,rough.y)).rgb*.15;
        float facing=abs(normalize(cameraPosition-worldPoint).y);
        float fresnel=pow(1.-clamp(facing,0.,1.),4.);
        float alpha=mix(.16,.52,fresnel)*filmWeight;
        gl_FragColor=vec4(mix(color,reflection,.88),alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  };
  const size=mobile?256:512;
  const reflector=new Reflector(puddleGeometry(THREE),{textureWidth:size,textureHeight:size,color:0x111c21,clipBias:.002,multisample:0,shader});
  reflector.name='Reflected café and its windows in the wet ruts';
  reflector.rotation.x=-Math.PI/2;reflector.position.y=.085;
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
    const minimum=quality==='low'?.18:mobile?.12:.085;
    if(rendered&&!forceRefresh&&!urgentTurn&&elapsed-lastRefresh<minimum)return;
    if(rendered&&!forceRefresh&&!cameraMoved&&elapsed-lastRefresh<interval)return;
    originalRender.call(this,renderer,renderScene,camera);
    rendered=true;forceRefresh=false;cameraMoved=false;lastRefresh=elapsed;
    lastCamera.copy(camera.position);lastOrientation.copy(camera.quaternion);
  };

  return {
    bounds:BOUNDS,
    heightAt(x,z){return inside(x,z)?groundHeight(x,z):null;},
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
    dispose(){scene.remove(group);terrain.geometry.dispose();for(const m of [packed,fresh,slush])m.dispose();reflector.geometry.dispose();reflector.dispose();}
  };
}
