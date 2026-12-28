import {noise} from './thaw.js';

// Sample in 3D so the sides and poles of a crown have no texture seam.
function grain(x,y,z){
  return .45*noise(x+.47*y,z-.28*y)+.35*noise(y+.41*z,x-.36*z)+.2*noise(z+.28*x,y);
}
const smooth=v=>{v=Math.min(1,Math.max(0,v));return v*v*(3-2*v);};

export function winterFoliage(T,group){
  const material=new T.MeshPhongMaterial({vertexColors:true,specular:0x08090a,shininess:5});
  // Break up the snow line at twig scale in local space, including on
  // the far side when seen from the entrance. Fade subpixel detail.
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 crownPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\ncrownPoint=position;');
    shader.fragmentShader=`
      varying vec3 crownPoint;
      float fleck(vec3 p){
        p=fract(p*.1031);
        p+=dot(p,p.yzx+33.33);
        return fract((p.x+p.y)*p.z);
      }
      float cluster(vec3 p){
        vec3 cell=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        vec3 a=vec3(1,0,0),b=a.zxy,c=a.yzx;
        return mix(mix(mix(fleck(cell),fleck(cell+a),f.x),mix(fleck(cell+b),fleck(cell+a+b),f.x),f.y),
                   mix(mix(fleck(cell+c),fleck(cell+a+c),f.x),mix(fleck(cell+c+b),fleck(cell+a+b+c),f.x),f.y),f.z);
      }
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float detail=1.-smoothstep(.018,.073,length(fwidth(crownPoint)));
      float flecks=cluster(crownPoint*24.)*.63+cluster(crownPoint*62.)*.37;
      float frost=smoothstep(.47,.65,diffuseColor.g*.72+flecks-.06);
      vec3 deposit=mix(vec3(.043,.066,.05),vec3(.78,.84,.92),frost);
      diffuseColor.rgb=mix(diffuseColor.rgb,deposit,detail*.74);
    `);
  };
  const spruce=new T.Color(0x273429),tips=new T.Color(0x697056);
  const powder=new T.Color(0xf4f7ff),shadow=new T.Color(0x899bac);
  const color=new T.Color(),snow=new T.Color();
  function crown(x,y,z,w,h,d,conifer=false){
    const g=new T.SphereGeometry(1,conifer?22:112,conifer?12:68);
    const p=g.attributes.position,colors=[];
    for(let i=0;i<p.count;i++){
      const u=p.getX(i),v=p.getY(i),q=p.getZ(i);
      const a=x+u*w,b=y+v*h,c=z+q*d;
      const field=k=>grain(a*k,b*k,c*k);
      const branch=field(2.7),clump=field(7),fine=field(21);
      const lip=(conifer?1.65:1)*(.17*branch+.083*clump+.052*fine);
      // Broad cap above, broken deposits down the flanks and bare undersides.
      const cover=smooth((v+.24+branch*.89+clump*.86+fine*.65)*2.65);
      const depth=cover*(.035+.14*Math.max(v,0)+.042*clump);
      const push=lip+depth*.52;
      const droop=conifer?.27*(1-v*v)*w:0;
      p.setXYZ(i,u*Math.max(.09,w+push),v*(h+lip*.52)+depth-droop,q*Math.max(.09,d+push));
      color.copy(spruce).lerp(tips,.34+.36*fine);
      snow.copy(shadow).lerp(powder,smooth(.56+.48*v+.44*branch+.26*clump));
      color.lerp(snow,cover).multiplyScalar(.89+.1*v+.1*fine);
      colors.push(color.r,color.g,color.b);
    }
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();
    const mesh=new T.Mesh(g,material);mesh.position.set(x,y,z);
    mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);
  }
  return crown;
}
