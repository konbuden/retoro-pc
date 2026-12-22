/**
 * One small, repeatedly trodden crossing from the café step to the street.
 * This is geometry, not a footprint decal. The same height function is used by
 * the terrain and by the player's existing ground-height query.
 */
export const ENTRY_SNOW_REGION=Object.freeze({minX:-8.1,maxX:-4.4,minZ:34.75,maxZ:37.1});
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
const bell=(v,r)=>Math.exp(-v*v/(r*r));
const START_X=-7.72,END_X=-4.7,LENGTH=3.10;
const noise=(a,b)=>Math.sin(a*2.13+b*.71)*.5+Math.sin(a*5.61-b*2.17)*.23+Math.cos(b*1.61+a*.37)*.27;

function path(t){
  const x=START_X+(END_X-START_X)*t;
  const z=35.7+.6*t+.085*Math.sin(Math.PI*t);
  const dz=.6+.085*Math.PI*Math.cos(Math.PI*t),dx=END_X-START_X;
  const inv=1/Math.hypot(dx,dz);
  return {x,z,tx:dx*inv,tz:dz*inv,nx:-dz*inv,nz:dx*inv};
}

// Three slightly different passages create compressed, overlapping prints.
// The seed is fixed so terrain, sound contact and comparison views agree.
let seed=61503;
const random=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;};
const PRINTS=[];
for(let pass=0;pass<3;pass++){
  const passOffset=(pass-1)*.075;
  let s=.10+pass*.115;
  let step=0;
  while(s<LENGTH-.045){
    const p=path(clamp(s/LENGTH));
    const side=step%2?1:-1;
    const lateral=passOffset+side*(.10+random()*.035)+(random()-.5)*.055;
    const angle=Math.atan2(p.tz,p.tx)+(random()-.5)*.48;
    PRINTS.push({x:p.x+p.nx*lateral,z:p.z+p.nz*lateral,
      cos:Math.cos(angle),sin:Math.sin(angle),length:.263+random()*.055,
      width:.112+random()*.027,depth:.0148+random()*.0029});
    s+=.335+random()*.15;step++;
  }
}

const regionWeight=(x,z)=>{
  const b=ENTRY_SNOW_REGION;
  if(x<=b.minX||x>=b.maxX||z<=b.minZ||z>=b.maxZ)return 0;
  return smooth(b.minX,b.minX+.10,x)*(1-smooth(b.maxX-.10,b.maxX,x))*
    smooth(b.minZ,b.minZ+.10,z)*(1-smooth(b.maxZ-.10,b.maxZ,z));
};

function field(x,z){
  const weight=regionWeight(x,z);
  if(!weight)return null;
  const rawT=(x-START_X)/(END_X-START_X),t=clamp(rawT),p=path(t);
  const lateral=(x-p.x)*p.nx+(z-p.z)*p.nz;
  const s=t*LENGTH;
  const endDistance=(rawT<0?-rawT:rawT>1?rawT-1:0)*LENGTH;
  const across=Math.hypot(lateral,endDistance);
  const halfWidth=.363+.025*Math.sin(s*8.3+.8)+.022*Math.sin(s*15.9+.3)+.014*Math.sin(s*26.1);
  const walkMask=1-smooth(halfWidth-.045,halfWidth+.075,across);
  let depression=0,rim=0;
  for(const f of PRINTS){
    const dx=x-f.x,dz=z-f.z;
    // Reject distant prints before evaluating their two irregular sole lobes.
    if(Math.abs(dx)>.35||Math.abs(dz)>.30)continue;
    const u=dx*f.cos+dz*f.sin,v=-dx*f.sin+dz*f.cos;
    const foreU=(u-f.length*.17)/(f.length*.40),foreV=v/(f.width*.54);
    const heelU=(u+f.length*.31)/(f.length*.24),heelV=(v+.006)/(f.width*.43);
    const fore=foreU*foreU+foreV*foreV,heel=heelU*heelU+heelV*heelV;
    const r2=Math.min(fore,heel);
    const sole=1-smooth(.18,1.03,r2);
    // Max, rather than a sum, keeps overlapping traffic from cutting through
    // the old 7.5cm track boxes underneath this surface.
    depression=Math.max(depression,sole*f.depth);
    if(r2<1.9)rim=Math.max(rim,Math.exp(-Math.pow((Math.sqrt(Math.max(0,r2))-.98)/.16,2))*.0023);
  }
  // Broken residual edges: gaps and small pushed clods instead of two ribbons.
  const edgeDistance=across-(halfWidth+.035);
  const edgeBand=bell(edgeDistance,.095);
  const edgePieces=smooth(-.54,.40,Math.sin(s*8.9+lateral*7.1)*.62+Math.sin(s*17.7+.9)*.38);
  let heaps=edgeBand*(.052+.018*Math.sin(s*3.4+.2))*edgePieces;
  // A few independent irregular clods lie beside, not across, the walked line.
  for(const c of [[.47,-1,.024,.075],[1.05,1,.037,.083],[1.74,-1,.031,.071],[2.22,1,.044,.094],[2.74,-1,.028,.067]]){
    heaps+=c[2]*bell(s-c[0],c[3])*bell(lateral-c[1]*(halfWidth+.065),.075);
  }
  // Snow remains where the step and wall shelter it from the direct passage.
  const wallSnow=bell(x+7.99,.17)*(.096*bell(z-35.07,.24)+.113*bell(z-36.57,.28));
  const stepShoulder=.048*bell(x+7.73,.21)*(bell(z-35.16,.17)+bell(z-36.27,.18));
  return {weight,walkMask,depression,rim,heaps,wallSnow,stepShoulder,
    tread:.0945+noise(x*3.2,z*3.4)*.0006};
}

export function entrySnowHeight(x,z,baseHeight){
  const f=field(x,z);
  if(!f)return baseHeight;
  const compressed=baseHeight+(f.tread-baseHeight)*f.walkMask;
  const displaced=compressed-f.depression+f.rim+f.heaps+f.wallSnow+f.stepShoulder;
  const target=clamp(displaced,.077,.222);
  return baseHeight+(target-baseHeight)*f.weight;
}

export function entrySnowShade(x,z){
  const f=field(x,z);
  // The depression itself supplies most of the cue. This mild vertex AO only
  // retains its small concavity when dynamic shadows are turned off.
  return f?1-.13*clamp(f.depression/.0177)*f.weight:1;
}

/**
 * Retain the original coarse grid outside this patch, subdivide only intersecting
 * cells, then insert every fine-edge point into the neighbouring coarse face.
 * Integer dyadic parameters and a shared vertex table prevent T-junctions.
 */
export function buildEntrySnowGeometry(THREE,{bounds,nx,nz,rowX,heightAt,shadeAt,materialIndex}){
  const SCALE=8,leaves=[];
  const point=(u,v)=>{
    const z=bounds.minZ+(bounds.maxZ-bounds.minZ)*v/(nz*SCALE);
    return {x:rowX(u/SCALE,z),z};
  };
  const intersects=(u0,v0,u1,v1)=>{
    const a=point(u0,v0),b=point(u1,v0),c=point(u0,v1),d=point(u1,v1),r=ENTRY_SNOW_REGION;
    return Math.max(a.x,b.x,c.x,d.x)>r.minX&&Math.min(a.x,b.x,c.x,d.x)<r.maxX&&
      Math.max(a.z,b.z,c.z,d.z)>r.minZ&&Math.min(a.z,b.z,c.z,d.z)<r.maxZ;
  };
  function split(u0,v0,u1,v1,level,group){
    if(level<3&&intersects(u0,v0,u1,v1)){
      const u=(u0+u1)/2,v=(v0+v1)/2;
      split(u0,v0,u,v,level+1,group);split(u,v0,u1,v,level+1,group);
      split(u0,v,u,v1,level+1,group);split(u,v,u1,v1,level+1,group);
    }else leaves.push({u0,v0,u1,v1,group,level});
  }
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++)split(i*SCALE,j*SCALE,(i+1)*SCALE,(j+1)*SCALE,0,materialIndex(i));
  const horizontal=new Map(),vertical=new Map();
  function edgePoint(u,v){
    if(!horizontal.has(v))horizontal.set(v,new Set());horizontal.get(v).add(u);
    if(!vertical.has(u))vertical.set(u,new Set());vertical.get(u).add(v);
  }
  for(const c of leaves){edgePoint(c.u0,c.v0);edgePoint(c.u1,c.v0);edgePoint(c.u0,c.v1);edgePoint(c.u1,c.v1);}
  const sort=map=>{for(const [key,set] of map)map.set(key,[...set].sort((a,b)=>a-b));};sort(horizontal);sort(vertical);
  const vertices=new Map(),p=[],uv=[],colors=[],parameters=[],groups=[[],[],[]];
  function vertex(u,v){
    const key=u+','+v;
    if(vertices.has(key))return vertices.get(key);
    const sample=point(u,v),q={x:Math.fround(sample.x),z:Math.fround(sample.z)},index=p.length/3,shade=shadeAt(q.x,q.z)*entrySnowShade(q.x,q.z);
    p.push(q.x,heightAt(q.x,q.z),q.z);uv.push(q.x*.65,q.z*.65);colors.push(shade,shade,shade);parameters.push(u,v);vertices.set(key,index);return index;
  }
  const range=(values,a,b)=>values.filter(x=>x>=a&&x<=b);
  let stitched=0;
  for(const c of leaves){
    const left=range(vertical.get(c.u0),c.v0,c.v1).map(v=>[c.u0,v]);
    const bottom=range(horizontal.get(c.v1),c.u0,c.u1).slice(1).map(u=>[u,c.v1]);
    const right=range(vertical.get(c.u1),c.v0,c.v1).reverse().slice(1).map(v=>[c.u1,v]);
    const top=range(horizontal.get(c.v0),c.u0,c.u1).reverse().slice(1,-1).map(u=>[u,c.v0]);
    const perimeter=[...left,...bottom,...right,...top].map(([u,v])=>vertex(u,v)),idx=groups[c.group];
    if(perimeter.length===4){const [a,c0,d,b]=perimeter;idx.push(a,c0,b,b,c0,d);}
    else{stitched++;const center=vertex((c.u0+c.u1)/2,(c.v0+c.v1)/2);for(let k=0;k<perimeter.length;k++)idx.push(center,perimeter[k],perimeter[(k+1)%perimeter.length]);}
  }
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  const indexes=[];let offset=0;
  for(let i=0;i<groups.length;i++){for(const index of groups[i])indexes.push(index);geometry.addGroup(offset,groups[i].length,i);offset+=groups[i].length;}
  geometry.setIndex(indexes);geometry.computeVertexNormals();geometry.computeBoundingSphere();
  geometry.userData.entrySnow={prints:PRINTS.length,coarseCells:nx*nz,leaves:leaves.length,stitchedCells:stitched,
    triangles:indexes.length/3,vertices:p.length/3,fineSpacing:{maxX:.023,maxZ:(bounds.maxZ-bounds.minZ)/nz/SCALE}};
  // Diagnostics used only by the standalone topology check, not uploaded to GL.
  geometry.userData.entrySnowParameters=parameters;
  return geometry;
}
