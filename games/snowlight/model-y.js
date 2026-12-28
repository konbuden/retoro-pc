// Model Y refresh, metres, +Z forward. Loft the shoulders, glass and roof
// together so the belt line flows from the liftgate to the nose.
export function modelY(T,car,mesh,detail,collapse){
  const mat=(color,roughness=.55,metalness=.12)=>new T.MeshStandardMaterial({color,roughness,metalness,side:T.DoubleSide});
  const paint=mat(0xc6d0da,.32,.32),glass=mat(0x142331,.19,.49),black=mat(0x101419,.72),rim=mat(0x879098,.28,.72);
  paint.envMapIntensity=.26;glass.envMapIntensity=.37;
  const seam=mat(0x445261,.63);
  const led=new T.MeshBasicMaterial({color:0xebf9ff}),red=new T.MeshBasicMaterial({color:0xff3023});
  const box=(m,x,y,z,a,b,c,r=.012)=>mesh(detail.beveledBox(a,b,c,r),m,car,x,y,z);
  // z, half width, shoulder height, roof height, roof half width
  const stations=[[-2.395,.68,.74,.78,.55],[-2.33,.835,1.02,1.09,.66],[-2.14,.914,1.09,1.15,.69],[-1.84,.952,1.11,1.24,.7],[-1.46,.958,1.12,1.4,.715],[-1,.945,1.08,1.54,.727],[-.53,.94,1.034,1.608,.732],[0,.936,1,1.61,.723],[.39,.94,.98,1.525,.722],[.82,.947,.963,1.302,.742],[1.21,.955,.94,1.036,.772],[1.51,.957,.93,.965,.755],[1.96,.91,.85,.88,.712],[2.26,.817,.771,.797,.649],[2.388,.652,.69,.709,.568]];
  const profile=new T.CatmullRomCurve3(stations.map(([z,x,y])=>new T.Vector3(x,y,z)),false,'catmullrom');
  const canopy=new T.CatmullRomCurve3(stations.map(([z,,,y,x])=>new T.Vector3(x,y,z)),false,'catmullrom');
  const groups=new Map();
  function quad(m,a,b,c,d){
    if(!groups.has(m))groups.set(m,[]);
    groups.get(m).push(...a,...b,...c,...a,...c,...d);
  }
  let last;
  for(let i=0;i<=112;i++){
    const {x:w,y,z}=profile.getPoint(i/112),top=canopy.getPoint(i/112);
    const dz=Math.abs(Math.abs(z)-1.445),arch=dz<.436?.36+Math.sqrt(.436**2-dz**2):.217;
    const row=[];
    for(const s of [-1,1]){
      const pts=[[s*w*.92,.183,z],[s*w*.975,arch,z],[s*w,arch+.045,z],[s*w,y-.082,z],[s*w*.982,y,z],[s*w*.958,y+.02,z],[s*top.x,top.y-.023,z],[s*top.x*.91,top.y,z],[0,top.y+.023,z]];
      const sideWindow=z> -1.78&&z<1.1&&Math.abs(z+.16)>.046&&Math.abs(z+1.2)>.033;
      const mats=[black,black,paint,paint,paint,sideWindow?glass:z> -1.78&&z<1.1?black:paint,paint,z> -1.95&&z<1.19?glass:paint];
      if(last){
        const old=last[row.length];
        for(let j=0;j<mats.length;j++){
          if(j===0&&dz<.44)continue;
          const face=[old[j],pts[j],pts[j+1],old[j+1]];
          quad(mats[j],...(s>0?face.reverse():face));
        }
      }
      row.push(pts);
    }
    if(i===0||i===112)for(let k=0;k<8;k++)quad(k<2?black:paint,row[0][k],row[1][k],row[1][k+1],row[0][k+1]);
    last=row;
  }
  for(const [m,coords] of groups){
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(coords,3));g.computeVertexNormals();mesh(g,m,car,0,0,0);
  }
  box(black,0,.205,0,1.64,.085,4.45);
  box(black,0,.354,2.39,1.27,.165,.034);
  box(black,0,.701,2.39,1.31,.078,.04);
  box(led,0,.713,2.416,1.32,.028,.018,.006);
  box(black,0,.823,-2.394,1.42,.174,.035);
  box(red,0,.863,-2.416,1.41,.027,.018,.005);
  box(black,0,1.133,-2.166,1.52,.05,.171);
  for(const s of [-1,1]){
    box(led,s*.715,.739,2.34,.207,.032,.033,.007).rotation.y=s*.62;
    box(black,s*.735,.535,2.315,.217,.126,.052).rotation.y=s*.64;
    box(led,s*.744,.551,2.337,.144,.045,.053).rotation.y=s*.64;
    box(red,s*.748,.88,-2.352,.225,.067,.043).rotation.y=-s*.7;
    box(black,s*.92,.236,0,.072,.093,2.04);
    for(const [x,z,h] of [[.947,.928,.91],[.941,-.16,.965],[.951,-1.22,1.06]]){
      const bottom=z< -1?.78:.28;
      box(seam,s*x,(bottom+h)/2,z,.012,h-bottom,.013,.004);
    }
    box(black,s*.977,1.036,.86,.217,.105,.169,.046);
    for(const z of [-1.13,.014])box(black,s*.942,.91,z,.018,.031,.17,.006);
  }
  box(black,0,.477,-2.395,.467,.166,.016,.006);
  box(paint,0,.477,-2.407,.405,.136,.017,.005);
  box(paint,0,.435,2.42,.401,.144,.018,.005);
  const wheels=[];
  for(const s of [-1,1])for(const z of [-1.445,1.445]){
    const wheel=new T.Group();wheel.position.set(s*.831,.366,z);car.add(wheel);
    const disc=(m,r,d,x)=>{mesh(new T.CylinderGeometry(r,r,d,32),m,wheel,s*x,0,0).rotation.z=Math.PI/2;};
    disc(black,.37,.234,0);disc(rim,.264,.02,.116);disc(black,.244,.022,.12);disc(rim,.068,.033,.127);
    for(let j=0;j<10;j++){
      const t=j*Math.PI/5;
      mesh(new T.BoxGeometry(.018,.168,.052),rim,wheel,s*.139,.154*Math.cos(t),.154*Math.sin(t)).rotation.x=t+.22;
    }
    collapse(wheel);wheels.push(wheel);
  }
  collapse(car,new Set(wheels));
  return distance=>{for(const wheel of wheels)wheel.rotation.x+=distance/.37;};
}
