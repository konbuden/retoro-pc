import {gardenCat} from './garden-cat.js';
import {winterFoliage} from './winter-foliage.js';
import {sample} from './thaw.js';
// A standalone winter courtyard. All positions are in fictional local metres.
import {noise} from './thaw.js';
import {patch,snowMaterial} from './snow-route.js';
const {sin,cos,abs,exp,PI,max,min,hypot}=Math;
const bell=(x,r)=>exp(-((x/r)**2));
const shrubs=[[3.05,4.55,1.76,2.32],[5.47,5.14,1.55,2.5],[7.2,6,1.36,2.5],[-3.48,1.72,1.03,2.48]];
function ground(x,z){
  const n=noise(x*1.8,z*1.8),fine=noise(x*8,z*8);
  const dx=x-.43*sin(z*.82)-.17;
  const track=abs(x+2.25-z*.31+.42*sin(z*.6))-.77;
  const tyre=bell(track,.145);
  const prints=bell(dx-.117*sin(z*5.5),.094)*Math.pow(abs(sin(z*5.5)),3);
  const packed=min(1,.37*bell(dx,.52)+tyre*.57+prints*.5);
  let h=.264+.018*n+.006*fine-.071*tyre-.075*bell(dx,.53)-.054*prints+.018*bell(abs(track)-.19,.065);
  let shade=1-.18*tyre-.25*prints-.25*bell(z,.88);
  for(const [a,b,r] of shrubs){
    const d=hypot(x-a,z-b)/r;
    h+=.14*bell(d,.98);shade-=.45*bell(d,1.12);
  }
  if(z>11){
    const road=sample(-4-x,56);
    const t=min(1,(z-11)/4),fade=t*t*(3-2*t);
    h+=(road.h-h)*fade;
    return {h,packed:packed+(road.packed-packed)*fade,shade:1};
  }
  return {h,packed,shade:max(.38,shade)};
}
export function gardenScene(T,scene,world){
  const s=world.surfaces;
  world.bounds={minX:-6.4,maxX:7.4,minZ:.46,maxZ:13.6};
  world.spots=[{id:'gate',x:.35,z:1.5,radius:2,title:'雪の玄関先',label:'玄関',description:'振り返ると、庭を横切る足跡が見えます。'}];
  const stop=(x,z,hx,hz)=>world.colliders.push({x,z,hx,hz});
  stop(-5.92,2.2,1.08,2.56);
  let seed=613;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const batch=new Map(),dummy=new T.Object3D();
  const box=new T.BoxGeometry(),ball=new T.IcosahedronGeometry(1,0),twig=new T.CylinderGeometry(.65,1,1,7);
  function put(g,m,x,y,z,w,h,d,rx=0,ry=0,rz=0){
    dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz);dummy.scale.set(w,h,d);dummy.updateMatrix();
    const key=g.id+':'+m.id;
    if(!batch.has(key))batch.set(key,{g,m,matrices:[]});
    batch.get(key).matrices.push(dummy.matrix.clone());
  }
  const block=(...a)=>put(box,...a),blob=(...a)=>put(ball,...a);
  const mat=color=>new T.MeshStandardMaterial({color,roughness:.91});
  const dark=mat(0x302322),bark=mat(0x483632),trim=mat(0xc4bdb0);
  const pane=new T.MeshStandardMaterial({color:0x34404a,roughness:.29,envMapIntensity:.34});
  const tile=new T.MeshStandardMaterial({color:0x1758ae,roughness:.46,emissive:0x092955,emissiveIntensity:.42});
  const brick=mat(0x643f32);
  // Plinth, overlapping siding and recessed screens.
  block(s.plaster,0,1.68,-3.12,10.6,3.36,6);
  block(s.plaster,0,4.26,-3.8,9.7,2.1,4.1);
  block(dark,0,.48,-.08,10.65,.66,.15);
  for(let j=0;j<6;j++)for(let i=0;i<34;i++)
    block(rand()<.6?brick:bark,-5.16+.31*i+.15*(j%2),.265+j*.092,.01,.3,.083,.048);
  for(let i=0;i<12;i++)block(trim,-4.94+i*.9,1.93,-.108,.023,2.34,.04);
  for(let i=0;i<5;i++)block(trim,0,.86+i*.45,-.104,10.53,.023,.035);
  for(const x of [-5.27,-3.91,-1.23,-.73,1.47,4.52,5.24])block(dark,x,1.76,.038,.105,2.97,.18);
  for(const x of [-2.57,3]){
    block(dark,x,1.64,.058,2.49,2.18,.16);
    for(let i=-1;i<=1;i++){
      block(pane,x+.786*i,1.64,.147,.746,1.93,.04);
      for(let k=0;k<8;k++)block(s.metal,x+.786*i-.35+k*.097,1.65,.171,.012,1.87,.01);
    }
    for(const y of [.58,2.7,2.87])block(bark,x,y,.16,2.66,.093,.27);
  }
  block(s.black,.37,1.55,.055,2.02,2.54,.14);
  for(let i=0;i<30;i++)block(i%3?dark:bark,-.57+.065*i,1.54,.153,.035,2.26,.057);
  for(const y of [.47,1.06,2.47,2.74])block(bark,.37,y,.19,2.1,.081,.084);
  block(s.metal,.52,1.31,.228,.048,.4,.06);
  block(s.wall,.37,.16,.51,2.36,.32,1.11);
  block(tile,.37,2.86,.48,2.84,.13,1.28);
  block(s.snow,.37,2.95,.49,2.88,.082,1.31);
  for(const y of [3,3.19,3.35])block(dark,0,y,.18,10.96,.117,.48);
  for(let i=-22;i<=22;i++)block(bark,.24*i,3.29,.57,.1,.115,1.42,.23);
  // Snow-capped tiled eaves and a projecting triangular entrance gable.
  function eave(y,z,w,depth){
    for(const [m,dy,t] of [[tile,0,.14],[s.snow,.167,.225]])block(m,0,y+dy,z,w,t,depth,.245);
    for(let i=-w/2;i<w/2;i+=.205){
      put(twig,tile,i,y-depth*.12,z+depth*.48,.098,.34,.098,PI/2+.245);
      blob(s.snow,i,y-depth*.12+.167,z+depth*.47,.203,.139+rand()*.04,.195);
    }
  }
  eave(3.73,-.55,11.88,4.05);eave(5.78,-3.3,11.29,5.24);
  const face=new T.Shape();face.moveTo(-4.46,3.58);face.lineTo(-.55,5.51);face.lineTo(3.36,3.58);
  const gable=new T.Mesh(new T.ExtrudeGeometry(face,{depth:2.55,bevelEnabled:false}),s.plaster);gable.position.z=-1.73;scene.add(gable);
  block(dark,-.55,3.81,.87,6.88,.115,.13);
  for(const side of [-1,1]){
    for(const [m,dy,w] of [[dark,0,.22],[trim,-.142,.05],[tile,.152,.11],[s.snow,.299,.21]])
      block(m,-.55+side*1.99,4.56+dy,-.34,4.61,w,3.2,0,0,-side*.457);
    block(dark,-.55+.109*side,4.76,.864,.16,.16,.085,0,0,PI/4);
  }
  for(const x of [-1.11,1.89]){
    put(twig,brick,x,.406,.6,.168,.34,.168,PI);
    blob(s.snow,x,.59,.6,.23,.079,.23);
  }
  // Ribbed, snow-covered hoop shed on the left.
  for(let i=0;i<18;i++){
    const a=(i+.5)*PI/18;
    block(i>2&&i<15?s.snow:s.wall,-6.93+1.98*cos(a),.2+2.63*sin(a),1.51,.48,.115,6.03,0,0,a+PI/2);
    for(let k=0;k<5;k++)block(s.metal,-6.93+1.91*cos(a),.2+2.57*sin(a),4.49-k*1.43,.49,.049,.047,0,0,a+PI/2);
  }
  block(dark,-6.88,1.18,-.97,3.55,2.37,.13);
  const crown=winterFoliage(T,scene);
  for(const [x,z,r,h] of shrubs){
    stop(x,z,r*.77,r*.77);
    put(twig,bark,x,h*.4,z,.125,h*.8,.128);
    if(x<0){
      for(let i=0;i<3;i++)crown(x+.12*sin(i*4),.74+i*.72,z,r-i*.18,.54,r-i*.19);
    }else crown(x,h*.55,z,r,h*.49,r*.93);
  }
  function fir(x,z,h){
    put(twig,bark,x,h*.46,z,.21,h*.92,.21);
    for(let i=0;i<7;i++){
      const t=i/7,r=h*(.22-.19*t)*(.83+rand()*.31);
      crown(x+.22*rand(),h*(.28+.75*t),z,r,h*.108,r*(.75+.4*rand()),true);
    }
  }
  for(let i=0;i<24;i++){
    const a=i*2.4,r=14+rand()*3,x=r*cos(a),z=6+r*sin(a);
    if(z<11||abs(x)>11)fir(x,z,5+rand()*7);
  }
  fir(7.6,2,8.4);fir(-9,6,7);
  // A deciduous crown above the hedge.
  function branch(x,y,z,angle,len,level){
    const dz=rand()*.7-.35;
    put(twig,bark,x-.5*len*sin(angle),y+.5*len*cos(angle),z,.018*level,len,.018*level,0,0,angle);
    if(level>1)for(const side of [-1,1])branch(x-len*sin(angle),y+len*cos(angle),z+dz*.08,angle+side*(.17+rand()*.55),len*(.6+rand()*.22),level-1);
  }
  branch(4.6,0,2,.04,2.16,7);branch(5.4,0,1,-.19,2.3,6);
  stop(4.6,2,.16,.16);stop(5.4,1,.16,.16);
  for(const {g,m,matrices} of batch.values()){
    const mesh=new T.InstancedMesh(g,m,matrices.length);
    matrices.forEach((v,i)=>mesh.setMatrixAt(i,v));mesh.receiveShadow=true;mesh.castShadow=true;scene.add(mesh);
  }
  const snow=snowMaterial(s);
  patch(T,scene,snow,-8,9,0,15,.072,ground);
  return {heightAt:(x,z)=>z<1.06&&abs(x-.37)<1.18?.32:ground(x,z).h,
    surfaceAt:(x,z)=>ground(x,z).packed>.39?'packed':'snow',update(){},setQuality(){}};
}

// Local +Z points back toward the shopping street. The yard is a single
// rotated group, with identical transforms for contact, map and collision.
export function connectGarden(T,scene,world,surface){
  const yard=new T.Group(),local={surfaces:world.surfaces,colliders:[]};
  yard.position.set(-4,0,71);yard.rotation.y=Math.PI;scene.add(yard);
  const garden=gardenScene(T,yard,local);
  const walkCat=gardenCat(T,yard,garden.heightAt);
  const transform=o=>({...o,x:-4-o.x,z:71-o.z});
  world.spots.push(...local.spots.map(transform));
  world.colliders.push(...local.colliders.map(transform),
    {x:-32,z:63.5,hx:20.6,hz:7.5},{x:3.2,z:63.5,hx:.8,hz:7.5});
  world.bounds.maxZ=70.54;
  for(const key of ['heightAt','surfaceAt']){
    const previous=surface[key];
    surface[key]=(x,z)=>z>56?garden[key](-4-x,71-z):previous(x,z);
  }
  const previous=surface.update;
  surface.update=(dt,time,camera)=>{
    previous(dt,time,camera);
    yard.visible=camera.position.z>12;
    if(yard.visible)walkCat(dt,time);
  };
}
