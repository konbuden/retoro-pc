// Start the static server, then run: node tests/snowlight-quality.cjs
const {chromium}=require('playwright');
const assert=require('node:assert/strict');

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try {
    const base=process.env.SNOWLIGHT_URL||'http://127.0.0.1:3000/games/snowlight/';
    const page=await browser.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
    await page.route('**/quality-fixture',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><link rel="icon" href="data:,">'}));
    await page.goto(new URL('/quality-fixture',base).href);
    const result=await page.evaluate(async base=>{
      const T=await import(base+'vendor/three.module.js');
      const {configureSurfaceQuality}=await import(base+'surface-quality.js');
      const {loadPhotographicMaterials}=await import(base+'materials.js');
      const renderer=new T.WebGLRenderer({antialias:false});renderer.setSize(96,96);
      renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.06;document.body.append(renderer.domElement);
      const scene=new T.Scene(),camera=new T.PerspectiveCamera(60,1,.1,30);camera.position.set(0,0,3);
      scene.background=new T.Color('#50616b');scene.add(new T.HemisphereLight(0xffffff,0x59616c,1.5));
      const light=new T.DirectionalLight(0xffffff,1.2);light.position.set(2,3,4);scene.add(light);
      const matte=new T.MeshStandardMaterial({color:'#bac5cb',roughness:.9,vertexColors:true});
      const geo=new T.BoxGeometry(1,1,1),count=geo.attributes.position.count;
      geo.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(count*3).fill(.72),3));
      const mesh=new T.Mesh(geo,matte);scene.add(mesh);
      // Exercise the real world-space texture/normal injection rather than a test copy.
      const loaded=await loadPhotographicMaterials(T,renderer,scene,{snow:matte});
      const callback=matte.onBeforeCompile,normal=matte.normalMap,map=matte.map;
      const glass=new T.MeshPhysicalMaterial({transparent:true,opacity:.11,roughness:.12});
      const metal=new T.MeshStandardMaterial({metalness:.85,roughness:.65});
      const emissive=new T.MeshStandardMaterial({emissive:'#ffad69',emissiveIntensity:.6,roughness:.9});
      const mirror=new T.ShaderMaterial({vertexShader:'void main(){gl_Position=vec4(position,1.);}',fragmentShader:'void main(){gl_FragColor=vec4(1.);}'});
      const group=new T.Mesh(geo,[matte,glass,metal,emissive,mirror]);group.visible=false;scene.add(group);
      const modes=[],pixels=[];let fast;
      for(const quality of ['low','auto','high','low']){
        configureSurfaceQuality(T,scene,quality);
        if(quality==='low'&&!fast)fast=mesh.material;
        const selected=mesh.material;
        modes.push({quality,phong:Boolean(selected.isMeshPhongMaterial),original:selected===matte,cached:selected===fast,vertexColors:selected.vertexColors,map:selected.map===map,normal:selected.normalMap===normal,callback:selected.onBeforeCompile===callback,retained:group.material[1]===glass&&group.material[2]===metal&&group.material[3]===emissive&&group.material[4]===mirror,shared:group.material[0]===selected,anisotropy:map.anisotropy});
        renderer.render(scene,camera);const pixel=new Uint8Array(4),gl=renderer.getContext();gl.readPixels(48,48,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);pixels.push({quality,pixel:[...pixel],error:gl.getError()});
      }
      const gl=renderer.getContext(),debug=gl.getExtension('WEBGL_debug_renderer_info');
      const gpuRenderer=debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
      renderer.dispose();return {loaded,modes,pixels,gpuRenderer};
    },base);
    assert.deepEqual(errors,[],'no shader or runtime errors');
    assert.deepEqual(result.loaded.failed,[],'real PBR maps and HDR loaded');
    for(const row of result.modes){
      assert.equal(row.original,row.quality==='high');assert.equal(row.phong,row.quality!=='high');
      for(const key of ['vertexColors','map','normal','callback','retained','shared'])assert.equal(row[key],true,`${row.quality} preserves ${key}`);
      assert.equal(row.anisotropy,row.quality==='high'?8:row.quality==='auto'?2:1);
      if(row.quality!=='high')assert.equal(row.cached,true,'fast variant reused across modes');
    }
    for(const row of result.pixels){assert.equal(row.error,0);assert.equal(row.pixel[3],255);assert.ok(row.pixel[0]>5&&row.pixel[0]<250,'surface has shaded finite colour');}
    console.log(JSON.stringify(result,null,2));
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
