import * as THREE from './vendor/three.module.js';
import {createWorld} from './world.js';
import SnowAudio from './audio.js';
import {loadPhotographicMaterials} from './materials.js';
import {createCinema} from './cinema.js';
import {GLTFLoader} from './vendor/GLTFLoader.js';
import {createCafeGround} from './cafe-ground.js';
import {createCafeWindowBay} from './cafe-window-bay.js';
import {createCafeStreetSection} from './cafe-street-section.js';
import {createCafeInterior} from './cafe-interior.js';
import {configureSurfaceQuality} from './surface-quality.js';
import {configureWindowQuality} from './window-quality.js';
import {trimCafeBackdrop} from './cafe-visibility.js';
import {resolveMovement,movementVector,nearestSpot} from './core.js';

const $ = id => document.getElementById(id);
const canvas=$('scene'), mobile=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0;
const reducedMotion=matchMedia('(prefers-reduced-motion:reduce)').matches;
document.body.classList.toggle('has-touch',mobile);
const audio=new SnowAudio();
let renderer,scene,camera,world,snow,footprints,breath,cinema,keyLight;
let assetFailures=[],automaticLightweight=false,needsRender=true,cafeGround,cafeInterior,heroLoaded=false;
let materialsReady=false,surfaceRendering={},windowRendering={},backdropRendering={};
let eyeY=1.78,lastSurface='packed';
const frameIntervals=[];
let started=false,paused=false,viewOnly=false,audioWanted=true,ready=false,contextLost=false;
let yaw=0,pitch=-.035,walkPhase=0,stepDistance=.39,totalDistance=0,time=0;
let position={x:-5.8,z:34},velocity={x:0,z:0},lastFrame=0,quality='auto',pixelRatio=1;
let frameAverage=1/60,qualityClock=0,previousDistrict='',toastTimer;
const keys=new Set(),found=new Set(),joystick={x:0,y:0,id:null};
const dialogs=[$('mapDialog'),$('settingsDialog')];
const boundsFallback={minX:-64,maxX:25,minZ:-94,maxZ:55};
$('swaySetting').checked=false;

function fail(message) {
  $('fatalMessage').textContent=message;
  $('fatal').hidden=false;
  $('opening').hidden=true;
}

function makeGlowTexture() {
  const c=document.createElement('canvas');c.width=c.height=64;
  const ctx=c.getContext('2d'),g=ctx.createRadialGradient(32,32,0,32,32,32);
  g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.18,'rgba(255,255,255,.8)');g.addColorStop(.48,'rgba(255,255,255,.16)');g.addColorStop(1,'rgba(255,255,255,0)');
  ctx.fillStyle=g;ctx.fillRect(0,0,64,64);
  return new THREE.CanvasTexture(c);
}

function makeSnow() {
  const count=mobile?2800:4800,positions=new Float32Array(count*3),seeds=new Float32Array(count);
  for(let i=0;i<count;i++) {positions[i*3]=(Math.random()-.5)*48;positions[i*3+1]=Math.random()*17;positions[i*3+2]=(Math.random()-.5)*48;seeds[i]=Math.random();}
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));geometry.setAttribute('seed',new THREE.BufferAttribute(seeds,1));
  const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{clock:{value:0},origin:{value:new THREE.Vector3(position.x,0,position.z)},resolutionScale:{value:1}},
    vertexShader:`attribute float seed;uniform float clock;uniform vec3 origin;uniform float resolutionScale;varying float alpha;void main(){vec3 p=position;float gust=sin(clock*.32)*.8+.8;p.x=mod(p.x-origin.x+clock*(.65+gust)+sin(clock*.6+seed*40.)*.7+24.,48.)-24.;p.z=mod(p.z-origin.z+24.,48.)-24.;p.y=mod(p.y-clock*(1.0+seed*1.3),17.);p.z+=sin(clock*.3+seed*90.)*.5;p+=origin;vec4 mv=modelViewMatrix*vec4(p,1.);float d=-mv.z;gl_Position=projectionMatrix*mv;gl_PointSize=clamp((38.+seed*65.)*resolutionScale/max(d,1.),.7,7.*resolutionScale);alpha=smoothstep(.6,2.,d)*(1.-smoothstep(15.,36.,d))*(.32+seed*.5);bool insideCafe=p.x>-16.1&&p.x< -8.15&&p.z>29.5&&p.z<40.5&&p.y<7.6;bool underAwning=p.x>=-8.15&&p.x< -6.85&&p.z>29.4&&p.z<40.6&&p.y<3.4;if(insideCafe||underAwning)alpha=0.;}`,
    fragmentShader:`varying float alpha;void main(){vec2 p=gl_PointCoord-.5;p.x+=p.y*.2;p.y*=.75;float d=length(p)*2.;float a=exp(-d*d*3.5)*(1.-smoothstep(.65,1.,d))*alpha;gl_FragColor=vec4(.91,.95,1.,a);}`});
  const points=new THREE.Points(geometry,material);points.frustumCulled=false;scene.add(points);
  return {material};
}

function makeFootprints() {
  const c=document.createElement('canvas');c.width=64;c.height=128;const ctx=c.getContext('2d');
  ctx.fillStyle='#324b61';ctx.filter='blur(2px)';ctx.beginPath();ctx.ellipse(32,36,19,30,-.05,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.ellipse(32,89,14,19,0,0,Math.PI*2);ctx.fill();
  ctx.globalCompositeOperation='destination-out';ctx.globalAlpha=.3;for(let y=20;y<106;y+=10)ctx.clearRect(13,y,38,2);
  const texture=new THREE.CanvasTexture(c),geometry=new THREE.PlaneGeometry(.19,.36);geometry.rotateX(-Math.PI/2);
  const mesh=new THREE.InstancedMesh(geometry,new THREE.MeshBasicMaterial({map:texture,transparent:true,opacity:.29,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}),140);
  mesh.frustumCulled=false;const dummy=new THREE.Object3D();dummy.position.y=-50;dummy.updateMatrix();for(let i=0;i<140;i++)mesh.setMatrixAt(i,dummy.matrix);scene.add(mesh);
  let cursor=0,side=1;
  return {add(surface,height){side*=-1;dummy.position.set(position.x+Math.cos(yaw)*.11*side,(height??(surface==='snow'?.002:.073))+.006,position.z-Math.sin(yaw)*.11*side);dummy.rotation.set(0,yaw,0);dummy.updateMatrix();mesh.setMatrixAt(cursor,dummy.matrix);mesh.instanceMatrix.needsUpdate=true;cursor=(cursor+1)%140;}};
}

function makeBreath() {
  const material=new THREE.SpriteMaterial({map:makeGlowTexture(),color:0xcddbe1,transparent:true,opacity:0,depthTest:false,depthWrite:false});
  const sprite=new THREE.Sprite(material);sprite.position.set(.08,-.38,-.9);camera.add(sprite);scene.add(camera);return sprite;
}

async function init() {
  renderer=new THREE.WebGLRenderer({canvas,antialias:false,alpha:false,powerPreference:mobile?'default':'high-performance'});
  renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.06;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  scene=new THREE.Scene();scene.background=new THREE.Color('#9ba7b0');scene.fog=new THREE.Fog('#a4afb7',12,36);
  camera=new THREE.PerspectiveCamera(mobile?72:64,1,.08,180);camera.rotation.order='YXZ';
  const hemi=new THREE.HemisphereLight('#dce6ef','#65686a',.42);scene.add(hemi);
  const moon=new THREE.DirectionalLight('#dee5e9',1.3);moon.position.set(-25,42,-16);moon.castShadow=true;moon.shadow.mapSize.set(mobile?1024:2048,mobile?1024:2048);moon.shadow.camera.left=-25;moon.shadow.camera.right=25;moon.shadow.camera.top=25;moon.shadow.camera.bottom=-25;moon.shadow.camera.near=.5;moon.shadow.camera.far=90;moon.shadow.bias=-.00012;moon.shadow.normalBias=.025;moon.shadow.radius=3;scene.add(moon);scene.add(moon.target);keyLight=moon;
  const warmSky=new THREE.DirectionalLight('#e2c6ad',.12);warmSky.position.set(20,10,30);scene.add(warmSky);
  $('loadingStatus').textContent='喫茶店の窓と室内を支度しています…';
  const hero=await new GLTFLoader().loadAsync(new URL('./assets/models/hero-cafe.glb',import.meta.url).href).catch(()=>null);
  heroLoaded=Boolean(hero);
  if(!hero)assetFailures.push('cafe-model');
  world=createWorld(THREE,scene,{mobile,heroCafe:heroLoaded});
  // Keep the finished walk at its existing extent; only the café is enterable.
  world.bounds={minX:-8.6,maxX:4,minZ:24.3,maxZ:55.85};
  world.spots=world.spots.filter(spot=>spot.id==='coffee');
  backdropRendering=trimCafeBackdrop(THREE,scene.getObjectByName('Snowlight town'));
  if(hero){hero.scene.position.set(-12.1,0,35);hero.scene.rotation.y=Math.PI/2;hero.scene.traverse(o=>{if(o.isMesh){o.castShadow=!(o.material.transparent&&o.material.opacity<.5);o.receiveShadow=true;}});scene.add(hero.scene);createCafeWindowBay(THREE,hero.scene);}
  world.spawn={x:-7.4,z:35.7,yaw:Math.PI/2};
  position={x:world.spawn.x,z:world.spawn.z};yaw=world.spawn.yaw;
  for(const z of [33.2,37.8]){const light=new THREE.PointLight(0xffbb78,6,6,2);light.position.set(-7.9,1.85,z);scene.add(light);}
  const interior=new THREE.PointLight(0xffca91,8,7,2);interior.position.set(-10.1,2.3,35.25);interior.name='Café centre pendant fill';scene.add(interior);
  scene.traverse(o=>{if(o.isPointLight&&Math.hypot(o.position.x+6,o.position.z-35)>18)o.visible=false;});
  snow=makeSnow();footprints=makeFootprints();breath=makeBreath();
  cinema=createCinema(THREE,renderer,camera,{mobile});
  resize();camera.position.set(position.x,1.69,position.z);camera.rotation.set(pitch,yaw,0);
  $('discoveryCount').textContent=`00 / ${String(world.spots.length).padStart(2,'0')}`;
  const loaded=await loadPhotographicMaterials(THREE,renderer,scene,world.surfaces,(n,total)=>{$('loadingStatus').textContent=`雪・木材・曇天の光を準備しています… ${Math.round(n/total*100)}%`;}).catch(error=>({failed:['materials']}));
  assetFailures.push(...loaded.failed);
  cafeGround=createCafeGround(THREE,scene,world.surfaces,{mobile});
  cafeGround.setQuality(quality);
  createCafeStreetSection(THREE,scene,world,cafeGround);
  if(hero)cafeInterior=createCafeInterior(THREE,hero.scene,world);
  materialsReady=true;applyTextureQuality();
  eyeY=(cafeGround.heightAt(position.x,position.z)??.073)+1.67;
  camera.position.y=eyeY;
  $('loadingStatus').textContent=mobile?'左で歩く、右で見回す · ドアは近づくと開きます':'WASDで歩く、ドラッグで見回す · ドアは近づくと開きます';
  $('startButton').disabled=false;ready=true;
  renderer.compile(scene,camera);
  requestAnimationFrame(loop);
}

function applyTextureQuality(){
  if(!scene||!materialsReady)return;
  surfaceRendering=configureSurfaceQuality(THREE,scene,automaticLightweight?'low':quality);
  windowRendering=configureWindowQuality(THREE,scene,automaticLightweight?'low':quality);
}

function resize() {
  if(!renderer)return;
  needsRender=true;
  const w=innerWidth,h=innerHeight;
  pixelRatio=quality==='low'||automaticLightweight?.8:quality==='high'?Math.min(devicePixelRatio,2):Math.min(devicePixelRatio,mobile?1.25:1.5);
  renderer.setPixelRatio(pixelRatio);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
  if(snow)snow.material.uniforms.resolutionScale.value=pixelRatio;
  if(cinema){cinema.setQuality(automaticLightweight?'low':quality);cinema.resize(w,h,pixelRatio);}
  if(keyLight)keyLight.castShadow=quality==='high'&&!automaticLightweight;
  applyTextureQuality();
  cafeGround?.setQuality(automaticLightweight?'low':quality);
}

function clearInput() {
  keys.clear();joystick.x=joystick.y=0;joystick.id=null;velocity.x=velocity.z=0;lookPointer=null;$('stick').style.transform='';
}

function syncPause() {
  paused=document.hidden||!document.hasFocus()||dialogs.some(d=>d.open)||contextLost;
  if(paused)clearInput();audio.setPaused(paused||!started);
}

function showDialog(dialog) {
  if(!started)return;
  if(document.pointerLockElement)document.exitPointerLock();
  if(viewOnly)setViewOnly(false);
  if(dialog===$('mapDialog'))drawMap();
  if(!dialog.open)dialog.showModal();syncPause();
}

function toast(message) {
  clearTimeout(toastTimer);$('toastText').textContent=message;$('toast').classList.add('visible');toastTimer=setTimeout(()=>$('toast').classList.remove('visible'),5200);
}

function setViewOnly(value) {
  viewOnly=value;$('hud').hidden=value;$('restoreView').hidden=!value;$('touchControls').hidden=!mobile||!started||value;
  $('crosshair').hidden=true;
}

function updateDistrict() {
  const inside=cafeInterior?.contains(position.x,position.z);
  const atDoor=Math.hypot(position.x+8.5,position.z-35.7)<2.1;
  const place=inside?'inside':atDoor?'door':'street';
  if(previousDistrict!==place){
    previousDistrict=place;
    $('district').textContent=inside?'KOHAKU / 喫茶こはくの店内':'NAKAMACHI / 喫茶こはく前';
    $('placeTitle').textContent=inside?'窓辺から、雪の通りへ':'喫茶店前の雪道';
    $('placeNote').textContent=inside?'同じドアから、雪道へ戻れます。':atDoor?'入口へ歩くと、ドアが開きます。':'雪道を歩き、喫茶店でひと休み。';
  }
}

function discover() {
  const spot=nearestSpot(world.spots,position.x,position.z,8);
  if(spot&&spot.distance<(spot.radius||3.2)&&!found.has(spot.id)) {
    found.add(spot.id);
    $('discoveryCount').textContent=`${String(found.size).padStart(2,'0')} / ${String(world.spots.length).padStart(2,'0')}`;
    toast(`${spot.title} — ${spot.description}`);
  }
}

function drawMap() {
  const mx=x=>18+(x+12)*15,mz=z=>12+(z-24.3)*6.9;
  const rectangle=(x,z,w,d)=>`x="${mx(x)}" y="${mz(z)}" width="${w*15}" height="${d*6.9}"`;
  const spot=world.spots[0];
  const edge=[[-8.6,24.3],[4,24.3],[4,55.85],[-8.6,55.85],[-8.6,40.15],[-11.2,40.15],[-11.2,29.85],[-8.6,29.85]];
  $('mapCanvas').innerHTML=`<svg viewBox="0 0 290 250" role="img" aria-label="雪道と喫茶こはく。入口は建物中央の切れ目、金色の矢印が現在地です。">
    <rect width="290" height="250" fill="#203740"/>
    <rect ${rectangle(-4,24.3,8,31.55)} fill="#30454c"/>
    <rect ${rectangle(-8.6,24.3,4.6,31.55)} fill="#aebfb73c"/>
    <path d="M${mx(-5.75)} ${mz(35.7)}V${mz(54.2)}H${mx(-8.2)}" fill="none" stroke="#c5d1cb88" stroke-width="4"/>
    <rect ${rectangle(-11.2,29.85,2.9,10.3)} fill="#8a84704d"/>
    <path d="M${mx(-8.3)} ${mz(29.85)}V${mz(35.1)}M${mx(-8.3)} ${mz(36.28)}V${mz(40.15)}" stroke="#e0c28b" stroke-width="2"/>
    <path d="M${mx(-8.7)} ${mz(35.7)}h14" stroke="#e0c28b" stroke-width="1.5"/>
    <text x="${mx(-9.85)}" y="${mz(31.3)}" text-anchor="middle" fill="#d7d5b9" font-size="7">喫茶こはく</text>
    <text x="${mx(-6.7)}" y="${mz(34.6)}" fill="#e0c28b" font-size="7">入口</text>
    <text x="${mx(-9.6)}" y="${mz(33)}" text-anchor="middle" fill="#d7d5b9" font-size="7">窓席</text>
    <text x="${mx(.1)}" y="${mz(40)}" text-anchor="middle" fill="#adc2ba" font-size="8">濡れた轍</text>
    <path d="${edge.map(([x,z],i)=>`${i?'L':'M'}${mx(x)} ${mz(z)}`).join('')}Z" fill="none" stroke="#c3d3be77" stroke-dasharray="3 3"/>
    ${spot?`<circle cx="${mx(spot.x)}" cy="${mz(spot.z)}" r="4" fill="${found.has(spot.id)?'#ddc691':'#8da99b'}"/>`:''}
    <g transform="translate(${mx(position.x)} ${mz(position.z)}) rotate(${-yaw*180/Math.PI})"><circle r="9" fill="#efcf8915"/><path d="M0 -6L4 5L0 3L-4 5Z" fill="#ffe0a0" stroke="#223b42" stroke-width="1"/></g>
  </svg>`;
  const entries=spot?[spot]:[];
  $('spotList').replaceChildren(...entries.map(s=>{
    const el=document.createElement('article');el.className=`spot-card ${found.has(s.id)?'found':''}`;el.style.gridColumn='1 / -1';
    const label=document.createElement('span');label.className='number';label.textContent=`01 / ${found.has(s.id)?'VISITED':'窓の前へ'}`;
    const heading=document.createElement('h3');heading.textContent=s.title;
    const text=document.createElement('p');text.textContent='中央のドアは近づくと開きます。店内の窓辺から、さっき歩いた雪道を眺められます。';
    el.append(label,heading,text);return el;
  }));
}

function animatePlayer(dt) {
  cafeInterior?.update(dt,position);
  if(keys.has('ArrowLeft'))yaw+=dt*1.2;if(keys.has('ArrowRight'))yaw-=dt*1.2;
  let forward=Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown'))-joystick.y;
  let strafe=Number(keys.has('KeyD'))-Number(keys.has('KeyA'))+joystick.x;
  const intent=Math.hypot(strafe,forward)>.1;
  const speed=keys.has('ShiftLeft')||keys.has('ShiftRight')?2.1:1.5;
  const target=movementVector(strafe,forward,yaw,speed),smooth=1-Math.exp(-dt*(intent?6:11));
  velocity.x+=(target.x-velocity.x)*smooth;velocity.z+=(target.z-velocity.z)*smooth;
  const next=resolveMovement(position,velocity.x*dt,velocity.z*dt,world.colliders,world.bounds||boundsFallback);
  const distance=Math.hypot(next.x-position.x,next.z-position.z);position=next;totalDistance+=distance;stepDistance+=distance;
  walkPhase+=distance*8.1;
  const indoors=cafeInterior?.contains(position.x,position.z);
  const interiorHeight=cafeInterior?.heightAt(position.x,position.z);
  const height=interiorHeight??cafeGround?.heightAt(position.x,position.z)??.073;
  // The cleared stone threshold shares the short dry contact; never stamp snow
  // decals onto the step or the indoor boards.
  const moving=distance>dt*.08&&intent,surface=interiorHeight!=null?'wood':cafeGround?.surfaceAt(position.x,position.z)||world.groundAt?.(position.x,position.z)||'snow';
  lastSurface=surface;
  if(!moving)stepDistance=.39;
  else if(stepDistance>.78) {stepDistance%=.78;audio.step(surface,speed/1.5);if(surface!=='slush'&&surface!=='wood')footprints.add(surface,height);}
  const sway=$('swaySetting').checked?Math.sin(walkPhase)*Math.min(Math.hypot(velocity.x,velocity.z)*.012,.025):0;
  eyeY+=(height+1.67-eyeY)*(1-Math.exp(-dt*14));
  camera.position.set(position.x,eyeY+sway,position.z);camera.rotation.set(pitch,yaw,0);
  const shelter=position.x<-6.8&&position.z>29&&position.z<41;
  const traffic=world.getTraffic?.(position.x,position.z)||{};
  audio.update(dt,{x:position.x,z:position.z,yaw,moving,surface,shelter:indoors?1:shelter?.75:0,wind:.45+.2*Math.sin(time*.26),carDistance:traffic.distance??Infinity,carBearing:traffic.bearing});
  const cycle=time%5.8,exhale=Math.max(0,1-Math.abs(cycle-1.1)/1.1);
  breath.material.opacity=0;breath.scale.setScalar(.45+(1-exhale)*1.3);breath.position.x=.06+Math.sin(time*.3)*.04;breath.position.y=-.35+(1-exhale)*.1;
  updateDistrict();discover();
}

function loop(now) {
  requestAnimationFrame(loop);
  const elapsed=lastFrame?(now-lastFrame)/1000:1/60;
  const dt=Math.min(elapsed,.12);lastFrame=now;
  if(contextLost||document.hidden||(paused&&!needsRender))return;
  if(!paused) {
    time+=dt;
    keyLight.position.set(position.x-18,32,position.z-12);keyLight.target.position.set(position.x,0,position.z);
    if(started){frameIntervals.push(elapsed);if(frameIntervals.length>600)frameIntervals.shift();animatePlayer(dt);}
    else {camera.position.set(position.x,eyeY,position.z);camera.rotation.set(-.025,yaw+Math.sin(time*.11)*.035,0);}
    world.update?.(dt,time,position);
    cafeGround?.update(dt,time,camera);
    snow.material.uniforms.clock.value=time;
    snow.material.uniforms.origin.value.set(position.x,0,position.z);
    if(started&&quality==='auto') {
      frameAverage+=(Math.min(elapsed,.25)-frameAverage)*.1;qualityClock+=elapsed;
      if(qualityClock>3&&frameAverage>.045&&(!automaticLightweight||pixelRatio>.8)){pixelRatio=Math.max(.8,pixelRatio-.25);if(pixelRatio<=1||frameAverage>.12){automaticLightweight=true;cinema.setQuality('low');keyLight.castShadow=false;cafeGround?.setQuality('low');applyTextureQuality();}renderer.setPixelRatio(pixelRatio);renderer.setSize(innerWidth,innerHeight,false);snow.material.uniforms.resolutionScale.value=pixelRatio;cinema.resize(innerWidth,innerHeight,pixelRatio);qualityClock=0;}
    }
  }
  cinema.render(scene,camera,time);needsRender=false;
}

$('startButton').addEventListener('click',async()=>{
  if(!ready||started)return;
  started=true;$('opening').hidden=true;$('hud').hidden=false;$('touchControls').hidden=!mobile;
  syncPause();
  if(audioWanted) {const enabled=await audio.unlock();if(!enabled){toast('音を再生するには「設定」から街の音を入れてください。');audioWanted=false;$('soundSetting').checked=false;}}
  toast('入口へ歩くとドアが開きます。窓辺から雪道を眺めてみてください。');
});
$('openingAudio').addEventListener('click',()=>{audioWanted=!audioWanted;$('openingAudio').setAttribute('aria-pressed',String(audioWanted));$('openingAudio').innerHTML=audioWanted?'音あり <span>♪</span>':'音なし <span>−</span>';$('soundSetting').checked=audioWanted;});
$('soundSetting').addEventListener('change',async e=>{audioWanted=e.target.checked;if(audioWanted){const ok=await audio.unlock();if(!ok){e.target.checked=false;toast('音声を開始できませんでした。ブラウザの設定をご確認ください。');}syncPause();}else audio.setEnabled(false);});
for(const kind of ['snow','slush'])$('audition-'+kind).onclick=async()=>{await audio.audition(kind);};
$('qualitySetting').addEventListener('change',e=>{quality=e.target.value;automaticLightweight=false;qualityClock=0;frameAverage=1/60;resize();});
$('mapButton').onclick=$('journalButton').onclick=()=>showDialog($('mapDialog'));
$('settingsButton').onclick=()=>showDialog($('settingsDialog'));
$('viewButton').onclick=()=>setViewOnly(true);$('restoreView').onclick=()=>setViewOnly(false);
$('resetPosition').onclick=()=>{position={x:world.spawn.x,z:world.spawn.z};yaw=world.spawn.yaw||0;pitch=-.035;clearInput();dialogs.forEach(d=>d.close());syncPause();toast('喫茶店前の開始位置に戻りました。');};
document.querySelectorAll('[data-close]').forEach(button=>button.addEventListener('click',()=>{button.closest('dialog').close();syncPause();}));
dialogs.forEach(dialog=>{dialog.addEventListener('close',syncPause);dialog.addEventListener('click',e=>{const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom){dialog.close();syncPause();}});});

let lookPointer=null,lastLook={x:0,y:0};
canvas.addEventListener('pointerdown',e=>{
  if(!started||paused||e.button>0)return;
  if(e.pointerType==='touch'&&e.clientX<innerWidth*.42)return;
  lookPointer=e.pointerId;lastLook={x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove',e=>{
  if(e.pointerId!==lookPointer||paused)return;
  const scale=e.pointerType==='touch'?.0042:.0032;
  yaw-=(e.clientX-lastLook.x)*scale;pitch-= (e.clientY-lastLook.y)*scale;pitch=Math.max(-1.1,Math.min(.9,pitch));lastLook={x:e.clientX,y:e.clientY};
});
for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,e=>{if(e.pointerId===lookPointer)lookPointer=null;});
canvas.addEventListener('contextmenu',e=>e.preventDefault());
const stick=$('joystick');
function moveStick(e) {
  const r=stick.getBoundingClientRect(),max=r.width*.33;let x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;
  const length=Math.hypot(x,y);if(length>max){x=x/length*max;y=y/length*max;}
  joystick.x=x/max;joystick.y=y/max;
  if(Math.hypot(joystick.x,joystick.y)<.12){joystick.x=0;joystick.y=0;}
  $('stick').style.transform=`translate(${x}px,${y}px)`;
}
stick.addEventListener('pointerdown',e=>{if(paused||joystick.id!==null)return;e.preventDefault();joystick.id=e.pointerId;stick.setPointerCapture(e.pointerId);moveStick(e);});
stick.addEventListener('pointermove',e=>{if(e.pointerId===joystick.id)moveStick(e);});
for(const event of ['pointerup','pointercancel','lostpointercapture'])stick.addEventListener(event,e=>{if(e.pointerId===joystick.id){joystick.id=null;joystick.x=joystick.y=0;$('stick').style.transform='';}});

document.addEventListener('keydown',e=>{
  if(!started)return;
  if(e.code==='Escape'&&!dialogs.some(d=>d.open)){e.preventDefault();if(viewOnly)setViewOnly(false);else showDialog($('settingsDialog'));return;}
  if(paused)return;
  if(e.code==='KeyM'&&!e.repeat){e.preventDefault();showDialog($('mapDialog'));return;}
  if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight'].includes(e.code)){e.preventDefault();keys.add(e.code);}
});
document.addEventListener('keyup',e=>keys.delete(e.code));
document.addEventListener('visibilitychange',syncPause);window.addEventListener('blur',syncPause);window.addEventListener('focus',syncPause);window.addEventListener('resize',resize);
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();contextLost=true;syncPause();toast('描画が中断されました。復帰を待っています。');});
canvas.addEventListener('webglcontextrestored',()=>{contextLost=false;syncPause();toast('雪の街に戻りました。');});
window.addEventListener('pagehide',()=>audio.setPaused(true));window.addEventListener('pageshow',syncPause);
// Read-only diagnostics support reproducible input, rendering and collision checks.
Object.defineProperty(window,'snowlight',{value:Object.freeze({getRecordingStream:()=>audio.getRecordingStream?.(),getState:()=>({version:3,heroLoaded,surfaceRendering,windowRendering,backdropRendering,eyeY,surface:lastSurface,interior:cafeInterior?.diagnostics(),frameIntervals:[...frameIntervals],audio:audio.getDiagnostics?.(),assetFailures,automaticLightweight,ready,started,paused,position:{...position},yaw,pitch,found:[...found],distance:totalDistance,pixelRatio,drawCalls:renderer?.info.render.calls,triangles:renderer?.info.render.triangles,spots:world?.spots.map(s=>({...s})),colliders:world?.colliders.map(b=>({...b})),bounds:world?.bounds})})});
init().catch(error=>{console.error(error);fail('WebGLに対応したSafariやChromeでお試しください。端末の描画機能が利用できない場合は、ブラウザの再起動もお試しください。');});
