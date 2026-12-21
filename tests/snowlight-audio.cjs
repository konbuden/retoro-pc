// Static server + installed Playwright/Chromium required.
// node tests/snowlight-audio.cjs
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {createHash}=require('node:crypto');

(async()=>{
  const base=process.env.SNOWLIGHT_URL||'http://127.0.0.1:3000/games/snowlight/';
  const folder=path.resolve(__dirname,'../games/snowlight/assets/audio');
  const manifest=JSON.parse(fs.readFileSync(path.join(folder,'recordings.json'),'utf8'));
  for(const name of ['snow','slush']) {
    const item=manifest.recordings[name],data=fs.readFileSync(path.join(folder,item.atlas));
    assert.equal(createHash('sha256').update(data).digest('hex'),item.atlasSha256);
    assert.equal(data.length,item.bytes);assert.equal(data.toString('ascii',0,4),'RIFF');
  }
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
  const errors=[];
  try {
    const page=await browser.newPage();
    page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
    await page.route('**/audio-fixture',route=>route.fulfill({contentType:'text/html',body:`<!doctype html><link rel="icon" href="data:,"><button id="start">start</button><script type="module">import SnowAudio from ${JSON.stringify(base+'audio.js')};window.sound=new SnowAudio();document.querySelector('#start').onclick=async()=>{window.started=await window.sound.unlock();};</script>`}));
    await page.goto(new URL('/audio-fixture',base).href);await page.click('#start');
    await page.waitForFunction(()=>window.started===true);
    const result=await page.evaluate(async()=>{
      const sound=window.sound,context=sound.context;
      const analyser=context.createAnalyser();analyser.fftSize=2048;sound.limiter.connect(analyser);
      const buffer=new Float32Array(analyser.fftSize);
      const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
      async function rms(duration=420){let max=0,sum=0,n=0;const end=performance.now()+duration;while(performance.now()<end){await wait(20);analyser.getFloatTimeDomainData(buffer);let v=0;for(const a of buffer)v+=a*a;v=Math.sqrt(v/buffer.length);max=Math.max(max,v);sum+=v;n++;}return{max,average:sum/Math.max(n,1)};}
      sound.update(.016,{moving:false,wind:0,carDistance:Infinity});await wait(120);
      const ambient=await rms(200),snow=[],slush=[];
      for(const surface of ['snow','slush'])for(let i=0;i<6;i++){
        sound.step(surface,1);const level=await rms(440);(surface==='snow'?snow:slush).push(level);await wait(80);
      }
      const recorded=sound.getDiagnostics();
      sound.update(.016,{moving:true,wind:0,carDistance:Infinity});sound.step('snow');await wait(45);
      sound.update(.016,{moving:false,wind:0,carDistance:Infinity});await wait(180);
      const stopped=sound.getDiagnostics();const stoppedHistory=stopped.history.length;await wait(300);
      const noNewAfterStop=sound.getDiagnostics().history.length===stoppedHistory;
      sound.setPaused(true);await wait(300);const paused=await rms(100),pauseRejected=!sound.step('snow');
      await sound.audition('snow');const audition=sound.getDiagnostics();await wait(200);
      sound.setPaused(false);sound.setEnabled(false);await wait(250);const muted=await rms(100),muteRejected=!sound.step('slush');
      const tracks=sound.getRecordingStream()?.getAudioTracks().length||0;
      sound.dispose();await wait(100);
      return {ambient,snow,slush,recorded,stoppedActive:stopped.activeSteps,noNewAfterStop,paused,pauseRejected,audition,muted,muteRejected,tracks,disposed:{state:context.state,voices:sound.voices.size,loops:sound.loops.length}};
    });
    assert.deepEqual(errors,[]);assert.equal(result.recorded.recordedReady,true);assert.equal(result.recorded.loadError,null);
    assert.equal(result.recorded.history.length,12);assert.ok(result.recorded.history.every(v=>v.recorded));
    for(const group of ['snow','slush']){
      const steps=result.recorded.history.filter(v=>v.group===group);assert.equal(steps.length,6);
      for(let i=1;i<steps.length;i++)assert.notEqual(steps[i].sample,steps[i-1].sample,'immediate repeated sample');
      assert.ok(result[group].every(v=>v.max>result.ambient.max*1.7),'footsteps must be clear above quiet wind');
    }
    assert.equal(result.stoppedActive,0);assert.equal(result.noNewAfterStop,true);assert.equal(result.pauseRejected,true);assert.equal(result.muteRejected,true);
    assert.ok(result.paused.max<.0002);assert.ok(result.muted.max<.0002);
    assert.equal(result.audition.history.filter(v=>v.preview).length,3);assert.equal(result.tracks,1);
    assert.deepEqual(result.disposed,{state:'closed',voices:0,loops:0});
    console.log(JSON.stringify({recordings:'10 snow / 8 wet snow samples decoded',snowPeakRMS:result.snow.map(v=>+v.max.toFixed(4)),slushPeakRMS:result.slush.map(v=>+v.max.toFixed(4)),ambientRMS:+result.ambient.max.toFixed(4),stopTail:'under 180ms; no later footfalls',pausedRMS:result.paused.max,mutedRMS:result.muted.max,recordingAudioTracks:result.tracks,errors},null,2));
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
