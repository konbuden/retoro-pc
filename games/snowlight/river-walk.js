// Reopen the existing fictional storehouse/river district without changing the
// finished café. Low upward faces provide contact with the actual snow geometry.
export function openRiverWalk(THREE,scene,world,ground){
  const box=(name,x0,x1,z0,z1)=>({name,x:(x0+x1)/2,z:(z0+z1)/2,hx:(x1-x0)/2,hz:(z1-z0)/2});
  world.colliders=world.colliders.filter(c=>!c.name?.startsWith('CafeInterior / west boundary'));
  world.colliders.push(
    box('River route / west of main street',-53,-8.6,-28,29.55),
    box('River route / behind café',-53,-11.3,29.55,56),
    box('River route / behind south neighbour',-11.3,-8.6,40.45,56),
    box('River route / north end of main street',-37,4,-86,-36)
  );
  world.bounds={minX:-52.5,maxX:4,minZ:-85,maxZ:55.85};
  const bins=new Map(),v=[new THREE.Vector3(),new THREE.Vector3(),new THREE.Vector3()];
  const transform=new THREE.Matrix4(),instance=new THREE.Matrix4();
  const surfaces=new Set([world.surfaces.snow,world.surfaces.packed,world.surfaces.road,world.surfaces.wet]);
  const town=scene.getObjectByName('Snowlight town');town.updateMatrixWorld(true);
  // The old town-wide snow base covered the lower river plane. End that base
  // at the retaining wall, leaving the existing water physically exposed.
  const basePosition=new THREE.Vector3(),baseScale=new THREE.Vector3(),baseRotation=new THREE.Quaternion();
  town.traverse(o=>{if(!o.isInstancedMesh||o.material!==world.surfaces.snow)return;
    for(let i=0;i<o.count;i++){
      o.getMatrixAt(i,instance);instance.decompose(basePosition,baseRotation,baseScale);
      if(Math.abs(baseScale.x-180)<.01&&Math.abs(baseScale.z-220)<.01){
        basePosition.x=9.75;baseScale.x=126.5;instance.compose(basePosition,baseRotation,baseScale);
        o.setMatrixAt(i,instance);o.instanceMatrix.needsUpdate=true;
      }
    }
    o.computeBoundingBox();o.computeBoundingSphere();
  });
  // Snow-sky reflections must not turn the river into another white snowfield.
  town.traverse(o=>{if(o.isMesh&&o.position.x===-62&&o.position.y===-.35){
    o.name='Winter river';o.material.color.set(0x132d36);o.material.metalness=0;
    o.material.roughness=.7;o.material.envMapIntensity=.1;
  }});
  function addMesh(mesh,matrix){
    const g=mesh.geometry,p=g.attributes.position,index=g.index;
    for(let i=0;i<(index?index.count:p.count);i+=3){
      for(let j=0;j<3;j++)v[j].fromBufferAttribute(p,index?index.getX(i+j):i+j).applyMatrix4(matrix);
      const [a,b,c]=v,den=(b.z-c.z)*(a.x-c.x)+(c.x-b.x)*(a.z-c.z);
      if(den>=-1e-9||Math.max(a.y,b.y,c.y)>.8||Math.min(a.y,b.y,c.y)<-.3)continue;
      const x0=Math.max(-53,Math.min(a.x,b.x,c.x)),x1=Math.min(4,Math.max(a.x,b.x,c.x));
      const z0=Math.max(-86,Math.min(a.z,b.z,c.z)),z1=Math.min(24,Math.max(a.z,b.z,c.z));
      if(x0>x1||z0>z1)continue;
      const t={a:a.clone(),b:b.clone(),c:c.clone(),den};
      for(let x=Math.floor(x0/2);x<=Math.floor(x1/2);x++)for(let z=Math.floor(z0/2);z<=Math.floor(z1/2);z++){
        const key=x+','+z;if(!bins.has(key))bins.set(key,[]);bins.get(key).push(t);
      }
    }
  }
  town.traverse(mesh=>{if(!mesh.isMesh||!mesh.visible||!surfaces.has(mesh.material))return;
    if(mesh.isInstancedMesh){for(let i=0;i<mesh.count;i++){mesh.getMatrixAt(i,instance);transform.multiplyMatrices(mesh.matrixWorld,instance);addMesh(mesh,transform);}}
    else addMesh(mesh,mesh.matrixWorld);
  });
  const oldHeight=ground.heightAt.bind(ground),oldSurface=ground.surfaceAt.bind(ground);
  ground.heightAt=(x,z)=>{
    const old=oldHeight(x,z);if(old!=null)return old;
    let height=null;
    for(const t of bins.get(Math.floor(x/2)+','+Math.floor(z/2))||[]){
      const {a,b,c,den}=t,u=((b.z-c.z)*(x-c.x)+(c.x-b.x)*(z-c.z))/den;
      const w=((c.z-a.z)*(x-c.x)+(a.x-c.x)*(z-c.z))/den;
      if(u>=-1e-6&&w>=-1e-6&&u+w<=1.000001)height=Math.max(height??-Infinity,u*a.y+w*b.y+(1-u-w)*c.y);
    }
    return height;
  };
  ground.surfaceAt=(x,z)=>oldSurface(x,z)||(x>=-46&&x<=0&&z>=-34&&z<=-30?'packed':world.groundAt(x,z));
  return {contactBins:bins.size,route:[[-5.75,35.7],[-5.75,-32],[-43,-32],[-43,-46],[-51.25,-46],[-51.25,-71]]};
}
