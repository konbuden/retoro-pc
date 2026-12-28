import {extendSnow} from "../games/snowlight/snow-route.js";
import {gardenScene} from "../games/snowlight/garden.js";
import assert from 'node:assert/strict';
import * as THREE from '../games/snowlight/vendor/three.module.js';
import {createWorld} from '../games/snowlight/world.js';
import {createCafeGround} from '../games/snowlight/cafe-ground.js';
import {openRiverWalk} from '../games/snowlight/river-walk.js';
import {resolveMovement} from '../games/snowlight/core.js';
const noop=()=>{},gradient=()=>({addColorStop:noop});
const ctx=new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),createLinearGradient:gradient,createRadialGradient:gradient},{get:(a,k)=>k in a?a[k]:noop});
globalThis.document={createElement:()=>({getContext:()=>ctx})};
const scene=new THREE.Scene(),world=createWorld(THREE,scene,{heroCafe:true});
const ground=createCafeGround(THREE,scene,world.surfaces);
const old=ground.heightAt(-5.75,35.7);
const extension=openRiverWalk(THREE,scene,world,ground);
extendSnow(THREE,scene,world,ground);
assert.equal(ground.heightAt(-5.75,35.7),old,'finished cafe ground preserved');
assert.equal(ground.heightAt(-54,-71),null,'town snow base must not cover the river');
let position={x:-5.75,z:35.7},length=0;
for(const [x,z] of extension.route.slice(1)){
  const start={...position},distance=Math.hypot(x-start.x,z-start.z),steps=Math.ceil(distance/.1);
  for(let i=1;i<=steps;i++){
    const target={x:start.x+(x-start.x)*i/steps,z:start.z+(z-start.z)*i/steps};
    const next=resolveMovement(position,target.x-position.x,target.z-position.z,world.colliders,world.bounds);
    assert.ok(Math.hypot(next.x-target.x,next.z-target.z)<1e-6,`blocked at ${JSON.stringify(target)}`);
    const h=ground.heightAt(next.x,next.z);assert.ok(Number.isFinite(h)&&h>-.02&&h<.8,`contact missing at ${JSON.stringify(next)}: ${h}`);
    length+=Math.hypot(next.x-position.x,next.z-position.z);position=next;
  }
}
assert.ok(resolveMovement(position,-10,0,world.colliders,world.bounds).x>-52.5,'river inaccessible');
console.log(JSON.stringify({routeMetres:length,secondsAtNormalSpeed:length/1.5,river:position,height:ground.heightAt(position.x,position.z),contactBins:extension.contactBins}));

const yardScene=new THREE.Scene();
const yard=createWorld(THREE,yardScene,{garden:true});
const snow=gardenScene(THREE,yardScene,yard);
let player={x:.3,z:9.6};
for(const [x,z] of [[.3,1],[.3,8],[-3,8],[-3,4],[-3,9],[.3,9.6]]){
  const start={...player};
  for(let i=1;i<=100;i++){
    const target={x:start.x+(x-start.x)*i/100,z:start.z+(z-start.z)*i/100};
    player=resolveMovement(player,target.x-player.x,target.z-player.z,yard.colliders,yard.bounds);
    assert.ok(Math.hypot(player.x-target.x,player.z-target.z)<.001);
    assert.ok(snow.heightAt(player.x,player.z)>.1);
  }
}
assert.ok(resolveMovement({x:.3,z:4.55},4,0,yard.colliders,yard.bounds).x<1.76);
console.log('Garden gate, front step, shed path and hedge collision passed');

const {connectGarden}=await import('../games/snowlight/garden.js');
connectGarden(THREE,scene,world,ground);
assert.ok(world.spots.find(s=>s.id==='gate'&&s.z===69.5));
const trip=[[-5.75,35.7],[-5.75,56],[-4.3,61.4],[-4.37,69.5],[-4.37,70]];
let walker={x:trip[0][0],z:trip[0][1]};
for(const [x,z] of [...trip.slice(1),...trip.slice(0,-1).reverse()]){
  const from={...walker},steps=Math.ceil(Math.hypot(from.x-x,from.z-z)/.06);
  for(let i=1;i<=steps;i++){
    const nx=from.x+(x-from.x)*i/steps,nz=from.z+(z-from.z)*i/steps;
    const next=resolveMovement(walker,nx-walker.x,nz-walker.z,world.colliders,world.bounds);
    assert.ok(Math.hypot(next.x-nx,next.z-nz)<1e-5,JSON.stringify({next,nx,nz}));
    const height=ground.heightAt(nx,nz);
    assert.ok(height>0&&height<.6);
    if(Math.abs(nz-56)<.12)assert.ok(Math.abs(height-ground.heightAt(walker.x,walker.z))<.04);
    walker=next;
  }
}
console.log('Connected café to courtyard round trip passed');

const cat=scene.getObjectByName('Courtyard tabby');
const camera=new THREE.PerspectiveCamera();
camera.position.set(-4,1.9,61);
let last=cat.position.clone(),travel=0,rests=0;
for(let tick=1;tick<=1200;tick++){
  ground.update(1/30,tick/30,camera);
  const step=cat.position.distanceTo(last);
  assert.ok(step<.09,'tabby stays on a continuous path');
  if(step<.0001)rests++;
  travel+=step;last.copy(cat.position);
  const {x,y,z}=cat.position;
  assert.ok(Math.abs(y-ground.heightAt(-4-x,71-z))<.001);
  assert.ok(!yard.colliders.some(c=>Math.abs(x-c.x)<c.hx+.1&&Math.abs(z-c.z)<c.hz+.1));
}
assert.ok(travel>15&&rests>30);
console.log('Garden cat walk, snow contact and pauses passed');
