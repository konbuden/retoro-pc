import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../games/snowlight/vendor/three.module.js';
import {trimCafeBackdrop} from '../games/snowlight/cafe-visibility.js';

const bounds={minX:-23,maxX:23,minZ:18,maxZ:56};
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} differs from ${b}`);
const matrix=new THREE.Matrix4();
function drawnIndices(geometry){
  const count=geometry.index?.count??geometry.attributes.position.count;
  const begin=geometry.drawRange.start||0,end=Math.min(count,begin+geometry.drawRange.count);
  return Array.from({length:end-begin},(_,i)=>geometry.index?geometry.index.getX(begin+i):begin+i);
}
function triangleGeometry(){
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute([0,0,30,1,0,30,0,0,31,80,0,30,81,0,30,80,0,31],3));
  g.setAttribute('normal',new THREE.Float32BufferAttribute(Array.from({length:6},()=>[0,1,0]).flat(),3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,0,1,.2,.2,.8,.2,.2,.8],2));
  g.setAttribute('color',new THREE.Float32BufferAttribute([.2,.3,.4,.2,.3,.4,.2,.3,.4,.7,.8,.9,.7,.8,.9,.7,.8,.9],3));
  g.setIndex([0,1,2,3,4,5]);g.addGroup(0,3,0);g.addGroup(3,3,1);return g;
}

test('instance trimming preserves the surviving local matrix and colour; overlapping floor stays',()=>{
  const root=new THREE.Group(),material=new THREE.MeshBasicMaterial();
  const instances=new THREE.InstancedMesh(new THREE.BoxGeometry(2,2,2),material,2);instances.name='instances';
  instances.setMatrixAt(0,new THREE.Matrix4().makeTranslation(80,0,30));
  instances.setMatrixAt(1,new THREE.Matrix4().makeTranslation(0,0,30));
  instances.setColorAt(0,new THREE.Color().setRGB(.8,.2,.1));instances.setColorAt(1,new THREE.Color().setRGB(.1,.6,.3));root.add(instances);
  const floor=new THREE.InstancedMesh(new THREE.BoxGeometry(200,.2,160),material,1);floor.name='floor';floor.setMatrixAt(0,new THREE.Matrix4().makeTranslation(0,-.1,-20));root.add(floor);
  trimCafeBackdrop(THREE,root,bounds);
  const kept=root.getObjectByName('instances');assert.equal(kept.count,1);
  kept.getMatrixAt(0,matrix);close(matrix.elements[12],0);close(matrix.elements[14],30);
  const color=new THREE.Color();kept.getColorAt(0,color);close(color.r,.1);close(color.g,.6);close(color.b,.3);
  assert.equal(root.getObjectByName('floor').count,1,'a large floor cannot be rejected by its centre');
});

test('merged triangles preserve UVs, normals, baked colours and material groups',()=>{
  const root=new THREE.Group(),mesh=new THREE.Mesh(triangleGeometry(),[new THREE.MeshBasicMaterial(),new THREE.MeshBasicMaterial()]);mesh.name='merged';root.add(mesh);
  trimCafeBackdrop(THREE,root,bounds);
  const g=root.getObjectByName('merged').geometry,indices=drawnIndices(g);assert.equal(indices.length,3);
  const expected=[[0,30,0,0],[1,30,1,0],[0,31,0,1]];
  indices.forEach((index,i)=>{close(g.attributes.position.getX(index),expected[i][0]);close(g.attributes.position.getZ(index),expected[i][1]);close(g.attributes.uv.getX(index),expected[i][2]);close(g.attributes.uv.getY(index),expected[i][3]);close(g.attributes.normal.getY(index),1);close(g.attributes.color.getX(index),.2);close(g.attributes.color.getY(index),.3);});
  const liveGroups=g.groups.filter(group=>group.count>0);assert.equal(liveGroups.length,1);assert.equal(liveGroups[0].materialIndex,0);assert.equal(liveGroups[0].count,3);
});

test('a triangle crossing the bounds stays whole rather than leaving a visible hole',()=>{
  const root=new THREE.Group(),g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([0,0,30,100,0,30,100,0,31],3));
  const mesh=new THREE.Mesh(g,new THREE.MeshBasicMaterial());mesh.name='crossing';root.add(mesh);
  trimCafeBackdrop(THREE,root,bounds);assert.equal(drawnIndices(root.getObjectByName('crossing').geometry).length,3);
});

test('ancestor transforms are used for culling without baking them twice',()=>{
  const outer=new THREE.Group(),root=new THREE.Group();outer.rotation.y=Math.PI/2;root.position.x=2;outer.add(root);
  const mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshBasicMaterial(),2);mesh.name='transformed';
  mesh.setMatrixAt(0,new THREE.Matrix4().makeTranslation(0,0,0));mesh.setMatrixAt(1,new THREE.Matrix4().makeTranslation(-30,0,0));root.add(mesh);outer.updateMatrixWorld(true);
  trimCafeBackdrop(THREE,root,bounds);const kept=root.getObjectByName('transformed');assert.equal(kept.count,1);kept.getMatrixAt(0,matrix);close(matrix.elements[12],-30);close(matrix.elements[14],0);close(root.position.x,2);
});

test('near actors stay intact, outside actors hide, and a separate hero root is untouched',()=>{
  const scene=new THREE.Scene(),root=new THREE.Group(),hero=new THREE.Group();hero.name='hero';hero.position.set(80,0,30);scene.add(root,hero);
  const near=new THREE.Group();near.name='near-actor';near.position.set(22,0,30);
  const body=new THREE.Mesh(new THREE.BoxGeometry(1,2,1),new THREE.MeshBasicMaterial());const arm=new THREE.Mesh(new THREE.BoxGeometry(1,.2,.2),new THREE.MeshBasicMaterial());arm.position.x=2.5;near.add(body,arm);root.add(near);
  const outside=new THREE.Group();outside.name='outside-actor';outside.position.set(80,0,30);outside.add(new THREE.Mesh(new THREE.BoxGeometry(1,2,1),new THREE.MeshBasicMaterial()));root.add(outside);
  const vertexCount=arm.geometry.attributes.position.count;
  trimCafeBackdrop(THREE,root,bounds);assert.equal(near.visible,true);assert.equal(arm.visible,true);assert.equal(arm.geometry.attributes.position.count,vertexCount);assert.equal(outside.visible,false);assert.equal(hero.visible,true);
});

test('wire line pairs are retained or removed together',()=>{
  const root=new THREE.Group(),g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([0,7,30,0,7,33,80,7,30,80,7,33],3));
  const wires=new THREE.LineSegments(g,new THREE.LineBasicMaterial());wires.name='wires';root.add(wires);
  trimCafeBackdrop(THREE,root,bounds);const kept=root.getObjectByName('wires').geometry,indices=drawnIndices(kept);assert.equal(indices.length,2);close(kept.attributes.position.getZ(indices[0]),30);close(kept.attributes.position.getZ(indices[1]),33);
});

test('light range overlap is preserved while unrelated distant lights are hidden',()=>{
  const root=new THREE.Group();
  const touching=new THREE.PointLight(0xffffff,1,10);touching.position.set(30,2,30);root.add(touching);
  const remote=new THREE.PointLight(0xffffff,1,5);remote.position.set(80,2,30);root.add(remote);
  const infinite=new THREE.PointLight(0xffffff,1,0);infinite.position.set(80,2,30);root.add(infinite);
  const directional=new THREE.DirectionalLight();directional.position.set(100,100,-100);root.add(directional);
  trimCafeBackdrop(THREE,root,bounds);assert.equal(touching.visible,true);assert.equal(remote.visible,false);assert.equal(infinite.visible,true);assert.equal(directional.visible,true);
});
