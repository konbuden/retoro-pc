import {entrySnowHeight} from './entry-snow.js';
const {sin,cos,exp,abs,max,min,floor}=Math;
const bell=(x,w)=>exp(-(x*x)/(w*w));
const smooth=(a,b,x)=>{const t=min(1,max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
function hash(i,j){
  let n=Math.imul(i,374761393)+Math.imul(j,668265263);
  n=Math.imul(n^(n>>>13),1274126177);
  return ((n^(n>>>16))>>>0)/2147483648-1;
}
function noise(x,z){
  const i=floor(x),j=floor(z),u=smooth(0,1,x-i),v=smooth(0,1,z-j);
  return (hash(i,j)*(1-u)+hash(i+1,j)*u)*(1-v)+(hash(i,j+1)*(1-u)+hash(i+1,j+1)*u)*v;
}
// Staggered overlapping boot depressions, bucketed by metre.
const steps=Array.from({length:24},()=>[]);
for(let k=0;k<4;k++){
  for(let z=24+k*.13,i=0;z<45;i++,z+=.55+.13*hash(k,i)){
    const x=-6.02+.19*(k-1.5)+.13*sin(z*.93+k)+.11*(i%2?1:-1)+.06*hash(i,k);
    const angle=.32*hash(i+6,k)+.13*(i%2?1:-1);
    for(let b=floor(z)-24;b<=floor(z)-22;b++)steps[b].push({x,z,c:cos(angle),s:sin(angle)});
  }
}
export function sample(x,z){
  const broad=noise(x*1.6,z*1.6),chips=noise(x*7,z*7),grain=noise(x*18,z*18);
  const grit=.006*chips+.003*grain;
  const edge=x+4.58+.13*sin(.87*z)+.075*broad+.025*chips;
  const opening=bell(z-36.2,.72);
  const bank=bell(edge,.48+.08*sin(z*1.8))*(1-.94*opening);
  const walk=bell(x+6.04-.12*sin(z*.87),.57);
  let h=.143+.018*broad+grit-.034*walk+bank*(.218+.065*broad+.035*chips+.021*sin(z*4));
  let packed=walk*.46,wet=0;
  if(x<-5.25){
    let dent=0,rim=0;
    for(const p of steps[floor(z)-23]){
      const dx=x-p.x,dz=z-p.z;
      if(abs(dx)>.18||abs(dz)>.24)continue;
      const u=dx*p.c+dz*p.s,v=dz*p.c-dx*p.s;
      const d=min(Math.hypot(u/.077,(v+.052)/.105),Math.hypot(u/.067,(v-.096)/.064));
      dent=max(dent,1-smooth(.54,1.18,d));rim=max(rim,bell(d-1.25,.28));
    }
    h+=rim*.009-dent*.023;packed+=.46*dent;
    const canopy=smooth(29.7,31.5,z)*(1-smooth(39,40.5,z));
    const wall=bell(x+8.02,.24);
    h+=wall*(.17+.06*broad)*(1-bell(z-35.7,.7));
    const pool=bell(x+7.19+.11*sin(z*2)+.09*chips,.64)*(1-.76*wall)*canopy;
    const melt=smooth(.19,.74,pool+.12*broad+.06*chips);
    h+=(.086+.012*broad+.004*chips+.001*grain-h)*melt;
    wet=melt;
    h=entrySnowHeight(x,z,h);
    wet*=1-smooth(34.74,35.1,z)*(1-smooth(36.8,37.1,z));
  }
  if(x>-4.25){
    const lane=x-.12*sin(z*.52)-.042*sin(z*1.62);
    const offset=abs(abs(lane)-2.02)-.78;
    const d=abs(offset)+chips*.019;
    const tyre=1-smooth(.093,.19,d),lip=bell(d-.21,.068);
    const tread=sin(z*51+abs(offset)*24+sin(z*2))**4;
    const road=.111+.009*broad+grit+.012*noise(x*6,z*.75)
        -tyre*(.042+.004*tread)+lip*(.022+.013*chips);
    const blend=smooth(-4.25,-3.7,x);
    h+=(road-h)*blend;packed=blend*(.39+.56*tyre-.21*lip);
  }
  const fade=smooth(24,24.5,z)*(1-smooth(44.5,45,z));
  const base=x<-4?.066:.044;
  return {h:base+(max(.056,h)-base)*fade,wet,packed:min(1,packed),bank};
}

// The water is horizontal. Terrain above the waterline clips the shoreline.
export const water=.089;
export function relief(T,film=false){
  const nx=film?38:242,nz=film?218:420,stride=nx+1;
  const pos=[],mask=[],idx=[],shade=[];
  for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
    const x=-8.1+i*.05,z=(film?29.6:24)+j*.05;
    const {h,wet,packed}=sample(x,z);
    if(film){pos.push(x,-z,0);mask.push(wet*smooth(.54,.95,wet));}
    else {pos.push(x,h,z);mask.push(packed,wet);}
    if(i<nx&&j<nz){const a=j*stride+i,b=a+stride;idx.push(a,b,a+1,a+1,b,b+1);}
  }
  const g=new T.BufferGeometry();
  const attr=(key,data,n)=>g.setAttribute(key,new T.Float32BufferAttribute(data,n));
  attr('position',pos,3);attr(film?'wetness':'condition',mask,film?1:2);g.setIndex(idx);
  if(!film){
    for(let i=0;i<pos.length/3;i++){
      const h=pos[i*3+1],x=pos[i*3];
      let occlusion=0;
      for(const r of [1,4,10])for(const delta of [-r,r,-stride*r,stride*r]){
        if(abs(delta)<=10&&abs(pos[3*(i+delta)]-x)>1)continue;
        occlusion+=max(0,((pos[3*(i+delta)+1]??h)-h)/r);
      }
      const light=(1-min(.42,occlusion*2.5))*(1-.34*bell(x+8.1,.62));
      shade.push(light,light,light);
    }
    attr('color',shade,3);
  }
  g.computeVertexNormals();return g;
}

export function snowFinish(mat,road){
  const project=mat.onBeforeCompile;
  mat.normalScale.setScalar(.52);
  mat.envMapIntensity=.32;
  mat.customProgramCacheKey=()=>'kohaku-thaw-1';
  mat.onBeforeCompile=shader=>{
    project(shader);
    shader.uniforms.pavement={value:road.map};
    shader.vertexShader='attribute vec2 condition; varying vec2 state;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nstate=condition;');
    shader.fragmentShader='uniform sampler2D pavement; varying vec2 state;\n'+shader.fragmentShader
      .replace('diffuseColor *= sampledSurface;',`
        vec2 ground=vSurfacePosition.xz;
        vec3 crystals=texture2D(map,ground*2.65+sampledSurface.rg*.18).rgb;
        vec3 ice=mix(sampledSurface.rgb,crystals,.35)*mix(vec3(.91,.96,1.),vec3(.36,.45,.52),state.x);
        vec3 tar=texture2D(pavement,ground*.54).rgb*.42;
        // Break the boundary into tongues of packed snow on the existing asphalt.
        float ends=min(ground.y-24.,45.-ground.y);
        float cover=smoothstep(.0,2.8,ends*(.78+.44*state.x)+min(ends,1.)*(crystals.r-.6)*1.9);
        vec3 asphalt=texture2D(pavement,ground*.34).rgb;
        asphalt=mix(asphalt,vec3(dot(asphalt,vec3(.2126,.7152,.0722))),.82)*.62;
        diffuseColor.rgb*=mix(mix(ice,tar,state.y),asphalt,smoothstep(-4.,-3.76,ground.x)*(1.-cover));`)
      .replace('detailNormal.xy*=normalScale;',`
        detailNormal.xy+=.48*(texture2D(normalMap,surfaceUv*4.1).xy*2.-1.);
        detailNormal.xy*=normalScale*(1.-.55*state.x-.3*state.y);`)
      .replace('#include <metalnessmap_fragment>',`
        roughnessFactor=mix(.98-.33*state.x,.48,state.y);
        #include <metalnessmap_fragment>`)
      .replace('#include <specularmap_fragment>',`#include <specularmap_fragment>
        specularStrength*=.05+.38*state.x+.56*state.y;`);
  };
}
