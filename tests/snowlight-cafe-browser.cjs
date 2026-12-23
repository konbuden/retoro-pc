const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const base=process.env.SNOWLIGHT_URL||'http://127.0.0.1:3000/games/snowlight/';
const out=process.env.SNOWLIGHT_CAPTURES||path.resolve(__dirname,'../review/operation-checks');
const median=a=>[...a].sort((a,b)=>a-b)[Math.floor(a.length/2)];
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const errors=[],results=[];fs.mkdirSync(out,{recursive:true});
 async function open(options){
  const context=await browser.newContext(options),page=await context.newPage();page.setDefaultTimeout(180000);
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  page.on('response',r=>{if(r.status()>=400)errors.push(`${r.status()} ${r.url()}`);});
  await page.goto(base);await page.waitForFunction(()=>window.snowlight?.getState().ready);
  await page.click('#startButton');await page.waitForFunction(()=>window.snowlight.getState().audio?.recordedReady);
  assert.equal((await page.evaluate(()=>window.snowlight.getState())).heroLoaded,true);
  return {context,page};
 }
 const state=page=>page.evaluate(()=>window.snowlight.getState());
 try {
  const {context,page}=await open({viewport:{width:960,height:600},deviceScaleFactor:1});
  assert.equal(await page.isChecked('#swaySetting'),false,'default camera does not bob');
  let start=await state(page);await page.keyboard.down('w');
  await page.waitForFunction(z=>window.snowlight.getState().position.z<z-.55,start.position.z);await page.keyboard.up('w');
  await page.waitForTimeout(250);let stop=await state(page);
  await page.waitForFunction(n=>window.snowlight.getState().frameIntervals.length>=n+2,stop.frameIntervals.length);
  const stopped=await state(page);assert.ok(Math.hypot(stopped.position.x-stop.position.x,stopped.position.z-stop.position.z)<.25,'stopping has bounded inertia');
  const stopHistory=stopped.audio.history.length;await page.waitForFunction(n=>window.snowlight.getState().frameIntervals.length>=n+2,stopped.frameIntervals.length);
  assert.equal((await state(page)).audio.history.length,stopHistory,'standing does not produce footsteps');
  await page.mouse.move(510,300);await page.mouse.down();await page.mouse.move(50,300,{steps:4});await page.mouse.up();
  assert.ok((await state(page)).yaw>1.2,'look towards window by pointer drag');
  await page.keyboard.down('w');await page.waitForFunction(()=>window.snowlight.getState().position.x<-6.7);await page.keyboard.up('w');
  await page.screenshot({path:path.join(out,'pc-window.png')});
  const sideStart=await state(page);await page.keyboard.down('a');await page.waitForFunction(z=>window.snowlight.getState().position.z>z+.25,sideStart.position.z);await page.keyboard.up('a');
  await page.screenshot({path:path.join(out,'pc-side.png')});
  let view=await state(page);await page.keyboard.down('ArrowRight');await page.waitForFunction(y=>window.snowlight.getState().yaw<y-1.6,view.yaw);await page.keyboard.up('ArrowRight');
  await page.screenshot({path:path.join(out,'pc-reverse.png')});
  view=await state(page);assert.ok(view.eyeY>=1.7&&view.eyeY<2.1);assert.ok(view.audio.history.length>0);
  const intervals=view.frameIntervals.filter(v=>v>0&&v<15).slice(-20);
  results.push({mode:'Linux Chromium PC, SwiftShader',walk:true,stop:true,approachWindow:true,sideways:true,turnBack:true,cameraBob:false,medianFrameMs:intervals.length?Math.round(median(intervals)*1000):null,physicalGPU:false});
  await context.close();console.log('PASS PC walk/stop/window/side/reverse');
  for(const [name,viewport] of [['iPhone-sized',{width:390,height:844}],['iPad-sized',{width:1024,height:768}]]){
   const {context,page}=await open({viewport,deviceScaleFactor:1,isMobile:true,hasTouch:true});
   const session=await context.newCDPSession(page),rect=await page.locator('#joystick').boundingBox();
   const x=rect.x+rect.width/2,y=rect.y+rect.height/2,start=await state(page),rx=viewport.width*.76,ry=viewport.height*.48;
   await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1},{x:rx,y:ry,id:2}]});
   await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y-32,id:1},{x:rx-30,y:ry+8,id:2}]});
   await page.waitForFunction(d=>window.snowlight.getState().distance>d+.2,start.distance);
   const moved=await state(page);assert.ok(Math.abs(moved.yaw-start.yaw)>.05);
   await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   await page.screenshot({path:path.join(out,name+'.png')});results.push({mode:name+' Chrome touch emulation',walk:true,simultaneousLook:true,physicalDevice:false});
   await context.close();console.log('PASS '+name+' emulated touch');
  }
  assert.deepEqual(errors,[]);fs.writeFileSync(path.join(out,'results.json'),JSON.stringify({results,errors},null,2));
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
