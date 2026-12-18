const scenery=new Image();scenery.src='scenery.webp'
const frames=[[46,3,447,480],[505,113,518,340],[1025,23,502,455],[103,504,311,502],[616,515,301,492],[1130,495,294,513]]
const pavements=[]
function pavement(stage){
 if(pavements[stage])return pavements[stage]
 const tile=document.createElement('canvas')
 tile.width=768;tile.height=384
 const b=tile.getContext('2d')
 if(!b)return null
 const img=b.createImageData(768,384)
 const color=[[71,72,72],[24,32,54],[105,111,124]][stage]
 for(let x=0;x<768;x++){
 const u=x/768
 const wheel=Math.exp(-Math.pow((Math.abs(u-.5)% .2-.094)*29,2))
 const wet=stage===1?Math.pow(Math.abs(sin(x*.033)*cos(x*.103)),5)*33:0
 const edge=Math.pow(abs(u-.5)*2,6)
 const streak=4*rnd(x)+sin(x*.24)*1.6+sin(x*.06)*2
 for(let y=0;y<384;y++){
 const grain=(random()-.5)*(stage===2?10:31)
 let a=streak+grain-20*edge-wheel*10+sin(y*.18+x*.09)*2
 let reflection=wet*(.24+random())+Math.pow(1-abs(u-.5)*2,5)*(stage===2?90:18)
 const i=(y*768+x)*4
 for(let j=0;j<3;j++)img.data[i+j]=color[j]+a+reflection*(1-.13*j)
 img.data[i+3]=255
 }}
 b.putImageData(img,0,0)
 for(let i=0;i<270;i++){
 b.fillStyle=i%3?'#09091219':'#fff6df14'
 b.fillRect(random()*768,random()*384,random()*1.5,random()*42)}
 if(stage===2){
 b.fillStyle='#26384c88';b.fillRect(0,0,768,3)
 }
 pavements[stage]=tile;return tile
}
function causeway(z,z2,a,b,n){
 const tile=pavement(lv),w=1.38
 function strip(x1,x2,col,h=0){
 poly(col,px(x1,z2),a-h/z2,px(x2,z2),a-h/z2,px(x2,z),b-h/z+1,px(x1,z),b-h/z+1)}
 strip(-w,w,['#595c59','#202640','#828992'][lv])
 if(tile){
 const steps=min(36,max(1,Math.ceil((min(H,b)-a)/12)))
 for(let j=0;j<steps;j++){
 const y0=a+(b-a)*j/steps,y1=a+(b-a)*(j+1)/steps
 if(y0>H*1.12)break
 const far=cameraHeight/(y0-Y),near=cameraHeight/(y1-Y),m=(far+near)/2
 let start=max(0,(z2-far)*384)
 c.drawImage(tile,0,start,768,max(.01,(far-near)*384),px(-w,m),y0,px(w,m)-px(-w,m),y1-y0+1)
 }}
 for(let s of [-1,1]){
 const trim=['#e3e4d9','#ffc873','#3cffff'][lv]
 strip(s*1.2,s*1.22,'#fffde8c9')
 strip(s*1.29,s*1.38,'#152036')
 strip(s*1.31,s*1.36,'#8b989f')
 strip(s*1.32,s*1.33,trim)
 if(n%2===0)strip(s*.48,s*.496,'#ffffe7cf')
 if(lv===0)strip(s*.002,s*.008,'#f2b748cc')
 if(lv===2){
 strip(s*.55,s*.555,'#80efff')
 for(let x of [.46,.92]){
 strip(s*x,s*(x+.006),'#1122338c')
 strip(s*(x+.006),s*(x+.01),'#ebf9ff99')
 }
 }
 const x=s*1.33,h=S*(lv?.085:.055)
 line('#0d1727aa',max(.8,S*.012/z),px(x,z),b,px(x,z),b-h/z)
 line('#243040',max(.8,S*.011/z),px(x,z2),a-h/z2,px(x,z),b-h/z)
 line(trim,max(.6,S*.003/z),px(x,z2),a-h/z2,px(x,z),b-h/z)
 if(n%2===0)glow(px(x,z),b-h/z,S*(lv?.038:.013)/z,lv===1?'#ff8c38':lv?'#34ecff':'#ffe48a')
 }
}
function landmark(kind,x,z,height,ratio=1){
 if(!scenery.naturalWidth||!scenery.naturalHeight)return
 const [sx,sy,sw,sh]=frames[kind],h=S*height/z,w=h*sw/sh*ratio,left=px(x,z)-w/2,y=ground(z)
 if(left>W*1.1||left+w<-W*.1)return
 c.save()
 c.globalAlpha=min(1,.41+8/z)
 if(lv===0){
 c.save();c.translate(left+w*.48,y);c.scale(1,.125)
 let g=c.createRadialGradient(0,0,0,0,0,w*.72)
 g.addColorStop(0,'#142100ab');g.addColorStop(1,'#14210000')
 dot(g,0,0,w*.72);c.restore()
 }else{
 c.save();c.translate(0,y);c.scale(1,-.39);c.globalAlpha=.24
 c.drawImage(scenery,sx,sy,sw,sh,left,-h,w,h);c.restore()
 }
 c.drawImage(scenery,sx,sy,sw,sh,left,y-h,w,h)
 c.restore()
}
function sceneryRow(n,z){
 for(let s of [-1,1]){
 let seed=n+79*s,f=rnd(seed)
 if(!lv){
 landmark(n%6===0?1:0,s*(2.8+f*1.7),z+.36,.43+.3*rnd(seed*7))
 if(f<.84)landmark(f<.19?1:f<.52?0:2,s*(1.69+.95*rnd(seed+5)),z,f<.19?.32:.35+.29*rnd(seed+7))
 if(n%6===1){
 c.save();c.translate(px(2.6*s,z),ground(z));c.scale(S/z/100,S/z/100)
 poly('#c7cdd1',-2,0,-.5,-74,1,-74,2,0);c.translate(0,-74);c.rotate(time+n)
 for(let j=0;j<3;j++){c.rotate(tau/3);poly('#fff',0,0,2,-9,0,-31,-2,-8);dot('#ff5344',0,0,2)}
 c.restore()}
 }else if(lv===1){
 landmark(f<.45?3:4,s*(3.45+f),z+.55,.8+1.12*rnd(seed+81),.85)
 if(n%4!==1)landmark(f>.51?3:4,s*(1.94+.98*rnd(seed+1)),z,.51+1.12*rnd(seed+13),.86)
 if(n%3===0){
 const x=px(s*1.39,z),y=ground(z),h=S*.32/z
 line('#192438',h*.023,x,y,x,y-h,x-s*h*.36,y-h*1.08)
 glow(x-s*h*.36,y-h*1.08,h*.17,'#ffad58')
 }
 }else{
 landmark(5,s*(3.7+f*1.5),z+.55,1.25+1.58*rnd(seed+7),.71)
 if(n%3!==0)landmark(5,s*(1.98+.9*rnd(seed+4)),z,.85+1.13*f,.72+.31*rnd(seed+2))
 if(n%4===1)landmark(3,s*2.65,z,.54,.84)
 }
 }
}
