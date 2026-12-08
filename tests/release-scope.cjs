'use strict';
const {execFileSync,spawnSync}=require('node:child_process');
const fs=require('node:fs');
const ASSETS=['styles.css','audio.js','release.js','state.js','sync.js','app.js','startup.js'];
const DOCS=p=>p==='README.md'||p==='docs/PROJECT_STATE.md'||p==='docs/PRODUCT_SPEC.md'||p==='branding/README.md';
// Intentionally narrow: all unknown paths, code changes, test changes or failed comparisons require the full suite.
function classify({paths,addedPaths=[],readBase,readHead}){
  try{
    if(!Array.isArray(paths)||!paths.length)return 'full';
    if(paths.every(DOCS))return 'docs';
    const before=JSON.parse(readBase('release.json')).version,after=JSON.parse(readHead('release.json')).version;
    if(!/^\d+\.\d+\.\d+$/.test(before)||!/^\d+\.\d+\.\d+$/.test(after)||before===after)return 'full';
    const a='assets/v'+before+'/',z='assets/v'+after+'/';
    const permitted=new Set(['index.html','sw.js','release.json',...ASSETS.map(n=>z+n)]);
    if(paths.some(p=>!DOCS(p)&&!permitted.has(p)))return 'full';
    if(!paths.includes('index.html')||!paths.includes('sw.js')||!paths.includes('release.json')||ASSETS.some(n=>!paths.includes(z+n)||!addedPaths.includes(z+n)))return 'full';
    if(readBase('release.json').replace('"'+before+'"','"'+after+'"')!==readHead('release.json'))return 'full';
    if(readBase('sw.js').replaceAll('v'+before,'v'+after)!==readHead('sw.js'))return 'full';
    for(const n of ASSETS.filter(n=>n!=='styles.css')){
      const old=readBase(a+n),next=readHead(z+n);
      const expected=n==='release.js'?old.replace("const APP_RELEASE='"+before+"'","const APP_RELEASE='"+after+"'"):old;
      if(expected!==next)return 'full';
    }
    if(readBase(a+'styles.css')===readHead(z+'styles.css'))return 'full';
    // Only exact shell version/path changes plus a plain-text release note and the prior note archived.
    const oldHtml=readBase('index.html'),newHtml=readHead('index.html');
    const noteRE=/<section class="latest-release"><div class="menu-row"><h3>v(\d+\.\d+\.\d+)<\/h3><small>Latest release<\/small><\/div>(<ul>(?:<li>[^<>]*<\/li>)+<\/ul>)<\/section>/;
    const oldNote=oldHtml.match(noteRE),newNote=newHtml.match(noteRE);
    if(!oldNote||!newNote||oldNote[1]!==before||newNote[1]!==after)return 'full';
    const archiveCount=/Previous releases <small>(\d+) versions<\/small>/;
    const count=oldHtml.match(archiveCount);
    if(!count)return 'full';
    const expected=oldHtml
      .replaceAll('./assets/v'+before+'/','./assets/v'+after+'/')
      .replace('name="balance-release" content="'+before+'"','name="balance-release" content="'+after+'"')
      .replace('class="chip">v'+before+'</button>','class="chip">v'+after+'</button>')
      .replace('Current · v'+before,'Current · v'+after)
      .replace(oldNote[0],newNote[0])
      .replace('<div class="release-archive">','<div class="release-archive"><details><summary>v'+before+'</summary>'+oldNote[2]+'</details>')
      .replace(count[0],'Previous releases <small>'+(Number(count[1])+1)+' versions</small>');
    return expected===newHtml?'style':'full';
  }catch{return 'full'}
}
const STYLE_TESTS=[
  'layout ', 'mobile drafts, date fields and planning','paired sync menu compact controls and device list',
  'iPhone touch emulation and rotate with menu open','offline shell reload and local event persistence',
  '320px calendar navigation','phone Today exposes quick logging','ordered section colors',
  'atmosphere changes every section','calendar first, optional ideas sliders','compact shift form',
  'intention direction, time weighting','Care groups existing actions','Today suggestions need no configuration',
  'one quick moment can create','quiet screens show one report'
];
const DOC_TESTS=['layout 390x844','paired sync menu compact controls','offline shell reload and local event persistence'];
function selectedTests(mode){return mode==='style'?STYLE_TESTS:mode==='docs'?DOC_TESTS:[]}
function git(args){return execFileSync('git',args,{encoding:'utf8',maxBuffer:16*1024*1024})}
function determineMode(env=process.env){
  // Manual dispatch and main pushes always run all tests. Only PR merge candidates can qualify.
  if(env.GITHUB_EVENT_NAME!=='pull_request'||!/^[a-f0-9]{40}$/.test(env.BALANCE_BASE_SHA||''))return 'full';
  const base=env.BALANCE_BASE_SHA;
  try{
    execFileSync('git',['merge-base','--is-ancestor',base,'HEAD'],{stdio:'ignore'});
    const paths=git(['diff','--no-renames','--name-only','-z',base,'HEAD']).split('\0').filter(Boolean);
    const addedPaths=git(['diff','--no-renames','--diff-filter=A','--name-only','-z',base,'HEAD']).split('\0').filter(Boolean);
    return classify({paths,addedPaths,readBase:p=>git(['show',base+':'+p]),readHead:p=>git(['show','HEAD:'+p])});
  }catch{return 'full'}
}
if(require.main===module){
  const project=process.argv[2];
  if(!['Chromium','WebKit'].includes(project)){console.error('Unknown browser project');process.exit(1)}
  const mode=determineMode(),tests=selectedTests(mode);
  console.log('Balance regression scope: '+mode+'; '+(tests.length?'selected layout and interaction coverage':'all tests'));
  const args=['--no-install','playwright','test','--config=tests/playwright.config.cjs','--project='+project];
  if(tests.length)args.push('--grep',tests.map(x=>x.replace(/[.*+?^$(){}|[\]\\]/g,'\\$&')).join('|'));
  const result=spawnSync('npx',args,{stdio:'inherit',shell:false});
  if(result.error)console.error(result.error.message);
  process.exit(result.status===0?0:1);
}
module.exports={classify,determineMode,selectedTests,ASSETS};
