// Pure movement helpers, kept independent from rendering and input devices.
export function resolveMovement(position, dx, dz, colliders, bounds, radius = .32) {
  let {x,z} = position;
  const steps = Math.max(1, Math.ceil(Math.hypot(dx,dz) / (radius * .65)));
  const blocked = (px,pz) => colliders.some(b => {
    const qx = Math.max(b.x-b.hx, Math.min(px,b.x+b.hx));
    const qz = Math.max(b.z-b.hz, Math.min(pz,b.z+b.hz));
    return (px-qx)**2 + (pz-qz)**2 < radius*radius;
  });
  for(let i=0;i<steps;i++) {
    const nx = Math.max(bounds.minX+radius, Math.min(bounds.maxX-radius,x+dx/steps));
    if(!blocked(nx,z)) x=nx;
    const nz = Math.max(bounds.minZ+radius, Math.min(bounds.maxZ-radius,z+dz/steps));
    if(!blocked(x,nz)) z=nz;
  }
  return {x,z};
}

export function movementVector(strafe, forward, yaw, distance) {
  const length = Math.max(1,Math.hypot(strafe,forward));
  const s=strafe/length*distance, f=forward/length*distance;
  return {x:Math.cos(yaw)*s-Math.sin(yaw)*f,z:-Math.sin(yaw)*s-Math.cos(yaw)*f};
}

export function nearestSpot(spots,x,z,limit=Infinity) {
  let result=null, nearest=limit;
  for(const spot of spots) {
    const d=Math.hypot(spot.x-x,spot.z-z);
    if(d<nearest) {nearest=d;result={...spot,distance:d};}
  }
  return result;
}
