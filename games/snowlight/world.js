import { createDetailGeometry } from './detail-geometry.js';
/** A fictional snowbound port town, inspired by Sakata's Nakamachi and storehouses. */
export function createWorld(THREE, scene, { mobile = false, heroCafe = false, garden = false } = {}) {
  const colliders = [], batches = new Map(), signs = [], people = [], wires = [];
  const root = new THREE.Group(); root.name = 'Snowlight town'; scene.add(root);
  let seed = 61934;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const pi = Math.PI;
  const detail = createDetailGeometry(THREE), freeBatches = new Map();
  function detailed(geometry,material,x=0,y=0,z=0,ry=0){const m=new THREE.Matrix4().makeRotationY(ry);m.setPosition(x,y,z);geometry.applyMatrix4(m);if(!freeBatches.has(material))freeBatches.set(material,[]);freeBatches.get(material).push(geometry);}
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const sphereGeo = new THREE.SphereGeometry(1, 14, 10);
  const cylinderGeo = new THREE.CylinderGeometry(.75, 1, 1, 7);
  const roofGeo = new THREE.BufferGeometry();
  roofGeo.setAttribute('position', new THREE.Float32BufferAttribute([
    -.5,0,.5, .5,0,.5, 0,.5,.5, -.5,0,-.5, 0,.5,-.5, .5,0,-.5,
    -.5,0,-.5, -.5,0,.5, 0,.5,.5, -.5,0,-.5, 0,.5,.5, 0,.5,-.5,
    .5,0,.5, .5,0,-.5, 0,.5,-.5, .5,0,.5, 0,.5,-.5, 0,.5,.5,
    -.5,0,-.5, .5,0,-.5, .5,0,.5, -.5,0,-.5, .5,0,.5, -.5,0,.5
  ], 3)); roofGeo.computeVertexNormals();
  const dummy = new THREE.Object3D();
  function instance(geometry, material, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) {
    const key = geometry.uuid + material.uuid;
    if (!batches.has(key)) batches.set(key, { geometry, material, matrices: [] });
    dummy.position.set(x, y, z); dummy.rotation.set(rx, ry, rz); dummy.scale.set(sx, sy, sz); dummy.updateMatrix();
    batches.get(key).matrices.push(dummy.matrix.clone());
  }
  const box = (m,x,y,z,w,h,d,ry=0) => instance(boxGeo,m,x,y,z,w,h,d,0,ry);
  const ball = (m,x,y,z,w,h,d) => instance(sphereGeo,m,x,y,z,w,h,d);
  const cyl = (m,x,y,z,r,h,rx=0,ry=0,rz=0) => instance(cylinderGeo,m,x,y,z,r,h,r,rx,ry,rz);
  function beam(m,a,b,r) {
    const aa = new THREE.Vector3(...a), bb = new THREE.Vector3(...b), v = bb.clone().sub(aa);
    dummy.position.copy(aa.add(bb).multiplyScalar(.5)); dummy.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v.clone().normalize()); dummy.scale.set(r,v.length(),r); dummy.updateMatrix();
    const key = cylinderGeo.uuid + m.uuid;
    if (!batches.has(key)) batches.set(key,{geometry:cylinderGeo,material:m,matrices:[]});
    batches.get(key).matrices.push(dummy.matrix.clone());
  }
  function texture(type, scale = 1) {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const ctx = c.getContext('2d');
    const palette = { snow:[190,205,215], wall:[176,173,161], wood:[47,39,34], road:[66,78,87], plaster:[203,202,184] };
    const rgb = palette[type]; const data = ctx.createImageData(256,256);
    for (let i=0;i<data.data.length;i+=4) { const n=(rand()-.5)*(type==='wood'?35:18); data.data[i]=rgb[0]+n;data.data[i+1]=rgb[1]+n;data.data[i+2]=rgb[2]+n;data.data[i+3]=255; }
    ctx.putImageData(data,0,0);
    if(type==='wood') { for(let i=0;i<256;i+=16){ctx.fillStyle='rgba(0,0,0,.4)';ctx.fillRect(i,0,2,256);for(let j=0;j<30;j++){ctx.strokeStyle=`rgba(160,132,95,${rand()*.15})`;ctx.beginPath();ctx.moveTo(i+rand()*13,0);ctx.lineTo(i+rand()*13,256);ctx.stroke();}} }
    if(type==='wall'||type==='plaster'){ctx.strokeStyle='rgba(49,45,40,.12)';for(let i=0;i<256;i+=64){ctx.beginPath();ctx.moveTo(0,i);ctx.lineTo(256,i);ctx.stroke();}for(let i=0;i<20;i++){ctx.fillStyle='rgba(41,37,31,.025)';ctx.fillRect(rand()*256,rand()*256,rand()*8,rand()*90);}}
    if(type==='road'){for(let i=0;i<35;i++){ctx.fillStyle='rgba(190,206,215,.11)';ctx.beginPath();ctx.ellipse(rand()*256,rand()*256,rand()*20,rand()*6,rand()*pi,0,pi*2);ctx.fill();}}
    const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(scale,scale);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;
  }
  const mat=(color,roughness=1,extra={})=>new THREE.MeshStandardMaterial({color,roughness,...extra});
  const snow=mat(0xe3ebee,1,{map:texture('snow',2)}), snowDark=mat(0xb3c5d0), packed=mat(0xc6d4dc,1,{map:texture('snow',5)});
  const wood=mat(0xaaa49c,1,{map:texture('wood',2)}), woodLight=mat(0x82766a), plaster=mat(0xc8c6b6,1,{map:texture('plaster',2)}), wall=mat(0xa2a6a3,1,{map:texture('wall',2)});
  const roof=mat(0x333f49), metal=mat(0x343e45,.72), rust=mat(0x5b4842), black=mat(0x18242c), red=mat(0x8d3931);
  const road=mat(0x8495a0,.72,{map:texture('road',8)}), wet=mat(0x7d8d98,.68,{metalness:.01}), glass=mat(0x31434c,.24,{metalness:.3});
  if(garden)return {surfaces:{snow,snowDark,packed,wood,woodLight,plaster,wall,roof,metal,rust,black,red,road,wet,glass},colliders,spots:[]};
  const warm=new THREE.MeshStandardMaterial({color:0xeac98b,emissive:0xffba60,emissiveIntensity:.58,roughness:.5});
  const dimWarm=new THREE.MeshStandardMaterial({color:0x987f55,emissive:0xe9aa52,emissiveIntensity:.23,roughness:.7});
  // A window is a little room: soft curtains, dark depth, and uneven pools of lamplight.
  function interiorTexture(kind, variant) {
    const c=document.createElement('canvas');c.width=c.height=384;const q=c.getContext('2d');
    const bg=q.createLinearGradient(0,0,0,384);bg.addColorStop(0,kind==='upper'?'#806f58':'#685b48');bg.addColorStop(.32,'#b49c70');bg.addColorStop(1,'#71604b');q.fillStyle=bg;q.fillRect(0,0,384,384);
    const glow=q.createRadialGradient(170+variant*32,72,3,192,128,265);glow.addColorStop(0,'rgba(255,232,176,.72)');glow.addColorStop(.4,'rgba(238,204,139,.27)');glow.addColorStop(1,'rgba(80,67,49,.05)');q.fillStyle=glow;q.fillRect(0,0,384,384);
    if(kind==='upper') {
      // Translucent curtains close most of the upper rooms, with slightly different folds.
      q.fillStyle='rgba(227,211,172,.53)';q.fillRect(0,0,variant===1?146:114,384);q.fillRect(variant===1?242:276,0,142,384);
      for(let x=7;x<384;x+=18){if(x<130||x>254){q.fillStyle=`rgba(83,75,60,${.04+rand()*.08})`;q.fillRect(x,0,5+rand()*4,384);}}
      q.fillStyle='rgba(70,62,49,.55)';q.fillRect(0,342,384,42);q.fillRect(0,13,384,9);
      q.fillStyle='rgba(71,62,47,.46)';q.fillRect(186,0,7,384);q.fillRect(0,250,384,7);
      if(variant===2){q.fillStyle='rgba(53,57,44,.38)';for(let j=0;j<5;j++){q.beginPath();q.ellipse(208+j*9,317-j*9,13,38,-.5+j*.2,0,Math.PI*2);q.fill();}q.fillStyle='#70604b';q.fillRect(225,336,36,33);}
    } else {
      // Shelves sit behind the glazing, deliberately dimmer than the reflected sky.
      for(let row=0;row<2;row++){const y=186+row*94;q.fillStyle='rgba(71,55,39,.57)';q.fillRect(12,y+55,360,10);for(let j=0;j<9;j++){const x=24+j*39,hh=20+rand()*31;q.fillStyle=['#746650','#8c7955','#a2936d','#6c705a','#a58c65'][(j+variant)%5];if(variant===1){q.fillRect(x,y+52-hh,21,hh);q.fillStyle='rgba(212,193,141,.34)';q.fillRect(x+4,y+29-hh,13,23);}else{q.fillRect(x,y+52-hh,12+rand()*13,hh);q.fillStyle='rgba(54,48,37,.3)';q.fillRect(x+3,y+50-hh,2,hh-3);}}}
      q.fillStyle='rgba(41,43,38,.58)';q.fillRect(0,320,384,64);q.fillStyle='rgba(206,188,143,.45)';q.fillRect(0,319,384,9);
      q.fillStyle='rgba(230,214,177,.26)';q.fillRect(0,0,24,384);q.fillRect(356,0,28,384);
      if(variant===0){q.fillStyle='rgba(64,56,43,.58)';q.beginPath();q.moveTo(156,30);q.lineTo(128,78);q.lineTo(225,78);q.lineTo(199,30);q.fill();q.fillRect(175,0,3,36);q.fillStyle='rgba(255,230,173,.63)';q.fillRect(145,77,63,5);}
    }
    // A faint cold reflection keeps the warm room behind the surface of the glass.
    const ref=q.createLinearGradient(0,0,384,384);ref.addColorStop(0,'rgba(162,188,200,.13)');ref.addColorStop(.44,'rgba(162,188,200,0)');ref.addColorStop(.48,'rgba(173,194,200,.08)');ref.addColorStop(1,'rgba(173,194,200,0)');q.fillStyle=ref;q.fillRect(0,0,384,384);
    const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;
  }
  const upperWindows=[],shopWindows=[];
  for(let i=0;i<3;i++){for(const [kind,list] of [['upper',upperWindows],['shop',shopWindows]]){const t=interiorTexture(kind,i);list.push(new THREE.MeshStandardMaterial({color:0xe3d4b3,map:t,emissive:0xffd397,emissiveMap:t,emissiveIntensity:kind==='upper'?.36:.48,roughness:.4,metalness:.03}));}}
  dimWarm.map=upperWindows[1].map;dimWarm.emissiveMap=upperWindows[1].map;
  const shutterCanvas=document.createElement('canvas');shutterCanvas.width=64;shutterCanvas.height=256;const sh=shutterCanvas.getContext('2d');sh.fillStyle='#6d787c';sh.fillRect(0,0,64,256);for(let y=0;y<256;y+=9){sh.fillStyle='#4b5960';sh.fillRect(0,y,64,2);sh.fillStyle='#899498';sh.fillRect(0,y+2,64,1);}const shutterTexture=new THREE.CanvasTexture(shutterCanvas);shutterTexture.colorSpace=THREE.SRGBColorSpace;const shutter=mat(0xa0abb0,.82,{map:shutterTexture});

  const lampMaterial=new THREE.MeshBasicMaterial({color:0xffd69a});
  const trackMat=new THREE.MeshStandardMaterial({color:0x9eafb8,transparent:true,opacity:.3,roughness:1,depthWrite:false});
  const lightCanvas=document.createElement('canvas');lightCanvas.width=lightCanvas.height=128;const lc=lightCanvas.getContext('2d');const grad=lc.createRadialGradient(64,64,0,64,64,64);grad.addColorStop(0,'rgba(255,221,161,.7)');grad.addColorStop(.14,'rgba(255,207,121,.22)');grad.addColorStop(1,'rgba(255,188,86,0)');lc.fillStyle=grad;lc.fillRect(0,0,128,128);const glowTex=new THREE.CanvasTexture(lightCanvas);
  function glow(x,y,z,size=3,color=0xffcc8b) {const s=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,color,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));s.position.set(x,y,z);s.scale.setScalar(size);root.add(s);return s;}
  function pool(x,z,r=3,color=0xc69a57) {const g=new THREE.Mesh(new THREE.CircleGeometry(r,28),new THREE.MeshBasicMaterial({map:glowTex,color,transparent:true,opacity:.37,depthWrite:false,blending:THREE.AdditiveBlending}));g.rotation.x=-pi/2;g.position.set(x,.083,z);root.add(g);}
  function collide(x,z,hx,hz){colliders.push({x,z,hx,hz});}
  function label(text,x,y,z,width,height,rotation=0,options={}) {
    const c=document.createElement('canvas');c.width=1024;c.height=Math.round(1024*height/width);const ctx=c.getContext('2d');
    ctx.fillStyle=options.bg||'#e3d7b8';ctx.fillRect(0,0,c.width,c.height);ctx.strokeStyle=options.border||'#6b624e';ctx.lineWidth=12;ctx.strokeRect(6,6,c.width-12,c.height-12);ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=options.color||'#343b39';ctx.font=`${options.weight||500} ${Math.floor(Math.min(c.height*.66,c.width/(text.length+.9)))}px "Noto Serif CJK JP", "Yu Mincho", serif`;ctx.fillText(text,c.width/2,c.height*.53);
    const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const m=new THREE.MeshStandardMaterial({map:t,roughness:.85,emissive:options.lit?0xffc878:0x000000,emissiveMap:options.lit?t:null,emissiveIntensity:options.lit?.22:0,side:THREE.DoubleSide});
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(width,height),m);mesh.position.set(x,y,z);mesh.rotation.y=rotation;root.add(mesh);signs.push(mesh);return mesh;
  }
  // Continuous wind-sculpted banks blend into a gently disturbed snow surface.
  box(snow,-17,-.18,-19,180,.35,220);
  box(road,0,.016,7,8,.032,96);
  box(road,-21,.02,-32,47,.035,8);
  for(const side of [-1,1]) {
    box(packed,side*6.2,.035,9,3.5,.06,95);
    if(heroCafe&&side===-1){
      for(const [length,center] of [[50,-1],[9,49.5]]){
        detailed(detail.drift(.85,length,.32,side+4),snow,side*4.35,0,center);
        detailed(detail.drift(1.05,length,.41,side+9),snow,side*8.05,0,center);
      }
    }else{
      detailed(detail.drift(.85,80,.32,side+4),snow,side*4.35,0,14);
      detailed(detail.drift(1.05,80,.41,side+9),snow,side*8.05,0,14);
    }
    for(let z=-25;z<53;z+=.79){const x=side*6.1+Math.sin(z*.4)*.15;box(trackMat,x,.071,z,.16,.008,.28,.18*side);}
  }
  // Slush is ragged and broken up, rather than painted ruler-straight wheel tracks.
  for(let i=0;i<19;i++){
    const shape=new THREE.Shape(),w=.18+rand()*.55,d=.25+rand()*.73;
    for(let j=0;j<9;j++){const a=j/8*pi*2,r=.68+rand()*.32,px=Math.cos(a)*w*r,py=Math.sin(a)*d*r;if(j===0)shape.moveTo(px,py);else shape.lineTo(px,py);}shape.closePath();
    detailed(new THREE.ShapeGeometry(shape).rotateX(-pi/2),wet,(rand()-.5)*5.9,.043,-34+rand()*85);
  }
  box(packed,-41.5,.04,-59,8,.07,64);box(packed,-23,.041,-32,46,.07,4);
  detailed(detail.drift(1.35,55,.64,8),snow,-46.8,0,-61);
  detailed(detail.drift(1.8,51,.63,11),snow,-37.6,0,-62);
  detailed(detail.drift(1.1,45,.42,15),snow,-51.5,0,-62);
  for(let i=0;i<14;i++){const x=-18-rand()*31,z=-40-rand()*50;detailed(detail.drift(1.7+rand()*1.2,3+rand()*4,.35+rand()*.35,i),snow,x,0,z,rand()*pi);}
  const roomWall=mat(0x9a8b73),linen=mat(0xa69c85),bottleGreen=mat(0x36493b,.3),terracotta=mat(0x79604e),curtain=mat(0xb0a48b),paper=mat(0xc2b899);
  const clearGlass=new THREE.MeshPhysicalMaterial({color:0x9bafb7,roughness:.17,metalness:.06,transparent:true,opacity:.105,depthWrite:false,side:THREE.DoubleSide});
  const bronze=mat(0x61513d,.46,{metalness:.5});
  const shopNames=['喫茶 こはく','庄内の地酒','まちの本屋','中町食堂','御菓子 雪あかり','日用品 みなと','珈琲とパン','北町写真室','手打ちそば','暮らしの器','酒田青果','小さな花屋'];
  function shop(side,z,index) {
    const widths=[10.7,9.0,11.2,9.4,10.1,8.8,11.3,9.6,10.4,8.7,11.0,9.3];
    const heights=[6.35,7.65,8.7,5.45,6.7,5.25,8.3,6.1,5.7,7.8,6.3,5.6];
    const setback=[0,.30,-.13,.55,.15,.45,.40,-.1,.23,.5,.1,.3][index];
    const bx=side*(12.1+setback), bz=z, rotation=side===-1?pi/2:-pi/2, w=widths[index],d=7.8,h=heights[index],front=d/2;
    const C=Math.cos(rotation),S=Math.sin(rotation);
    const pos=(x,y,z)=>[bx+x*C+z*S,y,bz-x*S+z*C];
    const B=(m,x,y,z,ww,hh,dd)=>box(m,...pos(x,y,z),ww,hh,dd,rotation);
    const D=(g,m,x,y,z)=>detailed(g,m,...pos(x,y,z),rotation);
    const L=(text,x,y,z,ww,hh,opt)=>label(text,...pos(x,y,z),ww,hh,rotation,opt);
    const style=index%4,wallMat=style===0?plaster:style===1?wall:style===2?wood:plaster;
    // A solid rear volume with real recessed bays in front, not windows stuck on a cube.
    B(wallMat,0,h/2,-.68,w,h,d-1.36);
    B(black,0,.18,front-.45,w,.36,1.05);
    B(wallMat,-w/2+.21,1.65,front-.39,.42,3.3,.82);B(wallMat,w/2-.21,1.65,front-.39,.42,3.3,.82);
    B(wallMat,0,3.15,front-.42,w,.42,.84);
    if(style===2)for(let y=.4;y<2.9;y+=.18)B(wood,0,y,front-.69,w,.045,.1);
    const floorCount=h>8?2:1,upperHeight=(h-3.4)/floorCount;
    for(let floor=0;floor<floorCount;floor++) {
      const y0=3.45+floor*upperHeight,windowHeight=Math.min(1.65,upperHeight-.5),wy=y0+.35+windowHeight/2;
      B(wallMat,0,y0+.13,front-.34,w,.4,.7);B(wallMat,0,y0+upperHeight-.2,front-.34,w,.42,.7);
      const count=style===1?3:4,span=w/count,winWidth=span*.66;
      for(let i=0;i<count;i++){
        const wx=-w/2+span*(i+.5);
        B(wallMat,wx-span/2+.12,wy,front-.32,span-winWidth,windowHeight+.1,.72);
        B(black,wx,wy,front-.49,winWidth+.15,windowHeight+.13,.18);
        B(index%4===1?dimWarm:upperWindows[(index+i+floor)%3],wx,wy,front-.40,winWidth-.1,windowHeight-.08,.035);
        B(style===0?wood:metal,wx,wy-windowHeight/2-.04,front-.12,winWidth+.27,.1,.57);
        B(style===0?wood:metal,wx,wy+windowHeight/2+.01,front-.12,winWidth+.17,.075,.39);
        for(const e of [-1,1])B(style===0?wood:metal,wx+e*winWidth/2,wy,front-.1,.075,windowHeight+.13,.34);
        B(metal,wx,wy,front-.07,.044,windowHeight,.08);
        B(metal,wx,wy-.18,front-.045,winWidth,.035,.07);
        D(detail.snowCap(winWidth+.4,.48,0,index+i),snow,wx,wy+windowHeight/2+.07,front-.02);
      }
      if(style===1||style===3){B(metal,0,y0+.45,front+.21,w-.42,.035,.04);B(metal,0,y0+.1,front+.21,w-.42,.03,.04);for(let x=-w/2+.4;x<w/2-.3;x+=.36)B(metal,x,y0+.26,front+.21,.022,.38,.025);}
    }
    // Dark-timber fascia, copper gutter, downpipes and individual brackets under the eaves.
    B(wood,0,h-.07,front+.17,w+.68,.24,.45);
    for(let x=-w/2+.25;x<w/2;x+=.67)B(woodLight,x,h-.28,front+.11,.09,.35,.62);
    B(rust,0,h-.18,front+.49,w+.8,.11,.12);
    for(const x of [-w/2+.1,w/2-.1]){const pp=pos(x,h/2,front+.31);cyl(rust,...pp,.037,h);B(rust,x,.18,front+.4,.09,.25,.3);}
    const pitch=style===1?1.0:1.55;
    instance(roofGeo,roof,...pos(0,h-.02,0),w+1.0,pitch*2,d+1.15,0,rotation);
    D(detail.snowCap(w+1.13,d+1.22,pitch,index),snow,0,h+.02,0);
    D(detail.drift(.38,w+1.0,.2,index).rotateY(pi/2),snow,0,h-.04,front+.59); // soft roof-edge cornice
    // The central glazed shop has a physical floor, recessed side reveals and a shelf behind it.
    const opening=w-.9,roomBack=front-1.29;
    B(wood,0,.31,front-.5,opening,.13,1.8);B(roomWall,0,1.65,roomBack,opening,2.6,.06);B(roomWall,0,2.93,front-.55,opening,.08,1.5);
    B(linen,-opening/2+.04,1.64,front-.53,.08,2.6,1.46);B(linen,opening/2-.04,1.64,front-.53,.08,2.6,1.46);
    if(index===7){B(shutter,0,1.62,front-.08,opening,2.56,.07);B(metal,0,2.96,front-.01,opening+.1,.12,.15);B(black,0,.44,front+.01,opening,.06,.03);}
    else {
      const bays=4,bay=opening/bays;
      for(let i=0;i<bays;i++){
        const wx=-opening/2+bay*(i+.5);
        B(shopWindows[(index+i)%3],wx,1.73,roomBack+.075,bay-.12,2.1,.02);
        B(clearGlass,wx,1.67,front-.045,bay-.08,2.4,.016);
        B(style===1?metal:wood,wx-bay/2,1.65,front+.015,.085,2.66,.15);
        B(wood,wx,.49,front-.06,bay-.04,.22,.21);
        B(wood,wx,1.0,front+.035,bay-.09,.06,.08);
      }
      B(wood,0,2.95,front+.02,opening,.12,.18);B(wood,0,.34,front+.04,opening,.1,.24);
      // Small objects with actual depth make the display move relative to its background.
      for(const yy of [.95,1.77]){B(wood,1.8,yy,front-.71,w*.38,.075,.48);for(let j=0;j<6;j++){const xx=.5+j*(w*.055),hh=.16+rand()*.19;if(index%3===1){const qp=pos(xx,yy+hh/2+.045,front-.7);cyl(bottleGreen,...qp,.062,hh);const neck=pos(xx,yy+hh+.075,front-.7);cyl(bottleGreen,...neck,.027,.09);}else if(index%3===0){const qp=pos(xx,yy+.14,front-.66);cyl(paper,...qp,.078,.19);B(terracotta,xx,yy+.042,front-.66,.2,.025,.2);}else B(j%2?linen:terracotta,xx,yy+hh/2+.04,front-.7,.12,hh,.2);}}
      if(index===0||index===6){B(wood,-2,.75,front-.55,1.5,.09,.7);for(const xx of [-2.5,-1.5])B(metal,xx,.5,front-.6,.045,.6,.04);for(const xx of [-2.3,-1.7]){const qp=pos(xx,.86,front-.45);cyl(paper,...qp,.065,.14);}}
      // Frosted entry set back from its timber surround and metal kick plate.
      const doorX=-.5;B(wood,doorX,1.51,front+.07,1.2,2.8,.17);B(clearGlass,doorX,1.62,front+.18,.98,2.32,.015);B(glass,doorX,1.62,front-.12,.98,2.32,.025);B(metal,doorX,.38,front+.19,1,.22,.045);B(bronze,doorX+.36,1.3,front+.23,.035,.28,.035);
      // Pendant shades hang inside the room rather than shining on the exterior face.
      for(const xx of [-2.2,2.5]){const pp=pos(xx,2.62,front-.52);cyl(black,...pp,.2,.13);B(lampMaterial,xx,2.55,front-.52,.29,.025,.26);B(black,xx,2.8,front-.52,.012,.3,.012);}
    }
    // Awnings vary in depth and finish; continuous snow folds over their leading edge.
    const canopyDepth=index===0?1.53:index%3===0?1.18:.85,canopyY=index===3?2.78:3.08;
    B(index%3===0?red:wood,0,canopyY,front+canopyDepth*.42,w+.32,.12,canopyDepth);
    D(detail.snowCap(w+.46,canopyDepth+.12,.015,index+11),snow,0,canopyY+.02,front+canopyDepth*.42);
    for(let i=0;i<4;i++){const pp=pos(-w*.36+i*w*.24,canopyY-.15,front+canopyDepth-.12);instance(cylinderGeo,snowDark,...pp,.014,.12+rand()*.16,.014,pi);}
    const signY=style===1?3.63:3.5;
    if(index===0||index===6){L(shopNames[index],-w*.2,signY,front+.12,w*.48,.46,{lit:true,bg:'#35413d',color:'#e2d9bf',border:'#788176'});L(index===0?'COFFEE · 1978':'BAKERY & COFFEE',w*.23,signY,front+.12,w*.29,.21,{bg:'#b8b6a6',color:'#434e4b'});}
    else if(index===4){L('御菓子',-w*.28,signY,front+.12,1.4,.53,{bg:'#d3c5a6',color:'#4c483e'});L('雪あかり',w*.1,signY,front+.12,w*.46,.65,{bg:'#d3c5a6',color:'#4c483e'});}
    else L(shopNames[index],0,signY,front+.12,w*.7,.53,{lit:index%3===0,bg:index%2?'#ccc5b0':'#364844',color:index%2?'#41453e':'#ded8bf'});
    if(index===3||index===8){for(const lx of [-.98,-.5,-.02])B(index===3?red:plaster,lx,2.33,front+.3,.45,.67,.035);L(index===3?'食堂':'そば',-.5,2.36,front+.33,1.25,.25,{bg:index===3?'#793e34':'#ded7bb',color:index===3?'#eee1b9':'#414843'});}
    if(index===0||index===4||index===8){const lp=pos(-w*.34,2.24,front+1.06);cyl(index===4?warm:red,...lp,.2,.62);B(black,-w*.34,2.59,front+1.06,.29,.06,.29);L(index===0?'珈琲':index===4?'菓子':'そば',-w*.34,2.26,front+1.27,.28,.29,{bg:index===4?'#d5c7a3':'#8b4435',color:'#f1e1ba'});}
    // A projecting sign can be read while walking along the street.
    if(index===2||index===5||index===7){B(black,w*.39,3.96,front+.46,.06,.06,.9);const pp=pos(w*.39,3.62,front+.85);label(index===2?'本':index===5?'暮':'写真',...pp,.47,.83,rotation+pi/2,{bg:'#b9b9a6',color:'#3d4845'});}
    // Outside objects follow the individual shop rather than repeating a display crate.
    const acX=-w/2+.54;D(detail.beveledBox(.65,.74,.4,.035),metal,acX,.58,front+.32);for(let j=0;j<8;j++)B(black,acX,.34+j*.06,front+.54,.51,.018,.016);D(detail.snowCap(.77,.52,0,index),snow,acX,.99,front+.32);
    if(index===0||index===2||index===6){B(wood,w*.34,.56,front+.53,.49,1.08,.09);L(index===0?'本日の珈琲':index===2?'古本あります':'焼きたてパン',w*.34,.71,front+.59,.43,.32,{bg:'#263832',color:'#d8d1b6'});B(wood,w*.34,.18,front+.69,.49,.08,.45);}
    if(index===1||index===10)for(let j=0;j<3;j++){B(wood,w*.23+j*.52,.25,front+.35,.46,.44,.45);for(let k=0;k<3;k++){const pp=pos(w*.23+j*.52-.12+k*.1,.49,front+.34);ball(index===10?bottleGreen:terracotta,...pp,.075,.06,.08);}}
    if(index===11){for(let j=0;j<3;j++){const pp=pos(-w*.3+j*.6,.26,front+.28);cyl(terracotta,...pp,.19,.48);for(let k=0;k<4;k++){const q=pos(-w*.3+j*.6+(rand()-.5)*.3,.65+rand()*.23,front+.25+(rand()-.5)*.2);ball(bottleGreen,...q,.15,.24,.1);}}}
    const lampPos=pos(0,2.67,front+.7);glow(...lampPos,1.4);const pp=pos(0,0,front+.8);pool(pp[0],pp[2],2.4);
    if(index===0||index===6){const light=new THREE.PointLight(0xffc88c,9,7,2);light.position.set(...pos(-1.8,2.35,front-.35));root.add(light);}
    collide(bx,bz,d/2+.15,w/2+.1);
  }
  const zs=[35,22,9,-4,-17,48];
  for(let i=0;i<6;i++){
    if(heroCafe&&i===0){
      // The detailed Blender model occupies the same authored footprint.
      collide(-12.1,35,4.05,5.45);
      collide(-7.82,31.15,.16,.31); // café menu stand
      collide(-8.0,30.25,.22,.21);  // sheltered planter
    }else shop(-1,zs[i],i);
    shop(1,zs[i]+.7,i+6);
  }
  // A few soft silhouettes beyond the shop fronts prevent an empty horizon.
  for(let i=0;i<12;i++){const x=i%2?-23:23,z=-46+i*9+(i===1?-5:0);box(wall,x,3+rand()*1.5,z,7,6,8);instance(roofGeo,snow,x,6,z,8,2,9);collide(x,z,3.55,4.05);}
  function lamppost(x,z,index,short=false){const h=short?3.3:4.8;cyl(metal,x,h/2,z,.075,h);cyl(metal,x,.2,z,.15,.4);box(metal,x,h,z,.75,.09,.7);box(lampMaterial,x,h-.27,z,.35,.48,.35);box(metal,x,h-.52,z,.49,.07,.49);instance(roofGeo,snow,x,h+.04,z,.9,.45,.8);glow(x,h-.3,z,short?2.8:4);pool(x,z,4.5);if(index<2){const l=new THREE.PointLight(0xffd6a2,9,12,2);l.position.set(x,h-.3,z);root.add(l);}collide(x,z,.17,.17);}
  let li=0;for(let z=-25;z<52;z+=18){lamppost(-4.95,z,li++);lamppost(4.95,z+7,li++);}
  for(let z=-42;z>-91;z-=17)lamppost(-44.3,z,8,true);
  // Utility poles and slack overhead cables, drawn together as one line mesh.
  for(let z=-29;z<54;z+=27){cyl(woodLight,7.25,4.9,z,.12,9.8);box(metal,7.25,8.8,z,1.7,.1,.1);collide(7.25,z,.17,.17);for(const x of [6.7,7.25,7.8]){for(let i=0;i<12;i++){let u=i/12,v=(i+1)/12;wires.push(x,8.85-Math.sin(u*pi)*.72,z+u*27,x,8.85-Math.sin(v*pi)*.72,z+v*27);}}}
  const wireG=new THREE.BufferGeometry();wireG.setAttribute('position',new THREE.Float32BufferAttribute(wires,3));root.add(new THREE.LineSegments(wireG,new THREE.LineBasicMaterial({color:0x34434d,transparent:true,opacity:.7})));
  // Deeply recessed boarded warehouse fronts, exposed ties and a single drifted roof.
  function warehouse(z,index){
    const x=-29,w=13.3,d=15,h=5.8,rot=-pi/2;
    const p=(lx,y,lz)=>[x-lz,y,z+lx],B=(m,lx,y,lz,ww,hh,dd)=>box(m,...p(lx,y,lz),ww,hh,dd,rot),D=(g,m,lx,y,lz)=>detailed(g,m,...p(lx,y,lz),rot);
    B(plaster,0,h/2,-.22,w,h,d-.44);B(wood,0,1.23,0,w+.05,2.46,d+.06);
    instance(roofGeo,roof,x,h-.12,z,w+1.4,4.3,d+1.5,0,rot);
    D(detail.snowCap(w+1.55,d+1.65,2.15,index+41),snow,0,h-.02,0);
    D(detail.drift(.56,w+1.4,.25,index+41).rotateY(pi/2),snow,0,h-.02,d/2+.72);
    B(black,0,2.25,d/2+.01,4.7,4.65,.21);
    B(wood,-1.1,2.25,d/2+.14,2.12,4.45,.13);B(wood,1.1,2.25,d/2+.14,2.12,4.45,.13);
    for(let xx=-2.0;xx<2.12;xx+=.21)B(woodLight,xx,2.25,d/2+.22,.025,4.28,.045);
    for(const lx of [-1.65,1.65])for(const y of [1,3.5]){B(black,lx,y,d/2+.26,.72,.10,.07);B(metal,lx+Math.sign(lx)*.25,y,d/2+.31,.035,.16,.025);}
    B(woodLight,0,2.25,d/2+.29,.10,4.48,.08);B(black,0,.09,d/2+.38,4.7,.18,.7);
    for(const lx of [-5.5,-3.8,3.8,5.5]){B(wood,lx,2.78,d/2+.12,.22,5.5,.28);for(let yy=.3;yy<2.25;yy+=.23)B(woodLight,lx-.7,yy,d/2+.09,1.05,.025,.05);}
    B(wood,0,5.45,d/2+.16,w+.35,.23,.28);
    for(let xx=-6;xx<6.4;xx+=.8)B(wood,xx,5.67,d/2+.35,.12,.35,.75);
    for(const lx of [-4.55,4.55]){B(black,lx,3.82,d/2+.08,.83,1.1,.11);B(wood,lx,3.82,d/2+.18,.65,.94,.06);for(let k=0;k<3;k++)B(black,lx-.21+k*.21,3.82,d/2+.23,.045,.9,.035);}
    label(['雪の蔵','湊の倉庫','庄内米穀'][index],...p(0,4.98,d/2+.28),2.15,.6,rot,{bg:'#b7b09c',color:'#343b34'});
    collide(x,z,d/2+.2,w/2+.2);
  }
  for(let i=0;i<3;i++)warehouse(-46-i*17,i);
  // Dark river, low retaining wall and iron railing. The water is inaccessible.
  const water=new THREE.Mesh(new THREE.PlaneGeometry(17,145,1,24),mat(0x263b4a,.22,{metalness:.22}));water.rotation.x=-pi/2;water.position.set(-62,-.35,-44);root.add(water);collide(-61,-44,8,74);
  box(wall,-53.1,.23,-56,.6,.46,94);box(snow,-53.1,.51,-56,.78,.14,94);
  for(let z=-10;z>-104;z-=2.6){cyl(metal,-53.1,1.04,z,.035,1.04);}
  box(metal,-53.1,1.51,-56,.05,.05,94);box(snow,-53.1,1.56,-56,.09,.05,94);
  collide(-53.1,-56,.4,47);
  // Zelkova-like winter trees: varied tapering branches, snow caught in the forks.
  function tree(x,z,i){
    const h=5.4+rand()*1.9;cyl(wood,x,h/2,z,.20,h);collide(x,z,.30,.30);
    for(let b=0;b<7;b++){const a=b*2.4+i*.37,by=h*(.46+rand()*.36),len=1.9+rand()*1.7;const ex=x+Math.cos(a)*len,ez=z+Math.sin(a)*len,ey=by+2.2+rand()*1.5;beam(wood,[x,by,z],[ex,ey,ez],.095);
      for(let k=0;k<3;k++){const aa=a+(k-1)*.68,tx=ex+Math.cos(aa)*(1.2+rand()),tz=ez+Math.sin(aa)*(1.2+rand()),ty=ey+1.1+rand()*1.3;beam(wood,[ex,ey,ez],[tx,ty,tz],.035);for(let j=0;j<2;j++)beam(wood,[tx,ty,tz],[tx+Math.cos(aa+j*.7)*.65,ty+.5+rand()*.5,tz+Math.sin(aa+j*.7)*.65],.013);}
      beam(snow,[x+Math.cos(a)*.35,by+.14,z+Math.sin(a)*.35],[x+Math.cos(a)*1.15,by+.6,z+Math.sin(a)*1.15],.06);
    }
  }
  for(let i=0;i<7;i++)tree(-48.5,-27-i*11,i);
  for(let i=0;i<4;i++)tree(13+i%2*7,-31-Math.floor(i/2)*15,8+i);
  // Benches on the river walk, their seat edges emerging from the snow.
  for(const z of [-51,-76]){box(wood,-50,.48,z,1.1,.15,2.1);box(snow,-50,.59,z,1.15,.11,2.2);box(wood,-50.5,.94,z,.12,.75,2.1);box(snow,-50.5,1.35,z,.2,.12,2.2);for(const zz of [z-.8,z+.8])box(metal,-50,.25,zz,.7,.5,.1);collide(-50,z,.65,1.2);}
  // Small neighborhood shrine, deliberately quiet and unmarked by objectives.
  box(wood,16,1.4,-47,5,2.8,4);instance(roofGeo,snow,16,2.8,-47,6.5,2.2,5.8);box(black,16,1.4,-44.96,1.8,2.5,.08);box(warm,16,2,-44.89,.65,.7,.05);box(wood,16,.2,-43.6,4,.4,1.1);collide(16,-47,2.6,2.1);
  for(const x of [13.8,18.2]){cyl(red,x,1.8,-39,.14,3.6);ball(snow,x,3.6,-39,.2,.12,.2);collide(x,-39,.2,.2);}box(red,16,3.35,-39,5.7,.22,.3);box(red,16,2.88,-39,4.7,.16,.2);box(snow,16,3.53,-39,5.9,.16,.41);label('小さな社',16,2.74,-38.82,.65,.9,0,{bg:'#554a3e',color:'#decda7'});
  // Junction wayfinding and street furniture.
  cyl(wood,-7.35,1.15,52,.066,2.3);
  label('雪の庭 ↑',-7.35,1.95,51.94,1.72,.46,pi,{bg:'#36483f',color:'#fff6dc',lit:true});
  label('喫茶こはく ↑',-7.35,1.95,52.06,1.72,.46,0,{bg:'#36483f',color:'#fff6dc',lit:true});
  box(snow,-7.35,2.25,52,1.82,.14,.26);collide(-7.35,52,.13,.13);
  cyl(wood,-6.6,1.4,-30,.075,2.8);label('← 倉庫と川辺',-6.6,2.42,-29.86,2.55,.52,0,{bg:'#394b50',color:'#ebe5cf'});label('中町通り →',-6.6,1.83,-29.85,2.3,.46,0,{bg:'#d8d6c9',color:'#33464b'});box(snow,-6.6,2.73,-29.84,2.7,.12,.28);collide(-6.6,-30,.18,.18);
  label('中 町 通 り',0,5.3,-24.5,5.4,.8,0,{bg:'#c9d2cd',color:'#354b50'});for(const x of [-4,4])cyl(metal,x,2.8,-24.5,.07,5.6);beam(metal,[-4,5.75,-24.5],[4,5.75,-24.5],.06);
  // Telephone box and the blue vending machine at a sheltered corner.
  box(metal,7,1.05,-29,1,2.1,.75);box(glass,7,1.42,-28.59,.8,.95,.05);box(warm,7,1.52,-28.55,.65,.65,.02);label('あたたかい',7,.78,-28.54,.75,.23,0,{bg:'#b7c4c9',color:'#3d505a'});box(snow,7,2.16,-29,1.1,.15,.85);collide(7,-29,.57,.5);
  // Winter clothing is built from continuous tailored surfaces with articulated elbows and knees.
  const skin=mat(0x998174),coatBlue=mat(0x34444c),coatBrown=mat(0x5a5145),coatWine=mat(0x55454a),pants=mat(0x252d32),scarf=mat(0x8f8270),hat=mat(0x34393d);
  const coatGeometry=detail.rings([[.50,.225,.155],[.56,.25,.17],[.82,.22,.16],[1.03,.22,.17],[1.22,.25,.17],[1.35,.235,.14],[1.43,.13,.105]],22);
  const headGeometry=detail.rings([[1.48,.055,.06,.018],[1.53,.078,.078,.018],[1.59,.096,.089,.008],[1.66,.102,.092,0],[1.72,.091,.085,-.006],[1.76,.06,.06,-.01],[1.775,.01,.01,-.01]],20);
  const sleeveGeometry=detail.rings([[-.32,.065,.065],[-.27,.078,.075],[-.07,.083,.08],[0,.09,.09]],14);
  const trouserGeometry=detail.rings([[-.36,.067,.075],[-.3,.082,.083],[-.07,.09,.09],[0,.095,.1]],14);
  function dynamicMesh(geometry,material,parent,x,y,z,sx=1,sy=1,sz=1){const m=new THREE.Mesh(geometry,material);m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
  function collapseRigid(group,skip=new Set()) {
    const byMaterial=new Map(),remove=[];
    function visit(parent,matrix){for(const child of parent.children){if(skip.has(child))continue;child.updateMatrix();const next=new THREE.Matrix4().multiplyMatrices(matrix,child.matrix);if(child.isMesh){const geometry=child.geometry.clone().applyMatrix4(next);if(!byMaterial.has(child.material))byMaterial.set(child.material,[]);byMaterial.get(child.material).push(geometry);remove.push(child);}else if(child.isGroup)visit(child,next);}}
    visit(group,new THREE.Matrix4());for(const child of remove)child.removeFromParent();
    for(const [material,geometry]of byMaterial){const mesh=new THREE.Mesh(detail.merge(geometry),material);mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);}
  }
  function resident(x,z,heading,coat,index,shovel=false){
    const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=heading;root.add(g);
    dynamicMesh(coatGeometry,coat,g,0,0,0);dynamicMesh(headGeometry,skin,g,0,0,0);
    dynamicMesh(sphereGeo,skin,g,0,1.625,.097,.023,.025,.026);
    dynamicMesh(sphereGeo,hat,g,0,1.758,-.008,.108,.06,.101);
    dynamicMesh(cylinderGeo,hat,g,0,1.72,-.006,.112,.052,.112);
    dynamicMesh(cylinderGeo,scarf,g,0,1.46,.012,.133,.15,.13);
    dynamicMesh(boxGeo,scarf,g,.064,1.24,.174,.065,.31,.025);
    dynamicMesh(boxGeo,black,g,-.006,.98,.168,.009,.65,.013);
    for(let k=0;k<3;k++)dynamicMesh(sphereGeo,metal,g,.043,.8+k*.18,.172,.012,.012,.009);
    // Only small shadowed eyes show between hat and scarf; no exaggerated face features.
    for(const side of [-1,1]){dynamicMesh(sphereGeo,black,g,side*.04,1.661,.084,.012,.005,.005);dynamicMesh(sphereGeo,skin,g,side*.102,1.63,-.003,.019,.035,.018);}
    const legs=[],arms=[],knees=[];
    for(const side of [-1,1]){
      const l=new THREE.Group();l.position.set(side*.105,.69,0);g.add(l);dynamicMesh(trouserGeometry,pants,l,0,0,0);const knee=new THREE.Group();knee.position.set(0,-.31,0);l.add(knee);dynamicMesh(trouserGeometry,pants,knee,0,0,.004,.85,.92,.9);const shoe=dynamicMesh(detail.beveledBox(.145,.12,.29,.04),black,knee,0,-.31,.057);legs.push(l);knees.push(knee);
      const a=new THREE.Group();a.position.set(side*.238,1.31,0);a.rotation.z=side*.06;g.add(a);dynamicMesh(sleeveGeometry,coat,a,0,0,0);const elbow=new THREE.Group();elbow.position.set(0,-.27,0);elbow.rotation.x=-.22;a.add(elbow);dynamicMesh(sleeveGeometry,coat,elbow,0,0,0,.84,.92,.84);dynamicMesh(sphereGeo,hat,elbow,0,-.32,.015,.055,.085,.049);arms.push(a);
    }
    if(index===0){dynamicMesh(detail.beveledBox(.28,.30,.11,.025),woodLight,g,.31,.51,.09);}
    if(shovel){const sg=new THREE.Group();sg.position.set(.21,.44,.48);sg.rotation.x=-.65;dynamicMesh(cylinderGeo,woodLight,sg,0,.3,0,.02,1.27,.02);dynamicMesh(detail.beveledBox(.39,.34,.06,.03),metal,sg,0,-.42,.02);g.add(sg);arms[0].rotation.x=-.48;arms[1].rotation.x=-.53;}
    for(const arm of arms)collapseRigid(arm);for(const knee of knees)collapseRigid(knee);collapseRigid(g,new Set([...legs,...arms]));people.push({group:g,x,z,heading,legs,arms,knees,index,shovel});return g;
  }
  resident(5.9,17,pi,coatBlue,0);resident(-6.4,-7,0,coatBrown,1);resident(-7.6,heroCafe?17:25.6,pi/2,coatWine,2,true);resident(-43.5,-62,pi,coatBlue,3);
  // A compact local car has a bevelled pressed body, sloping glazing and rubber wheel sidewalls.
  const car=new THREE.Group();root.add(car);let carZ=31,carSpeed=1.45;const carCollider={x:1.6,z:carZ,hx:.95,hz:1.95};colliders.push(carCollider);car.position.set(1.6,0,carZ);car.rotation.y=pi;
  const carPaint=mat(0x617174,.3,{metalness:.54}),rubber=mat(0x141b20,.94),chrome=mat(0x717b7d,.23,{metalness:.85});
  dynamicMesh(detail.carBody(),carPaint,car,0,0,0);
  const frontGlass=dynamicMesh(detail.beveledBox(1.29,.57,.025,.012),glass,car,0,1.16,.72);frontGlass.rotation.x=.65;
  const rearGlass=dynamicMesh(detail.beveledBox(1.28,.43,.025,.012),glass,car,0,1.19,-1.02);rearGlass.rotation.x=-.68;
  for(const side of [-1,1]){
    // Side windows follow the roof's tapered outline, with physical door trim below.
    const sideShape=new THREE.Shape();sideShape.moveTo(-.93,1.02);sideShape.lineTo(.69,1.02);sideShape.lineTo(.43,1.34);sideShape.lineTo(-.72,1.35);sideShape.closePath();const sg=new THREE.ShapeGeometry(sideShape);sg.rotateY(-pi/2);dynamicMesh(sg,glass,car,side*.808,0,0);
    const sideWindow=car.children[car.children.length-1];if(side===-1)sideWindow.material=glass.clone(),sideWindow.material.side=THREE.DoubleSide;
    dynamicMesh(boxGeo,black,car,side*.818,1.19,-.13,.028,.36,.06);
    dynamicMesh(boxGeo,chrome,car,side*.821,.98,-.11,.022,.025,1.72);
    dynamicMesh(detail.beveledBox(.025,.045,.19,.012),chrome,car,side*.838,.89,-.42);
    dynamicMesh(detail.beveledBox(.19,.12,.18,.035),carPaint,car,side*.88,1.05,.54);
    for(const zz of [-1.12,1.12]){
      const wheel=new THREE.Group();wheel.position.set(side*.79,.34,zz);wheel.rotation.z=pi/2;car.add(wheel);dynamicMesh(new THREE.TorusGeometry(.225,.075,8,20),rubber,wheel,0,0,0);wheel.children[0].rotation.x=pi/2;const hub=dynamicMesh(new THREE.CylinderGeometry(.18,.18,.055,16),metal,wheel,0,0,0);for(let k=0;k<5;k++){const spoke=dynamicMesh(boxGeo,chrome,wheel,Math.sin(k*pi*.4)*.09,-side*.043,Math.cos(k*pi*.4)*.09,.045,.018,.12);spoke.rotation.y=k*pi*.4;}}
    dynamicMesh(detail.beveledBox(.44,.16,.06,.04),lampMaterial,car,side*.55,.76,1.82);dynamicMesh(detail.beveledBox(.34,.14,.05,.03),new THREE.MeshBasicMaterial({color:0x853b32}),car,side*.58,.76,-1.85);const glowSprite=glow(0,0,0,1.0);root.remove(glowSprite);car.add(glowSprite);glowSprite.position.set(side*.55,.76,1.87);
  }
  dynamicMesh(detail.snowCap(1.40,1.25,.03,61),snow,car,0,1.29,-.16);
  dynamicMesh(detail.beveledBox(1.3,.16,.09,.035),black,car,0,.53,1.84);dynamicMesh(boxGeo,chrome,car,0,.59,1.9,1.32,.025,.035);
  dynamicMesh(detail.beveledBox(.38,.16,.018,.008),paper,car,0,.53,1.905);dynamicMesh(detail.beveledBox(.35,.15,.02,.008),paper,car,0,.57,-1.9);
  // Wiper blades rest against the windscreen instead of a flat unbroken blue rectangle.
  for(const xx of [-.38,.29]){const wiper=dynamicMesh(boxGeo,black,car,xx,1.03,.9,.014,.014,.38);wiper.rotation.y=-.25;}
  const headPools=[];for(const xx of [-.6,.6]){const m=new THREE.Mesh(new THREE.PlaneGeometry(2.3,7),new THREE.MeshBasicMaterial({map:glowTex,color:0xfce8b7,transparent:true,opacity:.18,depthWrite:false,blending:THREE.AdditiveBlending}));m.rotation.x=-pi/2;m.position.set(xx,.085,5);car.add(m);headPools.push(m);}
  collapseRigid(car);
  // Draw static details in a small number of shared instanced batches.
  for(const [material,geometries] of freeBatches){const mesh=new THREE.Mesh(detail.merge(geometries),material);mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);}
  for(const {geometry,material,matrices} of batches.values()){const mesh=new THREE.InstancedMesh(geometry,material,matrices.length);matrices.forEach((m,i)=>mesh.setMatrixAt(i,m));mesh.castShadow=material!==lampMaterial;mesh.receiveShadow=true;mesh.computeBoundingSphere();root.add(mesh);}
  const spots=[
    {id:'nakamachi',title:'中町の雪あかり',label:'商店街',description:'軒先の明かりと、雪を払う人の気配。吹雪の中にも、いつもの暮らしが続いている。',x:-5.9,z:21,radius:3.4},
    {id:'coffee',title:'喫茶こはくの窓辺',label:'喫茶こはく',description:'曇った窓の向こうに、温かい灯り。ひと息ついて、雪の降る通りを眺めよう。',x:-6.7,z:35,radius:2.9},
    {id:'warehouse',title:'雪をかぶった蔵',label:'倉庫の小道',description:'重い雪を載せた屋根と、黒い板壁。並木の先へ続く道には、自分の足音だけが響く。',x:-41,z:-46,radius:4.4},
    {id:'river',title:'川辺の冬景色',label:'川辺のベンチ',description:'暗い水面がゆっくり揺れている。風の合間に、遠くの街の音がかすかに届く。',x:-49.7,z:-71,radius:4.3},
    {id:'shrine',title:'路地の小さな社',label:'小さな社',description:'鳥居にも、枝先にも、厚い雪。ここだけ少し、時間がゆっくり流れている。',x:16,z:-37,radius:4}
  ];
  function update(dt,time,player){
    for(const p of people){const phase=time*.7+p.index*2.5;const walk=p.shovel?0:Math.sin(time*3+p.index);p.group.position.x=p.x+(p.index===3?.45:0)*Math.sin(phase);p.group.position.z=p.z+(p.shovel?0:Math.sin(phase)*5);p.group.rotation.y=p.shovel?p.heading:(Math.cos(phase)<0?pi:0);p.legs.forEach((l,i)=>l.rotation.x=walk*.23*(i?1:-1));p.knees.forEach((k,i)=>k.rotation.x=Math.max(0,walk*(i?1:-1))*.22);p.group.position.y=p.shovel?0:Math.abs(Math.sin(time*3+p.index))*.012;if(!p.shovel)p.arms.forEach((a,i)=>a.rotation.x=walk*.21*(i?-1:1));else p.group.rotation.z=Math.sin(time*1.3)*.055;}
    // Brake smoothly for anyone in front of the bonnet; crossing the road never teleports the car.
    const inLane=player&&Math.abs(player.x-1.6)<1.65;
    const ahead=inLane?carZ-player.z:Infinity;
    const desired=ahead>0&&ahead<9?Math.max(0,Math.min(1.45,(ahead-3.4)*.45)):1.45;
    carSpeed+=(desired-carSpeed)*(1-Math.exp(-dt*3.5));
    let travel=carSpeed*dt;
    if(ahead>0&&ahead<9)travel=Math.min(travel,Math.max(0,ahead-3.1));
    carZ-=travel;
    // The far end is beyond the walking street. Respawn only when the arrival is out of sight.
    if(carZ < -58){
      if(!player||Math.hypot(player.x-1.6,player.z-53)>42){carZ=53;carSpeed=1.45;}
      else carZ=-65;
    }
    car.position.set(1.6,0,carZ);carCollider.z=carZ;

    water.material.color.setHSL(.57,.25,.13+Math.sin(time*.17)*.007);
  }
  return {surfaces:{snow,snowDark,packed,wood,woodLight,plaster,wall,roof,metal,rust,black,red,road,wet,glass},colliders,spots,getTraffic(playerX,playerZ){const dx=car.position.x-playerX,dz=car.position.z-playerZ;return {distance:Math.hypot(dx,dz),bearing:Math.atan2(dx,dz)};},spawn:{x:-5.8,z:34,yaw:0},update,groundAt(x,z){if((Math.abs(x)<4&&z>-36)||(z>-36&&z<-28&&x>-45&&x<4))return 'slush';if((Math.abs(x)>4&&Math.abs(x)<8&&z>-32)||(x>-46&&x<-38&&z<-28))return 'packed';return 'snow';},bounds:{minX:-52.5,maxX:23,minZ:-93,maxZ:54}};
}
