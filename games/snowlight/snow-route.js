import {sample,noise,snowFinish} from './thaw.js';

const bell=(x,r)=>Math.exp(-((x/r)**2));
export function snowMaterial(surfaces){
  const m=surfaces.snow.clone();
  m.vertexColors=true;
  m.onBeforeCompile=surfaces.snow.onBeforeCompile;
  snowFinish(m,surfaces.road);
  return m;
}

// Small indexed patches let the renderer skip distant sections of the walk.
export function patch(T,scene,m,x0,x1,z0,z1,spacing,field){
  const nx=Math.ceil((x1-x0)/spacing),nz=Math.ceil((z1-z0)/spacing);
  const g=new T.PlaneGeometry(x1-x0,z1-z0,nx,nz);
  g.rotateX(-Math.PI/2);g.translate((x0+x1)/2,0,(z0+z1)/2);
  const p=g.attributes.position,states=[],colors=[];
  for(let i=0;i<p.count;i++){
    const {h,packed,shade=1}=field(p.getX(i),p.getZ(i));
    p.setY(i,h);states.push(packed,0);
    const ao=shade*(1-.17*packed);
    colors.push(ao,ao,ao);
  }
  g.setAttribute('condition',new T.Float32BufferAttribute(states,2));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.computeVertexNormals();
  const mesh=new T.Mesh(g,m);mesh.receiveShadow=true;scene.add(mesh);
  return mesh;
}

function route(x,z){
  if(x>=-8.101&&z>=-28)return sample(x,z);
  const grain=noise(x*6,z*6),wave=noise(x*1.5,z*1.5);
  const cross=bell(z+32+.15*wave,1.5);
  const row=bell(x+43+.16*wave,1.05);
  const river=bell(x+51.22+.18*wave,.72);
  const path=Math.max(cross,row,river,bell(z+46+.1*wave,.69)*bell(x+47,5));
  const rut=bell(Math.abs(z+32+.13*Math.sin(x*.75))-.79,.17);
  const print=bell(Math.abs(x+51.22+.18*wave)-.14,.09)*Math.pow(Math.cos(5*z),6);
  const packed=Math.min(1,.61*path+.37*rut+.31*print);
  const h=.19+.032*wave+.012*grain-.088*path-.025*rut-.024*print+.12*bell(x+52.9,.65);
  if(x>=-8.101&&z>-30){
    const t=(z+30)*.5,a=sample(x,z);
    return {h:h+(a.h-h)*t,packed:packed+(a.packed-packed)*t};
  }
  return {h,packed};
}
export function extendSnow(T,scene,world,ground){
  const material=snowMaterial(world.surfaces);
  const regions=[[-8.1,4,-36,24],[-8.1,4,45,56],[-37,-8.1,-36,-28],[-53,-37,-86,-28]];
  for(const [x0,x1,z0,z1] of regions){
    for(let z=z0;z<z1;z+=10){
      const mesh=patch(T,scene,material,x0,x1,z,Math.min(z+10,z1),.115,route);
      mesh.userData.route=true;
    }
  }
  const prev=ground.heightAt,oldSurface=ground.surfaceAt;
  const covered=(x,z)=>regions.some(([a,b,c,d])=>x>=a&&x<=b&&z>=c&&z<=d);
  ground.heightAt=(x,z)=>covered(x,z)?Math.max(prev(x,z)??0,route(x,z).h):prev(x,z);
  ground.surfaceAt=(x,z)=>covered(x,z)?route(x,z).packed>.3?'packed':'snow':oldSurface(x,z);
  const update=ground.update,tiles=scene.children.filter(o=>o.userData.route);
  for(const tile of tiles)tile.geometry.computeBoundingSphere();
  ground.update=(dt,time,camera)=>{
    update(dt,time,camera);
    for(const tile of tiles){
      const sphere=tile.geometry.boundingSphere;
      tile.visible=camera.position.distanceTo(sphere.center)<37+sphere.radius;
    }
  };
}
