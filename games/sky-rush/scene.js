const scenery=new Image();scenery.src='scenery.webp'
const frames=[[46,3,447,480],[505,113,518,340],[1025,23,502,455],[103,504,311,502],[616,515,301,492],[1130,495,294,513]]
const pavements=[]
const walls=new Image();walls.src='walls.webp'
// All corners use the same pinhole projection as the guard rail.
function building(kind,x,z,height){
 const house=kind===1,side=Math.sign(x)
 const width=house?.345:min(.69,.26+height*.25)
 const depth=width*(house?1.43:.92),back=z+depth
 const inner=x-side*width/2,outer=x+side*width/2
 const a=px(inner,z),b=px(outer,z),d=px(inner,back),e=px(outer,back)
 if(min(a,b,d,e)>W+2||max(a,b,d,e)<-2)return
 const y=ground(z),v=ground(back),h=S*height/z,k=h*z/back
 const l=min(a,b),w=abs(b-a),m=house?.683:1
 const face=house?[744,34,444,563]:kind===3?[19,640,590,594]:[644,640,590,594]
 const tex=house?[53,222,590,374]:face
 const levels=house?1:max(1,Math.round(h/w))
 c.save()
 c.globalAlpha=sat((16.5-z)/3)
 if(!house){
 c.save();c.translate(l,y);c.scale(1,-.32);c.globalAlpha*=.21
 c.drawImage(walls,...face,0,0,w,h);c.restore()
 poly('#74869b',a,y-h,b,y-h,e,v-k,d,v-k)
 }else{
 poly('#28361166',a,y,b,y,b+side*w*.5,y+h*.048,a+side*w*.2,y+h*.048)
 }
 // Receding wall: interpolate inverse depth in screen space.
 const span=abs(d-a),count=min(44,Math.ceil(span/4))
 poly(house?'#493c33':'#283754',a,y,d,v,d,v-m*k,a,y-m*h)
 for(let i=0;i<count;i++){
 const f=i/count,g=(i+1)/count
 const q=f*z/(back-f*depth),r=g*z/(back-g*depth)
 const X0=a+(d-a)*f,X1=a+(d-a)*g
 const dh=(h+(k-h)*(f+g)*.5)*m/levels
 for(let j=0;j<levels;j++){
 const top=y+(v-y)*f-(h+(k-h)*f)*m*j/levels
 const rise=(v-y-(k-h)*m*(j+.5)/levels)/count
 c.save();c.transform(X1-X0,rise,0,dh,X0,top)
 c.drawImage(walls,tex[0]+tex[2]*q,tex[1],tex[2]*(r-q),tex[3],0,-1.003,1+.7*count/span,1.006)
 c.restore()
 }}
 poly(side>0?'#07133059':'#17234535',a,y,d,v,d,v-m*k,a,y-m*h)
 if(house){
 const ridge=(a+b)/2,far=(d+e)/2
 const lip=a-side*w*.104,tip=d-side*abs(e-d)*.104
 poly('#48474e',lip,y-h*.61,tip,v-k*.61,far,v-k,ridge,y-h)
 for(let j=1;j<8;j++){
 const f=j/8
 line('#aca8a358',h*.006,lip+(ridge-lip)*f,y-h*(.61+.39*f),tip+(far-tip)*f,v-k*(.61+.39*f))
 }
 c.drawImage(walls,691,30,550,337,l-w*.119,y-h*1.007,w*1.238,h*.6)
 c.drawImage(walls,744,366,444,231,l,y-h*.411,w,h*.411)
 }else{
 for(let j=0;j<levels;j++)c.drawImage(walls,...face,l,y-h*(j+1)/levels,w,h/levels+.45)
 rect('#ebc9a585',l,y-h,w,max(.55,h*.004))
 }
 c.restore()
}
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
 if(kind===1||kind===3||kind===4){if(walls.naturalWidth)building(kind,x,z,height);return}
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
