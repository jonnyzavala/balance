'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8'),html=read('index.html'),worker=read('sw.js'),version=JSON.parse(read('release.json')).version;
const dir='assets/v'+version,archive='assets/v0.13.26',assets=['styles.css','visual-system.css','audio.js','release.js','state.js','sync.js','app.js','startup.js','entry.js','view.mjs','design.css'].map(x=>dir+'/'+x);
test('all release markers agree and assets are versioned',()=>{assert.match(version,/^\d+\.\d+\.\d+$/);assert.ok(html.includes('name="balance-release" content="'+version+'"'));assert.ok(html.includes('class="chip">v'+version+'</button>'));assert.ok(worker.includes("balance-shell-v"+version));assert.ok(read(dir+'/release.js').includes("const APP_RELEASE='"+version+"'"));for(const asset of assets){if(!/\/(view\.mjs|design\.css)$/.test(asset))assert.ok(html.includes('./'+asset),asset);assert.ok(worker.includes("'./"+asset+"'"),asset);assert.ok(fs.statSync(path.join(root,asset)).size>0)}assert.equal((html.match(/<script\s+src=/g)||[]).length,8);assert.ok(!html.includes('<script>'));assert.ok(html.includes('<script defer src="./'+dir+'/entry.js"></script>'));assert.ok(html.indexOf('audio.js')<html.indexOf('release.js'));assert.ok(html.indexOf('release.js')<html.indexOf('state.js'));assert.ok(html.indexOf('state.js')<html.indexOf('sync.js'));assert.ok(html.indexOf('sync.js')<html.indexOf('app.js'));for(const retired of ['wellbeing.html','wellbeing-demo.js','wellbeing-demo.css','appointments-demo.js','appointments-demo.css','report.js','report.css']){assert.ok(!html.includes('./'+dir+'/'+retired),retired);assert.ok(!worker.includes('./'+dir+'/'+retired),retired);}assert.ok(html.includes('<main id="balance-bootstrap" hidden>'));assert.ok(!html.includes('id="stickyBalance"'));assert.ok(html.indexOf('app.js')<html.indexOf('startup.js'));assert.ok(read(dir+'/entry.js').includes('./view.mjs'));assert.ok(read(dir+'/view.mjs').includes('./design.css'))});
test('classic scripts and service worker parse without executing user data',()=>{for(const asset of [...assets.filter(p=>p.endsWith('.js')),'sw.js'])assert.doesNotThrow(()=>new vm.Script(read(asset),{filename:asset}))});
test('release comparisons retain version ordering',()=>{const sandbox={};vm.createContext(sandbox);vm.runInContext(read(dir+'/release.js'),sandbox);assert.equal(vm.runInContext("releaseNewer('0.12.13','0.12.12')",sandbox),true);assert.equal(vm.runInContext("releaseNewer('0.12.9','0.12.13')",sandbox),false);assert.equal(vm.runInContext("releaseNewer('1.0.0','1.0.0')",sandbox),false);assert.equal(vm.runInContext("releaseNewer('bad','1.0.0')",sandbox),false)});
test('offline shell precaches complete release and excludes user API and release probe',()=>{const events={},cached=[];const scope='https://example.test/balance/';const sandbox={URL,Request,caches:{open:async()=>({addAll:async list=>cached.push(...list.map(x=>x.url))})},self:{registration:{scope},location:{origin:'https://example.test'},addEventListener:(name,fn)=>events[name]=fn,skipWaiting:async()=>{}}};vm.runInNewContext(worker,sandbox);let install;events.install({waitUntil:p=>install=p});return install.then(()=>{for(const asset of assets)assert.ok(cached.includes(scope+asset));assert.ok(cached.includes(scope+'index.html'));for(const u of [scope+'release.json',scope+'private-data','https://api.example.test/data'])events.fetch({request:new Request(u),respondWith:()=>assert.fail('unexpected interception '+u)});assert.ok(!cached.some(x=>x.endsWith('release.json')))})});

function isolatedApp(){const records=new Map(),localStorage={getItem:k=>records.get(k)??null,setItem:(k,v)=>records.set(k,String(v)),removeItem:k=>records.delete(k)},sandbox={localStorage,sessionStorage:localStorage,document:{querySelector:()=>null,addEventListener:()=>{}},crypto:require('node:crypto').webcrypto,TextEncoder,TextDecoder,navigator:{onLine:true},setTimeout:()=>0,clearTimeout:()=>{},setInterval:()=>0};vm.createContext(sandbox);for(const name of ['audio','release','state','sync','app'])vm.runInContext(read(dir+'/'+name+'.js'),sandbox,{filename:name+'.js'});return {run:code=>vm.runInContext(code,sandbox),records}}
test('isolated app loads without startup and preserves current storage contract',()=>{const {run}=isolatedApp();assert.equal(run('key'),'balance-local-v01');assert.equal(run('SESSION_KEY'),'balance-owner-session-v1');assert.equal(run('META_KEY'),'balance-owner-sync-v1');assert.equal(run('validSnapshot(fresh())'),true);assert.equal(run('validSnapshot({...fresh(),log:[{id:"bad"}]})'),false);assert.equal(run('validSnapshot({...fresh(),workDays:["2026-01-01"],workShifts:{"2026-01-01":{start:"07:00",end:"19:30"}}})'),true);assert.equal(run('validSnapshot({...fresh(),workDays:["2026-01-01"],workShifts:{"2026-01-01":{start:"07:00",end:"06:00"}}})'),false)});
test('canonical snapshot fingerprints ignore object key order, not changed records',async()=>{const {run}=isolatedApp();assert.equal(await run('fingerprint({a:1,b:2})'),await run('fingerprint({b:2,a:1})'));assert.notEqual(await run('fingerprint({a:1})'),await run('fingerprint({a:2})'))});
test('older snapshot baselines are recognized only when added fields are defaults',async()=>{const {run}=isolatedApp();assert.equal(await run('(async()=>{const x=fresh(),old={...x};delete old.workShifts;return matchesSyncBaseline(x,await fingerprint(x),await fingerprint(old))})()'),true);assert.equal(await run('(async()=>{const x=fresh(),old={...x};delete old.workShifts;x.workShifts={"2026-01-01":{start:"07:00",end:"19:30"}};return matchesSyncBaseline(x,await fingerprint(x),await fingerprint(old))})()'),false)});
test('concurrent local changes block metadata overwrites',()=>{const {run,records}=isolatedApp();run('localStorage.setItem(key,"changed elsewhere")');assert.throws(()=>run('putMeta({revision:3})'),/another tab/i);assert.equal(records.has('balance-owner-sync-v1'),false);assert.equal(records.get('balance-local-v01'),'changed elsewhere')});
test('invalid backup is rejected before modifying local records',()=>{const {run,records}=isolatedApp();assert.throws(()=>run('backupPreview({unexpected:true})'),/format/i);assert.throws(()=>run('cleanSnapshot({...fresh(),log:[{id:"bad"}]})'),/invalid/i);assert.equal(records.size,0)});
test('intention scale preserves explicit legacy tags and unknown records; weights time independently',()=>{const {run}=isolatedApp();assert.equal(run("intentionValue({audience:'me'})"),0);assert.equal(run("intentionValue({audience:'us'})"),5);assert.equal(run("intentionValue({cat:'Connection'})"),null);assert.equal(run("intentionValue({audience:'her',intention:null})"),null);assert.equal(run("intentionStats([{intention:2,duration:45},{intention:8,duration:15},{cat:'Other'}]).mean"),5);assert.equal(run("intentionStats([{intention:2,duration:45},{intention:8,duration:15},{cat:'Other'}],'minutes').mean"),3.5);assert.equal(run("intentionStats([{cat:'Connection'}]).mean"),null);assert.equal(run("validIntentionalFields({intention:11})"),false);assert.equal(run("validIntentionalFields({intention:5,together:true})"),true);assert.equal(run("validIntentionalFields({intention:'5'})"),false)});

const sampleReport=require(path.join(root,archive,'report.js'));
test('sample report is limited to the standalone sample page or explicit loopback mode',()=>{
  assert.equal(sampleReport.enabled({hostname:'127.0.0.1',search:'?report=demo'}),true);
  assert.equal(sampleReport.enabled({hostname:'localhost',search:''}),false);
  const live='https://jonnyzavala.github.io/balance/';
  assert.equal(sampleReport.enabled(new URL(archive+'/wellbeing.html',live)),true);
  assert.equal(sampleReport.enabled(new URL('?report=demo',live)),false);
  assert.equal(sampleReport.enabled(new URL(archive+'/wellbeing.html','https://unrelated.test/balance/')),false);
  assert.equal(sampleReport.enabled({hostname:'example.test',search:'?report=demo'}),false);
});
test('sample report exclusion changes summaries, leaves zero ratings intact and isolates clinician topics',()=>{
  const data=sampleReport.defaults();
  const first=sampleReport.collect(data);
  assert.equal(sampleReport.daily(first.included,'mood').find(x=>x.day==='2026-12-04').average,5);
  assert.equal(sampleReport.daily(first.included,'energy').find(x=>x.day==='2026-12-07').average,0);
  data.omitted.add('x2');
  assert.equal(sampleReport.daily(sampleReport.collect(data).included,'mood').find(x=>x.day==='2026-12-04').average,6);
  data.omitted.add('t2');
  const doc=sampleReport.printDocument(sampleReport.reportMarkup(data));
  assert.match(doc,/FICTIONAL SAMPLE/);
  assert.match(doc,/default-src 'none'/);
  assert.doesNotMatch(doc,/Sample therapist topic|Sample psychiatrist topic|<script/i);
  data.clinician='psychiatrist';
  assert.match(sampleReport.reportMarkup(data),/Sample psychiatrist topic/);
  assert.doesNotMatch(sampleReport.reportMarkup(data),/Sample therapist topic/);
});
test('sample report ranges handle no prior visit and enforce valid custom bounds',()=>{
  const data=sampleReport.defaults();data.period='since';
  assert.equal(sampleReport.range(data).start,'2026-12-04');
  data.clinician='psychiatrist';
  assert.match(sampleReport.range(data).note,/last 14 days/);
  data.period='custom';data.start='2026-11-31';
  assert.ok(sampleReport.range(data).error);
  data.start='2026-12-08';data.end='2026-12-08';
  assert.equal(sampleReport.collect(data).included.length,2);
  data.end='2026-12-07';
  assert.ok(sampleReport.collect(data).r.error);
});

test('touch feedback is optional, independent of audio, capability checked and rate limited',()=>{
  const calls=[],storage=new Map(),sandbox={
    localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},
    navigator:{vibrate:pattern=>{calls.push(JSON.stringify(pattern));return true;}},
    document:{hidden:false},state:{sound:false}
  };
  vm.createContext(sandbox);
  vm.runInContext(read(dir+'/audio.js'),sandbox);
  vm.runInContext("chime('nav');chime('slider')",sandbox);
  assert.deepEqual(calls,[]);
  vm.runInContext("saveAudioValues({volume:'0',haptic:'on'});chime('nav');chime('toggle');chime('save');chime('complete')",sandbox);
  assert.deepEqual(calls,['8','8','12','[12,35,10]']);
  vm.runInContext("const f={type:'range',name:'rating',value:'2'};interactionRangeSound(f);interactionRangeSound(f);f.value='3';interactionRangeSound(f)",sandbox);
  assert.deepEqual(calls,['8','8','12','[12,35,10]','5']);
  vm.runInContext("lastSliderSound=-Infinity;interactionRangeSound(f);f.value='4';interactionRangeSound(f)",sandbox);
  assert.equal(calls.length,6);
  vm.runInContext("document.hidden=true;chime('complete')",sandbox);
  assert.equal(vm.runInContext("previewTouch()",sandbox),false);
  assert.equal(calls.length,6);
  vm.runInContext("document.hidden=false;audioPrefs.haptic=false",sandbox);
  assert.equal(vm.runInContext("previewTouch()",sandbox),true);
  assert.equal(calls.at(-1),'[10,35,15]');
  vm.runInContext("navigator.vibrate=()=>false",sandbox);
  assert.equal(vm.runInContext("previewTouch()",sandbox),false);
  vm.runInContext("delete navigator.vibrate",sandbox);
  assert.equal(vm.runInContext("previewTouch()",sandbox),false);
});
