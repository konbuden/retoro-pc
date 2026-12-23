const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const code = fs.readFileSync('games/metrics.js','utf8');
function run({origin='https://konbuden.github.io', pathname='/retoro-pc/games/snowlight/', measurement='G-TESTID123', game='snowlight', navigator={}}={}) {
  const scripts=[], window={};
  vm.runInNewContext(code,{document:{currentScript:{dataset:{measurement,game}},head:{append(s){scripts.push(s)}},createElement(){return {}}},window,location:{origin,pathname,href:origin+pathname+'?test=private'},navigator});
  return {scripts,window,events:()=> Array.from(window.dataLayer||[]).filter(x=>x[0]==='event').map(x=>[x[1],x[2].game_id,x[2].page_location])};
}
const active = run();
assert.equal(active.scripts.length,1);
assert.deepEqual(active.events(),[['page_view','snowlight','https://konbuden.github.io/retoro-pc/games/snowlight/']]);
active.window.x1GameStarted();
assert.equal(active.events()[1][0],'game_start');
assert.equal(run({game:'library'}).window.x1GameStarted,undefined);
assert.equal(run({origin:'https://sky-rush-39.konbuden.chatgpt.site',pathname:'/'}).scripts.length,1);
for (const opts of [{origin:'http://localhost:3000'},{measurement:''},{navigator:{globalPrivacyControl:true}},{navigator:{doNotTrack:'1'}}]) assert.equal(run(opts).scripts.length,0);
console.log('metrics: OK (mock; no live events sent)');
