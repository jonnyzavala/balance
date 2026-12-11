'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {classify,determineMode,selectedTests,ASSETS}=require('./release-scope.cjs');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
function fixture(){
  const before=JSON.parse(read('release.json')).version,parts=before.split('.').map(Number);parts[2]++;const after=parts.join('.');
  const a='assets/v'+before+'/',z='assets/v'+after+'/',base={},head={};
  for(const p of ['index.html','sw.js','release.json',...ASSETS.map(n=>a+n)])base[p]=read(p);
  Object.assign(head,base);
  for(const n of ASSETS)head[z+n]=base[a+n];
  head[z+'styles.css']+='\n/* fictional layout change */\n';
  head[z+'release.js']=base[a+'release.js'].replace("const APP_RELEASE='"+before+"'","const APP_RELEASE='"+after+"'");
  head['sw.js']=base['sw.js'].replaceAll('v'+before,'v'+after);
  head['release.json']=base['release.json'].replace('"'+before+'"','"'+after+'"');
  const old=base['index.html'],note=old.match(/<section class="latest-release">[\s\S]*?<\/section>/)[0],list=note.match(/<ul>[\s\S]*?<\/ul>/)[0];
  head['index.html']=old.replaceAll('./assets/v'+before+'/','./assets/v'+after+'/').replace('name="balance-release" content="'+before+'"','name="balance-release" content="'+after+'"').replace('class="chip">v'+before+'</button>','class="chip">v'+after+'</button>').replace('Current · v'+before,'Current · v'+after).replace(note,'<section class="latest-release"><div class="menu-row"><h3>v'+after+'</h3><small>Latest release</small></div><ul><li>Fictional styling adjustment.</li></ul></section>').replace('<div class="release-archive">','<div class="release-archive"><details><summary>v'+before+'</summary>'+list+'</details>').replace(/Previous releases <small>(\d+) versions<\/small>/,(_,n)=>'Previous releases <small>'+(Number(n)+1)+' versions</small>');
  const paths=['index.html','sw.js','release.json',...ASSETS.map(n=>z+n)];
  const run=(extra=[],addedPaths=ASSETS.map(n=>z+n))=>classify({paths:[...paths,...extra],addedPaths,readBase:p=>{if(!(p in base))throw Error('missing base');return base[p]},readHead:p=>{if(!(p in head))throw Error('missing head');return head[p]}});
  return {base,head,a,z,paths,run};
}
test('only a versioned stylesheet release with identical application code qualifies',()=>{const f=fixture();assert.equal(f.run(),'style');assert.equal(f.run([],[]),'full');assert.equal(f.run(['docs/PROJECT_STATE.md']),'style');f.head[f.z+'app.js']+='\n// change';assert.equal(f.run(),'full')});
test('sync, state, startup, audio and update behavior changes require all tests',()=>{for(const n of ASSETS.filter(n=>n!=='styles.css')){const f=fixture();f.head[f.z+n]+='\n// change';assert.equal(f.run(),'full',n)}});
test('changed markup, scripts in release notes, worker behavior or historical asset require full tests',()=>{let f=fixture();f.head['index.html']=f.head['index.html'].replace(/<main\b/,'<main data-regression-change="true"');assert.equal(f.run(),'full');f=fixture();f.head['index.html']=f.head['index.html'].replace('Fictional styling adjustment.','<img src=x onerror=alert(1)>');assert.equal(f.run(),'full');f=fixture();f.head['sw.js']+='\n// behavior change';assert.equal(f.run(),'full');f=fixture();assert.equal(f.run([f.a+'styles.css']),'full');assert.equal(f.run(['database/anything.sql']),'full');assert.equal(f.run(['tests/mobile.spec.cjs']),'full');assert.equal(f.run(['.github/workflows/mobile-regression.yml']),'full')});
test('documentation scope is explicitly allowlisted; uncertain diffs run full checks',()=>{const docs=paths=>classify({paths,readBase:()=>{throw Error('unavailable')},readHead:()=>{throw Error('unavailable')}});assert.equal(docs(['README.md','docs/PROJECT_STATE.md']),'docs');assert.equal(docs(['AGENTS.md']),'full');assert.equal(docs(['docs/RELEASE_GATES.md']),'full');assert.equal(docs([]),'full');assert.equal(docs(['index.html']),'full');assert.equal(determineMode({GITHUB_EVENT_NAME:'push'}),'full');assert.equal(determineMode({GITHUB_EVENT_NAME:'workflow_dispatch'}),'full');assert.equal(determineMode({GITHUB_EVENT_NAME:'pull_request',BALANCE_BASE_SHA:'bad'}),'full')});
test('targeted suites retain layout, paired sync, offline persistence and actual named tests',()=>{const spec=read('tests/mobile.spec.cjs');for(const mode of ['style','docs']){const selected=selectedTests(mode);assert.ok(selected.some(x=>x.includes('checklist rows')));assert.ok(selected.some(x=>x.includes('paired sync')));assert.ok(selected.some(x=>x.includes('saves offline')));for(const title of selected.filter(x=>!x.includes('checklist rows')))assert.ok(spec.includes(title),title)}assert.deepEqual(selectedTests('full'),[])});
