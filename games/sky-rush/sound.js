const speech={}
function announce(id,delay=0){
 if(!ac||mute||typeof calls==='undefined')return
 if(!speech[id]){
 const data=atob(calls[id]),buf=ac.createBuffer(1,data.length/2,16000),ch=buf.getChannelData(0)
 for(let i=0;i<ch.length;i++)ch[i]=((data.charCodeAt(i*2)+256*data.charCodeAt(i*2+1))<<16>>16)/32768
 speech[id]=buf
 }
 const src=ac.createBufferSource(),mix=ac.createGain()
 src.buffer=speech[id];mix.gain.value=1.48;src.connect(mix);mix.connect(out)
 const start=ac.currentTime+delay,end=start+src.buffer.duration
 src.start(start)
 if(musicGain){
 let v=musicGain.gain
 v.setValueAtTime(.19,start);v.setValueAtTime(.19,end-.06);v.linearRampToValueAtTime(.62,end+.21)
 }
}
function gun(){
 if(!ac||mute)return
 let power=burst>0
 tone(power?1310:870,power?235:134,.114,.119,'triangle')
 tone(power?418:310,63,.086,.152)
 tone(0,4100,.047,.052)
}
function impact(large){
 if(!ac||mute)return
 for(let j=0;j<(large?5:1);j++){
 let at=ac.currentTime+j*.142
 tone(0,3800,.14,.17,'sine',at)
 tone(0,680,.49,.48,'sine',at+.023)
 tone(158-j*14,33,.42,.32,'triangle',at)
 }
}
function victory(){
 if(!ac||mute)return
 announce('clear',.85)
 let sequence=[64,67,71,74,76,79,83,88]
 for(let j=0;j<sequence.length;j++){
 const at=ac.currentTime+1.43+j*.109
 let f=440*2**((sequence[j]-69)/12)
 tone(f,f,j===7?.94:.33,.24,'triangle',at,true)
 tone(f/2,f/2,.37,.12,'sine',at)
 }
}

// Start the location call on each new sortie, never on pause/resume.
function stageCall(index){
 if(!ac||mute||typeof calls==='undefined')return
 let at=.04
 const line=index===0?['intro','shonai','ready']:[index===1?'wangan':'mirai','ready']
 for(const id of line){
  announce(id,at)
  at+=speech[id].duration+.14
 }
}
