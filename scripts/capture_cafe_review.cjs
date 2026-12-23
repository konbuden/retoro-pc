// Same-trajectory review replay. This is intentionally separate from the game:
// it intercepts the served module for repeatable camera poses and captures the
// actual canvas plus the actual post-limiter Web Audio mix, in real time.
// It is NOT evidence of manual input performance; frame intervals are reported.
// Start the static server on 3000, then run this file with Playwright installed.
const {chromium}=require('playwright');
const fs=require('node:fs');
const path=require('node:path');
const {spawnSync}=require('node:child_process');

const base=process.env.SNOWLIGHT_REVIEW_ORIGIN||'http://127.0.0.1:3000';
const outDir=path.resolve(__dirname,'../review');
const width=960,height=540,duration=22; // 20-second route plus a two-second final hold
const keyframes=[
  {t:0,x:-5.95,z:40.5,yaw:.08,pitch:-.05},
  {t:1,x:-5.95,z:40.5,yaw:.08,pitch:-.05},
  {t:5,x:-6.35,z:36,yaw:.15,pitch:-.05},
  {t:7,x:-7.35,z:35.3,yaw:Math.PI/2,pitch:.04},
  {t:10,x:-7.35,z:35.3,yaw:Math.PI/2,pitch:.08},
  {t:12,x:-6.6,z:34.2,yaw:.6,pitch:-.42},
  {t:15,x:-4.85,z:33.3,yaw:-.35,pitch:-.55},
  {t:17,x:-3.2,z:33.5,yaw:-1.2,pitch:-.45},
  {t:18,x:-3.2,z:33.5,yaw:-1.2,pitch:-.45},
  {t:20,x:-3.2,z:33.5,yaw:1.92,pitch:0}
];

function replaySource(source){
  source="import {configureSurfaceQuality as __reviewSurfaces} from '/games/snowlight/surface-quality.js';\nimport {configureWindowQuality as __reviewWindows} from '/games/snowlight/window-quality.js';\nimport {trimCafeBackdrop as __reviewBackdrop} from '/games/snowlight/cafe-visibility.js';\n"+source;
  const first=source.indexOf('function animatePlayer(dt) {');
  const last=source.indexOf('\nfunction loop(now)',first);
  if(first<0||last<0)throw Error('Could not locate movement function for review fixture');
  const replacement=`
let __reviewPrevious=null,__reviewStepDistance=.39,__reviewFrameTrace=[];
window.__reviewWarmFrames=[];
window.__reviewCaptureTrace=()=>({frames:__reviewFrameTrace,audio:audio.getDiagnostics?.(),position:{...position}});
function animatePlayer(dt){
  const p=window.__reviewPose?.()||{t:0,x:-5.95,z:40.5,yaw:.08,pitch:-.05};
  const travel=__reviewPrevious?Math.hypot(p.x-__reviewPrevious.x,p.z-__reviewPrevious.z):0;
  const delta=__reviewPrevious?Math.max(.001,p.t-__reviewPrevious.t):1/60;
  const moving=travel/delta>.04;
  position={x:p.x,z:p.z};yaw=p.yaw;pitch=p.pitch;
  const ground=typeof cafeGround!=='undefined'?cafeGround:null;
  const surface=ground?.surfaceAt(position.x,position.z)||world.groundAt?.(position.x,position.z)||'snow';
  const groundY=ground?.heightAt(position.x,position.z)??.073;
  const eye=groundY+1.67;
  camera.position.set(position.x,eye,position.z);camera.rotation.set(pitch,yaw,0);
  if(typeof eyeY!=='undefined')eyeY=eye;
  if(typeof lastSurface!=='undefined')lastSurface=surface;
  totalDistance+=travel;
  if(moving){__reviewStepDistance+=travel;if(__reviewStepDistance>=.78){__reviewStepDistance%=.78;audio.step(surface,1);}}
  else __reviewStepDistance=.39;
  const traffic=world.getTraffic?.(position.x,position.z)||{};
  const shelter=position.x<-6.8&&position.z>29&&position.z<41;
  audio.update(delta,{x:position.x,z:position.z,yaw,moving,surface,shelter:shelter?.75:0,wind:.45+.2*Math.sin(p.t*.26),carDistance:traffic.distance??Infinity,carBearing:traffic.bearing});
  if(breath)breath.material.opacity=0;
  updateDistrict();
  if(window.__reviewCaptureStarted)__reviewFrameTrace.push({t:p.t,x:p.x,z:p.z,yaw,pitch,eyeY:eye,surface,moving,travel});
  __reviewPrevious={...p};
}
`;
  source=source.slice(0,first)+replacement+source.slice(last);
  source=source.replace("quality='auto'","quality='low'");
  source=source.replace('antialias:true','antialias:false');
  source=source.replace('renderer.setPixelRatio(pixelRatio);','pixelRatio=1;renderer.setPixelRatio(pixelRatio);');
  source=source.replace('renderer.compile(scene,camera);',`__reviewBackdrop(THREE,scene.getObjectByName('Snowlight town'));__reviewSurfaces(THREE,scene,'low');__reviewWindows(THREE,scene,'low');scene.fog=new THREE.Fog('#a4afb7',12,36);scene.traverse(o=>{if(!o.isMesh)return;for(const m of (Array.isArray(o.material)?o.material:[o.material]))for(const v of Object.values(m)){if(v&&v.isTexture&&v.anisotropy!==1){v.anisotropy=1;v.needsUpdate=true;}}});renderer.compile(scene,camera);`);
  source=source.replace('function loop(now) {','function loop(now) { window.__reviewWarmFrames.push(now);if(window.__reviewWarmFrames.length>120)window.__reviewWarmFrames.shift();');
  // Hold the same starting view during warmup in both versions.
  source=source.replace('snow=makeSnow();','position={x:-5.95,z:40.5};yaw=.08;pitch=-.05;\n  snow=makeSnow();');
  source=source.replace('cinema.render(scene,camera,time);','cinema.render(scene,camera,time);if(window.__reviewGrabFrame){renderer.getContext().finish();window.__reviewGrabFrame();}');
  return source;
}

const summarize=values=>{
  if(!values.length)return {count:0};
  const a=[...values].sort((x,y)=>x-y),median=a[Math.floor(a.length/2)],p95=a[Math.floor((a.length-1)*.95)];
  return {count:a.length,medianMs:+median.toFixed(2),p95Ms:+p95.toFixed(2),meanMs:+(a.reduce((x,y)=>x+y,0)/a.length).toFixed(2),fpsFromMedian:+(1000/median).toFixed(2)};
};

async function capture(browser,{name,url,baseline}){
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1});
  const page=await context.newPage();page.setDefaultTimeout(240000);
  const errors=[],warnings=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());else if(m.type()==='warning')warnings.push(m.text());});
  page.on('response',r=>{if(r.status()>=400)errors.push(`${r.status()} ${r.url()}`);});
  if(baseline)await page.addInitScript(()=>{
    const connect=AudioNode.prototype.connect;
    AudioNode.prototype.connect=function(destination,...rest){
      const result=connect.call(this,destination,...rest);
      if(destination===this.context.destination){
        const recording=this.context.createMediaStreamDestination();
        connect.call(this,recording);window.__baselineRecording=recording;
      }
      return result;
    };
  });
  await page.route('**/materials.js',async route=>{
    const response=await route.fetch();let body=await response.text();
    body=body.replaceAll('.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy())','.anisotropy=1');
    await route.fulfill({response,body});
  });
  await page.route('**/game.js',async route=>{
    const response=await route.fetch();const source=await response.text();
    await route.fulfill({response,body:replaySource(source)});
  });
  const raw=path.join(outDir,`${name}-raw.webm`),destination=path.join(outDir,`${name}.webm`);
  fs.writeFileSync(raw,Buffer.alloc(0));
  await page.exposeFunction('__saveReviewChunk',bytes=>fs.appendFileSync(raw,Buffer.from(bytes)));
  console.log(`${name}: loading ${url}`);
  await page.goto(url);await page.waitForFunction(()=>window.snowlight?.getState().ready);
  // Start by real pointer gesture so audio is genuinely unlocked.
  await page.locator('#startButton').click();
  await page.waitForFunction(()=>window.snowlight.getState().started&&!window.snowlight.getState().paused);
  if(!baseline)await page.waitForFunction(()=>window.snowlight.getState().audio?.recordedReady);
  const state=await page.evaluate(()=>window.snowlight.getState());
  console.log(`${name}: started; warming steady frames`);
  const warmStart=Date.now();
  await page.evaluate(()=>{window.__reviewWarmStarted=performance.now();});
  await page.waitForFunction(()=>{
    const a=window.__reviewWarmFrames||[];
    const b=a.slice(-9).slice(1).map((v,i)=>v-a.slice(-9)[i]);
    const stable=b.length===8&&Math.max(...b)<Math.max(80,Math.min(...b)*2.5);
    return (a.length>=12&&stable)||(a.length>=6&&performance.now()-window.__reviewWarmStarted>90000);
  },null,{timeout:240000});
  const warm=await page.evaluate(()=>{
    const a=window.__reviewWarmFrames;return a.slice(-12).slice(1).map((v,i)=>v-a.slice(-12)[i]);
  });
  await page.waitForTimeout(1000);
  const preflight=await page.evaluate(()=>{
    const a=window.__reviewWarmFrames;return a.filter(v=>v>performance.now()-1000).length;
  });
  const warmupMs=Date.now()-warmStart;
  console.log(`${name}: warm median ${summarize(warm).medianMs}ms; ${preflight} callback(s) last second`);
  await page.evaluate(({keyframes,duration})=>{
    window.__reviewPose=()=>{
      const t=Math.max(0,Math.min(duration,(performance.now()-window.__reviewStart)/1000));
      let i=0;while(i+1<keyframes.length&&t>keyframes[i+1].t)i++;
      const a=keyframes[i],b=keyframes[Math.min(i+1,keyframes.length-1)];
      const u=b.t>a.t?Math.max(0,Math.min(1,(t-a.t)/(b.t-a.t))):0;
      // Smooth endpoints; position and angle use exactly the same interpolation.
      const q=u*u*(3-2*u),pose={t};
      for(const k of ['x','z','yaw','pitch'])pose[k]=a[k]+(b[k]-a[k])*q;
      return pose;
    };
    const canvas=document.getElementById('scene');
    const audio=window.snowlight.getRecordingStream?.()||window.__baselineRecording?.stream;
    if(!audio||!audio.getAudioTracks().length)throw Error('No post-mix audio capture track');
    const video=canvas.captureStream(0);
    const stream=new MediaStream([...video.getVideoTracks(),...audio.getAudioTracks()]);
    const types=['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'];
    const mimeType=types.find(t=>MediaRecorder.isTypeSupported(t));
    const recorder=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:2600000,audioBitsPerSecond:128000});
    window.__reviewFlush=Promise.resolve();
    recorder.ondataavailable=e=>{if(e.data.size)window.__reviewFlush=window.__reviewFlush.then(async()=>window.__saveReviewChunk(Array.from(new Uint8Array(await e.data.arrayBuffer()))));};
    window.__reviewStopped=new Promise(resolve=>{recorder.onstop=async()=>{await window.__reviewFlush;window.__reviewGrabFrame=null;video.getTracks().forEach(t=>t.stop());resolve();};});
    window.__reviewRecorder=recorder;
    window.__reviewGrabFrame=()=>{if(recorder.state==='recording')video.getVideoTracks()[0].requestFrame();};
    window.__reviewStart=performance.now();window.__reviewCaptureStarted=true;
    recorder.start(500);
    window.__reviewStopTimer=setTimeout(()=>recorder.stop(),duration*1000);
  },{keyframes,duration});
  await page.evaluate(()=>window.__reviewStopped);
  const trace=await page.evaluate(()=>({
    ...window.__reviewCaptureTrace(),
    state:window.snowlight.getState(),
    actualWallSeconds:(performance.now()-window.__reviewStart)/1000
  }));
  const intervals=trace.frames.slice(1).map((f,i)=>(f.t-trace.frames[i].t)*1000).filter(x=>x>0);
  await page.screenshot({path:path.join(outDir,`${name}-end.png`)});
  await context.close();
  const cut=spawnSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-i',raw,'-t',String(duration),'-map','0','-c','copy',destination],{encoding:'utf8'});
  if(cut.status!==0)throw Error(cut.stderr);
  const probe=spawnSync('ffprobe',['-v','error','-count_frames','-show_streams','-show_format','-of','json',destination],{encoding:'utf8'});
  if(probe.status!==0)throw Error(probe.stderr);
  const media=JSON.parse(probe.stdout);
  if(!media.streams.some(s=>s.codec_type==='audio'))throw Error('Recorded file is missing audio');
  const metadata={name,url,baselineCommit:baseline?'46f6f3d':undefined,routeReplay:true,manualPerformanceEvidence:false,settings:{viewport:{width,height},canvasScale:1,quality:'low',antialias:false,textureAnisotropy:1,captureRequestFps:0,captureMethod:'requestFrame after real GPU finish; no interpolated frames',matteLighting:'matched fast Phong',thinGlass:'matched Fresnel',backdropBounds:{minX:-23,maxX:23,minZ:18,maxZ:56},routeDurationSeconds:20,finalHoldSeconds:2,headHeightAboveGround:1.67,footstepStride:.78,cameraSway:false},keyframes,warmupMs,warmFrameIntervals:summarize(warm),preflightFramesLastSecond:preflight,recordedFrameIntervals:summarize(intervals),recordedPoseCount:trace.frames.length,actualWallSeconds:trace.actualWallSeconds,media,errors,warnings,audioDiagnostics:trace.audio,trace:trace.frames};
  fs.writeFileSync(path.join(outDir,`${name}.json`),JSON.stringify(metadata,null,2));
  console.log(`${name}: saved ${destination}, ${trace.frames.length} poses, recorded median ${metadata.recordedFrameIntervals.medianMs}ms, errors ${errors.length}`);
  return metadata;
}

(async()=>{
 fs.mkdirSync(outDir,{recursive:true});
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try {
   const selection=process.env.SNOWLIGHT_REVIEW_CAPTURE;
   const specs=[{name:'before',url:base+'/review/baseline/',baseline:true},{name:'after',url:base+'/games/snowlight/',baseline:false}].filter(s=>!selection||s.name===selection);
   for(const spec of specs)await capture(browser,spec);
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
