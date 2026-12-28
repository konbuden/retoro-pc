import assert from 'node:assert/strict';
import * as T from '../games/snowlight/vendor/three.module.js';
import {walkResident} from '../games/snowlight/pedestrians.js';
import {sample} from '../games/snowlight/thaw.js';

const p={index:0,x:-6.1,z:19,group:new T.Group(),legs:[],knees:[],ankles:[],arms:[]};
for(const side of [-1,1]){
  const leg=new T.Group(),knee=new T.Group(),ankle=new T.Group();
  leg.position.set(.105*side,.69,0);knee.position.y=ankle.position.y=-.31;
  p.group.add(leg);leg.add(knee);knee.add(ankle);
  p.legs.push(leg);p.knees.push(knee);p.ankles.push(ankle);p.arms.push(new T.Group());
}
const level=(x,z)=>sample(x,z).h;
let slip=0,clearance=0,angle=0;
const start=[null,null];
for(let tick=0;tick<300;tick++){
  const t=tick/60;
  walkResident(p,t,level);
  for(let i=0;i<2;i++){
    const foot=p.ankles[i].getWorldPosition(new T.Vector3());
    const u=(5+t*.84/.92+i*.5)%1;
    if(u<.5){
      start[i]??=foot;
      slip=Math.max(slip,foot.distanceTo(start[i]));
    }else start[i]=null;
    clearance=Math.max(clearance,foot.y-.06-level(foot.x,foot.z));
    angle=Math.max(angle,p.arms[i].rotation.x);
  }
}
console.log({slip,clearance,angle});
assert.ok(slip<.005&&clearance>.09&&angle>.35);
