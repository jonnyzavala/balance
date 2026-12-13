'use strict';
const {createHash} = require('node:crypto');
const crypto = require('../privacy/owner-vault-crypto.js');
const release = require('../release.json').version;

const WORKSPACE = '11111111-1111-4111-8111-111111111111';
const DEVICE = '22222222-2222-4222-8222-222222222222';
const browserErrors = new WeakMap();
const clone = value => JSON.parse(JSON.stringify(value));
function ordinaryFixture() {
  return {profile:{brand:'Balance',name:'Demo',partner:'Demo partner'},log:[],rituals:[],plans:[],ideas:[],sleep:[],routines:[],responsibilities:[],awards:[],reflections:[],mode:'auto',sunrise:'06:35',sunset:'16:45',buffer:30,foundationMode:'full',filter:{budget:'any',duration:'any',energy:'any',setting:'any'},sound:false};
}
function payload(records = []) { return {version:4,records,topics:[],appointments:[],contexts:[]}; }
function stamp() { return new Date(Date.now()-60000).toISOString().slice(0,16); }

// Model only the transport boundary. Browser code uses the production UI,
// IndexedDB adapter and Web Crypto; PostgreSQL authorization has separate SQL tests.
async function installBackend(page, {master, records = []} = {}) {
  const backend = {ordinary:ordinaryFixture(),ordinaryRevision:1,requests:[],offline:false,authorized:!!master,vault:null};
  if (master) backend.vault = {
    auth_hash:await crypto.accessHash(master),workspace:WORKSPACE,device:DEVICE,
    revision:1,key_epoch:1,envelope:await crypto.seal(JSON.stringify(payload(records)),master,WORKSPACE,1)
  };
  const response = () => {
    const {auth_hash,...record} = backend.vault;
    return {...clone(record),updated_at:'2026-12-10T12:00:00Z'};
  };
  await page.route(/https?:\/\/[^/]+\.supabase\.co\//, async route => {
    const request = route.request();
    const headers = {'access-control-allow-origin':'*','access-control-allow-headers':'*'};
    if (request.method()==='OPTIONS') return route.fulfill({status:204,headers,body:''});
    let body; try { body=request.postDataJSON(); } catch { return route.abort(); }
    backend.requests.push({path:new URL(request.url()).pathname,body:clone(body)});
    const ok = json => route.fulfill({headers,json});
    const deny = message => route.fulfill({status:403,headers,json:{code:'42501',message}});
    if (request.url().includes('/auth/v1/')) return ok({access_token:'fictional-access',refresh_token:'fictional-refresh',expires_at:9999999999});
    if (request.url().includes('/rpc/balance_vault_rpc')) {
      if (backend.offline) return route.abort('internetdisconnected');
      const {action,payload:input={}} = body;
      if (action==='info') return ok({workspace:WORKSPACE,device:DEVICE,exists:!!backend.vault,authorized:backend.authorized});
      if (action==='create') {
        if (backend.vault) return deny('A private vault already exists');
        backend.vault={workspace:WORKSPACE,device:DEVICE,auth_hash:input.auth_hash,revision:1,key_epoch:1,envelope:clone(input.envelope)};
        backend.authorized=true;
        return ok(response());
      }
      if (action==='join') {
        if (!backend.vault || typeof input.code!=='string' || createHash('sha256').update(input.code).digest('hex')!==backend.vault.auth_hash) return deny('Invalid Balance key');
        backend.authorized=true; return ok(response());
      }
      if (!backend.authorized || !backend.vault) return deny('Private device enrollment required');
      if (action==='pull') return ok(response());
      if (action==='push') {
        if (input.expected!==backend.vault.revision || input.expected_epoch!==backend.vault.key_epoch) return ok({...response(),conflict:true});
        backend.vault.envelope=clone(input.envelope); backend.vault.revision++;
        return ok({...response(),conflict:false});
      }
      if (action==='devices') return ok({devices:[{id:DEVICE,name:'Fictional device',current:true,active:true}],key_epoch:backend.vault.key_epoch});
      return deny('Unexpected private action');
    }
    if (body.action==='pull') return ok({workspace:WORKSPACE,device:DEVICE,revision:backend.ordinaryRevision,snapshot:clone(backend.ordinary)});
    if (body.action==='push') {
      if(body.payload.expected!==backend.ordinaryRevision)return ok({conflict:true,revision:backend.ordinaryRevision,snapshot:clone(backend.ordinary)});
      backend.ordinary=clone(body.payload.snapshot); backend.ordinaryRevision++;
      return ok({conflict:false,revision:backend.ordinaryRevision});
    }
    if (body.action==='devices') return ok({devices:[{id:DEVICE,name:'Fictional device',current:true}],recovery_enabled:false});
    return deny('Unexpected ordinary action');
  });
  await page.route('**/release.json?*', route => route.fulfill({json:{version:release}}));
  await page.route(/https:\/\/.*open-meteo\.com\//,route=>route.abort());
  return backend;
}

async function boot(page, {paired=true,blank=false,theme='light',width=390,ordinary=false} = {}) {
  const errors=[];
  browserErrors.set(page,errors);
  const recordError=message=>{
    errors.push(String(message).replace(/balance1-[0-9a-f]{64}/gi,'[redacted key]').slice(0,500));
    if(errors.length>12)errors.shift();
  };
  page.on('pageerror',error=>recordError(error.message));
  page.on('console',message=>{if(message.type()==='error')recordError(message.text());});
  await page.setViewportSize({width,height:844});
  await page.emulateMedia({colorScheme:theme});
  await page.addInitScript(({data,paired,blank,workspace,device,theme})=>{
    // The clipboard stub records only synthetic keys generated by this test.
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.__copiedSyntheticKey=text;}}});
    localStorage.setItem('balance-appearance-v1',theme);
    localStorage.setItem('balance-launch-intro-v1','off');
    if (blank || localStorage.getItem('balance-local-v01')) return;
    localStorage.setItem('balance-local-v01',JSON.stringify(data));
    if (paired) {
      localStorage.setItem('balance-owner-session-v1',JSON.stringify({access_token:'fictional-access',refresh_token:'fictional-refresh',expires_at:9999999999}));
      localStorage.setItem('balance-owner-sync-v1',JSON.stringify({workspace,device,revision:1,baseline:''}));
    }
  },{data:ordinaryFixture(),paired,blank,workspace:WORKSPACE,device:DEVICE,theme});
  page.on('dialog',dialog=>dialog.accept());
  await page.goto(ordinary?'/':'/?owner=1');
}
async function privateOpenState(page) {
  return page.evaluate(()=>{
    const root=document.getElementById('balance-studio')?.shadowRoot;
    const link=root?.querySelector('[data-private-section="check-in"]');
    const bridge=window.BalanceOwnerBridge;
    const element=node=>node?{tag:node.tagName,id:node.id,privateSection:node.dataset?.privateSection||null}:null;
    return {
      url:location.href,ready:document.readyState,focused:document.hasFocus(),hidden:document.hidden,
      href:link?.getAttribute('href')||null,
      bridge:{present:!!bridge,enabled:bridge?.enabled,open:typeof bridge?.open},
      hasProfile:typeof state!=='undefined'&&!!state.profile,
      localLoadError:typeof localLoadError==='undefined'?'unavailable':localLoadError,
      cloudOtherTab:typeof cloudOtherTab==='undefined'?'unavailable':cloudOtherTab,
      active:element(document.activeElement),shadowActive:element(root?.activeElement),
      dialogs:[...document.querySelectorAll('dialog')].map(node=>({id:node.id,open:node.open})),
      events:window.__ownerOpenTrace||[]
    };
  });
}
async function openPrivate(page,expect) {
  await expect(page.locator('#balance-studio')).toBeVisible();
  const before=await privateOpenState(page);
  await page.evaluate(()=>{
    window.__ownerOpenTrace=[];
    window.__ownerOpenListener=event=>{
      const path=event.composedPath(),target=path.find(node=>node instanceof Element);
      const link=path.find(node=>node instanceof Element&&node.matches('[data-private-section]'));
      window.__ownerOpenTrace.push({type:event.type,target:target?.tagName,id:target?.id,
        section:link?.dataset.privateSection||null,prevented:event.defaultPrevented});
    };
    for(const event of ['pointerdown','click'])document.addEventListener(event,window.__ownerOpenListener);
  });
  try {
    await page.locator('#balance-studio').getByRole('link',{name:'Check in',exact:true}).click();
    await expect(page.locator('#balance-private-dialog')).toBeVisible();
  } catch(error) {
    const after=await privateOpenState(page).catch(failure=>({unavailable:failure.message}));
    error.message+='\nOwner opening diagnostics: '+JSON.stringify({before,after,errors:browserErrors.get(page)||[]});
    throw error;
  } finally {
    await page.evaluate(()=>{
      for(const event of ['pointerdown','click'])document.removeEventListener(event,window.__ownerOpenListener);
      delete window.__ownerOpenListener;delete window.__ownerOpenTrace;
    }).catch(()=>{});
  }
  return page.frameLocator('#balance-private-dialog iframe');
}
async function cache(page) {
  return page.evaluate(workspace=>new Promise((resolve,reject)=>{
    const opening=indexedDB.open('balance-owner-vault-v1');
    opening.onerror=()=>reject(opening.error);
    opening.onsuccess=()=>{
      const db=opening.result,request=db.transaction('vault').objectStore('vault').get(workspace);
      request.onsuccess=()=>{resolve(request.result);db.close();};request.onerror=()=>{reject(request.error);db.close();};
    };
  }),WORKSPACE);
}
async function setRange(control,value) {
  await control.press('Home');
  for (let step=0;step<value;step++) await control.press('ArrowRight');
}
async function checkLayout(frame,expect,primary='#saveRating') {
  const size=await frame.locator('html').evaluate(element=>{
    const viewport=element.clientWidth;
    const overflowing=[...document.body.querySelectorAll('*')].filter(node=>!node.closest('svg,select option')&&node.getClientRects().length).map(node=>{
      const r=node.getBoundingClientRect(),style=getComputedStyle(node);
      return {element:node.id||node.tagName,left:Math.round(r.left),right:Math.round(r.right),scroll:node.scrollWidth,client:node.clientWidth,display:style.display};
    }).filter(n=>n.right>viewport+1||n.left<-1||n.scroll>n.client+3).slice(0,30);
    return {width:element.scrollWidth,body:document.body.scrollWidth,viewport,overflowing};
  });
  expect(size.width,JSON.stringify(size)).toBeLessThanOrEqual(size.viewport+1);
  expect(size.body,JSON.stringify(size)).toBeLessThanOrEqual(size.viewport+1);
  const control=await frame.locator(primary).boundingBox();
  expect(control.height).toBeGreaterThanOrEqual(44);
  expect(control.width).toBeGreaterThanOrEqual(44);
}
async function saveRating(frame,{mood=7,energy=0,anxiety=3,note}={}) {
  for (const [metric,value] of Object.entries({mood,energy,anxiety})) {
    await frame.locator('.scale.'+metric+' input[type=checkbox]').check();
    await setRange(frame.locator('.scale.'+metric+' input[type=range]'),value);
  }
  if (note) {
    await frame.locator('#noteDetails summary').click();
    await frame.locator('#note').fill(note);
  }
  await frame.locator('#saveRating').click();
}
async function unlock(frame,master,expect) {
  await expect(frame.locator('#gateTitle')).toBeFocused();
  await frame.locator('#pass').fill(master);
  await frame.locator('#enter').click();
  await expect(frame.locator('#content')).toBeVisible();
}

module.exports=(test,expect)=>{
  test('report review counts and bulk selection respect dates and keep records private',async({page},testInfo)=>{
    await page.clock.setFixedTime(new Date(2026,11,10,12));
    const master=crypto.generateMasterKey();
    const records=[
      {id:'report-one',when:'2026-12-05T10:00',mood:8,energy:4,anxiety:0,note:'SYNTHETIC NOTE NOT FOR EXPORT'},
      {id:'report-two',when:'2026-12-07T10:00',mood:2,energy:null,anxiety:5},
      {id:'report-older',when:'2026-11-30T10:00',mood:6,energy:null,anxiety:null}
    ];
    const backend=await installBackend(page,{master,records});
    await boot(page,{paired:true,width:320});
    const frame=await openPrivate(page,expect);
    await unlock(frame,master,expect);
    await frame.getByRole('link',{name:'Report',exact:true}).click();
    const summary=frame.locator('#reportSelectionSummary');
    await expect(summary).toHaveText('2 check-ins selected · 0 topics · 0 lifestyle factors');
    await frame.locator('#reportEntries summary').click();
    await frame.locator('#reportSelectNone').click();
    await expect(summary).toContainText('0 check-ins selected');
    await expect(frame.locator('#reportEntryList input:checked')).toHaveCount(0);
    await frame.locator('#period').selectOption('30');
    await expect(summary).toContainText('1 check-ins selected');
    await frame.locator('#period').selectOption('7');
    await expect(summary).toContainText('0 check-ins selected');
    await frame.locator('#reportSelectAll').click();
    await expect(summary).toContainText('2 check-ins selected');
    await frame.locator('#reportEntryList label').filter({hasText:'Mood 2'}).locator('input').uncheck();
    await expect(summary).toContainText('1 check-ins selected');
    await frame.locator('#reportClinician').selectOption('therapist');
    await expect(frame.locator('#includeTopics')).not.toBeChecked();
    await expect(summary).toHaveText('1 check-ins selected · 0 topics · 0 lifestyle factors');
    await checkLayout(frame,expect,'#preview');
    await frame.locator('#reportSetup').evaluate(el=>el.scrollIntoView({block:'start'}));
    await page.screenshot({path:testInfo.outputPath('owner-report-selection-320-light.png')});
    await frame.locator('#preview').click();
    await expect(frame.locator('#sheet')).toBeVisible();
    await expect(frame.locator('#report')).toContainText('Mood: 8.0 / 10 (1 rated)');
    await expect(frame.locator('#report')).not.toContainText('SYNTHETIC NOTE NOT FOR EXPORT');
    await expect(frame.locator('#report')).not.toContainText('2026-12-07');
    await frame.locator('#close').click();
    await expect(summary).toContainText('1 check-ins selected');
    expect(backend.vault.revision).toBe(1);
  });

  test('private trends preserve the selected date scale, true zero and missing values',async({page},testInfo)=>{
    await page.clock.setFixedTime(new Date(2026,11,10,12));
    const master=crypto.generateMasterKey();
    const records=[
      {id:'one',when:'2026-12-05T10:00',mood:0,energy:null,anxiety:3,note:'FICTIONAL-LONG-NOTE-'.repeat(10)},
      {id:'two',when:'2026-12-05T15:00',mood:4,energy:null,anxiety:null},
      {id:'three',when:'2026-12-07T10:00',mood:8,energy:null,anxiety:5}
    ];
    await installBackend(page,{master,records});
    await boot(page,{paired:true,width:320,theme:'dark'});
    const frame=await openPrivate(page,expect);
    await unlock(frame,master,expect);
    await frame.getByRole('link',{name:'Trends',exact:true}).click();
    const chart=frame.locator('#chart');
    await expect(chart.locator('.metric-card.mood')).toContainText('4.0');
    await expect(chart.locator('.metric-card.mood')).toContainText('3 rated');
    await expect(chart.locator('.metric-card.energy')).toContainText('0 rated');
    await expect(chart.locator('.metric-card.energy b')).toHaveText('—');
    await expect(chart.locator('circle.mood')).toHaveCount(2);
    await expect(chart.locator('.trace.mood')).toHaveCount(0);
    await expect(chart.locator('svg')).toContainText('2026-12-04');
    await expect(chart.locator('svg')).toContainText('2026-12-10');
    const points=()=>chart.locator('circle.mood').evaluateAll(nodes=>nodes.map(n=>Number(n.getAttribute('cx'))));
    expect(await points()).toEqual([74,170]);
    await frame.locator('#period').selectOption('30');
    expect((await points())[1]-(await points())[0]).toBeCloseTo(288*2/29,5);
    await frame.locator('#chartMode').selectOption('individual');
    await expect(chart.locator('circle.mood')).toHaveCount(3);
    await expect(chart.locator('circle.mood[cy="122"]')).toHaveCount(1);
    await frame.locator('#series input[value=mood]').uncheck();
    await expect(chart.locator('circle.mood')).toHaveCount(0);
    await expect(chart.locator('.metric-card.mood')).toHaveCount(0);
    await frame.locator('#series input[value=mood]').check();
    await frame.locator('#chartMode').selectOption('daily');
    await frame.locator('#period').selectOption('7');
    for(const width of [320,390,430]){
      await page.setViewportSize({width,height:844});
      const geometry=await frame.locator('#ratings').evaluate(el=>{
        const container=el.getBoundingClientRect();
        const style=getComputedStyle(el);
        const left=container.left+parseFloat(style.borderLeftWidth)+parseFloat(style.paddingLeft);
        const right=container.right-parseFloat(style.borderRightWidth)-parseFloat(style.paddingRight);
        const children=[...el.querySelectorAll('*')].filter(node=>!node.closest('svg,select option')&&node.getClientRects().length).map(node=>{
          const rect=node.getBoundingClientRect();
          return {element:node.id||node.tagName,left:rect.left,right:rect.right};
        });
        return {width:el.clientWidth,borderBox:el.offsetWidth,scroll:el.scrollWidth,
          documentWidth:document.documentElement.clientWidth,documentScroll:document.documentElement.scrollWidth,
          left,right,overflow:children.filter(child=>child.left<left-1||child.right>right+1)};
      });
      await page.screenshot({path:testInfo.outputPath('owner-trends-'+width+'-dark.png')});
      // WebKit can report the border-box width as scrollWidth even when the
      // content fits. Check the actual rendered descendants AND viewport.
      expect(geometry.scroll,JSON.stringify(geometry)).toBeLessThanOrEqual(geometry.borderBox+1);
      expect(geometry.overflow,JSON.stringify(geometry)).toEqual([]);
      expect(geometry.documentScroll,JSON.stringify(geometry)).toBeLessThanOrEqual(geometry.documentWidth+1);
    }
    await expect(frame.locator('#history .record-note')).toContainText('FICTIONAL-LONG-NOTE-');
    await expect(frame.locator('#contextCoverage')).toBeVisible();
    await expect(frame.locator('#contextCoverage')).toHaveText('No lifestyle summaries imported yet.');
    await frame.locator('#compareMetric').selectOption('energy');
    await frame.locator('#compareFactor').selectOption('outdoorMinutes');
    await expect(frame.locator('#contextComparison')).toContainText('Import summaries');
    for(const width of [320,390,430]){
      await page.setViewportSize({width,height:844});
      const comparison=await frame.locator('#lifestyle .comparison-controls').evaluate(el=>{
        const bounds=el.getBoundingClientRect();
        return {left:bounds.left,right:bounds.right,controls:[...el.querySelectorAll('select')].map(node=>{
          const r=node.getBoundingClientRect();return {left:r.left,right:r.right,height:r.height};
        })};
      });
      for(const control of comparison.controls){
        expect(control.left).toBeGreaterThanOrEqual(comparison.left-1);
        expect(control.right).toBeLessThanOrEqual(comparison.right+1);
        expect(control.height).toBeGreaterThanOrEqual(44);
      }
      await checkLayout(frame,expect);
    }
  });

  test('integrated Balance routes wellbeing shortcuts inside the same app without external navigation',async({page})=>{
    const outgoing=[];
    await page.route('https://**.chatgpt.site/**',route=>{outgoing.push(route.request().url());return route.abort();});
    await installBackend(page);
    await boot(page,{paired:true});
    const studio=page.locator('#balance-studio'),nav=studio.getByRole('navigation',{name:'Balance screens'});
    await expect(studio).toBeVisible();
    const original=page.url();
    async function check(link,section){
      await expect(link).toHaveAttribute('href','#private-'+section);
      await link.click();
      const dialog=page.locator('#balance-private-dialog');
      await expect(dialog).toBeVisible();
      const frame=dialog.locator('iframe');
      await expect(frame).toHaveAttribute('src',new RegExp('/assets/v'+release.replaceAll('.','\\.')+'/owner/index\\.html#'+section+'$'));
      const target=await frame.getAttribute('src');
      expect(new URL(target).origin).toBe(new URL(original).origin);
      await expect(page).toHaveURL(original);
      await dialog.getByRole('button',{name:'Close private check-ins'}).click();
      await expect(dialog).not.toBeVisible();
    }
    await check(studio.getByRole('link',{name:'Check in',exact:true}),'check-in');
    await nav.getByRole('button',{name:'Balance',exact:true}).click();
    await check(studio.getByRole('link',{name:/Appointment report/}),'report');
    await studio.getByRole('button',{name:'Mood',exact:true}).click();
    await check(studio.getByRole('link',{name:'Open my check-ins'}),'check-in');
    await check(studio.getByRole('link',{name:/View trends/}),'trends');
    await studio.getByRole('button',{name:'Patterns',exact:true}).click();
    await check(studio.getByRole('link',{name:/Open private check-ins/}),'check-in');
    expect(outgoing).toEqual([]);
  });

  test('owner vault setup keeps reports in Balance and encrypts saved ratings before storage or sync',async({page},testInfo)=>{
    const backend=await installBackend(page);
    await boot(page);
    await expect(page.locator('#balance-studio')).toBeVisible();
    await page.evaluate(()=>{
      const root=document.getElementById('balance-studio').shadowRoot;
      root.activeElement?.blur();
      // Reproduce the wake event inside one real pointer gesture, before its
      // default focus and click. A repaint here used to swallow the first tap.
      root.addEventListener('pointerdown',event=>{
        const link=event.composedPath().find(node=>node instanceof Element&&node.matches('[data-private-section="check-in"]'));
        window.dispatchEvent(new Event('focus'));
        window.__ownerWakeKeptControl=!!link&&link.isConnected;
      },{once:true});
    });
    let frame=await openPrivate(page,expect);
    expect(await page.evaluate(()=>window.__ownerWakeKeptControl)).toBe(true);
    await expect(frame.locator('#gateTitle')).toBeFocused();
    await checkLayout(frame,expect,'#setupStart');
    await page.screenshot({path:testInfo.outputPath('owner-locked-gate-390-light.png')});
    await frame.locator('#setupStart').click();
    await expect(frame.locator('#setupTitle')).toBeFocused();
    const master=await frame.locator('#setupKey').inputValue();
    expect(master).toMatch(/^balance1-[0-9a-f]{64}$/);
    await expect(frame.locator('#createVault')).toBeDisabled();
    await frame.locator('#copySetupKey').click();
    expect(await frame.locator('body').evaluate(()=>window.__copiedSyntheticKey)).toBe(master);
    await frame.locator('#verifySetupKey').fill(master);
    await frame.locator('#createVault').click();
    await expect(frame.locator('#content')).toBeVisible();
    await expect(frame.locator('#editor')).toBeFocused();
    const note='SYNTHETIC PRIVATE NOTE: silver fern; never included in a report.';
    await saveRating(frame,{note});
    await expect(frame.locator('#syncStatus')).toHaveAttribute('data-state','synced');
    await expect(frame.locator('#history')).toContainText(note);
    await checkLayout(frame,expect);
    await frame.locator('body').evaluate(()=>scrollTo(0,0));
    await page.screenshot({path:testInfo.outputPath('owner-unlocked-checkin-390-light.png')});
    expect(backend.vault.revision).toBe(2);
    const stored=await cache(page),clear=JSON.parse(await crypto.open(stored.envelope,master,WORKSPACE,stored.key_epoch));
    expect(clear.records).toHaveLength(1);
    expect(clear.records[0]).toMatchObject({mood:7,energy:0,anxiety:3,note});
    expect(stored.pending).toBe(false);
    for (const serialized of [JSON.stringify(stored),JSON.stringify(backend.requests)]) {
      expect(serialized).not.toContain(note);expect(serialized).not.toContain(master);
    }
    await frame.locator('#preview').click();
    await expect(frame.locator('#sheet')).toBeVisible();
    await expect(frame.locator('#report')).toContainText('7.0 / 10');
    await expect(frame.locator('#report')).toContainText('0.0 / 10');
    await expect(frame.locator('#report')).not.toContainText(note);
    await page.screenshot({path:testInfo.outputPath('owner-report-preview-390-light.png')});
    expect(await frame.locator('body').evaluate(()=>location.origin===parent.location.origin)).toBe(true);
    await expect(page).toHaveURL(/\/\?owner=1$/);
    await page.reload();
    frame=await openPrivate(page,expect);
    await expect(frame.locator('#gateTitle')).toBeFocused();
    await frame.locator('#pass').fill(crypto.generateMasterKey());
    await frame.locator('#enter').click();
    await expect(frame.locator('#content')).toBeHidden();
    await expect(frame.locator('#status')).toContainText('Could not');
    await frame.locator('#pass').fill(master);
    await frame.locator('#enter').click();
    await expect(frame.locator('#history')).toContainText(note);
    const persisted=await cache(page);
    expect(JSON.parse(await crypto.open(persisted.envelope,master,WORKSPACE,persisted.key_epoch)).records).toHaveLength(1);
  });

  test('owner vault retains offline edits through reopening and synchronizes them once connected',async({page},testInfo)=>{
    const master=crypto.generateMasterKey(),backend=await installBackend(page,{master});
    await boot(page,{theme:'dark',width:320});
    await page.emulateMedia({colorScheme:'light'});
    let frame=await openPrivate(page,expect);
    await unlock(frame,master,expect);
    await expect(frame.locator('html')).toHaveAttribute('data-theme','dark');
    backend.offline=true;
    const note='SYNTHETIC OFFLINE NOTE: preserve this pending edit.';
    await saveRating(frame,{mood:4,energy:2,anxiety:1,note});
    await expect(frame.locator('#syncStatus')).toHaveAttribute('data-state','offline');
    await checkLayout(frame,expect);
    await frame.locator('#syncStatus').scrollIntoViewIfNeeded();
    await page.screenshot({path:testInfo.outputPath('owner-offline-pending-320-dark.png')});
    const pending=await cache(page);
    expect(pending.pending).toBe(true);expect(backend.vault.revision).toBe(1);
    expect(JSON.parse(await crypto.open(pending.envelope,master,WORKSPACE,pending.key_epoch)).records[0].note).toBe(note);
    await page.locator('#balance-private-dialog').getByRole('button',{name:'Close private check-ins',exact:true}).click();
    frame=await openPrivate(page,expect);
    await unlock(frame,master,expect);
    await expect(frame.locator('#history')).toContainText(note);
    await expect(frame.locator('#syncStatus')).toHaveAttribute('data-state','offline');
    backend.offline=false;
    await frame.locator('#syncNow').click();
    await expect(frame.locator('#syncStatus')).toHaveAttribute('data-state','synced');
    const saved=await cache(page);
    expect(saved.pending).toBe(false);expect(backend.vault.revision).toBe(2);
    const cloud=JSON.parse(await crypto.open(backend.vault.envelope,master,WORKSPACE,backend.vault.key_epoch));
    expect(cloud.records).toHaveLength(1);expect(cloud.records[0].note).toBe(note);
    expect(JSON.stringify(backend.requests)).not.toContain(note);
    expect(JSON.stringify(backend.requests)).not.toContain(master);
  });

  test('one Balance key pairs a blank device and unlocks its private records without a second entry',async({page})=>{
    const master=crypto.generateMasterKey(),record={id:'synthetic-existing-rating',when:stamp(),mood:6,energy:4,anxiety:0,note:'SYNTHETIC EXISTING NOTE'};
    const backend=await installBackend(page,{master,records:[record]});
    backend.authorized=false;
    await boot(page,{paired:false,blank:true});
    await page.locator('#syncStatus').click();
    const connect=page.locator('#cloudConnect');
    await connect.locator('[name=device]').fill('Fictional new phone');
    await connect.locator('[name=mode]').selectOption('join');
    await connect.locator('[name=code]').fill(master);
    await connect.getByRole('button',{name:'Connect',exact:true}).click();
    await expect(page.locator('#balance-studio')).toBeVisible();
    await expect(page.locator('#balance-private-dialog')).toBeVisible();
    const frame=page.frameLocator('#balance-private-dialog iframe');
    await expect(frame.locator('#content')).toBeVisible();
    await expect(frame.locator('#history')).toContainText(record.note);
    await expect(frame.locator('#pass')).toHaveValue('');
    await expect(frame.locator('#editor')).toBeFocused();
    const joins=backend.requests.filter(request=>request.path.endsWith('/balance_vault_rpc')&&request.body.action==='join');
    expect(joins.length).toBeGreaterThanOrEqual(1);
    const derived=await crypto.deriveAccess(master);
    expect(joins.every(request=>request.body.payload.code===derived)).toBe(true);
    expect(JSON.stringify(backend.requests)).not.toContain(master);
    expect(await page.evaluate(()=>JSON.stringify(Object.fromEntries(Object.entries(localStorage))))).not.toContain(master);
    const stored=await cache(page);
    expect(JSON.stringify(stored)).not.toContain(master);
    expect(JSON.parse(await crypto.open(stored.envelope,master,WORKSPACE,stored.key_epoch)).records[0]).toEqual(record);
    await expect(page).toHaveURL(/\/\?owner=1$/);
  });

  test('ordinary cloud refresh preserves the open private draft without transferring it into everyday sync',async({page})=>{
    const master=crypto.generateMasterKey(),backend=await installBackend(page,{master});
    await boot(page);
    const frame=await openPrivate(page,expect);
    await unlock(frame,master,expect);
    await expect.poll(()=>page.evaluate(()=>cloudStatus)).toBe('synced');
    const before=await cache(page),note='SYNTHETIC UNSAVED PRIVATE DRAFT: keep inside this editor.';
    await frame.locator('.scale.mood input[type=checkbox]').check();
    await setRange(frame.locator('.scale.mood input[type=range]'),8);
    await frame.locator('#noteDetails summary').click();
    await frame.locator('#note').fill(note);
    await page.evaluate(()=>{window.__ownerDraftFrame=document.querySelector('#balance-private-dialog iframe');});
    backend.ordinary.log=[{id:'synthetic-remote-moment',name:'Fictional remote ordinary change',cat:'Other',day:new Date().toISOString().slice(0,10),intention:0}];
    backend.ordinaryRevision++;
    await page.evaluate(async()=>{await syncCloud();});
    await expect.poll(()=>page.evaluate(()=>state.log.some(row=>row.id==='synthetic-remote-moment'))).toBe(true);
    expect(await page.evaluate(()=>window.__ownerDraftFrame===document.querySelector('#balance-private-dialog iframe'))).toBe(true);
    await expect(frame.locator('#note')).toHaveValue(note);
    await expect(frame.locator('.scale.mood input[type=range]')).toHaveValue('8');
    expect(await cache(page)).toEqual(before);
    const ordinaryRequests=backend.requests.filter(request=>request.path.endsWith('/balance_rpc'));
    expect(JSON.stringify(ordinaryRequests)).not.toContain(note);
    expect(await page.evaluate(()=>localStorage.getItem('balance-local-v01'))).not.toContain(note);
    await page.getByRole('button',{name:'Close private check-ins',exact:true}).click();
    await expect(page.locator('#balance-private-dialog')).toBeHidden();
    const studio=page.locator('#balance-studio');
    await expect(studio.getByText('Fictional remote ordinary change',{exact:true})).toBeVisible();
    await expect(studio.getByRole('link',{name:'Check in',exact:true})).toBeFocused();
  });
  test('ordinary wellbeing syncs to the existing workspace and preserves independent cloud changes',async({page})=>{
    const backend=await installBackend(page);
    await boot(page,{ordinary:true});
    await expect(page.locator('#balance-studio')).toBeVisible();
    await expect.poll(()=>page.evaluate(()=>cloudStatus)).toBe('synced');
    const original=clone(backend.ordinary);
    const studio=page.locator('#balance-studio');
    await studio.getByRole('link',{name:'Check in',exact:true}).click();
    const frame=page.frameLocator('#balance-private-dialog iframe');
    await expect(frame.locator('#content')).toBeVisible();
    await frame.locator('.scale.mood input[type=checkbox]').check();
    await setRange(frame.locator('.scale.mood input[type=range]'),8);
    await frame.locator('#saveRating').click();
    await expect(frame.locator('#status')).toContainText('Check-in saved on this device');
    await expect.poll(()=>backend.ordinary.wellbeing?.records?.[0]?.mood).toBe(8);
    const pushes=backend.requests.filter(r=>r.path.endsWith('/balance_rpc')&&r.body.action==='push');
    expect(pushes.length).toBeGreaterThan(0);
    expect(pushes.at(-1).body.payload.expected).toBe(backend.ordinaryRevision-1);
    for(const k of ['profile','log','rituals','ideas','sleep','plans','responsibilities'])expect(backend.ordinary[k]).toEqual(original[k]);
    await expect.poll(()=>page.evaluate(()=>cloudStatus)).toBe('synced');
    await page.getByRole('button',{name:'Close private check-ins',exact:true}).click();
    await expect(page.locator('#balance-private-dialog')).toBeHidden();
    backend.ordinary.wellbeing.records.push({id:'synthetic-other-device',when:stamp(),mood:0,energy:6,anxiety:null});
    backend.ordinaryRevision++;
    await page.evaluate(async()=>{await syncCloud()});
    await expect.poll(()=>page.evaluate(()=>state.wellbeing.records.length)).toBe(2);
    await studio.getByRole('link',{name:'Check in',exact:true}).click();
    await expect(frame.locator('#content')).toBeVisible();
    await expect(frame.locator('#history tbody tr')).toHaveCount(2);
    expect(backend.requests.every(r=>!r.path.endsWith('/balance_vault_rpc')&&!['create','join'].includes(r.body.action))).toBe(true);
    expect(backend.vault).toBeNull();
  });

};
