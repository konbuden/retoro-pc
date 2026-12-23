const $=id=>document.getElementById(id),cv=$('screen'),c=cv.getContext('2d',{alpha:false}),sky=new Image;sky.src='v1.webp'
const {sin,cos,PI,abs,min,max,hypot,floor,random}=Math,tau=2*PI,cl=x=>max(-1,min(1,x)),rnd=i=>abs(sin(i*784.31+23)*731%1),pad=n=>String(n).padStart(8,'0')
let W,H,S,X,Y,U,V,roll=0,mode='title',lv=0,t=0,time=0,score=0,high=0,checkpoint=0,health,inv,charge,burst,shot,wave,chain,combo,shake,flash,boss,clear,foes,fire,fx,lasers,p,keys={},pointer=null
try{high=+localStorage.sky39||0}catch{}$('best').textContent=pad(high)
function resize(){let d=min(devicePixelRatio||1,2,2100/max(innerWidth,innerHeight));W=cv.width=Math.round(innerWidth*d);H=cv.height=Math.round(innerHeight*d);S=min(W/1.42,H);U=min(W*.395,S*.79);V=min(H*.34,S*.49)}
onresize=resize;resize()
let ac,out,noise,echo,next,beat,mute=false
function audioState(){
 const retry=!mute&&ac?.state!=='running'&&(mode==='play'||mode==='credits')
 $('recover').hidden=!retry
}
function wakeAudio(){
 if(!ac||mute||document.hidden)return
 const context=ac
 try{
  if(navigator.audioSession&&navigator.audioSession.type!=='playback')navigator.audioSession.type='playback'
 }catch{}
 if(context.state!=='running'){
  context.resume().then(audioState,audioState)
  const pulse=context.createBufferSource()
  pulse.buffer=context.createBuffer(1,1,context.sampleRate)
  pulse.connect(out);pulse.start()
 }
 setTimeout(audioState,350)
}
function recoverAudio(){
 if(ac){
  stopTrack(0);musicGain=null
  ac.onstatechange=null
  if(ac.state!=='closed')ac.close().catch(()=>{})
  ac=null
 }
 audio()
 if(mode==='play')soundtrack()
 if(mode==='credits'&&ac)codaNext=ac.currentTime
 tone(660,880,.13,.16)
 audioState()
}
$('recover').onclick=recoverAudio
window.addEventListener?.('pageshow',()=>{if(mode==='credits'||mode==='play')wakeAudio()})
document.addEventListener?.('touchend',e=>{
 if(e.target!==$('recover')&&ac&&ac.state!=='running'&&(mode==='play'||mode==='credits'))wakeAudio()
},{passive:true})
function audio(){
 if(!window.AudioContext&&!window.webkitAudioContext)return
 if(!ac){if(!mute)try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch{};ac=new(window.AudioContext||window.webkitAudioContext)();out=ac.createGain();out.connect(ac.destination);noise=ac.createBuffer(1,ac.sampleRate,ac.sampleRate);let a=noise.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=random()*2-1
 echo=ac.createDelay();let g=ac.createGain();g.gain.value=.24;echo.delayTime.value=.304;echo.connect(g);g.connect(out);g.connect(echo)}
 ac.onstatechange=audioState;wakeAudio();out.gain.cancelScheduledValues(ac.currentTime);out.gain.value=mute?0:.68;next=ac.currentTime+.04
}
function tone(f,end,len,vol,type='sine',at=ac?.currentTime,delay=false){
 if(!ac||mute)return
 let o=f?ac.createOscillator():ac.createBufferSource(),g=ac.createGain()
 if(f){o.type=type;o.frequency.setValueAtTime(f,at);o.frequency.exponentialRampToValueAtTime(end,at+len);o.connect(g)}
 else{o.buffer=noise;let b=ac.createBiquadFilter();b.frequency.value=end;o.connect(b);b.connect(g)}
 g.gain.setValueAtTime(.0001,at);g.gain.linearRampToValueAtTime(vol,at+.007);g.gain.exponentialRampToValueAtTime(.0001,at+len);g.connect(out);if(delay)g.connect(echo);o.start(at);o.stop(at+len+.01)
}
function music(){
 if(!ac||musicNode||clear)return
 let d=15/(boss?[172,180,188][lv]:lv?164:148)
 if(next<ac.currentTime-.2)next=ac.currentTime
 while(next<ac.currentTime+.11){
 let i=beat%16,b=floor(beat/16)%8,r=boss?[38,38,39,33,38,36,34,33][b]:(lv?[38,34,36,33,38,41,36,37]:[36,38,35,40,36,38,40,43])[b],f=n=>440*2**((n-69)/12),minor=[35,40,38].includes(r)&&(lv||r!=38),a=next
 if(i%4==0||boss&&i==14)tone(164,43,.27,.58,'sine',a)
 if(i%8==4){tone(0,5300,.17,.17,'sine',a);tone(185,99,.15,.17,'triangle',a)}
 if(i%2||i%4==2)tone(0,16000,i%4==2?.13:.046,.042,'sine',a)
 if(i%4!=0){let n=f(r+(i%4==2?12:0));tone(n,n,.17,.21,'triangle',a);tone(n,n,.1,.045,'sawtooth',a)}
 let n=f(r+12+[0,7,12,minor?15:16,19,12,7,minor?3:4][i%8]);tone(n,n,.14,.055,'triangle',a,true)
 if(i==0||i==10)for(let j of [0,minor?3:4,7])tone(f(r+24+j),f(r+24+j)*1.004,.74,.041,'triangle',a,true)
 let melody=(lv?[[74,77,81,84,81,79,77,76],[74,72,69,72,76,79,81,84],[79,76,72,76,79,84,86,84],[81,79,76,73,69,73,76,81]]:[[76,79,83,86,84,83,79,76],[78,81,86,88,86,81,78,74],[78,79,83,86,85,83,81,78],[79,83,88,90,88,86,83,79]])[b%4]
 if(i%2==0&&i!=6&&i!=14){let m=f(melody[i/2]-(b>3?12:0));tone(m,m,.36,.135,'triangle',a,true);tone(m*1.006,m,.23,.031,'sawtooth',a,true)}
 next+=d;beat++
 }}
$('sound').onclick=()=>{if(!mute&&ac&&ac.state!=='running'&&(mode==='play'||mode==='credits'))return recoverAudio();mute=!mute;$('waves').setAttribute('d',mute?'M15 9L22 16M15 16L22 9':'M15 8Q19 12 15 16M18 5Q25 12 18 19');if(!mute&&(mode==='play'||mode==='credits'))return recoverAudio();audio();audioState();if(!mute)tone(660,880,.13,.16)}
$('full').hidden=!document.fullscreenEnabled;$('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen().catch(()=>{})
function panel(state,title,msg,button,cb){
 $('replay').hidden=true;mode=state;stopTrack();audioState();$('shade').hidden=false;$('head').textContent=title;$('info').textContent=msg;$('yes').textContent=button;$('yes').onclick=cb;$('pause').hidden=$('pulse').hidden=true;pointer=null;keys={};if(ac)out.gain.setTargetAtTime(0,ac.currentTime,.16)
}
function resume(){audio();$('home').hidden=true;$('shade').hidden=true;$('pause').hidden=$('pulse').hidden=false;mode='play';soundtrack()}
function begin(stage=0){
 contact=gait=landing=0;hoops=[];gateTime=4;noticeTime=0;trail=[];lv=stage;score=stage?checkpoint:0;p={x:0,y:.52,dx:0,dy:.52};health=6;charge=1;inv=2;boss=null;foes=[];fire=[];fx=[];lasers=[];clear=wave=combo=chain=beat=t=burst=shot=shake=flash=roll=0;resume();stageCall(lv)
}
$('start').onclick=()=>{window.x1GameStarted?.();practice=false;begin()}
$('future').onclick=()=>{window.x1GameStarted?.();practice=true;checkpoint=0;begin(2)}
$('tokyo').onclick=()=>{window.x1GameStarted?.();practice=true;checkpoint=0;begin(1)}
$('back').onclick=()=>{$('home').hidden=false;$('shade').hidden=true;mode='title'}
$('how').onclick=()=>panel('help','操作方法','ドラッグで上下左右に移動。照準内の敵を自動射撃。\n赤い弾を回避。緑のリングで回復。\n画面下まで降りると疾走。上に移動して再離陸。\nBURST で敵弾を消去し、短時間ショットを強化。\n\nPC　矢印 / WASD で移動　　Space で BURST\nP で一時停止　　横画面推奨','出撃',$('start').onclick)
function pause(){if(mode=='play')panel('pause','PAUSE','飛行を一時停止しています','再開',resume);else if(mode=='pause')resume()}
$('pause').onclick=pause;document.onvisibilitychange=()=>{if(document.hidden&&mode=='play')pause();else if(!document.hidden&&mode==='credits')wakeAudio()}
function bomb(){if(mode=='play'&&charge>=1&&!clear){charge=0;burst=2.4;fire=[];flash=.36;shake=.1;tone(90,900,.58,.28,'triangle');tone(0,2200,.58,.23)}}
$('pulse').onpointerdown=bomb
onkeydown=e=>{if(['Space','Enter','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();keys[e.code]=1;if(e.repeat)return;if(mode==='credits'){if(e.code==='Enter'||e.code==='Escape')results();return}if(e.code=='KeyP'||e.code=='Escape')pause();if(e.code=='Space')bomb();if(e.code=='Enter'){if(mode=='title')$('start').click();else if(mode!='play')$('yes').click()}}
onkeyup=e=>keys[e.code]=0
cv.onpointerdown=e=>{if(mode!='play')return;cv.setPointerCapture(e.pointerId);pointer=[e.pointerId,e.clientX,e.clientY,p.dx,p.dy]}
cv.onpointermove=e=>{if(pointer?.[0]!=e.pointerId)return;let s=W/innerWidth*1.45;p.dx=cl(pointer[3]+(e.clientX-pointer[1])*s/U);p.dy=cl(pointer[4]+(e.clientY-pointer[2])*s/V)}
cv.onlostpointercapture=()=>pointer=null
function add(n){score+=n;if(health>0&&!practice&&score>high){high=score;$('best').textContent=pad(high);try{localStorage.sky39=high}catch{}}}
function pop(e,color,n=20){
 for(let i=0;i<n;i++){let a=random()*tau,v=random()*1.5,l=.18+random()*.55;fx.push({x:e.x,y:e.y,z:e.z||1,vx:v*cos(a),vy:v*sin(a),l,m:l,color:i%3?color:'#fff7bc'})}
 if(n>=16){tone(0,950,.36,.28);tone(132,32,.28,.31);shake=max(shake,.045)}
}
function hurt(){
 if(inv>0||clear||burst>0)return
 health--;combo=0;inv=1.75;shake=.22;flash=-.42;pop(p,'#ff6446');tone(312,33,.39,.16,'sawtooth')
 if(!health)panel('lost','MISSION FAILED','SCORE　'+pad(score)+'\nSTAGE 0'+(lv+1)+' の先頭から再挑戦できます','リトライ',()=>begin(lv))
}
function volley(e,count){
 for(let j=0;j<count;j++){let a=t*2+j*tau/max(1,count-1),r=j?.52:0,d=(e.b?(lv?1.38:1.6):1.65)
 fire.push({x:e.x,y:e.y,z:e.z,vx:(p.x+r*cos(a)-e.x)/d,vy:(p.y+r*sin(a)-e.y)/d,vz:(1-e.z)/d})}
 tone(390,105,.16,.05,'triangle')
}
function spawn(){
 let k=wave++,count=k%4==3?2:3+lv
 for(let j=0;j<count;j++){
 let x=(j-(count-1)/2)*.46,y=.6*sin(k*2+j*.77),type=k%4==3?2:k%2,hp=type==2?8:3
 foes.push({x,y,z:5.4+j*.49,x0:x,y0:y,a:k+j*.52,type,hp,shoot:j%2==0||lv})}
}
function step(d){
 time+=d;t+=d;if(t-d<durationFor()-3&&t>=durationFor()-3)announce('boss');inv-=d;burst-=d;shake=max(0,shake-d);flash*=Math.exp(-7*d);charge=min(1,charge+d/13);chain-=d;if(chain<0)combo=0
 let h=(keys.ArrowRight||keys.KeyD||0)-(keys.ArrowLeft||keys.KeyA||0),v=(keys.ArrowDown||keys.KeyS||0)-(keys.ArrowUp||keys.KeyW||0)
 p.dx=cl(p.dx+h*d*2.55);p.dy=cl(p.dy+v*d*3.2);let a=1-Math.exp(-12*d);roll+=(cl((p.dx-p.x)*3)-roll)*a;p.x+=(p.dx-p.x)*a;p.y+=(p.dy-p.y)*a
 animate(d);hoopsStep(d);let duration=durationFor()
 if(!clear&&t>(lv?1:2.7)+wave*(lv?2.5:2.8)&&t<duration-4)spawn()
 if(!boss&&!clear&&t>=duration){let hp=lv==2?162:lv?138:104;boss={x:0,y:0,z:5,b:true,hp,max:hp,cd:2.4,age:0};foes.push(boss);beat=0;if(ac)next=ac.currentTime;soundtrack();tone(220,55,1,.27,'sawtooth')}
 for(let e of foes){
 e.hit=max(0,(e.hit||0)-d)
 if(e.b){let u=e.age+=d;e.z=max(2.16,e.z-d*1.6);e.x=.84*sin(u*(lv?1.24:.96));e.y=.58*cos(u*1.47)-.17
 if(lv&&e.hp<e.max*(lv==2?1.01:.6)&&floor(u*6)!==floor((u-d)*6)){
 let a=lv==2?sin(u*.86)*5:u*3.25;fire.push({x:e.x,y:e.y,z:e.z,vx:(.86*cos(a)-e.x)/1.55,vy:(.78*sin(a)-e.y)/1.55,vz:(1-e.z)/1.55})}
 if((e.cd-=d)<0){e.cd=(lv?.84:1.12)*(e.hp<e.max*.45?.74:1);volley(e,lv?7:5)}}
 else{e.z-=d*(lv?1.15:1.04);e.x=e.x0+.28*sin(e.a+e.z*1.5);e.y=e.y0+.23*cos(2*e.z+e.a)
 if(lv&&e.type==1&&!e.flank&&e.z<2.9){e.flank=true;volley(e,2)}
 if(e.z<3.7&&e.shoot){volley(e,e.type==2?3:1);e.shoot=false}
 if(e.z<=1&&!e.pass){e.pass=true;if(hypot(e.x-p.x,e.y-p.y)<.21)hurt()}}
 }
 if(!health)return
 foes=foes.filter(e=>e.z>.6)
 for(let f of fire){f.x+=d*f.vx;f.y+=d*f.vy;f.z+=d*f.vz;if(f.z<=1&&!f.pass){f.pass=true;if(hypot(f.x-p.x,f.y-p.y)<.155)hurt()}}
 if(!health)return
 fire=fire.filter(f=>f.z>.74)
 let target=null,dist=Infinity
 for(let e of foes){let r=hypot(e.x-p.x,e.y-p.y);if(e.z>1&&r<(burst>0?3:e.b?.57:.42)&&r+.065*e.z<dist){target=e;dist=r+.065*e.z}}
 p.target=target
 shot=clear?0:shot-d
 if(!clear&&shot<=0){
 shot+=burst>0?.052:.098;let e=target||{x:p.x,y:p.y,z:5}
 lasers.push({x:p.x,y:p.y,to:{...e},l:.105,strong:burst>0})
 gun()
 if(target){tone(1580,580,.06,.07);e.hit=.066;e.hp--;pop(e,'#5ffaff',3)
 if(e.hp<=0){
 foes.splice(foes.indexOf(e),1);p.target=null;combo++;chain=3;add(e.b?25000:(e.type==2?600:200)*min(10,combo));charge=min(1,charge+.035);impact(e.b);pop(e,'#ff8126',e.b?120:27)
 if(e.b){stopTrack(.16);victory();shot=0;hoops=[];clear=3.6;fire=[];boss=null;shake=.4;flash=.8;tone(0,1200,.98,.58);tone(108,22,.97,.54)}
 }}
 }
 for(let f of fx){f.x+=f.vx*d;f.y+=f.vy*d;f.vy+=d*1.4;f.z=max(.63,f.z-d*.48);f.l-=d}
 fx=fx.filter(f=>f.l>0);lasers=lasers.filter(f=>(f.l-=d)>0)
 if(clear){clear-=d;if(clear<=0){if(lv===2)startRoll();else if(practice)results();else{checkpoint=score;begin(lv+1)}}}
}
function poly(color,...pts){c.fillStyle=color;c.beginPath();for(let i=0;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);c.closePath();c.fill()}
function line(color,w,...pts){c.strokeStyle=color;c.lineWidth=w;c.beginPath();for(let i=0;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);c.stroke()}
function rect(col,x,y,w,h){c.fillStyle=col;c.fillRect(x,y,w,h)}
function dot(col,x,y,r){c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,tau);c.fill()}
function glow(x,y,r,color){if(!(r>0))return;let g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'#ffffff');g.addColorStop(.19,color);g.addColorStop(1,color+'00');rect(g,x-r,y-r,r*2,r*2)}
function ring(col,x,y,r,w){c.beginPath();c.arc(x,y,r,0,tau);c.strokeStyle=col;c.lineWidth=w;c.stroke()}
function px(x,z){return X+(x*U*1.44-shoulder)/z}
// Y is the vanishing line. Preserve the controls at the player plane z=1.
let cameraHeight,playerPlane,shoulder
function setCamera(){
 const low=(p.y+1)*.5
 // Shift towards the cannon as the reticle approaches the player's silhouette.
 const h=sat((.56-p.y)/1.36)
 shoulder=S*.238*h*h*(3-2*h)
 X=W*.5-.44*U*p.x+shoulder*(.5-.5*p.x)
 Y=H*(.166+.403*low+.048*contact)
 playerPlane=H*.522-.045*H*contact
 const feet=playerPlane+V+S*.108
 cameraHeight=feet-Y+H*(.62*(1-low)+.075*(1-contact))
}
function py(y,z){return Y+(playerPlane+y*V-Y)/z}
function ground(z){return Y+cameraHeight/z}
// Continue the road from the last detailed slab to the true vanishing point.
// The subpixel overlap keeps the two surfaces joined while the slabs scroll.
function distantRoad(z){
 const bottom=ground(z),overlap=.85
 function taper(l,r,col){
  poly(col,X,Y-.5,px(l,z),bottom,px(l,z),bottom+overlap,px(r,z),bottom+overlap,px(r,z),bottom)
 }
 const tint=c.createLinearGradient(0,Y,0,bottom)
 tint.addColorStop(0,['#788480','#676581','#c0adb0'][lv])
 tint.addColorStop(1,['#474848','#182036','#696f7c'][lv])
 taper(-1.38,1.38,tint)
 for(const s of [-1,1]){
  taper(1.2*s,1.22*s,'#ffffe79c')
  taper(1.29*s,1.38*s,'#343f51')
  taper(1.31*s,1.36*s,['#ced2ba','#ffc873','#66efff'][lv])
  if(lv===2)taper(.55*s,.555*s,'#80efff')
 }
 if(!lv)taper(-.008,.008,'#f2b748aa')
}
// Canvas fallback: keep distant plots visible beyond the last detailed row.
function distantFields(z,index){
 const farY=ground(z)-Y
 const haze=c.createLinearGradient(0,Y,0,Y+farY)
 haze.addColorStop(0,'#748f62');haze.addColorStop(1,'#8c9f48')
 rect(haze,0,Y,W,farY+1)
 c.save()
 for(let row=13;row>=0;row--){
  const near=z+row,far=near+1,a=ground(far),b=ground(near)
  c.globalAlpha=.85*(z/near)**2
  const left=floor((shoulder-X*far)/(1.44*U*1.37))
  const right=Math.ceil((shoulder+(W-X)*far)/(1.44*U*1.37))
  for(let j=left;j<right;j++){
   const x=j*1.37,u=x+1.37
   const col=['#aeb250','#669238','#77972c','#719936','#879a41','#678639','#bdbe5e'][floor(rnd((index+row)*11+j)*7)]
   poly(col,px(x,far),a,px(u,far),a,px(u,near),b+.5,px(x,near),b+.5)
  }
 }
 c.restore()
}
function terrain(){
 let horizon=Y,w=max(W*1.14,H*1.43),left=(W-w)/2-p.x*.052*W
 rect('#1855ac',0,0,W,H)
 // Keep the skyline at a constant scale and pan with the horizon.
 const skyHeight=H*.67
 if(sky.naturalWidth)c.drawImage(sky,0,lv*418+2,1254,[409,400,405][lv],left,horizon-skyHeight+(lv?0:skyHeight*13/409),w,skyHeight)
 rect(lv?'#121c57':'#83b942',0,horizon,W,H)
 let travel=flight,offset=travel%1,index=floor(travel)
 let hd=surfaceRender?.(horizon,travel)
 if(!hd&&lv&&sky.naturalWidth){
 c.save()
 for(let i=0;i<48;i++){
 let y=i/48,u=horizon+(H-horizon)*y,r=sin(i*17+time*3)*y*W*.029
 c.globalAlpha=.28+.19*rnd(i)
 c.drawImage(sky,0,lv*418+390-y*185+rnd(i)*12,1254,6,left+r,u,w,1+(H-horizon)/48)}
 c.restore()
 }
 if(!lv&&!hd)distantFields(17-offset,index+17)
 distantRoad(17-offset)
 for(let i=16;i>=0;i--){
 let z=i-offset,z2=z+1,near=max(.35,z),a=ground(z2),b=ground(near),n=i+index
 if(a>H*1.15)continue
 if(i===0){causeway(near,z2,a,b,n);continue}
 if(!hd){
 if(!lv){
 for(let j=-11;j<11;j++){
 let x=j*1.37,xx=x+1.37;if(px(x,z2)>W*1.2||px(xx,z2)<-W*.2)continue;let col=['#aeb250','#669238','#77972c','#719936','#879a41','#678639','#bdbe5e'][floor(rnd(n*11+j)*7)]
 poly(col,px(x,z2),a,px(xx,z2),a,px(xx,near),b+1,px(x,near),b+1)
 if(z<7)for(let v=1;v<24;v++){
 let w=x+1.37*v/24
 line(v%4?'#243e1c46':'#fff9a252',S*.009/near,px(w,z2),a,px(w,near),b)
 }
 line('#56812a',max(1,S*.008/near),px(x,z2),a,px(x,near),b)
 }
 line('#518738',S*.009/near,0,b,W,b)
 }else{
 rect('#0b104633',0,a,W,b-a+1)
 for(let j=0;j<46;j++){let f=rnd(n*33+j),y=a+(b-a)*rnd(n*229+j);rect(['#696aff','#54cfff','#c270ff','#394799'][j%4],f*W,y,S*.076/near,S*.004/near)}
 }
 let k=sin(n*.32)*.58,l=sin((n+1)*.32)*.58
 if(!lv)for(let [r,col] of (lv?[[.44,'#555390'],[.41,'#10142f'],[.015,'#ff9e29']]:[[.47,'#dece99'],[.41,'#33afd8'],[.34,'#248ec2']])){
 poly(col,px(l-r,z2),a,px(l+r,z2),a,px(k+r,near),b+1,px(k-r,near),b+1)}
 if(!lv)for(let j=0;j<10;j++){
 let u=rnd(n*33+j),z3=near+(z2-near)*u,bx=px(k+(l-k)*u+.58*(rnd(n*54+j)-.5),z3)
 rect('#ecffff9c',bx,ground(z3),S*.051/z3,S*.002/z3)
 }
 }
 causeway(near,z2,a,b,n)
 if(lv==2&&n%15==0){
 let r=S*2.08/near
 c.save();c.translate(px(0,near),b);c.scale(1,.89)
 for(let k=0;k<3;k++){
 c.beginPath();c.arc(0,0,r*(1+.037*k),PI,tau);c.strokeStyle=['#83f3ff','#364455','#e1ccab'][k];c.lineWidth=r*.035;c.stroke()}
 c.restore()}
 sceneryRow(n,near)
 }
 let mist=c.createLinearGradient(0,horizon-H*.04,0,horizon+H*.085);mist.addColorStop(0,"#ffffff00");mist.addColorStop(.43,lv==2?'#ffdfaa65':lv?'#7685ff55':'#d7f9ff66');mist.addColorStop(1,'#ffffff00');rect(mist,0,horizon-H*.07,W,H*.16)
 for(let i=0;i<68;i++){let z=(rnd(i)*4+time*1.65)%2.1+.18,x=sin(i*52)*1.8,y=cos(i*52)*1.55;line('#eafdff61',S*.0017,px(x,z),py(y,z),px(x,z+.19),py(y,z+.19))}
}
function enemy(e){
 let x=px(e.x,e.z),y=py(e.y,e.z),r=S/e.z*(e.b?.0066:e.type==2?.0026:.0019),gold=e.b&&lv==1,red=lv==2?'#a867ff':gold?'#ffab30':'#ff285c'
 c.save();c.translate(x,y);c.scale(r,r);c.rotate(.18*sin(t*3+e.x*5))
 if(e.b&&lv==2){
 c.save();c.rotate(t*.72)
 for(let i=0;i<3;i++){
 c.rotate(tau/3)
 poly('#261451',-12,-25,-27,-82,0,-115,25,-81,10,-27)
 poly('#dddffa',0,-115,-25,-81,-7,-44)
 poly('#986aff',0,-115,24,-81,2,-64)
 glow(0,-81,14,'#19e8ff')
 }
 ring('#50ebff',0,0,85,1);c.restore()}
 if(gold){
 for(let s of [-1,1]){
 c.save();c.scale(s,1)
 for(let j=0;j<4;j++){
 c.rotate(.22+.035*sin(t*4))
 poly('#101129',18,6,63,-52,115,-61,77,-21,48,-7)
 poly('#b07432',28,1,68,-48,113,-60,77,-29)
 poly('#ffe89a',64,-45,112,-60,86,-44)
 line('#ff376c',1.4,28,1,74,-24,100,-42)
 glow(74,-24,7,'#ff2653')}
 c.restore()}
 }
 if(e.b){
 c.save();c.rotate(t*.65)
 for(let j=0;j<(lv?8:6);j++){c.rotate(tau/(lv?8:6));let a=63+sin(3*t)*7
 poly('#100d34',-7,-30,-11,-a,2,-a-17,10,-a,6,-30)
 poly(red,-5,-34,-7,-a,1,-a-13,0,-49);poly('#eeeaff',0,-49,1,-a-13,7,-a)
 glow(0,-43,7,red)}c.restore();ring(red,0,0,47,1.4)
 }
 for(let s of [-1,1]){
 c.save();c.scale(s,1)
 poly('#160f33',0,2,27,-20,57,-26,42,-6,50,14,16,9,9,18,0,19)
 poly('#624884',12,0,28,-17,55,-25,30,-3)
 poly(red,18,2,52,-22,39,-5,43,7)
 poly('#fff7e4',26,-5,55,-25,39,-10)
 poly('#323560',14,4,29,-2,45,12,21,7)
 if(e.b||e.type==2){poly('#16172f',12,3,30,3,40,37,14,16);poly(red,24,7,37,32,30,9)}
 glow(31,1,9,red);c.restore()}
 dot('#191533',0,0,18);ring('#9985c2',0,0,16,2);ring(red,0,0,12,3);glow(0,0,17,red);dot('#fff',0,0,5)
 if(e.hit)glow(0,0,46,'#fff6c0')
 c.restore()
}
function label(str,x,y,size,align='center',color='white'){
 c.save();c.fillStyle=color;c.textAlign=align;c.font='italic 900 '+size+'px Arial,sans-serif';c.shadowColor='#05142e';c.shadowBlur=size*.24;c.shadowOffsetY=size*.07;c.fillText(str,x,y);c.restore()
}
function draw(){
 c.setTransform(1,0,0,1,0,0);rect(lv?'#161d50':'#428dcc',0,0,W,H)
 setCamera()
 c.save();c.translate(W*.5+shake*S*(random()-.5)*.09,H*.5+shake*S*(random()-.5)*.09);c.rotate(-roll*.009);c.scale(1.05,1.05);c.translate(-W*.5,-H*.5)
 terrain();hoopsDraw()
 foes.sort((a,b)=>b.z-a.z).forEach(enemy)
 for(let f of lasers){let e=f.to,j=1-f.l/.105;c.globalAlpha=min(1,f.l*22)
 for(let s of [-1,1]){let x=px(f.x,1)+(.044+s*.004)*S,y=py(f.y,1)-.068*S,a=px(e.x,e.z),b=py(e.y,e.z)
 for(let w of [8,3])line(w==3?'white':f.strong?'#ffbb19':'#14ebff',S*w*.001,x+(a-x)*j,y+(b-y)*j,a,b)}
 c.globalAlpha=1}
 for(let f of fx){let x=px(f.x,f.z),y=py(f.y,f.z);c.globalAlpha=f.l/f.m;line(f.color,S*.009/f.z,x,y,x-S*f.vx*.036/f.z,y-S*f.vy*.025/f.z)}
 c.globalAlpha=1
 let e=p.target||{x:p.x,y:p.y,z:2.45},x=px(e.x,e.z),y=py(e.y,e.z),r=S*(e.b?.076:.043)
 c.save();c.translate(x,y);c.rotate(t);ring('#05233a88',0,0,r,S*.004);ring(p.target?'#ffea52':'#deffff',0,0,r,S*.002)
 for(let i=0;i<4;i++){c.rotate(PI/2);rect('white',-S*.002,r*.75,S*.004,r*.52)}c.restore()
 runner()
 for(let f of fire){let x=px(f.x,f.z),y=py(f.y,f.z),r=.030*S/f.z;glow(x,y,2.2*r,'#ff1240');dot('#d90037',x,y,r);ring('#fffcbb',x,y,r,.003*S);dot('#fff7da',x,y,.51*r)}
 c.restore()
 if(abs(flash)>.02){c.globalAlpha=abs(flash);rect(flash>0?'#acffff':'#ff1635',0,0,W,H);c.globalAlpha=1}
 let m=.04*S
 if(noticeTime>0)label(notice,W*.5,H*.231,m*.72,'center','#80ffea')
 label((practice?'TRAINING   /   ':'')+(contact>.7?'RUN':'AIR'),m,H*.935,m*.54,'left')
 let progress=min(1,t/(durationFor()))
 if(!boss&&!clear){
 rect('#061c3e88',W*.34,H*.949,W*.32,m*.09)
 rect('#c8faff',W*.34,H*.949,W*.32*progress,m*.09)
 glow(W*.34+W*.32*progress,H*.949,m*.35,'#46edff')}
 
 label(pad(score),m,m*1.65,m,'left')
 for(let i=0;i<6;i++){let x=m+i*m*.83,y=m*2;poly(i<health?(health>2?'#53ffea':'#ff5a36'):'#15264b',x,y,x+m*.7,y,x+m*.6,y+m*.25,x-m*.1,y+m*.25)}
 if(combo>1)label(combo+' CHAIN',m,m*3,m*.58,'left','#ffec69')
 if(boss){rect('#190d36',W*.28,H*.152,W*.44,m*.22);rect('#ff3158',W*.28,H*.152,W*.44*boss.hp/boss.max,m*.22);label(lv==2?'CHRONOS':lv?'KAGUTSUCHI':'RAIJIN',W/2,H*.14,m*.58)}
 else if(W>H)label(lv==2?'03   /   NEO TOKYO  2126':lv?'02   /   TOKYO':'01   /   YAMAGATA',W/2,m*1.6,m*.65)
 if(t<(lv?2.6:3.46)||clear||t>(durationFor()-3)&&!boss&&t<(durationFor())){
 label(clear?'STAGE CLEAR':t<4?(lv==2?'03   NEO TOKYO':lv?'02   TOKYO':'01   YAMAGATA'):'WARNING',W/2,H*.36,S*.077)
 label(clear?(practice||lv===2?'作戦完了':'NEXT   /   '+(lv===0?'TOKYO':'NEO TOKYO')):t<4?(lv==2?'西 暦 ２１２６ 年　 /　 軌 道 都 市':lv?'東 京 都　 /　 東 雲 ・ 東 京 湾':'山 形 県　 /　 酒 田 ・ 庄 内 平 野'):'大型機接近',W/2,H*.425,S*.032)}
 $('pulse').textContent=charge>=1?'BURST':floor(charge*100)+'%';$('pulse').style.background='conic-gradient(#007fabde '+charge*360+'deg,#021735a6 0)'
}
let last=0
function padControl(d){
 if(!navigator.getGamepads)return
 let a
 try{a=navigator.getGamepads()[0]}catch{return}
 if(!a)return
 let axis=x=>abs(x)>.15?x:0
 let move=(i,j,k)=>axis(a.axes[i]||0)+(a.buttons[j]?.pressed?1:0)-(a.buttons[k]?.pressed?1:0)
 if(mode=='play'){
 p.dx=cl(p.dx+move(0,15,14)*d*2.7);p.dy=cl(p.dy+move(1,13,12)*d*3)
 if(a.buttons[0]?.pressed||a.buttons[7]?.pressed)bomb()}
 let pressed=a.buttons[9]?.pressed
 if(pressed&&!padControl.held){if(mode==='credits')results();else if(mode=='title')$('start').click();else if(mode=='play'||mode=='pause')pause();else $('yes').click()}
 padControl.held=pressed
}
function loop(now){let wall=(now-last)/1000,d=min(.11,wall);last=now;padControl(d);if(mode=='play'){music();while(d>0&&mode=='play'){step(min(d,.016));d-=.016}if(mode==='play')draw()}else if(mode==='credits')endingFrame(min(.6,wall));requestAnimationFrame(loop)}
requestAnimationFrame(loop)
