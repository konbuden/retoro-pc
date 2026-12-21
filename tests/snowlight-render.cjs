// Start the static server first, then run: node tests/snowlight-render.cjs
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try {
  const base=process.env.SNOWLIGHT_URL||'http://127.0.0.1:3000/games/snowlight/';
  const p=await b.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await p.route('**/render-fixture',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><link rel="icon" href="data:,">'}));
  await p.goto(new URL('/render-fixture',base).href);
  const values=await p.evaluate(async(base)=>{
   const T=await import(base+'vendor/three.module.js');const {createCinema}=await import(base+'cinema.js');
   const r=new T.WebGLRenderer();r.setSize(64,64);r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.06;document.body.append(r.domElement);
   const s=new T.Scene(),c=new T.PerspectiveCamera(60,1,.1,100);c.position.z=3;s.background=new T.Color('#8597a2');s.add(new T.HemisphereLight(0xffffff,0x334455,2));
   s.add(new T.Mesh(new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial({color:'#c2c5c3'})));
   const cinema=createCinema(T,r,c),gl=r.getContext(),out=[];
   for(const quality of ['auto','high','auto','high','low','auto']){cinema.setQuality(quality);cinema.resize(64,64,1);cinema.render(s,c,0);const pixel=new Uint8Array(4);gl.readPixels(32,32,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);out.push({quality,pixel:[...pixel],error:gl.getError()});}
   cinema.dispose();r.dispose();return out;
  },base);
  assert.deepEqual(errors,[]);for(const v of values){assert.equal(v.error,0);assert.ok(v.pixel[0]>50&&v.pixel[3]===255);}
  console.log(JSON.stringify(values));
 } finally {await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
