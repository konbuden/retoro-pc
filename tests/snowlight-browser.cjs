// Run with an installed Playwright and Chromium: node tests/snowlight-browser.cjs
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const base=process.env.SNOWLIGHT_URL||'http://127.0.0.1:3000/games/snowlight/';
const captures=process.env.SNOWLIGHT_CAPTURES;

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const errors=[];
  async function open(options){
    const context=await browser.newContext(options),page=await context.newPage();
    page.setDefaultTimeout(120000);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
    page.on('response',r=>{if(r.status()>=400)errors.push(`${r.status()} ${r.url()}`);});
    await page.goto(base);await page.waitForFunction(()=>window.snowlight?.getState().ready);
    return {context,page};
  }
  async function capture(page,name){if(captures){fs.mkdirSync(captures,{recursive:true});await page.screenshot({path:path.join(captures,name+'.png')});}}
  async function state(page){return page.evaluate(()=>window.snowlight.getState());}
  try {
    const desktop=await open({viewport:{width:1280,height:800},deviceScaleFactor:1});
    const page=desktop.page;
    await capture(page,'opening');await page.click('#openingAudio');await page.click('#startButton');
    await page.waitForFunction(()=>window.snowlight.getState().started);
    const before=await state(page);await page.keyboard.down('w');await page.waitForFunction(z=>window.snowlight.getState().position.z<z-.15,before.position.z);await page.keyboard.up('w');
    const moved=await state(page);assert.ok(moved.position.z<before.position.z-.08,'W moves forward');
    assert.ok(moved.drawCalls>20,'rendered town geometry');
    assert.deepEqual(moved.assetFailures,[],'all photographic surfaces and HDR loaded');
    assert.equal(await page.locator('#opening').isVisible(),false);
    await page.mouse.move(800,420);await page.mouse.down();await page.mouse.move(920,445,{steps:3});await page.mouse.up();
    const looked=await state(page);assert.ok(Math.abs(looked.yaw)>.1,'drag changes view');
    await page.keyboard.press('KeyM');assert.ok(await page.locator('#mapDialog').isVisible());
    assert.equal((await state(page)).paused,true,'map pauses exploration');
    assert.equal(await page.locator('.spot-card').count(),5);
    const stopped=await state(page);await page.keyboard.down('w');await page.waitForTimeout(350);await page.keyboard.up('w');
    assert.deepEqual((await state(page)).position,stopped.position,'cannot walk while map is open');
    await capture(page,'walking-map');await page.locator('#mapDialog [data-close]').click();
    await page.click('#viewButton');assert.equal(await page.locator('#hud').isVisible(),false);await page.click('#restoreView');
    await page.click('#settingsButton');await page.selectOption('#qualitySetting','low');await page.uncheck('#swaySetting');await page.click('#resetPosition');
    assert.ok(Math.abs((await state(page)).position.x+5.8)<.01,'return to entrance');
    await capture(page,'desktop');console.log('PASS desktop: rendering, movement, view, map pause, scenery mode, settings, reset');
    await desktop.context.close();

    const phone=await open({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
    await phone.page.click('#openingAudio');await phone.page.click('#startButton');
    assert.ok(await phone.page.locator('#joystick').isVisible());
    const cdp=await phone.context.newCDPSession(phone.page),p0=await state(phone.page);
    const stick=await phone.page.locator('#joystick').boundingBox(),x=stick.x+stick.width/2,y=stick.y+stick.height/2;
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1},{x:300,y:410,id:2}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y-34,id:1},{x:265,y:430,id:2}]});
    await phone.page.waitForFunction(d=>window.snowlight.getState().distance>d+.1,p0.distance);
    const p1=await state(phone.page);assert.ok(p1.distance>p0.distance+.05,'touch joystick moves');assert.ok(Math.abs(p1.yaw-p0.yaw)>.05,'second finger turns simultaneously');
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await phone.page.waitForTimeout(350);await phone.page.click('#mapButton');assert.equal((await state(phone.page)).paused,true);
    await phone.page.locator('#mapDialog [data-close]').click();await capture(phone.page,'phone');
    assert.equal(await phone.page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    console.log('PASS phone: two-finger walking + looking, release, map and viewport');
    await phone.page.setViewportSize({width:844,height:390});await capture(phone.page,'phone-landscape');
    await phone.context.close();

    const tablet=await open({viewport:{width:1024,height:768},deviceScaleFactor:1,isMobile:true,hasTouch:true});
    await tablet.page.click('#openingAudio');await tablet.page.click('#startButton');await capture(tablet.page,'tablet');
    assert.equal(await tablet.page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    await tablet.context.close();
    assert.deepEqual(errors,[],'no JavaScript or failed resource errors');console.log('PASS tablet layout and no runtime/resource errors');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
