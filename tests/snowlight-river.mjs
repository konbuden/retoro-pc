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
