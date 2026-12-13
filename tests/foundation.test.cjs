'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8'),html=read('index.html'),worker=read('sw.js'),version=JSON.parse(read('release.json')).version;
const dir='assets/v'+version,archive='assets/v0.13.26',assets=['styles.css','visual-system.css','audio.js','release.js','state.js','sync.js','app.js','startup.js','entry.js','view.mjs','design.css','personal/report-layout.js'].map(x=>dir+'/'+x);
test('all release markers agree and assets are versioned',()=>{assert.match(version,/^\d+\.\d+\.\d+$/);assert.ok(html.includes('name="balance-release" content="'+version+'"'));assert.ok(html.includes('class="chip">v'+version+'</button>'));assert.ok(worker.includes("balance-shell-v"+version));assert.ok(read(dir+'/release.js').includes("const APP_RELEASE='"+version+"'"));for(const asset of assets){if(!/\/(view\.mjs|design\.css)$/.test(asset))assert.ok(html.includes('./'+asset),asset);assert.ok(worker.includes("'./"+asset+"'"),asset);assert.ok(fs.statSync(path.join(root,asset)).size>0)}assert.equal((html.match(/<script\s+src=/g)||[]).length,9);assert.ok(html.indexOf('personal/report-layout.js')<html.indexOf('entry.js'));assert.ok(!html.includes('<script>'));assert.ok(html.includes('<script defer src="./'+dir+'/entry.js"></script>'));assert.ok(html.indexOf('audio.js')<html.indexOf('release.js'));assert.ok(html.indexOf('release.js')<html.indexOf('state.js'));assert.ok(html.indexOf('state.js')<html.indexOf('sync.js'));assert.ok(html.indexOf('sync.js')<html.indexOf('app.js'));for(const retired of ['wellbeing.html','wellbeing-demo.js','wellbeing-demo.css','appointments-demo.js','appointments-demo.css','report.js','report.css']){assert.ok(!html.includes('./'+dir+'/'+retired),retired);assert.ok(!worker.includes('./'+dir+'/'+retired),retired);}assert.ok(html.includes('<main id="balance-bootstrap" hidden>'));assert.ok(!html.includes('id="stickyBalance"'));assert.ok(html.indexOf('app.js')<html.indexOf('startup.js'));assert.ok(read(dir+'/entry.js').includes('./view.mjs'));assert.ok(read(dir+'/view.mjs').includes('./design.css'))});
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

test('ordinary wellbeing is additive and validates ratings without changing old snapshot defaults',()=>{const {run}=isolatedApp();assert.equal(run("Object.hasOwn(fresh(),'wellbeing')"),false);assert.equal(run("validSnapshot({...fresh(),wellbeing:{version:4,records:[{id:'fictional',when:'2026-12-10T12:00',mood:8,energy:null,anxiety:0}],topics:[],appointments:[],contexts:[]}})"),true);assert.equal(run("validSnapshot({...fresh(),wellbeing:{version:4,records:[{id:'fictional',when:'2026-12-10T12:00',mood:11,energy:null,anxiety:0}],topics:[],appointments:[],contexts:[]}})"),false);assert.equal(run("validSnapshot({...fresh(),wellbeing:{version:4,records:[],topics:[],appointments:[],contexts:[]}})"),true)});

test('ordinary modular report packs compact cards into two columns and preserves full width tables',()=>{
  const L=require(path.join(root,dir,'personal/report-layout.js'));
  const rows=Array.from({length:45},(_,i)=>({when:'2026-11-'+String(1+i%28).padStart(2,'0')+'T'+String(1+Math.floor(i/28)).padStart(2,'0')+':00',mood:6,energy:5,anxiety:3}));
  const sleep=[{day:'2026-11-01',minutes:420},{day:'2026-11-02',minutes:480}];
  const comparisons=['mood','energy','anxiety'].map(metric=>({factor:'Workday flag',metric,pairedDays:6,ratedDays:8,groups:[{name:'Marked workday',count:3,mean:4},{name:'Not marked workday',count:3,mean:7}]}));
  const pages=L.build(rows,{modular:true,summary:true,chart:true,table:true,sleep,comparisons,topics:[]});
  const cards=pages.flatMap((p,i)=>p.filter(o=>o.type==='rect'&&o.color==='#e4e9e5').map(o=>({...o,page:i})));
  assert.ok(cards.some(c=>c.x===42&&c.w===258));
  assert.ok(cards.some(c=>c.x===312&&c.w===258));
  assert.ok(cards.some(c=>c.w===528));
  assert.ok(cards.some(a=>a.x===42&&a.w===258&&cards.some(b=>b.page===a.page&&b.x===312&&b.y===a.y&&b.w===258)));
  for(const c of cards){assert.ok(c.x>=42&&c.x+c.w<=570&&c.y>=122&&c.y+c.h<=732);}
  for(let i=0;i<cards.length;i++)for(let j=i+1;j<cards.length;j++){const a=cards[i],b=cards[j];if(a.page===b.page)assert.ok(a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y,'Overlapping cards');}
  const strings=pages.flat().filter(o=>o.type==='text').map(o=>o.value);
  assert.ok(strings.includes('Sleep patterns'));assert.ok(strings.includes('Individual readings'));assert.equal(strings.filter(s=>/^2026-11-\d\d 0[12]:00$/.test(s)).length,45);
  assert.ok(pages.length>1);
});

test('personal report uses narrow portrait geometry without changing legacy letter exports',()=>{
  const L=require(path.join(root,dir,'personal/report-layout.js')),PDF=require(path.join(root,dir,'personal/report-pdf.js'));
  const rows=[{when:'2026-11-01T10:00',mood:6,energy:5,anxiety:3}];
  const opts={modular:true,personal:true,sleep:[{day:'2026-11-01',minutes:420}],intention:{mean:4.5,count:3},activity:[{name:'Reading',logged:1,observed:2}],schedule:{regular:1,work:1,exception:0,excludedRatings:1,excluded:[{day:'2026-11-02',reason:'Workday'}]},topics:[{text:'Fictional topic',discussed:false}],comparisons:[]};
  const pages=L.build(rows,opts),cards=pages.flatMap((p,i)=>p.filter(o=>o.type==='rect'&&(o.w===234||o.w===480)&&(o.x===30||o.x===276)&&o.y>=122).map(o=>({...o,page:i})));
  assert.ok(pages.every(p=>L.pageSize(p).width===540&&L.pageSize(p).height===900));
  assert.ok(cards.some(c=>c.x===30&&c.w===234));assert.ok(cards.some(c=>c.x===276&&c.w===234));
  assert.ok(cards.some(c=>c.w===480));
  for(const c of cards)assert.ok(c.x>=30&&c.x+c.w<=510&&c.y>=122&&c.y+c.h<=840);
  for(let i=0;i<cards.length;i++)for(let j=i+1;j<cards.length;j++){const a=cards[i],b=cards[j];if(a.page===b.page)assert.ok(a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y,'Overlapping cards');}
  return Promise.all([PDF(rows,opts).text(),PDF(rows,{summary:true,chart:false,table:false}).text()]).then(([personal,legacy])=>{assert.ok(personal.includes('/MediaBox [0 0 540 900]'));assert.ok(legacy.includes('/MediaBox [0 0 612 792]'));});
});

test('comparison display threshold counts distinct days and drops undersampled groups',()=>{
  const L=require(path.join(root,dir,'personal/report-layout.js'));
  const contexts=Array.from({length:7},(_,i)=>({day:'2026-12-0'+(i+1),intention:i<3?3:i<6?7:5}));
  const rows=contexts.flatMap((r,i)=>Array.from({length:5},(_,j)=>({when:r.day+'T0'+j+':00',mood:i<3?4:8,energy:null,anxiety:null})));
  const sparse=L.compareRows(rows.filter(r=>r.when.startsWith('2026-12-01')||r.when.startsWith('2026-12-04')),'mood','intention',contexts);
  assert.equal(L.supportedComparison(sparse),false);
  const result=L.compareRows(rows,'mood','intention',contexts);
  assert.equal(L.supportedComparison(result),true);
  const supported=L.supportedGroups(result);assert.equal(supported.groups.length,2);assert.equal(supported.pairedDays,6);assert.ok(supported.groups.every(g=>g.count===3));
});

test('sparse personal report omits unsupported comparisons and packs every agenda item',()=>{
  const L=require(path.join(root,dir,'personal/report-layout.js'));
  const rows=[{when:'2026-12-13T10:00',mood:8,energy:7,anxiety:2}];
  const topics=Array.from({length:14},(_,i)=>({text:'Fictional agenda item '+(i+1)+': Reflect on a sample topic and revisit the relevant discussion at the next appointment.',discussed:i===1}));
  const comparisons=Array.from({length:30},(_,i)=>({factor:'Fictional sparse factor '+i,metric:'mood',ratedDays:1,pairedDays:1,groups:[{name:'One',count:1,mean:8},{name:'Two',count:0,mean:null}]}));
  const sleep=Array.from({length:4},(_,i)=>({day:'2026-12-0'+(i+1),minutes:420+i*10}));
  const schedule={regular:6,work:6,exception:2,excludedRatings:1,excluded:Array.from({length:8},(_,i)=>({day:'2026-11-'+String(14+i),reason:i<6?'Workday':'Exception day'}))};
  const activity=['Outdoor time','Morning routine','Reading','Art','Gaming','Connection'].map(name=>({name,logged:1,observed:6}));
  const pages=L.build(rows,{personal:true,modular:true,topics,comparisons,sleep,schedule,activity,intention:{mean:4.9,count:37}});
  // Keep a visible gap above the first value in each compact summary card.
  const firstPage = pages[0];
  const firstValues = [
    ['Day coverage', '6 recorded regular days'],
    ['Intention', '4.9 / 10'],
    ['Sleep patterns', '7h 15m average'],
    ['Activity patterns', 'Outdoor time']
  ];
  for (const [heading, value] of firstValues) {
    const title = firstPage.find(op => op.type === 'text' && op.value === heading);
    const first = firstPage.find(op => op.type === 'text' && op.value === value);
    assert.ok(first.y - first.size >= title.y + 5, heading + ' needs clearance above its first value');
  }
  const averageTitle = firstPage.find(op => op.type === 'text' && op.value === 'Average per check-in');
  const moodBand = firstPage.find(op => op.type === 'rect' && op.color === '#e9f4ec');
  assert.ok(moodBand.y >= averageTitle.y + 5, 'Mood band needs clearance below its heading');
  const values=pages.flat().filter(o=>o.type==='text').map(o=>o.value).join('\n');
  assert.doesNotMatch(values,/Fictional sparse factor|Daily wellbeing trends|Not enough recorded days/);
  for(let i=1;i<=14;i++)assert.ok(values.includes('Fictional agenda item '+i+':'));
  assert.ok(pages.length<=4,'Sparse report should be substantially shorter than ten pages');
  assert.ok(values.includes('Discussion agenda'));
});
test('supported report comparisons group all valid metrics under one factor',()=>{
  const L=require(path.join(root,dir,'personal/report-layout.js'));
  const comparisons=['mood','energy','anxiety'].map(metric=>({factor:'Workday flag',metric,ratedDays:6,pairedDays:6,groups:[{name:'Marked workday',count:3,mean:4},{name:'Not marked workday',count:3,mean:7}]}));
  const grouped=L.groupedComparisons(comparisons);assert.equal(grouped.length,1);assert.equal(grouped[0].results.length,3);
  const pages=L.build([],{personal:true,modular:true,comparisons});
  const headings=pages.flat().filter(o=>o.type==='text'&&o.value==='Work & wellbeing');
  assert.equal(headings.length,1);
});

test('personal report axes mark calendar dates, retain both endpoints and limit label density',()=>{
  const L=require(path.join(root,dir,'personal/report-layout.js'));
  const short=L.personalDayAxis('2026-12-04','2026-12-10');
  assert.equal(short.ticks.length,7);assert.equal(short.labels.length,7);
  assert.deepEqual(short.labels[0],{day:'2026-12-04',weekday:'Fri',date:'12/04'});
  assert.deepEqual(short.labels.at(-1),{day:'2026-12-10',weekday:'Thu',date:'12/10'});
  const long=L.personalDayAxis('2026-11-27','2026-12-10');
  assert.equal(long.ticks.length,14);assert.equal(long.labels.length,7);
  assert.equal(long.labels[0].date,'11/27');assert.equal(long.labels.at(-1).date,'12/10');
  assert.equal(new Set(long.labels.map(x=>x.day)).size,7);
  const ninety=L.personalDayAxis('2026-09-12','2026-12-10');
  assert.equal(ninety.ticks.length,90);assert.equal(ninety.labels.length,7);
  assert.deepEqual(L.personalDayAxis('2028-02-28','2028-03-01').ticks,['2028-02-28','2028-02-29','2028-03-01']);
  assert.deepEqual(L.personalDayAxis('2026-12-10','2026-12-09'),{ticks:[],labels:[]});
  const rows=[{when:'2026-11-27T12:00',mood:0,energy:null,anxiety:2},{when:'2026-12-10T12:00',mood:8,energy:5,anxiety:null}];
  const ops=L.build(rows,{personal:true,modular:true,summary:false,table:false}).flat();
  const axisText=ops.filter(x=>x.type==='text'&&x.size===8).map(x=>x.value);
  for(const mark of long.labels){assert.ok(axisText.includes(mark.weekday));assert.ok(axisText.includes(mark.date));}
  assert.ok(ops.some(x=>x.type==='text'&&x.value==='Daily wellbeing trends'));
  assert.equal(ops.filter(x=>x.type==='curve').length,0,'Missing days must not be joined');
});
