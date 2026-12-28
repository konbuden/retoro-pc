import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as THREE from '../games/snowlight/vendor/three.module.js';
import {createCafeGround} from '../games/snowlight/cafe-ground.js';

test('visible café ground and foot-contact queries share the same height field',()=>{
  const scene=new THREE.Scene();
  const surfaces=Object.fromEntries(['packed','snow','road'].map(k=>[k,new THREE.MeshStandardMaterial()]));
  const patch=createCafeGround(THREE,scene,surfaces);
  const ground=scene.getObjectByName('Continuous foot-contact surface');
  const p=ground.geometry.attributes.position;
  for(let i=0;i<p.count;i++)assert.ok(Math.abs(p.getY(i)-patch.heightAt(p.getX(i),p.getZ(i)))<1e-6);
  assert.equal(patch.surfaceAt(-6.2,35),'packed');
  assert.equal(patch.surfaceAt(-4.8,35),'snow');
  assert.equal(patch.surfaceAt(-2.8,35),'packed');
  assert.equal(patch.surfaceAt(-7.2,33),'slush');
  assert.ok(patch.heightAt(-4.8,37.45)>patch.heightAt(-6.2,37.45)+.06);
  assert.ok(patch.heightAt(-4.63,35.7)+.10<patch.heightAt(-4.63,37.45),'the cleared entrance crossing is lower than the snow piled beside it');
  assert.ok(patch.heightAt(-6.2,35)>patch.heightAt(-2.8,35)+.02);
  assert.equal(patch.surfaceAt(10,35),null);
  assert.equal(patch.heightAt(-6,60),null);
  let maxChange=0;
  for(let x=-7.5;x<-2;x+=.01)maxChange=Math.max(maxChange,Math.abs(patch.heightAt(x+.01,35)-patch.heightAt(x,35)));
  assert.ok(maxChange<.008,'a foot must not encounter a hidden vertical step');
  patch.setQuality('low');patch.dispose();
});

test('hero GLB is local, coloured, bounded in size and includes baked recess shading',async()=>{
  const bytes=await readFile(new URL('../games/snowlight/assets/models/hero-cafe.glb',import.meta.url));
  assert.equal(bytes.readUInt32LE(0),0x46546c67);
  assert.equal(bytes.readUInt32LE(4),2);
  assert.ok(bytes.length<10*1024*1024);
  const gltf=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString());
  assert.ok(gltf.meshes.some(m=>m.primitives.some(p=>p.attributes.COLOR_0!==undefined)));
  assert.ok(gltf.materials.some(m=>m.alphaMode==='BLEND'));
  assert.ok(gltf.materials.some(m=>(m.pbrMetallicRoughness?.baseColorFactor||[]).some(v=>v<.3)));
  assert.ok(gltf.images.every(i=>i.bufferView!==undefined),'no remote textures at runtime');
  assert.ok(!gltf.extensionsRequired?.includes('KHR_draco_mesh_compression'),'no external decoder required');
});
