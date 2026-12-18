const torso=new Image();torso.src='v2.webp'
const durationFor=()=>[42,48,54][lv]
const sat=a=>min(1,max(0,a))
let gait=0,contact=0,landing=0,stepMark=0
function animate(d){
 let old=contact
 contact+=(sat((p.y-.68)*5)-contact)*(1-Math.exp(-20*d))
 if(old<.72&&contact>=.72){landing=1;shake=max(.08,shake);tone(116,33,.19,.28)}
 if(old>.52&&contact<=.52){tone(210,720,.28,.09,'triangle');tone(0,1700,.28,.11)}
 landing=max(0,landing-d*4.5)
 gait+=d*(burst>0?20:15)
 if(floor(gait/PI)!=stepMark){stepMark=floor(gait/PI);if(contact>.7){tone(115,50,.1,.12);tone(0,970,.075,.08)}}
}
function section(ax,ay,bx,by,w,h,armor){
 c.save();c.translate(ax,ay);c.rotate(-Math.atan2(bx-ax,by-ay))
 let l=hypot(ax-bx,ay-by),g=c.createLinearGradient(-w,0,w,0)
 let cols=armor?['#4b6477','#fafafa','#b5c4cb','#576673','#25303d']:['#060f1d','#455366','#202732','#07111e','#687282']
 cols.forEach((v,i)=>g.addColorStop(i*.25,v))
 dot('#152030',0,0,w);poly(g,-w,0,w,0,h,l,-h,l);dot('#0a121c',0,l,h)
 if(armor){poly('#132235',-w*.6,0,w*.5,0,h*.44,l*.64,-h*.34,l*.64);rect('#57f5ff',-h*.55,l*.37,h*1.1,1.8)}
 c.restore()
}
function runner(){
 let x=px(p.x,1),y=py(p.y,1),s=S*.00138,q=contact,A=gait,bob=q*(4*cos(2*A)+7*landing)
 c.save();c.translate(x,y);c.scale(s,s)
 c.save();c.translate(0,78+(1-q)*93);c.scale(1,.23)
 c.globalAlpha=q*.68;let g=c.createRadialGradient(0,0,1,0,0,58);g.addColorStop(0,'#05090f');g.addColorStop(1,'#02050900');dot(g,0,0,58);c.restore()
 if(inv>0&&floor(time*10)%2)c.globalAlpha=.67
 if(p.target&&hypot(px(p.target.x,p.target.z)-x,py(p.target.y,p.target.z)-y)<S*.075)c.globalAlpha=.55
 c.translate(q*sin(A)*2,bob);c.rotate(roll*(.38-.24*q)+.045*q*sin(A))
 for(let j of [-1,1]){
 let a=A+(j<0?PI:0),swing=sin(a),lift=max(0,-cos(a)),k=j*(10+3*swing),ky=34-q*(11*max(0,swing)+6*lift)-(1-q)*(j>0?14:4)
 let fx=j*(12+(1-q)*10+5*swing*q)-roll*10,fy=68-q*(39*lift+9*swing*swing+bob)-(1-q)*((j>0?33:15)+6*sin(t*5+j))
 section(j*8,0,k,ky,9,6,false);section(k,ky,fx,fy,7,5,true)
 c.save();c.translate(fx,fy);c.rotate(.22*j);let h=10+lift*7*q
 poly('#101826',-6,-6,5,-6,7,h-2,3,h,-5,h,-7,5)
 rect('#637180',-5,-3,10,3);rect('#061123',-4,0,8,h-1)
 for(let a=2;a<h;a+=4)rect('#394651',-4,a,8,1)
 rect('#3afaff',-5,1,10,2)
 if(q<.96){c.globalAlpha*=1-q;glow(0,4,14,'#02cdff');poly('#8cffffcc',-4,4,4,4,-roll*18,42+6*sin(41*t))}
 c.restore()
 }
 poly('#111a28',-17,-9,17,-9,14,8,0,13,-14,8)
 c.save();c.rotate(q*.07*sin(A)+.024*cos(shot*62))
 if(torso.naturalWidth)c.drawImage(torso,-39,-76,83,80)
 else{section(0,-4,0,-48,16,22,true);dot('#171a20',0,-62,13);section(28,-36,28,-9,12,12,true)}
 for(let i=0;i<16;i++){
 let f=i/16,a=sin(t*16-i*.61),b=sin(t*16-(i+1)*.61),dx=-4.2-roll*2,dy=2.8+q
 poly(i%3?'#f43b25':'#be1620',-6+i*dx,-50+i*dy+5*a,-6+(i+1)*dx,-50+(i+1)*dy+5*b,-3+(i+1)*dx,-40+(i+1)*dy+5*b-f*6,-3+i*dx,-40+i*dy+5*a-f*6)}
 glow(30,-24,8+sat(shot/.098)*8,burst>0?'#ff9727':'#29eaff');c.restore()
 if(inv>0||burst>0)ring(burst>0?'#ffe789':'#adffff',0,0,82+sin(12*t)*4,1.4)
 c.restore()
 if(q>.4)for(let i=0;i<16;i++){
 let u=(time*2.9+rnd(i))%1,z=x+(rnd(i+11)-.5)*S*(.04+u*.22),b=y+S*(.1+u*.11)
 line(lv?'#ffe694ac':'#fffbe6aa',S*.002,z,b,z+(z-x)*.12,b+S*.015*u)}
}
