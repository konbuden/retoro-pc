// Local +Z is the cat's nose. Foot placement uses the same snow as the walker.
export function gardenCat(T,yard,height){
  const cat=new T.Group();cat.name='Courtyard tabby';yard.add(cat);
  const curve=new T.CatmullRomCurve3([
    [-1,5.4],[.93,4.8],[.62,2.25],[-1.54,1.94],[-2.55,3.9],
    [-3.31,6.45],[-1.4,7.15],[.78,6.56]
  ].map(([x,z])=>new T.Vector3(x,0,z)),true);
  const length=curve.getLength(),{sin,cos,PI}=Math;
  const fur=0xb9c3cc,cream=0xffffff,stripe=0x525a64,ink=0x201a15;
  const sphere=new T.SphereGeometry(1,12,9),ear=new T.ConeGeometry(1,1,5);
  const material=new T.MeshPhongMaterial({specular:0x080808});
  const parts=new T.InstancedMesh(sphere,material,50);
  parts.frustumCulled=false;cat.add(parts);
  const dummy=new T.Object3D();
  let n=0;
  function oval(color,x,y,z,w,h,d,rx=0){
    dummy.position.set(x,y,z);dummy.rotation.set(rx,0,0);dummy.scale.set(w,h,d);dummy.updateMatrix();
    parts.setMatrixAt(n,dummy.matrix);parts.setColorAt(n++,new T.Color(color));
  }
  const head=new T.Group();cat.add(head);
  function face(g,color,x,y,z,w,h,d){
    const mesh=new T.Mesh(g,new T.MeshPhongMaterial({color}));
    mesh.position.set(x,y,z);mesh.scale.set(w,h,d);head.add(mesh);return mesh;
  }
  face(sphere,fur,0,0,0,.092,.084,.081);
  for(const side of [-1,1]){
    face(ear,fur,.056*side,.073,-.012,.044,.099,.033).rotation.z=-side*.27;
    face(ear,0xb56b58,.056*side,.077,.003,.026,.06,.023).rotation.z=-side*.27;
    face(sphere,cream,.022*side,-.025,.066,.035,.028,.029);
    face(sphere,0xd9bd55,.042*side,.014,.07,.016,.015,.009);
    face(sphere,ink,.042*side,.014,.078,.008,.013,.005);
  }
  face(sphere,0x693a36,0,-.012,.094,.013,.008,.008);
  const shade=new T.Mesh(new T.CircleGeometry(1,24),new T.MeshBasicMaterial({
    color:0x263144,transparent:true,opacity:.19,depthWrite:false
  }));
  shade.rotation.x=-PI/2;shade.scale.set(.119,.254,1);shade.position.y=.009;cat.add(shade);
  let distance=0,pause=0,nextStop=2.55,speed=.59;
  function update(dt,time){
    pause=Math.max(0,pause-dt);
    speed+=((pause>0?0:.59)-speed)*(1-Math.exp(-dt*9));
    distance+=dt*speed;
    if(distance>=nextStop){pause=2.4;nextStop+=length/3;}
    const u=distance%length/length,p=curve.getPointAt(u),v=curve.getTangentAt(u);
    const base=height(p.x,p.z);
    cat.position.set(p.x,base,p.z);cat.rotation.y=Math.atan2(v.x,v.z);
    const phase=distance/.46*PI*2,motion=speed/.59;
    const back=.253+.009*cos(phase*2)*motion;
    head.position.set(0,back+.098,.245);
    head.rotation.set(.08+sin(time*2)*.055,(1-motion)*sin(time*2.2)*.84,0);
    n=0;
    oval(fur,0,back,0,.106,.112,.251);
    oval(cream,0,back-.052,-.008,.103,.079,.203);
    oval(cream,0,back-.018,.166,.088,.108,.084);
    oval(fur,0,back+.047,.181,.087,.096,.093);
    for(let j=-2;j<=2;j++)oval(stripe,0,back+.04,j*.059,.099-.006*j*j,.078-.005*j*j,.013);
    for(const side of [-1,1])for(const end of [-1,1]){
      const t=((phase/(2*PI)+(side>0?.5:0)+(end>0?.18:0))%1);
      const stride=t<.6?.138-.46*t:-.138+.276*(t-.6)/.4;
      const x=side*.063,z=end*.146+motion*stride;
      const floor=height(p.x+x*v.z+z*v.x,p.z-x*v.x+z*v.z)-base;
      const y=floor+.018+motion*(t<.6?0:.073*sin((t-.6)*PI/.4));
      const knee=z-end*.038-stride*motion*.42;
      oval(cream,x,y,z+.012,.034,.026,.049);
      for(const [a,b,c,d,r,col] of [[z,y,knee,y+.096,.027,cream],[knee,y+.096,end*.145,back,.048,fur]]){
        oval(col,x,(b+d)/2,(a+c)/2,r,Math.hypot(d-b,c-a)/2+.021,r,Math.atan2(c-a,d-b));
      }
    }
    for(let i=0;i<16;i++){
      const f=i/15,r=.033-.011*f;
      oval(i>13||i%4===2?stripe:fur,.074*f*sin(time*2+f),back+.318*f,
        -.19-.145*sin(f*2.5)+.036*f*f,r,.037,r);
    }
    parts.count=n;parts.instanceMatrix.needsUpdate=true;parts.instanceColor.needsUpdate=true;
  }
  update(0,0);
  return update;
}
