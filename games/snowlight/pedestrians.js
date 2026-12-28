// One stride is two steps. Solve hip and knee from a stationary support foot,
// then lift that foot and swing it past its partner for the next placement.
export function walkResident(p,time,height){
  const {sin,cos,PI,acos,atan2,hypot,min,max}=Math;
  const stride=.92,span=stride*10,travel=span/(.84+p.index*.045),turn=1.22;
  const t=(time+travel*.5+p.index*.7)%(2*(travel+turn)),out=t<travel+turn;
  const legTime=t%(travel+turn),distance=span*min(1,legTime/travel);
  const f=max(0,(legTime-travel)/turn),ease=f*f*(3-2*f);
  const sign=out?1:-1,heading=(out?0:PI)+PI*ease;
  const z=p.z+sign*(distance-span/2);
  const phase=distance/stride,weight=sin(PI*ease);
  const level=(x,z)=>height?.(x,z)??.066;
  const ground=level(p.x,z);
  p.group.rotation.y=heading;
  p.group.position.set(p.x,ground-.065-.012*cos(phase*4*PI),z);
  for(let i=0;i<2;i++){
    const u=(phase+i*.5)%1,step=max(0,(u-.5)*2);
    const reach=stride*(.25-u+step*step*(3-2*step))*(1-weight);
    const lift=.114*sin(step*PI)**2+.055*weight*(i?1:0);
    const lateral=p.legs[i].position.x;
    const footY=level(p.x+lateral*cos(heading)+reach*sin(heading),z+reach*cos(heading)-lateral*sin(heading));
    const drop=p.group.position.y+.69-footY-.06-lift;
    const bend=acos(min(1,max(0,hypot(drop,reach)/.62)));
    const thigh=-atan2(reach,drop)-bend;
    p.legs[i].rotation.x=thigh;
    p.knees[i].rotation.x=2*bend;
    p.ankles[i].rotation.x=-thigh-2*bend+.24*sin(2*PI*step);
    p.arms[i].rotation.x=.43*cos(2*PI*u)*(1-weight)-.035;
  }
}
