'use strict';
// Register with the shared browser suite; all values below are synthetic.
module.exports=(test,expect,boot)=>{
  const fs=require('node:fs');
  const pass='fictional outdoor context passphrase';
  const days=['2026-12-10','2026-12-09','2026-12-08','2026-12-07','2026-12-06','2026-12-05'];
  const activity=(day,values={})=>({day,outdoor:true,morning:false,reading:false,art:false,gaming:false,connection:false,loggedMoments:1,...values});
  const timedRows=()=>[
    activity(days[0],{loggedMoments:2,outdoorMinutes:30,outdoorTimedEntries:2,outdoorUntimedEntries:0}),
    activity(days[1],{outdoorMinutes:10,outdoorTimedEntries:1,outdoorUntimedEntries:0}),
    activity(days[2],{loggedMoments:2,outdoorMinutes:15,outdoorTimedEntries:1,outdoorUntimedEntries:1}),
    activity(days[3],{outdoorMinutes:null,outdoorTimedEntries:0,outdoorUntimedEntries:1}),
    activity(days[4],{outdoor:false,outdoorMinutes:null,outdoorTimedEntries:0,outdoorUntimedEntries:0}),
    activity(days[5],{outdoor:null,morning:null,reading:null,art:null,gaming:null,connection:null,loggedMoments:null,outdoorMinutes:null,outdoorTimedEntries:null,outdoorUntimedEntries:null})
  ];
  const transfer=(rows=timedRows(),format='balance-lifestyle-summary-v2',groups=['activity'])=>({format,groups,rows});
  const payload=()=>({version:3,records:days.map((day,i)=>({id:'fictional-outdoor-rating-'+i,when:day+'T12:00',mood:[0,8,3,6,1,9][i],energy:null,anxiety:null,note:'Fictional private note omitted from reports'})),
    topics:[{id:'fictional-topic',text:'Fictional private topic',created:days[0],recipients:['therapist'],discussed:{therapist:false,psychiatrist:false}}],
    appointments:[{id:'fictional-visit',clinician:'therapist',day:'2026-12-01',takeaways:'Fictional private takeaway',recommendations:'Fictional private recommendation'}],
    contexts:days.map(day=>({day,sleepMinutes:450,bedtime:1380}))});
  async function seed(page){
    await page.clock.setFixedTime(new Date(2026,11,10,12));
    await page.goto('/personal/');
    await expect(page.getByRole('button',{name:'Create vault',exact:true})).toBeVisible();
    await page.evaluate(async({payload,pass})=>{
      const envelope=await BalancePrivateRecordEnvelope.seal(JSON.stringify(payload),pass,'balance/personal-checkins/v1');
      const database=await new Promise((resolve,reject)=>{const request=indexedDB.open('balance-personal-ratings',1);request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error)});
      await new Promise((resolve,reject)=>{const tx=database.transaction('vault','readwrite');tx.objectStore('vault').put({revision:1,envelope},'ratings');tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error)});
      database.close();
    },{payload:payload(),pass});
    await page.reload();
    await page.getByLabel('Passphrase',{exact:true}).fill(pass);
    await page.getByRole('button',{name:'Unlock',exact:true}).click();
    await expect(page.locator('#history tbody tr')).toHaveCount(6);
    await page.locator('#contextDetails > summary').click();
  }
  async function stored(page){
    return page.evaluate(async pass=>{
      const database=await new Promise((resolve,reject)=>{const request=indexedDB.open('balance-personal-ratings',1);request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error)});
      const record=await new Promise((resolve,reject)=>{const request=database.transaction('vault').objectStore('vault').get('ratings');request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error)});
      database.close();
      return {revision:record.revision,payload:JSON.parse(await BalancePrivateRecordEnvelope.open(record.envelope,pass,'balance/personal-checkins/v1'))};
    },pass);
  }
  async function chooseFile(page,data){
    await page.locator('#contextFile').setInputFiles({name:'fictional-lifestyle-summary.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
  }
  async function importFile(page,data){
    await chooseFile(page,data);
    await expect(page.locator('#contextImport')).toBeVisible();
    await page.locator('#contextImport').click();
    await expect(page.locator('#status')).toHaveText('Lifestyle summaries imported.');
    await expect(page.locator('#contextImport')).toBeHidden();
  }
  test('outdoor transfer preserves complete partial untimed and missing durations',async({page})=>{
    await page.clock.setFixedTime(new Date(2026,11,10,12));
    await boot(page,'light',false,true);
    await page.evaluate(days=>commit(()=>{
      const row=(id,day,duration)=>({id,name:'Outdoor time',cat:'Foundation',day,...(duration?{duration}:{})});
      state.log=[row('fictional-outdoor-a',days[0],15),row('fictional-outdoor-b',days[0],15),row('fictional-outdoor-c',days[1],10),
        row('fictional-outdoor-d',days[2],15),row('fictional-outdoor-e',days[2]),row('fictional-outdoor-f',days[3]),
        {id:'fictional-other',name:'Fictional private activity',cat:'Other',day:days[4]}];
    }),days);
    const studio=page.locator('#balance-studio');
    await studio.getByRole('navigation',{name:'Balance screens'}).getByRole('button',{name:'Balance',exact:true}).click();
    await studio.getByRole('button',{name:'Patterns',exact:true}).click();
    await studio.getByText('Export selected lifestyle summaries',{exact:true}).click();
    await studio.getByLabel('Recorded activity indicators').check();
    await page.evaluate(()=>Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>false}));
    const download=page.waitForEvent('download');
    await studio.getByRole('button',{name:'Download file',exact:true}).click();
    const raw=fs.readFileSync(await (await download).path(),'utf8'),data=JSON.parse(raw);
    expect(data.format).toBe('balance-lifestyle-summary-v2');
    expect(data.groups).toEqual(['activity']);
    for(const row of timedRows())expect(data.rows.find(x=>x.day===row.day)).toEqual(row);
    expect(raw).not.toContain('Fictional private activity');expect(raw).not.toContain('fictional-outdoor-a');
    expect(raw).not.toContain('sleepMinutes');expect(raw).not.toContain('intention');
  });
  test('outdoor duration comparisons and reports exclude incomplete timing and preserve v4 vault data',async({page})=>{
    test.setTimeout(60000);
    await seed(page);
    await importFile(page,transfer());
    await page.locator('#compareFactor').selectOption('outdoorMinutes');
    const comparison=page.locator('#contextComparison');
    await expect(comparison).toContainText('2 of 6 rated days included');
    await expect(comparison).toContainText('1 day partially timed');
    await expect(comparison).toContainText('1 day untimed');
    await expect(comparison).toContainText('1 day without an outdoor entry');
    await expect(comparison).toContainText('1 day without outdoor timing data');
    await expect(comparison.locator('.compare-row').nth(0)).toContainText('8.0/10');
    await expect(comparison.locator('.compare-row').nth(1)).toContainText('0.0/10');
    let saved=await stored(page);
    expect(saved.payload.version).toBe(4);
    expect(saved.payload.records).toEqual(payload().records);
    expect(saved.payload.topics).toEqual(payload().topics);
    expect(saved.payload.appointments).toEqual(payload().appointments);
    expect(saved.payload.contexts.find(r=>r.day===days[2])).toMatchObject({sleepMinutes:450,outdoorMinutes:15,outdoorTimedEntries:1,outdoorUntimedEntries:1});
    await page.locator('#includeContext').check();
    await page.locator('#reportFactors input[value=outdoorMinutes]').check();
    for(const id of ['includeSummary','includeChart','includeTable'])await page.locator('#'+id).uncheck();
    await page.getByRole('button',{name:'Prepare report',exact:true}).click();
    const report=page.getByRole('region',{name:'Appointment report preview'});
    await expect(report).toContainText('Recorded outdoor time');
    await expect(report).toContainText('2 of 6 rated days included');
    await expect(report).toContainText('1 day partially timed');
    await expect(report).not.toContainText('Fictional private note');
    await expect(report).not.toContainText('Fictional private topic');
    await page.evaluate(()=>Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>false}));
    await report.getByRole('button',{name:'Share report',exact:true}).click();
    await report.getByRole('button',{name:'PDF',exact:true}).click();
    const pdfDownload=page.waitForEvent('download');await report.getByRole('link',{name:/Download .*\.pdf/}).click();
    const pdf=fs.readFileSync(await (await pdfDownload).path(),'utf8');
    const pdfText=[...pdf.matchAll(/\((.*)\) Tj/g)].map(([,value])=>value).join(' ');
    expect(pdfText).toContain('Recorded outdoor time');expect(pdfText).toContain('partially timed');expect(pdfText).toContain('0.0 / 10');
    expect(pdf).not.toContain('Fictional private');
    await report.getByRole('button',{name:'PNG',exact:true}).click();
    const pngDownload=page.waitForEvent('download');await report.getByRole('link',{name:/Download .*\.png/}).click();
    const png=fs.readFileSync(await (await pngDownload).path());expect(png.subarray(0,8).toString('hex')).toBe('89504e470d0a1a0a');
    await report.getByRole('button',{name:'Close',exact:true}).click();
    await page.getByRole('button',{name:'Lock',exact:true}).click();
    await page.reload();await page.getByLabel('Passphrase',{exact:true}).fill(pass);await page.getByRole('button',{name:'Unlock',exact:true}).click();
    await expect(page.locator('#history tbody tr')).toHaveCount(6);
    await page.locator('#compareFactor').selectOption('outdoorMinutes');await expect(comparison).toContainText('2 of 6 rated days included');
    await page.locator('#history button[data-edit]').first().click();
    await page.getByRole('slider',{name:'Mood rating',exact:true}).fill('2');
    await page.getByRole('button',{name:'Save changes',exact:true}).click();await expect(page.locator('#status')).toHaveText('Check-in updated.');
    saved=await stored(page);expect(saved.payload.version).toBe(4);expect(saved.payload.contexts.find(r=>r.day===days[2]).outdoorUntimedEntries).toBe(1);
  });
  test('outdoor imports reject inconsistent totals and legacy replacements clear stale duration without downgrading',async({page})=>{
    await seed(page);await importFile(page,transfer());
    const before=await stored(page);
    for(const invalid of [
      transfer([activity(days[0],{outdoorMinutes:30,outdoorTimedEntries:0,outdoorUntimedEntries:1})]),
      transfer([activity(days[0],{outdoor:false,outdoorMinutes:30,outdoorTimedEntries:1,outdoorUntimedEntries:0})]),
      transfer([activity(days[0],{outdoorMinutes:3000,outdoorTimedEntries:1,outdoorUntimedEntries:0})]),
      transfer([activity(days[0],{outdoorMinutes:30,outdoorTimedEntries:1})]),
      transfer([timedRows()[0]],'balance-lifestyle-summary-v1')
    ]){
      await chooseFile(page,invalid);await expect(page.locator('#contextReview')).toContainText('Invalid or unsupported summary');
      await expect(page.locator('#contextImport')).toBeHidden();expect(await stored(page)).toEqual(before);
    }
    await importFile(page,transfer([activity(days[0],{outdoor:false})],'balance-lifestyle-summary-v1'));
    const legacy=await stored(page),row=legacy.payload.contexts.find(r=>r.day===days[0]);
    expect(legacy.payload.version).toBe(4);expect(row).toMatchObject({outdoor:false,sleepMinutes:450,bedtime:1380});
    for(const key of ['outdoorMinutes','outdoorTimedEntries','outdoorUntimedEntries'])expect(row).not.toHaveProperty(key);
    expect(legacy.payload.contexts.find(r=>r.day===days[1]).outdoorMinutes).toBe(10);
    page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Remove imported summaries',exact:true}).click();
    await expect(page.locator('#status')).toHaveText('Lifestyle summaries removed.');
    const removed=await stored(page);expect(removed.payload.version).toBe(4);expect(removed.payload.contexts).toEqual([]);expect(removed.payload.records).toEqual(payload().records);
  });
};
