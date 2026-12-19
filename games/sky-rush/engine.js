function makeSurface(){
 const surface=document.createElement('canvas'),g=surface.getContext('webgl',{alpha:false,antialias:false,depth:false})
 if(!g)return null
 const program=g.createProgram()
 function attach(type,src){
 let shader=g.createShader(type);g.shaderSource(shader,src);g.compileShader(shader)
 if(!g.getShaderParameter(shader,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(shader))
 g.attachShader(program,shader)}
 attach(g.VERTEX_SHADER,'attribute vec2 pos;varying vec2 v;void main(){v=pos*.5+.5;gl_Position=vec4(pos,0.,1.);}')
 attach(g.FRAGMENT_SHADER,`precision highp float;
 varying vec2 v;
 uniform vec4 view; uniform float cameraX;
 uniform vec4 data;
 uniform sampler2D panorama;
 float hash(vec2 p){
 vec3 p3=fract(p.xyx*vec3(.1031,.103,.0973));p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
 float noise(vec2 p){
 vec2 a=floor(p),b=fract(p);b=b*b*(3.-2.*b);
 return mix(mix(hash(a),hash(a+vec2(1,0)),b.x),mix(hash(a+vec2(0,1)),hash(a+1.),b.x),b.y);}
 void main(){
 float depth=view.w/max(.001,1.-v.y*data.w-view.y);
 float x=(v.x-view.x)*depth/view.z+cameraX;
 float z=data.x+depth;
 float night=data.y;
 float bank=abs(x-.58*sin(.32*z))+.014*noise(vec2(x,z)*13.);
 vec2 p=vec2(x,z);
 vec3 col;
 if(night>.5||bank<.45){
 float wave=noise(p*vec2(9.,62.)+data.z*.4)*.6+noise(p*vec2(22.,145.))*.4;
 float u=.5+(v.x-.5)*.86+(wave-.5)*.17;
 float a=clamp(.902-.48*(1.-v.y)+.065*(wave-.5),.15,.94);
 vec3 refl=texture2D(panorama,vec2(u,(night+a)/3.)).rgb;
 if(night>1.5){col=mix(vec3(.27,.32,.42),refl,.63);col+=.22*wave;}else if(night>.5){
 col=mix(vec3(.008,.037,.145),refl,.37+.21*wave);
 float neon=pow(noise(vec2(u*64.,4.)),6.)*(.55+wave);
 col+=mix(vec3(.15,.7,1.),vec3(1.,.055,.36),noise(vec2(u*12.,1.)))*neon;
 col+=vec3(.55,.64,1.)*exp(-abs(u-.726)*27.)*wave;
 }else{
 col=mix(vec3(.01,.33,.48),refl,.21+.49*wave);
 col+=smoothstep(.66,.8,wave)*.72;
 col=mix(col,vec3(.8,.87,.67),smoothstep(.398,.449,bank));}
 }else{
 vec2 cell=p*vec2(.91,1.1);
 float id=hash(floor(cell));
 vec2 edge=abs(fract(cell)-.5);
 float crop=sin(x*186.+id*27.)*.026+noise(p*55.)*.15+noise(p*7.)*.08;
 col=mix(vec3(.14,.405,.075),vec3(.878,.797,.182),id)+crop;
 col*=.81+.2*noise(p*.74);
 col=mix(col,vec3(.175,.328,.067),smoothstep(.473,.489,max(edge.x,edge.y)));
 if(edge.y>.493)col=vec3(.79,.735,.476);
 if(bank<.483)col=vec3(.67,.64,.43);
 }
 gl_FragColor=vec4(col,1.);}`)
 g.linkProgram(program);if(!g.getProgramParameter(program,g.LINK_STATUS))return null
 g.useProgram(program)
 let b=g.createBuffer();g.bindBuffer(g.ARRAY_BUFFER,b);g.bufferData(g.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),g.STATIC_DRAW)
 let a=g.getAttribLocation(program,'pos');g.enableVertexAttribArray(a);g.vertexAttribPointer(a,2,g.FLOAT,false,0,0)
 let cam=g.getUniformLocation(program,'cameraX'),view=g.getUniformLocation(program,'view'),data=g.getUniformLocation(program,'data'),ready=false
 let tex=g.createTexture();g.bindTexture(g.TEXTURE_2D,tex)
 for(let k of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(g.TEXTURE_2D,k,g.CLAMP_TO_EDGE)
 g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR)
 return (horizon,travel)=>{
 if(g.isContextLost()||!sky.naturalWidth)return false
 if(!ready){g.texImage2D(g.TEXTURE_2D,0,g.RGB,g.RGB,g.UNSIGNED_BYTE,sky);ready=true}
 let w=min(W,1280),h=Math.round(w*H/W*.64)
 if(surface.width!=w||surface.height!=h){surface.width=w;surface.height=h;g.viewport(0,0,w,h)}
 g.uniform1f(cam,shoulder/(1.44*U))
 g.uniform4f(view,X/W,Y/H,1.44*U/W,(ground(1)-Y)/H)
 g.uniform4f(data,travel,lv,time,1-horizon/H)
 g.drawArrays(g.TRIANGLES,0,3)
 c.drawImage(surface,0,horizon-1,W,H-horizon+2)
 return true}
}
let surfaceRender=null
try{surfaceRender=makeSurface()}catch(err){console.warn(err)}
let hoops=[],gateTime=0,notice='',noticeTime=0,flight=0,trail=[],practice=false
function hoopsStep(d){
 flight+=d*(burst>0?6.1:3.8+contact*.8+lv*.16)
 let x=px(p.x,1),y=py(p.y,1)
 trail.unshift({x,y,r:roll});if(trail.length>19)trail.pop()
 noticeTime-=d
 if(t>gateTime&&!boss&&!clear&&t<(durationFor()-4)){
 let n=floor(t/6)
 hoops.push({x:.64*sin(2.5*n),y:.55*cos(4*n),z:5.4})
 gateTime=t+6
 }
 for(let e of hoops){
 e.z-=d*1.38
 if(e.z<=1&&!e.pass){
 e.pass=true
 if(hypot(e.x-p.x,e.y-p.y)<.36){
 charge=min(1,charge+.32);add(1500);noticeTime=1.45
 notice=health<6?'REPAIR   +1':'ENERGY   +32%';health=min(6,health+1)
 pop(e,'#57ffef',12)
 for(let j=0;j<3;j++)tone([660,830,990][j],[660,830,990][j],.35,.18,'sine',(ac?.currentTime||0)+j*.075,true)
 }}
 }
 hoops=hoops.filter(e=>e.z>.74&&!e.pass)
}
function hoopsDraw(){
 for(let e of hoops){
 let x=px(e.x,e.z),y=py(e.y,e.z),r=S*.164/e.z
 c.save();c.translate(x,y);c.rotate(t*1.7);ring('#052d5377',0,0,r,r*.115);ring('#49ffe7',0,0,r,r*.067)
 for(let j=0;j<8;j++){c.rotate(PI/4);poly('#eaffff',-.1*r,r*1.06,0,r*.88,.1*r,r*1.06);glow(0,r,r*.13,'#00ffee')}
 c.restore()
 rect('#aaffef',x-r*.23,y-r*.06,r*.46,r*.12);rect('#aaffef',x-r*.06,y-r*.23,r*.12,r*.46)}
}
let musicBuffers=[],musicNode=null,musicGain=null,musicRequest=0
const loadingTracks=[]
function loadTrack(id){
 if(musicBuffers[id])return Promise.resolve(musicBuffers[id])
 const context=ac
 if(!loadingTracks[id])loadingTracks[id]=fetch((id>=3?'boss':'rush')+(id%3)+'.m4a')
  .then(r=>{if(!r.ok)throw Error('track');return r.arrayBuffer()})
  .then(a=>context.decodeAudioData(a))
  .then(b=>musicBuffers[id]=b)
  .catch(()=>null).finally(()=>{loadingTracks[id]=null})
 return loadingTracks[id]
}
function stopTrack(fade=.1){
 musicRequest++
 if(!musicNode)return
 const end=ac.currentTime+fade,v=musicGain.gain
 v.cancelScheduledValues(ac.currentTime)
 v.setValueAtTime(v.value,ac.currentTime);v.linearRampToValueAtTime(0,end)
 musicNode.stop(end);musicNode=null;musicGain=null
}
function soundtrack(){
 if(!ac)return
 const duel=!!boss,id=lv+(duel?3:0)
 stopTrack(duel?.18:.04)
 if(clear)return
 const request=musicRequest,channel=musicGain=ac.createGain()
 channel.gain.value=.62;channel.connect(out)
 function play(buf){
  if(!buf||request!==musicRequest||mode!=='play'||clear)return
  const node=ac.createBufferSource()
  node.buffer=buf;node.loop=true;node.connect(channel)
  if(duel){
   channel.gain.setValueAtTime(.07,ac.currentTime)
   channel.gain.linearRampToValueAtTime(.52,ac.currentTime+.16)
  }
  node.start(0,(duel?boss.age:t)%buf.duration)
  musicNode=node
 }
 if(musicBuffers[id])play(musicBuffers[id])
 else loadTrack(id).then(play)
 if(!duel)loadTrack(lv+3)
}
