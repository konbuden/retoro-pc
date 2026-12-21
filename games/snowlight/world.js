/** A fictional snowbound port town, inspired by Sakata's Nakamachi and storehouses. */
export function createWorld(THREE, scene, { mobile = false } = {}) {
  const colliders = [], batches = new Map(), signs = [], people = [], wires = [];
  const root = new THREE.Group(); root.name = 'Snowlight town'; scene.add(root);
  let seed = 61934;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const pi = Math.PI;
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
  // Uneven banks sit above a continuous ground sheet, keeping the walking surface smooth.
  box(snow,-17,-.18,-19,180,.35,220);
  box(road,0,.016,7,8,.032,96);
  box(road,-21,.02,-32,47,.035,8);
  for(const side of [-1,1]) {
    box(packed,side*6.2,.035,9,3.5,.06,95);
    for(let z=-33;z<55;z+=4.6) {ball(snow,side*(4.35+rand()*.2),.15,z,.48+rand()*.14,.21+rand()*.1,1.8+rand()*.7);}
    for(let z=-25;z<53;z+=.78){const x=side*6.1+Math.sin(z*.4)*.15;box(trackMat,x,.071,z,.16,.008,.28,.18*side);}
  }
  for(const x of [-2,-.75,.75,2]) for(let z=-39;z<54;z+=5.8) box(wet,x+(rand()-.5)*.1,.04,z,.34+rand()*.2,.012,5.82);
  box(packed,-41.5,.04,-59,8,.07,64);box(packed,-23,.041,-32,46,.07,4);
  // Outlying snow drifts soften the hard border between street and building line.
  for(let i=0;i<70;i++){const x=i<36?(i%2?1:-1)*(8+rand()*.8):-19-rand()*35;const z=i<36?-30+rand()*84:-36-rand()*57;ball(snow,x,.18,z,.7+rand()*.7,.2+rand()*.35,1+rand()*1.5);}
  const shopNames=['喫茶 こはく','庄内の地酒','まちの本屋','中町食堂','御菓子 雪あかり','日用品 みなと','珈琲とパン','北町写真室','手打ちそば','暮らしの器','酒田青果','小さな花屋'];
  function shop(side,z,index) {
    const bx=side*(12.1+(index%3)*.12), bz=z, rotation=side===-1?pi/2:-pi/2, w=10.4,d=7.8,h=index%3===0?7.2:6.1;
    const C=Math.cos(rotation),S=Math.sin(rotation);
    const pos=(x,y,z)=>[bx+x*C+z*S,y,bz-x*S+z*C];
    const B=(m,x,y,z,ww,hh,dd)=>box(m,...pos(x,y,z),ww,hh,dd,rotation);
    const L=(text,x,y,z,ww,hh,opt)=>label(text,...pos(x,y,z),ww,hh,rotation,opt);
    B(index%3===0?wood:wall,0,h/2,0,w,h,d);
    B(wood,0,1.36,d/2+.025,w,.9,.08);
    B(black,0,.22,d/2+.12,w,.45,.23);
    instance(roofGeo,roof,...pos(0,h-.02,0),w+1.1,2.3,d+1,0,rotation);
    instance(roofGeo,snow,...pos(0,h+.13,0),w+1.2,2.3,d+1.15,0,rotation);
    B(snow,0,h+.08,d/2+.36,w+1.25,.22,.48);
    for(let i=0;i<5;i++) {const wx=-4.0+i*2;B(index%4===1?dimWarm:upperWindows[(index+i)%3],wx,4.55,d/2+.055,1.5,1.45,.06);B(wood,wx,3.77,d/2+.1,1.65,.13,.12);B(wood,wx,5.32,d/2+.1,1.65,.12,.12);B(wood,wx,4.55,d/2+.14,.07,1.6,.08);}
    // Ground-floor shop glass, timber mullions and recessed entry.
    B(wood,0,1.55,d/2+.11,w-.25,2.7,.19);
    for(let i=0;i<4;i++){const wx=-3.75+i*2.48;B(index===7?shutter:index===1?glass:shopWindows[(index+i)%3],wx,1.65,d/2+.23,2.23,2.1,.06);B(wood,wx,1.67,d/2+.28,.055,2.2,.05);B(wood,wx,1.1,d/2+.3,2.25,.055,.05);}
    B(wood,-.42,1.3,d/2+.32,1.27,2.5,.15);B(glass,-.42,1.45,d/2+.42,1.04,2.03,.05);B(metal,.01,1.24,d/2+.48,.045,.21,.045);
    B(index%2?woodLight:red,0,2.98,d/2+.68,w+1.1,.16,1.65);
    B(snow,0,3.10,d/2+.69,w+1.2,.16,1.72);
    // A heavy line of snow on the awning, individual icicles under it.
    for(let i=0;i<7;i++){const p=pos(-4.5+i*1.5,2.82,d/2+1.42);instance(cylinderGeo,snowDark,...p,.025,.16+rand()*.24,.025,pi);}
    L(shopNames[index],0,3.48,d/2+.12,w*.78,.63,{lit:true,bg:index%2?'#d4c9a8':'#374a49',color:index%2?'#3f433b':'#f0e2bd'});
    L(index%2?'庄 内 の 暮 ら し':'営業中',3.5,1.8,d/2+.32,1,.7,{bg:'#eee4c8',color:'#674936'});
    if(index===3||index===8){for(const lx of [-.9,-.42,.06])B(index===3?red:plaster,lx,2.33,d/2+.61,.45,.75,.035);L(index===3?'食堂':'そば',-.42,2.37,d/2+.65,1.25,.3,{bg:index===3?'#793e34':'#ded7bb',color:index===3?'#eee1b9':'#414843'});}
    if(index===0||index===4||index===8){const lp=pos(-3.3,2.22,d/2+1.33);cyl(index===4?warm:red,...lp,.23,.68);const cap=pos(-3.3,2.59,d/2+1.33);box(black,...cap,.34,.06,.34,rotation);L(index===0?'珈琲':index===4?'菓子':'そば',-3.3,2.24,d/2+1.57,.34,.33,{bg:index===4?'#d5c7a3':'#8b4435',color:'#f1e1ba'});}

    B(metal,-4.5,.62,d/2+.54,.65,1.1,.62);B(snow,-4.5,1.22,d/2+.55,.72,.14,.69);
    for(let j=0;j<6;j++)B(black,-4.5,.42+j*.08,d/2+.87,.48,.025,.025);
    const lampPos=pos(0,2.73,d/2+1.05);glow(...lampPos,2.2);const p=pos(0,0,d/2+1.8);pool(p[0],p[2],3.2);
    if(index===0||index===6){const light=new THREE.PointLight(0xffc174,6,9,2);light.position.set(...pos(0,2.2,d/2+1.6));root.add(light);}
    collide(bx,bz,d/2+.15,w/2+.1);
    // A little display outside each shop adds human scale.
    const pp=pos(3.5,.45,d/2+.78);box(wood,...pp,.7,.9,.45,rotation);const sp=pos(3.5,.95,d/2+.78);ball(snow,...sp,.43,.11,.3);
  }
  const zs=[35,22,9,-4,-17,48];
  for(let i=0;i<6;i++){shop(-1,zs[i],i);shop(1,zs[i]+.7,i+6);}
  // A few soft silhouettes beyond the shop fronts prevent an empty horizon.
  for(let i=0;i<12;i++){const x=i%2?-23:23,z=-46+i*9+(i===1?-5:0);box(wall,x,3+rand()*1.5,z,7,6,8);instance(roofGeo,snow,x,6,z,8,2,9);collide(x,z,3.55,4.05);}
  function lamppost(x,z,index,short=false){const h=short?3.3:4.8;cyl(metal,x,h/2,z,.075,h);cyl(metal,x,.2,z,.15,.4);box(metal,x,h,z,.75,.09,.7);box(lampMaterial,x,h-.27,z,.35,.48,.35);box(metal,x,h-.52,z,.49,.07,.49);instance(roofGeo,snow,x,h+.04,z,.9,.45,.8);glow(x,h-.3,z,short?2.8:4);pool(x,z,4.5);if(index<2){const l=new THREE.PointLight(0xffd6a2,9,12,2);l.position.set(x,h-.3,z);root.add(l);}collide(x,z,.17,.17);}
  let li=0;for(let z=-25;z<52;z+=18){lamppost(-4.95,z,li++);lamppost(4.95,z+7,li++);}
  for(let z=-42;z>-91;z-=17)lamppost(-44.3,z,8,true);
  // Utility poles and slack overhead cables, drawn together as one line mesh.
  for(let z=-29;z<54;z+=27){cyl(woodLight,7.25,4.9,z,.12,9.8);box(metal,7.25,8.8,z,1.7,.1,.1);collide(7.25,z,.17,.17);for(const x of [6.7,7.25,7.8]){for(let i=0;i<12;i++){let u=i/12,v=(i+1)/12;wires.push(x,8.85-Math.sin(u*pi)*.72,z+u*27,x,8.85-Math.sin(v*pi)*.72,z+v*27);}}}
  const wireG=new THREE.BufferGeometry();wireG.setAttribute('position',new THREE.Float32BufferAttribute(wires,3));root.add(new THREE.LineSegments(wireG,new THREE.LineBasicMaterial({color:0x34434d,transparent:true,opacity:.7})));
  // Warehouse precinct: heavy timber doors, white walls and continuous snow roofs.
  function warehouse(z,index){const x=-29,w=13.3,d=15,h=5.8,rot=-pi/2,C=0,S=-1;const p=(lx,y,lz)=>[x+lz*S,y,z-lx*S];const B=(m,lx,y,lz,ww,hh,dd)=>box(m,...p(lx,y,lz),ww,hh,dd,rot);
    B(plaster,0,h/2,0,w,h,d);B(wood,0,1.3,0,w+.05,2.6,d+.06);
    instance(roofGeo,black,x,h-.12,z,w+1.4,4.3,d+1.5,0,rot);instance(roofGeo,snow,x,h+.1,z,w+1.5,4.3,d+1.6,0,rot);
    B(wood,0,2.25,d/2+.07,4.3,4.5,.19);B(woodLight,0,2.25,d/2+.19,.16,4.5,.14);
    for(const lx of [-1.65,1.65])for(const y of [1,3.5])B(black,lx,y,d/2+.22,.65,.1,.09);
    for(const lx of [-5,-3.4,3.4,5])B(wood,lx,2.7,d/2+.12,.17,5.4,.2);
    B(wood,0,5.45,d/2+.13,w+.35,.19,.18);
    label(['雪の蔵','湊の倉庫','庄内米穀'][index],...p(0,4.9,d/2+.24),2.4,.65,rot,{bg:'#d8cfb9',color:'#343a37'});
    for(let i=0;i<14;i++){const q=p(-6.3+i*.97,5.85,d/2+.65);ball(snow,...q,.65,.18,.6);}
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
  function tree(x,z,i){const h=5+rand()*1.5;cyl(wood,x,h/2,z,.25,h);collide(x,z,.34,.34);for(let b=0;b<6;b++){const a=b*pi/3+i*.3,by=h*(.57+rand()*.25),len=2+rand()*1.5;const ex=x+Math.cos(a)*len,ez=z+Math.sin(a)*len,ey=by+2+rand();beam(wood,[x,by,z],[ex,ey,ez],.12);for(let k=0;k<3;k++){const aa=a+(k-1)*.6;beam(wood,[ex,ey,ez],[ex+Math.cos(aa)*1.3,ey+1.7+rand(),ez+Math.sin(aa)*1.3],.045);}ball(snow,x+Math.cos(a)*.6,by+.25,z+Math.sin(a)*.6,.6,.13,.3);}}
  for(let i=0;i<7;i++)tree(-48.5,-27-i*11,i);
  for(let i=0;i<4;i++)tree(13+i%2*7,-31-Math.floor(i/2)*15,8+i);
  // Benches on the river walk, their seat edges emerging from the snow.
  for(const z of [-51,-76]){box(wood,-50,.48,z,1.1,.15,2.1);box(snow,-50,.59,z,1.15,.11,2.2);box(wood,-50.5,.94,z,.12,.75,2.1);box(snow,-50.5,1.35,z,.2,.12,2.2);for(const zz of [z-.8,z+.8])box(metal,-50,.25,zz,.7,.5,.1);collide(-50,z,.65,1.2);}
  // Small neighborhood shrine, deliberately quiet and unmarked by objectives.
  box(wood,16,1.4,-47,5,2.8,4);instance(roofGeo,snow,16,2.8,-47,6.5,2.2,5.8);box(black,16,1.4,-44.96,1.8,2.5,.08);box(warm,16,2,-44.89,.65,.7,.05);box(wood,16,.2,-43.6,4,.4,1.1);collide(16,-47,2.6,2.1);
  for(const x of [13.8,18.2]){cyl(red,x,1.8,-39,.14,3.6);ball(snow,x,3.6,-39,.2,.12,.2);collide(x,-39,.2,.2);}box(red,16,3.35,-39,5.7,.22,.3);box(red,16,2.88,-39,4.7,.16,.2);box(snow,16,3.53,-39,5.9,.16,.41);label('小さな社',16,2.74,-38.82,.65,.9,0,{bg:'#554a3e',color:'#decda7'});
  // Junction wayfinding and street furniture.
  cyl(wood,-6.6,1.4,-30,.075,2.8);label('← 倉庫と川辺',-6.6,2.42,-29.86,2.55,.52,0,{bg:'#394b50',color:'#ebe5cf'});label('中町通り →',-6.6,1.83,-29.85,2.3,.46,0,{bg:'#d8d6c9',color:'#33464b'});box(snow,-6.6,2.73,-29.84,2.7,.12,.28);collide(-6.6,-30,.18,.18);
  label('中 町 通 り',0,5.3,-24.5,5.4,.8,0,{bg:'#c9d2cd',color:'#354b50'});for(const x of [-4,4])cyl(metal,x,2.8,-24.5,.07,5.6);beam(metal,[-4,5.75,-24.5],[4,5.75,-24.5],.06);
  // Telephone box and the blue vending machine at a sheltered corner.
  box(metal,7,1.05,-29,1,2.1,.75);box(glass,7,1.42,-28.59,.8,.95,.05);box(warm,7,1.52,-28.55,.65,.65,.02);label('あたたかい',7,.78,-28.54,.75,.23,0,{bg:'#b7c4c9',color:'#3d505a'});box(snow,7,2.16,-29,1.1,.15,.85);collide(7,-29,.57,.5);
  // Animated residents use rounded clothing silhouettes and a restrained walking cycle.
  const skin=mat(0xb99f8d),coatBlue=mat(0x374b58),coatBrown=mat(0x695b4e),coatWine=mat(0x68464d),pants=mat(0x28333b),scarf=mat(0xa58b67),hat=mat(0x3e444a);
  function dynamicMesh(geometry,material,parent,x,y,z,sx,sy,sz){const m=new THREE.Mesh(geometry,material);m.position.set(x,y,z);m.scale.set(sx,sy,sz);parent.add(m);return m;}
  function resident(x,z,heading,coat,index,shovel=false){const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=heading;root.add(g);dynamicMesh(sphereGeo,coat,g,0,1.08,0,.28,.47,.19);dynamicMesh(sphereGeo,skin,g,0,1.66,.018,.125,.16,.12);dynamicMesh(sphereGeo,hat,g,0,1.78,0,.14,.075,.14);dynamicMesh(cylinderGeo,scarf,g,0,1.47,0,.18,.13,.18);const legs=[],arms=[];for(const side of [-1,1]){const l=new THREE.Group();l.position.set(side*.115,.75,0);g.add(l);dynamicMesh(cylinderGeo,pants,l,0,-.28,0,.09,.57,.09);dynamicMesh(sphereGeo,black,l,0,-.65,.065,.105,.08,.18);legs.push(l);const a=new THREE.Group();a.position.set(side*.26,1.38,0);g.add(a);dynamicMesh(cylinderGeo,coat,a,0,-.24,0,.085,.51,.085);dynamicMesh(sphereGeo,hat,a,0,-.52,0,.08,.1,.08);arms.push(a);}if(index%2===0){dynamicMesh(boxGeo,woodLight,g,.35,.59,.04,.26,.32,.15);}if(shovel){const sg=new THREE.Group();sg.position.set(.38,.6,.4);sg.rotation.x=-.6;dynamicMesh(cylinderGeo,woodLight,sg,0,.25,0,.025,1.35,.025);dynamicMesh(boxGeo,metal,sg,0,-.48,.04,.43,.38,.07);g.add(sg);arms[0].rotation.x=-.7;arms[1].rotation.x=-.7;}
    people.push({group:g,x,z,heading,legs,arms,index,shovel});return g;
  }
  resident(5.9,17,pi,coatBlue,0);resident(-6.4,-7,0,coatBrown,1);resident(-7.2,26,pi/2,coatWine,2,true);resident(-43.5,-62,pi,coatBlue,3);
  // A slow car drives through the slush. Headlights are visible without expensive moving lights.
  const car=new THREE.Group();root.add(car);let carZ=31,carSpeed=1.45;const carCollider={x:1.6,z:carZ,hx:.95,hz:1.95};colliders.push(carCollider);car.position.set(1.6,0,carZ);car.rotation.y=pi;const carPaint=mat(0x63777d,.38,{metalness:.25});
  dynamicMesh(boxGeo,carPaint,car,0,.62,0,1.65,.65,3.6);dynamicMesh(boxGeo,carPaint,car,0,1.13,-.1,1.46,.64,1.9);dynamicMesh(boxGeo,glass,car,0,1.17,.88,1.32,.43,.035);dynamicMesh(boxGeo,glass,car,0,1.17,-1.08,1.32,.39,.035);for(const side of [-1,1]){dynamicMesh(boxGeo,glass,car,side*.745,1.19,-.12,.025,.38,1.57);for(const zz of [-1.12,1.12]){const wheel=dynamicMesh(new THREE.CylinderGeometry(.29,.29,.15,12),black,car,side*.82,.36,zz,1,1,1);wheel.rotation.z=pi/2;}dynamicMesh(boxGeo,lampMaterial,car,side*.57,.71,1.82,.38,.2,.035);dynamicMesh(boxGeo,new THREE.MeshBasicMaterial({color:0xb65341}),car,side*.59,.75,-1.82,.32,.15,.035);const s=glow(0,0,0,1.2);root.remove(s);car.add(s);s.position.set(side*.57,.71,1.87);}
  dynamicMesh(sphereGeo,snow,car,0,1.51,-.16,.76,.11,.93);dynamicMesh(boxGeo,black,car,0,.4,1.85,1.35,.12,.1);
  const headPools=[];for(const xx of [-.6,.6]){const m=new THREE.Mesh(new THREE.PlaneGeometry(2.3,7),new THREE.MeshBasicMaterial({map:glowTex,color:0xfce8b7,transparent:true,opacity:.22,depthWrite:false,blending:THREE.AdditiveBlending}));m.rotation.x=-pi/2;m.position.set(xx,.075,5);car.add(m);headPools.push(m);}
  // Draw static details in a small number of shared instanced batches.
  for(const {geometry,material,matrices} of batches.values()){const mesh=new THREE.InstancedMesh(geometry,material,matrices.length);matrices.forEach((m,i)=>mesh.setMatrixAt(i,m));mesh.castShadow=material!==lampMaterial;mesh.receiveShadow=true;mesh.computeBoundingSphere();root.add(mesh);}
  const spots=[
    {id:'nakamachi',title:'中町の雪あかり',label:'商店街',description:'軒先の明かりと、雪を払う人の気配。吹雪の中にも、いつもの暮らしが続いている。',x:-5.9,z:21,radius:3.4},
    {id:'coffee',title:'喫茶こはくの窓辺',label:'喫茶こはく',description:'曇った窓の向こうに、温かい灯り。ひと息ついて、雪の降る通りを眺めよう。',x:-6.7,z:35,radius:2.9},
    {id:'warehouse',title:'雪をかぶった蔵',label:'倉庫の小道',description:'重い雪を載せた屋根と、黒い板壁。並木の先へ続く道には、自分の足音だけが響く。',x:-41,z:-46,radius:4.4},
    {id:'river',title:'川辺の冬景色',label:'川辺のベンチ',description:'暗い水面がゆっくり揺れている。風の合間に、遠くの街の音がかすかに届く。',x:-49.7,z:-71,radius:4.3},
    {id:'shrine',title:'路地の小さな社',label:'小さな社',description:'鳥居にも、枝先にも、厚い雪。ここだけ少し、時間がゆっくり流れている。',x:16,z:-37,radius:4}
  ];
  function update(dt,time,player){
    for(const p of people){const phase=time*.7+p.index*2.5;const walk=p.shovel?0:Math.sin(time*3+p.index);p.group.position.x=p.x+(p.index===3?.45:0)*Math.sin(phase);p.group.position.z=p.z+(p.shovel?0:Math.sin(phase)*5);p.group.rotation.y=p.shovel?p.heading:(Math.cos(phase)<0?pi:0);p.legs.forEach((l,i)=>l.rotation.x=walk*.26*(i?1:-1));if(!p.shovel)p.arms.forEach((a,i)=>a.rotation.x=walk*.21*(i?-1:1));else p.group.rotation.z=Math.sin(time*1.3)*.055;}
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
      if(!player||Math.hypot(player.x-1.6,player.z-70)>42){carZ=70;carSpeed=1.45;}
      else carZ=-65;
    }
    car.position.set(1.6,0,carZ);carCollider.z=carZ;

    water.material.color.setHSL(.57,.25,.13+Math.sin(time*.17)*.007);
  }
  return {colliders,spots,getTraffic(playerX,playerZ){const dx=car.position.x-playerX,dz=car.position.z-playerZ;return {distance:Math.hypot(dx,dz),bearing:Math.atan2(dx,dz)};},spawn:{x:-5.8,z:34,yaw:0},update,groundAt(x,z){if((Math.abs(x)<4&&z>-36)||(z>-36&&z<-28&&x>-45&&x<4))return 'slush';if((Math.abs(x)>4&&Math.abs(x)<8&&z>-32)||(x>-46&&x<-38&&z<-28))return 'packed';return 'snow';},bounds:{minX:-52.5,maxX:23,minZ:-93,maxZ:54}};
}
