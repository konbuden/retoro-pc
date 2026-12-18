const billing=[
 ['ディレクター','KENYA'],
 ['デザイン','Astra6.3'],
 ['制作','Astra6.3'],
 ['開発・テスト','Astra6.3'],
 ['スペシャルサンクス','スペースハリアー']
]
let elapsed=0,codaBeat=0,codaNext=0
function results(){
 mode='win'
 $('skip').hidden=true
 panel('win',practice?'TRAINING CLEAR':'ALL CLEAR',(practice?'訓練完了！':'山形から東京、そして2126年へ。全作戦完了！')+'\nFINAL SCORE　'+pad(score)+'　 /　 BEST　'+pad(high),'もう一度飛ぶ',()=>begin(practice?lv:0))
 $('replay').hidden=lv!==2
}
function startRoll(){
 mode='credits';pointer=null;keys={};elapsed=codaBeat=0
 $('pulse').hidden=$('pause').hidden=$('shade').hidden=true
 $('skip').hidden=false
 if(ac){
  audio()
  if(musicNode){musicNode.stop();musicNode=null}
  codaNext=ac.currentTime+.08
 }
}
document.getElementById('skip').onclick=results
document.getElementById('replay').onclick=startRoll
function coda(){
 if(!ac||mute)return
 if(codaNext<ac.currentTime-.25)codaNext=ac.currentTime
 while(codaNext<ac.currentTime+.15&&codaBeat<80){
 const j=codaBeat%8,b=floor(codaBeat/8),root=[48,50,47,52,45,50,48,50,55,55][b]
 const chord=[0,([2,3,4].includes(b)?3:4),7,14]
 const freq=n=>440*2**((n-69)/12)
 if(!j){
 for(let n of chord)tone(freq(root+n),freq(root+n)*1.004,3,.14,'triangle',codaNext,true)
 tone(freq(root-12),freq(root-12),2.4,.25,'sine',codaNext)
 }
 if(b<9){
 let f=freq(root+12+chord[[0,2,1,2,3,2,1,2][j]])
 tone(f,f,.58,.085,'sine',codaNext,true)
 if(j===0||j===3||j===5){
 let m=freq(root+24+chord[[2,1,0][j===0?0:j===3?1:2]])
 tone(m,m,1.38,.095,'triangle',codaNext,true)}
 }
 codaNext+=.25;codaBeat++
 }
}
function endingFrame(d){
 if(document.hidden)return
 elapsed+=d;coda()
 time+=d;flight+=d*(.84+1.1*Math.exp(-elapsed))
 p.x+=(-.46-p.x)*(1-Math.exp(-d*1.45))
 p.y+=(-.15+.09*sin(elapsed*.47)-p.y)*(1-Math.exp(-d*1.6))
 contact*=Math.exp(-d*6);roll=0;inv=burst=shot=0
 setCamera();terrain()
 const f=sat(elapsed/1.3),end=sat((elapsed-19.4)/1.6)
 c.save();c.globalAlpha=.54*f
 rect('#051125',0,0,W,H);c.restore()
 c.save()
 const x=px(p.x,1),y=py(p.y,1),scale=.26+.74*Math.exp(-elapsed*.56)
 c.translate(x,y);c.scale(scale,scale);c.translate(-x,-y);runner();c.restore()
 c.save()
 const unit=min(H,W*.98),h=unit*.305
 const at=H*.99-elapsed*(H+4*h)/16
 c.textAlign='center';c.shadowColor='#01112a';c.shadowBlur=unit*.013
 for(let i=0;i<billing.length;i++){
 let y=at+i*h
 if(y<-.12*H||y>H)continue
 c.globalAlpha=sat((H-y)/(.17*H))*sat((y-.035*H)/(.17*H))
 c.font='700 '+max(13,unit*.031)+'px sans-serif';c.fillStyle='#90faff'
 c.fillText(billing[i][0],W/2,y)
 c.font='bold '+max(22,unit*.059)+'px sans-serif';c.fillStyle='white'
 c.fillText(billing[i][1],W/2,y+max(30,unit*.078))
 }
 c.globalAlpha=sat((elapsed-15.4)/1.2)
 label('SKY RUSH',W/2,H*.49,unit*.112)
 label('THANK YOU FOR PLAYING',W/2,H*.49+unit*.079,unit*.035,'center','#9afaff')
 c.restore()
 c.save();c.globalAlpha=f
 rect('#030a16',0,0,W,H*.055);rect('#030a16',0,H*.945,W,H*.055)
 c.globalAlpha=end;rect('#03132e',0,0,W,H);c.restore()
 if(elapsed>=21)results()
}
