const {test,expect}=require('@playwright/test');
const release=require('../release.json').version;
const widths=[{width:320,height:568},{width:360,height:780},{width:375,height:812},{width:390,height:844},{width:430,height:932},{width:844,height:390},{width:768,height:1024},{width:1280,height:800}];
function fixture(){const day=new Date().toISOString().slice(0,10);return {profile:{brand:'Balance',name:'Demo',partner:'Demo partner'},log:Array.from({length:27},(_,i)=>({id:'log'+i,name:i===0?'LongActivityName'.repeat(7):'Fictional moment '+i,cat:i%2?'Connection':'Foundation',day})),rituals:[{id:'r',name:'Fictional ritual',linked:'',interval:14}],plans:[{id:'p',name:'Fictional plan',day,time:'12:00'}],ideas:[{id:'i',link:'https://example.org/'+('long-link-'.repeat(30)),note:'Demo idea'}],sleep:[{day,join:'22:00',onset:'23:00',wake:'07:00',rise:'07:20'}],routines:[{id:'routine',name:'Morning routine',level:'recovery'}],responsibilities:[{id:'home',name:'Fictional responsibility',stage:2,repeat:7}],awards:[],reflections:[],mode:'auto',sunrise:'06:35',sunset:'16:45',buffer:30,foundationMode:'full',filter:{budget:'any',duration:'any',energy:'any',setting:'any'},sound:false}}
async function boot(page,theme,paired=false,preserveOnReload=false,path='/'){const data=fixture();await page.route(/https?:\/\/[^/]+\.supabase\.co\//,async r=>{if(!paired)return r.abort();let body;try{body=r.request().postDataJSON()}catch{return r.abort()}if(body.action==='devices')return r.fulfill({json:{devices:[{id:'current',name:'Fictional phone',current:true},{id:'other',name:'Fictional laptop',current:false},{id:'third',name:'Fictional tablet',current:false}],recovery_enabled:true}});if(body.action==='pull')return r.fulfill({json:{workspace:'fictional-workspace',device:'current',revision:1,snapshot:data}});if(body.action==='push')return r.fulfill({json:{conflict:false,revision:2}});return r.abort()});await page.route('**/release.json?*',r=>r.fulfill({json:{version:release}}));await page.route(/https:\/\/.*open-meteo\.com\//,r=>r.abort());await page.addInitScript(({data,theme,paired,preserveOnReload})=>{if(preserveOnReload&&localStorage.getItem('balance-local-v01'))return;localStorage.setItem('balance-local-v01',JSON.stringify(data));localStorage.setItem('balance-appearance-v1',theme);localStorage.setItem('balance-launch-intro-v1','off');if(paired){localStorage.setItem('balance-owner-session-v1',JSON.stringify({access_token:'fake',refresh_token:'fake',expires_at:9999999999}));localStorage.setItem('balance-owner-sync-v1',JSON.stringify({workspace:'fictional-workspace',device:'current',revision:1,baseline:''}))}},{data,theme,paired,preserveOnReload});await page.goto(path);if(path==='/')await expect(page.locator('#balance-studio')).toBeVisible();}
test('migration accepts prior release defaults but not real schedule edits',async({page})=>{await boot(page,'light');const result=await page.evaluate(async()=>{const cur=cleanSnapshot({...fresh(),profile:{name:'Fictional',brand:'Balance',partner:''}}),old={...cur};delete old.workDays;delete old.workShifts;delete old.exceptionDays;const baseline=await fingerprint(old),hash=await fingerprint(cur),changed={...cur,workDays:[date()]};return {ok:await matchesSyncBaseline(cur,hash,baseline),changed:await matchesSyncBaseline(changed,await fingerprint(changed),baseline)}});expect(result).toEqual({ok:true,changed:false})});
test('shift validation and v0.12.3 migration preserve real edits',async({page})=>{await boot(page,'dark');const result=await page.evaluate(async()=>{const day=date(),current=cleanSnapshot({...fresh(),profile:{name:'Fictional',brand:'Balance',partner:''},workDays:[day]}),old={...current};delete old.workShifts;const baseline=await fingerprint(old),changed={...current,workShifts:{[day]:{start:'09:00',end:'21:00'}}},invalid={...current,workShifts:{[day]:{start:'21:00',end:'09:00'}}};return {compatible:await matchesSyncBaseline(current,await fingerprint(current),baseline),changed:await matchesSyncBaseline(changed,await fingerprint(changed),baseline),valid:validSnapshot(changed),invalid:validSnapshot(invalid),orphan:validSnapshot({...changed,workDays:[]})}});expect(result).toEqual({compatible:true,changed:false,valid:true,invalid:false,orphan:false})});
test('flex times remain associated with the date and survive schedule edits',async({page})=>{await boot(page,'dark');const result=await page.evaluate(()=>{const day=date(),tomorrow=nextDate(1);saveWorkShift({day,start:'09:00',end:'21:30'});saveWorkShift({day:tomorrow,start:'07:00',end:'19:30'});saveFlexEnd(day,'17:00');const rejected=saveWorkShift({day,start:'09:00',end:'16:00'});saveWorkShift({day,start:'08:00',end:'21:00'});const valid=validSnapshot(state),invalid=validSnapshot({...state,workShifts:{...state.workShifts,[day]:{start:'08:00',end:'21:00',flexEnd:'22:00'}}});return {rejected,valid,invalid,today:shiftFor(day),tomorrow:shiftFor(tomorrow)}});expect(result).toEqual({rejected:false,valid:true,invalid:false,today:{start:'08:00',end:'21:00',flexEnd:'17:00'},tomorrow:{start:'07:00',end:'19:30'}})});
test('old standard shift records correct once across past and future while preserving flex and custom schedules',async({page})=>{await boot(page,'light');const result=await page.evaluate(()=>{const dates=[-3,0,2,3,4,5].map(i=>addDateDays(date(),i));const x={...fresh(),workDays:dates,workShifts:{[dates[0]]:{start:'07:00',end:'19:00'},[dates[1]]:{start:'09:00',end:'21:00',flexEnd:'16:00'},[dates[2]]:{start:'07:00',end:'19:00'},[dates[3]]:{start:'08:00',end:'19:00'},[dates[4]]:{start:'09:00',end:'21:00',customHours:true}}};const fixed=correctLegacyShiftSnapshot(x);commit(()=>{state.workDays=dates;state.workShifts=x.workShifts});const persisted=correctSavedShifts(),saved=JSON.parse(localStorage.getItem(key));return {count:fixed.count,again:correctLegacyShiftSnapshot(fixed.snapshot).count,unchanged:x.workShifts[dates[0]].end,valid:validSnapshot(fixed.snapshot),persisted,savedEnds:dates.map(d=>saved.workShifts[d]?.end||null),flex:saved.workShifts[dates[1]].flexEnd}});expect(result).toEqual({count:3,again:0,unchanged:'19:00',valid:true,persisted:3,savedEnds:['19:30','21:30','19:30','19:00','21:00',null],flex:'16:00'})});
test('specific ritual name and linked activity match but unrelated broad routine does not',async({page})=>{await boot(page,'light');const result=await page.evaluate(()=>{state.log=[{id:'a',name:'Morning routine',cat:'Foundation',day:date()},{id:'b',name:'Fictional eyebrows',cat:'Other',day:date()}];const a={id:'r1',name:'Fictional matching outfits',linked:'Morning routine',interval:1},b={id:'r2',name:'Fictional eyebrows',linked:'Fictional grooming',interval:7};return {a:last(a)||null,b:last(b),today:date()}});expect(result.a).toBeNull();expect(result.b).toBe(result.today)});
test('Prepare Report isolates fictional preview, exclusions and print document',async({page})=>{
  await page.setViewportSize({width:320,height:568});
  await boot(page,'light');
  await expect(page.getByRole('button',{name:'Prepare report'})).toHaveCount(0);
  await page.goto('/assets/v'+release+'/wellbeing.html');
  const initial=await page.evaluate(()=>localStorage.getItem('balance-local-v01'));
  const opener=page.getByRole('button',{name:'Prepare report',exact:true});
  await opener.click();
  const d=page.getByRole('dialog',{name:'Prepare report'});
  await expect(d).toBeVisible();
  await expect(d.getByText('FICTIONAL SAMPLE').first()).toBeVisible();
  const preview=d.locator('#rpPreview');
  const review=d.getByRole('button',{name:'Review report',exact:true});
  const back=d.getByRole('button',{name:'Back',exact:true});
  await expect(preview).toBeHidden();
  await d.getByLabel('Date range').selectOption('since');
  await review.click();
  await expect(d.getByRole('heading',{name:'Review before sharing'})).toBeFocused();
  await expect(preview).toContainText('Sample therapist topic');
  await expect(preview).not.toContainText('Sample psychiatrist topic');
  await expect(d.getByRole('button',{name:'Print / Save PDF'})).toBeEnabled();
  await expect(preview).toContainText('2026-12-04 to 2026-12-09');
  await back.click();
  await d.getByRole('radio',{name:'Psychiatrist',exact:true}).check();
  await expect(d.locator('#rpRangeStatus')).toContainText('last 14 days');
  await d.getByLabel('Date range').selectOption('custom');
  await d.getByLabel('From',{exact:true}).fill('2026-12-07');
  await d.getByLabel('Through',{exact:true}).fill('2026-12-08');
  await review.click();
  await expect(preview).toContainText('2026-12-07 to 2026-12-08');
  await expect(preview).toContainText('Sample psychiatrist topic');
  await expect(preview).not.toContainText('Sample therapist topic');
  await d.getByRole('button',{name:'Included entries',exact:true}).click();
  await d.locator('[data-rp-entry=t3]').uncheck();
  await expect(d.locator('#rpEntryCount')).toHaveText('2 of 3 included');
  await d.getByRole('button',{name:'Report preview',exact:true}).click();
  await expect(preview).not.toContainText('Sample psychiatrist topic');
  await back.click();
  await expect(d.getByLabel('From',{exact:true})).toHaveValue('2026-12-07');
  await d.getByRole('checkbox',{name:'Discussion topics',exact:true}).uncheck();
  await d.getByRole('checkbox',{name:'Sleep',exact:true}).check();
  await review.click();
  await expect(preview.getByRole('heading',{name:'Discussion topics',exact:true})).toHaveCount(0);
  await expect(preview).toContainText('7h 20m');
  await expect(preview.getByRole('row',{name:'Dec 7 6 3 0'})).toBeVisible();
  const bounds=await d.evaluate(el=>({width:el.scrollWidth,client:el.clientWidth,body:el.querySelector('.rp-body').scrollWidth,inner:el.querySelector('.rp-body').clientWidth}));
  expect(bounds.width).toBeLessThanOrEqual(bounds.client+1);
  expect(bounds.body).toBeLessThanOrEqual(bounds.inner+1);
  await page.evaluate(()=>{
    document.addEventListener('load',({target:frame})=>{
      if(frame instanceof HTMLIFrameElement&&frame.classList.contains('rp-print-frame')){
        frame.contentWindow.print=()=>{frame.setAttribute('data-printed','yes')};
      }
    },true);
  });
  await d.getByRole('button',{name:'Print / Save PDF'}).click();
  const frame=page.locator('.rp-print-frame');
  await expect(frame).toHaveAttribute('data-printed','yes');
  const printed=await frame.getAttribute('srcdoc');
  expect(printed).toContain('Appointment report');
  expect(printed).toContain('7h 20m');
  expect(printed).not.toContain('Sample psychiatrist topic');
  expect(printed).not.toContain('Fictional moment 13');
  expect(await page.evaluate(()=>localStorage.getItem('balance-local-v01'))).toBe(initial);
  await d.getByRole('button',{name:'Close report',exact:true}).click();
  await expect(d).toHaveCount(0);
  await expect(opener).toBeFocused();
});

test('fictional check-ins and clinician agendas drive report without reading or writing real app records',async({page})=>{
  await page.setViewportSize({width:320,height:568});
  await boot(page,'dark',false,true);
  await expect(page.getByRole('button',{name:'Check in',exact:true})).toHaveCount(0);
  await page.goto('/assets/v'+release+'/wellbeing.html');
  const appBefore=await page.evaluate(()=>localStorage.getItem('balance-local-v01'));
  await page.getByRole('button',{name:'Check in',exact:true}).click();
  const wb=page.locator('#wellbeingDemoDialog');
  await wb.getByText('Rate energy',{exact:true}).click();
  await wb.getByRole('slider',{name:'Energy rating'}).fill('0');
  await wb.locator('#wb-note').fill('Fictional note that must stay out of exports');
  await wb.getByRole('button',{name:'Save check-in'}).click();
  await expect(wb.getByText('Fictional note that must stay out of exports')).toBeVisible();
  await wb.getByRole('button',{name:'Close wellbeing'}).click();
  await page.getByRole('button',{name:'Clinician agendas',exact:true}).click();
  const agenda=page.getByRole('dialog',{name:'Clinician agendas'});
  await agenda.getByRole('button',{name:'Add topic',exact:true}).click();
  await agenda.getByRole('textbox',{name:'Topic',exact:true}).fill('Practice topic for both clinicians');
  await agenda.getByRole('checkbox',{name:'Psychiatrist',exact:true}).check();
  await agenda.getByRole('button',{name:'Save topic',exact:true}).click();
  const discussed=agenda.getByRole('checkbox',{name:'Mark Practice topic for both clinicians as discussed',exact:true});
  await discussed.click();
  await agenda.getByRole('button',{name:'Psychiatrist',exact:true}).click();
  await expect(discussed).not.toBeChecked();
  await agenda.getByRole('button',{name:'Log appointment',exact:true}).click();
  await agenda.getByLabel('Appointment date').fill('2026-12-08');
  await agenda.getByLabel('Takeaways').fill('Fictional appointment takeaway');
  await agenda.getByLabel('Follow-up topics').fill('Practice follow-up for psychiatry only');
  await agenda.getByRole('button',{name:'Save appointment',exact:true}).click();
  await expect(agenda.getByText('Practice follow-up for psychiatry only').first()).toBeVisible();
  await agenda.getByRole('button',{name:'Close clinician agendas',exact:true}).click();
  await page.getByRole('button',{name:'Prepare report',exact:true}).click();
  const report=page.getByRole('dialog',{name:'Prepare report'});
  await report.getByRole('radio',{name:'Psychiatrist',exact:true}).check();
  await report.getByLabel('Date range').selectOption('since');
  await report.getByRole('button',{name:'Review report',exact:true}).click();
  const preview=report.locator('#rpPreview');
  await expect(preview).toContainText('2026-12-09 to 2026-12-09');
  await expect(preview).toContainText('Practice topic for both clinicians');
  await expect(preview).not.toContainText('Fictional note that must stay out of exports');
  await expect(preview).not.toContainText('Fictional appointment takeaway');
  await report.getByRole('button',{name:'Included entries',exact:true}).click();
  await expect(report.locator('#rpRecords')).toContainText('Energy 0/10');
  await expect(report.locator('#rpRecords')).not.toContainText('Fictional note that must stay out of exports');
  expect(await page.evaluate(()=>localStorage.getItem('balance-local-v01'))).toBe(appBefore);
  await page.reload();
  await page.getByRole('button',{name:'Clinician agendas',exact:true}).click();
  await expect(page.locator('#sampleAppointmentsDialog')).not.toContainText('Practice topic for both clinicians');
});

for (const theme of ['light','dark']) test('clean studio works without legacy styles in '+theme,async({page})=>{
  await page.setViewportSize({width:theme==='light'?320:390,height:theme==='light'?568:844});
  await page.clock.setFixedTime(new Date(2026,11,10,theme==='light'?10:21,0));
  await boot(page,theme,false,true,'/?design=studio');
  const studio=page.locator('#balance-studio');
  const nav=studio.getByRole('navigation',{name:'Balance screens'});
  await expect(nav).toBeVisible();
  await expect(studio.getByRole('heading',{name:theme==='light'?'Good morning, Demo.':'Good evening, Demo.'})).toBeVisible();
  const detail=await studio.evaluate(h=>{
    // Remove both old CSS layers: the clean surface must remain styled.
    document.querySelectorAll('head link[rel=stylesheet]').forEach(el=>el.remove());
    const styles=getComputedStyle(h);
    return {position:styles.position,frame:h.getBoundingClientRect().width,scroll:h.scrollWidth,theme:h.dataset.theme};
  });
  expect(detail).toEqual({position:'fixed',frame:theme==='light'?320:390,scroll:theme==='light'?320:390,theme});
  await studio.getByRole('button',{name:'Log moment',exact:true}).click();
  const moment=studio.getByRole('dialog');
  await moment.getByLabel('Name',{exact:true}).fill('Fictional studio moment');
  await moment.getByRole('checkbox',{name:'Include a rating'}).check();
  await moment.getByRole('slider').fill('7');
  await moment.getByRole('button',{name:'Save moment'}).click();
  await expect(moment).toBeHidden();
  await expect(studio.getByRole('button',{name:'Log moment',exact:true})).toBeFocused();
  await expect(studio.getByText('Fictional studio moment',{exact:true})).toBeVisible();
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('balance-local-v01')).log.find(x=>x.name==='Fictional studio moment')?.intention)).toBe(7);
  await nav.getByRole('button',{name:'Actions',exact:true}).click();
  const care=studio.getByRole('button',{name:'Complete Fictional responsibility',exact:true});
  await expect(care).toBeVisible();await care.click();await expect(care).toHaveCount(0);
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('balance-local-v01')).log.some(x=>x.source==='home:home'))).toBe(true);
  await nav.getByRole('button',{name:'Plans',exact:true}).click();
  await expect(studio.getByRole('heading',{name:'December 2026'})).toBeVisible();
  await studio.getByRole('button',{name:'Next month'}).click();
  await expect(studio.getByRole('heading',{name:'January 2027'})).toBeVisible();
  await studio.getByRole('button',{name:'Add plan'}).click();
  const plan=studio.getByRole('dialog');
  await expect(plan.getByLabel('Date',{exact:true})).toHaveValue('2027-01-01');
  await plan.getByLabel('Name',{exact:true}).fill('Fictional studio plan');
  await plan.getByRole('button',{name:'Save plan'}).click();
  await expect(plan).toBeHidden();
  await expect(studio.getByText('Fictional studio plan',{exact:true})).toBeVisible();
  await nav.getByRole('button',{name:'Balance',exact:true}).click();
  await studio.getByRole('button',{name:'30 days'}).click();
  await expect(studio.getByRole('button',{name:'30 days'})).toHaveAttribute('aria-pressed','true');
  await expect(studio.getByText('1 rated ·', {exact:false}).first()).toBeVisible();
  await page.reload();await expect(studio.getByText('Fictional studio moment',{exact:true})).toBeVisible();
  await expect(studio.getByRole('link',{name:'Current app'})).toHaveCount(0);
});

for(const theme of ['light','dark'])test('studio editors preserve sleep, schedule, and saved action details in '+theme,async({page})=>{
  await page.setViewportSize({width:theme==='light'?320:390,height:theme==='light'?568:844});
  await page.clock.setFixedTime(new Date(2026,11,10,10,0));
  await boot(page,theme,false,true,'/?design=studio');
  const studio=page.locator('#balance-studio'), nav=studio.getByRole('navigation',{name:'Balance screens'});
  const editor=studio.getByRole('dialog');
  const stored=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('balance-local-v01')));
  await studio.getByRole('button',{name:'Log sleep',exact:true}).click();
  await expect(editor.getByLabel('Night starting on')).toHaveValue('2026-12-09');
  await editor.getByLabel('Went to bed',{exact:true}).fill('23:30');
  await editor.getByLabel('Woke up').fill('07:00');
  await expect(editor.getByLabel('Got out of bed')).not.toBeVisible();
  await editor.getByLabel('Went to bed together').check();
  await editor.getByRole('button',{name:'Save sleep'}).click();
  await expect(editor).toBeHidden();
  expect((await stored()).sleep.find(x=>x.day==='2026-12-09')).toMatchObject({onset:'23:30',wake:'07:00',sharedBed:true});
  await nav.getByRole('button',{name:'Balance',exact:true}).click();
  await studio.getByRole('button',{name:'Sleep',exact:true}).click();
  await expect(studio.getByText('7h 30m average')).toBeVisible();
  await studio.getByRole('button',{name:/Edit sleep for Wednesday, December 9/}).click();
  await expect(editor.getByLabel('Went to bed',{exact:true})).toHaveValue('23:30');
  await editor.getByLabel('Went to bed',{exact:true}).fill('22:00');
  await editor.getByRole('button',{name:'Cancel'}).click();
  expect((await stored()).sleep.find(x=>x.day==='2026-12-09').onset).toBe('23:30');

  await nav.getByRole('button',{name:'Today',exact:true}).click();
  await studio.getByRole('button',{name:'Day settings'}).click();
  await editor.getByRole('checkbox',{name:'Workday',exact:true}).check();
  await editor.getByRole('checkbox',{name:'Pause normal reminders'}).check();
  await editor.getByLabel('Starts',{exact:true}).fill('09:00');
  await editor.getByLabel('Ends',{exact:true}).fill('08:00');
  await editor.getByRole('button',{name:'Save day'}).click();
  await expect(editor.getByRole('alert')).toBeVisible();
  expect((await stored()).workDays).not.toContain('2026-12-10');
  await editor.getByLabel('Ends',{exact:true}).fill('21:30');
  await editor.getByRole('button',{name:'Save day'}).click();
  await expect(editor).toBeHidden();
  expect((await stored()).exceptionDays).toContain('2026-12-10');
  expect((await stored()).workShifts['2026-12-10']).toMatchObject({start:'09:00',end:'21:30'});
  await expect(studio.getByText('Until clock-out')).toBeVisible();

  await nav.getByRole('button',{name:'Actions',exact:true}).click();
  await studio.getByRole('button',{name:'Add action'}).click();
  await editor.getByRole('textbox',{name:'Name',exact:true}).fill('Fictional recurring task');
  await editor.getByRole('slider',{name:'Timing'}).fill(await editor.getByRole('slider',{name:'Timing'}).getAttribute('max'));
  await editor.getByLabel('Repeat every (days)').fill('4');
  await editor.getByRole('button',{name:'Save action'}).click();
  await expect(editor).toBeHidden();
  await studio.getByRole('button',{name:'Edit Fictional recurring task'}).click();
  await expect(editor.getByLabel('Repeat every (days)')).toHaveValue('4');
  await editor.getByRole('textbox',{name:'Name',exact:true}).fill('Fictional recurring task updated');
  await editor.getByRole('button',{name:'Save changes'}).click();
  await expect(editor).toBeHidden();
  expect((await stored()).responsibilities.find(x=>x.name==='Fictional recurring task updated').repeat).toBe(4);
  await nav.getByRole('button',{name:'Plans',exact:true}).click();
  await studio.getByRole('button',{name:'Add plan'}).click();
  await editor.getByRole('textbox',{name:'Name',exact:true}).fill('Fictional plan to edit');
  await editor.getByRole('button',{name:'Save plan'}).click();
  await studio.getByRole('button',{name:'Edit Fictional plan to edit'}).click();
  await editor.getByLabel('Date',{exact:true}).fill('2026-12-11');
  await editor.getByRole('button',{name:'Save changes'}).click();
  await expect(editor).toBeHidden();
  await expect(studio.getByRole('heading',{name:'Friday, December 11',exact:true})).toBeVisible();
  expect((await stored()).plans.find(x=>x.name==='Fictional plan to edit').day).toBe('2026-12-11');
});

for(const theme of ['light','dark'])test('studio history keeps backdated edits, filters and linked actions intact in '+theme,async({page})=>{
  await page.setViewportSize({width:theme==='light'?320:390,height:theme==='light'?568:844});
  await page.clock.setFixedTime(new Date(2026,11,10,10,0));
  await boot(page,theme,false,true,'/?design=studio');
  const studio=page.locator('#balance-studio'), nav=studio.getByRole('navigation',{name:'Balance screens'});
  const editor=studio.getByRole('dialog');
  const snapshot=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('balance-local-v01')));
  await page.evaluate(()=>commit(()=>{
    state.log.push({id:'studio-linked',name:'Fictional linked moment',cat:'Household',day:'2026-12-09',duration:25,intention:3,together:false,source:'home:home'});
  }));
  await nav.getByRole('button',{name:'Balance',exact:true}).click();
  await studio.getByRole('button',{name:'History',exact:true}).click();
  await studio.getByRole('searchbox',{name:'Search moments'}).fill('linked moment');
  await studio.getByRole('button',{name:'Apply filters'}).click();
  await expect(studio.getByText('1 moment',{exact:true})).toBeVisible();
  const opener=studio.getByRole('button',{name:'Edit Fictional linked moment',exact:true});
  await opener.click();
  await expect(editor.getByLabel('Activity date')).toHaveValue('2026-12-09');
  await editor.getByLabel('Activity date').fill('2026-12-08');
  await editor.getByRole('slider',{name:'Intention: Me to Partner'}).fill('5');
  await editor.getByRole('button',{name:'Save changes',exact:true}).click();
  await expect(editor).toBeHidden();
  await expect(opener).toBeFocused();
  expect((await snapshot()).log.find(x=>x.id==='studio-linked')).toMatchObject({cat:'Household',source:'home:home',day:'2026-12-08',intention:5,together:false,duration:25});
  await studio.getByRole('button',{name:'Clear',exact:true}).click();
  await studio.getByRole('button',{name:'Log past'}).click();
  await editor.getByRole('textbox',{name:'Name',exact:true}).fill('Fictional earlier walk');
  await editor.getByLabel('Activity date').fill('2026-12-06');
  await editor.getByRole('button',{name:'Save moment'}).click();
  await expect(editor).toBeHidden();
  expect((await snapshot()).log.find(x=>x.name==='Fictional earlier walk')).toMatchObject({day:'2026-12-06',intention:null});
  await studio.getByText('Filter by date',{exact:true}).click();
  await studio.getByLabel('Specific day').fill('2026-12-06');
  await studio.getByRole('button',{name:'Apply filters'}).click();
  await expect(studio.getByText('Fictional earlier walk',{exact:true})).toBeVisible();
  await expect(opener).toHaveCount(0);
});

test('studio reuses flex clock-out and exception range rules',async({page})=>{
  await page.setViewportSize({width:320,height:568});
  await page.clock.setFixedTime(new Date(2026,11,10,10,0));
  await boot(page,'light',false,true,'/?design=studio');
  const studio=page.locator('#balance-studio'), nav=studio.getByRole('navigation',{name:'Balance screens'});
  const editor=studio.getByRole('dialog');
  await page.evaluate(()=>commit(()=>{
    state.workDays=['2026-12-10','2026-12-11'];
    state.workShifts={'2026-12-10':{start:'09:00',end:'21:30'},'2026-12-11':{start:'07:00',end:'19:30'}};
  }));
  await nav.getByRole('button',{name:'Today',exact:true}).click();
  await studio.getByRole('button',{name:'Adjust clock-out'}).click();
  await editor.getByLabel('Flex clock-out').fill('22:00');
  await editor.getByRole('button',{name:'Save flex time'}).click();
  await expect(editor.getByRole('alert')).toBeVisible();
  await editor.getByLabel('Flex clock-out').fill('18:00');
  await editor.getByRole('button',{name:'Save flex time'}).click();
  await expect(studio.getByText('Until flexing home')).toBeVisible();
  await studio.getByRole('button',{name:'Adjust clock-out'}).click();
  await editor.getByRole('button',{name:'Restore original clock-out'}).click();
  await expect(studio.getByText('Until clock-out')).toBeVisible();
  await nav.getByRole('button',{name:'Plans',exact:true}).click();
  await studio.getByRole('button',{name:'Pause reminders for dates'}).click();
  await editor.getByLabel('Last day').fill('2026-12-09');
  await editor.getByRole('button',{name:'Pause reminders',exact:true}).click();
  await expect(editor.getByRole('alert')).toBeVisible();
  await editor.getByLabel('Last day').fill('2026-12-12');
  await editor.getByRole('button',{name:'Pause reminders',exact:true}).click();
  await expect(editor).toBeHidden();
  const store=await page.evaluate(()=>JSON.parse(localStorage.getItem('balance-local-v01')));
  expect(store.exceptionDays).toEqual(['2026-12-10','2026-12-11','2026-12-12']);
  expect(store.workShifts).toEqual({'2026-12-10':{start:'09:00',end:'21:30'},'2026-12-11':{start:'07:00',end:'19:30'}});
});

test('opt-in keeps paired sync and blocks conflicting writes without losing the open editor',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await boot(page,'light',true,true);
  let remote=fixture(),revision=1, pushes=0;
  await page.route(/https?:\/\/[^/]+\.supabase\.co\//,async route=>{
    const x=route.request().postDataJSON();
    if(x.action==='pull')return route.fulfill({json:{workspace:'fictional-workspace',device:'current',revision,snapshot:remote}});
    if(x.action==='push'){remote=x.payload.snapshot;pushes++;return route.fulfill({json:{conflict:false,revision:++revision}});}
    if(x.action==='devices')return route.fulfill({json:{devices:[{id:'current',name:'Fictional phone',current:true}],recovery_enabled:true}});
    return route.abort();
  });
  await page.goto('/?design=new');
  const studio=page.locator('#balance-studio'),editor=studio.getByRole('dialog');
  await expect(studio.getByRole('link',{name:'Sync and devices: Synced'})).toBeVisible();
  await studio.getByRole('button',{name:'Log moment',exact:true}).click();
  await editor.getByRole('textbox',{name:'Name',exact:true}).fill('Fictional paired save');
  await editor.getByRole('button',{name:'Save moment',exact:true}).click();
  await expect(editor).toBeHidden();
  await expect.poll(()=>pushes).toBe(1);
  await expect(studio.getByRole('link',{name:'Sync and devices: Synced'})).toBeVisible();
  expect(remote.log.some(x=>x.name==='Fictional paired save')).toBe(true);
  await studio.getByRole('button',{name:'Log moment',exact:true}).click();
  await editor.getByRole('textbox',{name:'Name',exact:true}).fill('Fictional unsaved entry');
  remote.log.unshift({id:'remote-only',name:'Fictional remote update',cat:'Other',day:remote.log[0].day});
  revision++;
  await page.evaluate(()=>syncCloud());
  await expect(editor.getByRole('textbox',{name:'Name',exact:true})).toHaveValue('Fictional unsaved entry');
  expect(await page.evaluate(()=>state.log.some(x=>x.id==='remote-only'))).toBe(false);
  await page.evaluate(()=>{
    commit(()=>state.log.unshift({id:'local-only',name:'Fictional local change',cat:'Other',day:date()}));
  });
  await page.evaluate(()=>syncCloud());
  await expect.poll(()=>page.evaluate(()=>cloudStatus)).toBe('conflict');
  await editor.getByRole('button',{name:'Save moment',exact:true}).click();
  await expect(editor.getByRole('alert')).toBeVisible();
  await expect(editor.getByRole('textbox',{name:'Name',exact:true})).toHaveValue('Fictional unsaved entry');
  expect(await page.evaluate(()=>state.log.some(x=>x.name==='Fictional unsaved entry'))).toBe(false);
  await editor.getByRole('button',{name:'Cancel',exact:true}).click();
  await expect(studio.getByRole('link',{name:'Sync and devices: Sync conflict'})).toBeVisible();
  await studio.getByRole('link',{name:'Sync and devices: Sync conflict'}).click();
  await expect(page.locator('#cloudDialog')).toBeVisible();
  await expect(studio).toHaveCount(1);
});

test('opt-in shell reloads and saves offline on the original origin',async({browser,browserName})=>{
  test.skip(browserName==='webkit','Desktop WebKit cannot reliably emulate offline service workers; native iPhone check remains separate.');
  const context=await browser.newContext({baseURL:'http://127.0.0.1:8080',viewport:{width:390,height:844},serviceWorkers:'allow',reducedMotion:'reduce'});
  try {
    const page=await context.newPage();
    await page.addInitScript(data=>{if(!localStorage.getItem('balance-local-v01'))localStorage.setItem('balance-local-v01',JSON.stringify(data));localStorage.setItem('balance-launch-intro-v1','off')},fixture());
    await page.goto('/?design=new');
    const studio=page.locator('#balance-studio'),editor=studio.getByRole('dialog');
    await expect(studio.getByRole('navigation')).toBeVisible();
    await page.waitForFunction(()=>!!navigator.serviceWorker.controller,{},{timeout:15000});
    await context.setOffline(true);
    await page.goto('/');
    await expect(studio.getByRole('link',{name:'Sync and devices: Offline · saved locally'})).toBeVisible();
    await studio.getByRole('button',{name:'Log moment',exact:true}).click();
    await editor.getByRole('textbox',{name:'Name',exact:true}).fill('Fictional offline Studio save');
    await editor.getByRole('button',{name:'Save moment',exact:true}).click();
    await expect(editor).toBeHidden();
    await page.reload();
    await expect(studio.getByText('Fictional offline Studio save',{exact:true})).toBeVisible();
    await expect(studio.getByRole('link',{name:'Current app'})).toHaveCount(0);
    expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('balance-local-v01')).log.some(x=>x.name==='Fictional offline Studio save'))).toBe(true);
  } finally {await context.setOffline(false);await context.close();}
});

test('new Balance restores real sleep charts, weekly segments and ritual progress',async({page})=>{
  await page.clock.setFixedTime(new Date(2026,11,10,12));
  await page.setViewportSize({width:320,height:568});
  await boot(page,'light',false,true,'/?design=new');
  await page.evaluate(()=>commit(()=>{
    state.log.unshift(
      {id:'activity-example-a',name:'Reading',cat:'Restoration',day:'2026-12-08',intention:2},
      {id:'activity-example-b',name:'Reading',cat:'Restoration',day:'2026-12-08',intention:8},
      {id:'ritual-example',name:'Fictional ritual',cat:'Other',source:'ritual:r',day:'2026-12-07',intention:5}
    );
    state.sleep=[
      {day:'2026-12-08',partnerBed:'22:00',join:'22:30',onset:'23:30',wake:'07:00'},
      {day:'2026-12-09',join:'00:15'}
    ];
    state.workDays=['2026-12-08','2026-12-10'];
    state.workShifts={'2026-12-10':{start:'09:00',end:'21:00'}};
    state.exceptionDays=['2026-12-07'];
  }));
  // Render from the persisted fixture, independent of resize/sync repaint timing.
  await page.reload();
  const studio=page.locator('#balance-studio'), nav=studio.getByRole('navigation',{name:'Balance screens'});
  await expect(studio.getByRole('img',{name:'Shift progress'})).toBeVisible();
  await expect(studio.getByRole('img',{name:'Daylight progress'})).toBeVisible();
  await nav.getByRole('button',{name:'Actions',exact:true}).click();
  await studio.getByRole('button',{name:'Little Rituals',exact:true}).click();
  const ritual=studio.getByRole('progressbar',{name:/Fictional ritual/});
  await expect(ritual).toHaveAttribute('aria-valuenow','3');
  await studio.getByRole('button',{name:'Did this: Fictional ritual',exact:true}).click();
  await expect(studio.getByRole('button',{name:'Logged Fictional ritual',exact:true})).toBeDisabled();
  await expect(ritual).toHaveAttribute('aria-valuenow','0');
  expect(await page.evaluate(()=>state.log.filter(x=>x.source==='ritual:r'&&x.day===date()).length)).toBe(1);

  await nav.getByRole('button',{name:'Balance',exact:true}).click();
  await expect(studio.locator('.share-meter i')).toHaveCount(3);
  await studio.getByRole('button',{name:'Patterns',exact:true}).click();
  const reading=studio.locator('.pattern-row').filter({hasText:'Reading'});
  await expect(reading).toContainText('1 / 7 days');
  await expect(reading.locator('[data-logged=true]')).toHaveCount(1);
  await expect(reading.locator('[data-logged=true]')).toHaveAttribute('data-context','work');
  await expect(reading.locator('[data-context=exception]')).toHaveCount(1);

  await studio.getByRole('button',{name:'Sleep',exact:true}).click();
  await expect(studio.getByRole('img',{name:/Sleep schedule/})).toBeVisible();
  await expect(studio.getByText('7h 30m average')).toBeVisible();
  await expect(studio.locator('[data-night] .sleep-band')).toHaveCount(1);
  await expect(studio.locator('[data-night="2026-12-09"] .sleep-joined')).toHaveCount(0);
  await expect(studio.locator('[data-night="2026-12-09"] .sleep-band')).toHaveCount(0);
  await expect(studio.locator('[data-night="2026-12-07"] .sleep-joined')).toHaveCount(0);
  expect(await studio.evaluate(el=>el.scrollWidth)).toBeLessThanOrEqual(322);
});

test('new Balance manages rituals without rewriting their past activity',async({page})=>{
  await page.clock.setFixedTime(new Date(2026,11,10,12));
  await page.setViewportSize({width:320,height:568});
  await boot(page,'light',false,true,'/?design=new');
  const studio=page.locator('#balance-studio'), nav=studio.getByRole('navigation',{name:'Balance screens'}), editor=studio.getByRole('dialog');
  await nav.getByRole('button',{name:'Actions',exact:true}).click();
  await studio.getByRole('button',{name:'Little Rituals',exact:true}).click();
  await studio.getByRole('button',{name:'Add ritual'}).click();
  await editor.getByLabel('Ritual name').fill('Fictional tea ritual');
  await editor.getByRole('slider',{name:'Who is this for?'}).fill('2');
  await editor.getByRole('slider',{name:'Timing'}).fill(await editor.getByRole('slider',{name:'Timing'}).getAttribute('max'));
  await editor.getByRole('button',{name:'Every 2 weeks'}).click();
  await editor.getByRole('button',{name:'Save ritual'}).click();
  const card=studio.locator('.ritual-item').filter({hasText:'Fictional tea ritual'});
  await expect(card).toContainText('Never logged');
  await card.getByRole('button',{name:'Did this: Fictional tea ritual'}).click();
  const id=await page.evaluate(()=>state.rituals.find(r=>r.name==='Fictional tea ritual').id);
  await card.getByRole('button',{name:'Edit Fictional tea ritual'}).click();
  await editor.getByText('Linked activity & snooze',{exact:true}).click();
  await editor.getByRole('button',{name:'3 days',exact:true}).click();
  await expect(editor.getByText(/Snoozed until/)).toBeVisible();
  await editor.getByRole('button',{name:'Cancel'}).click();
  await expect(card).toContainText(/Snoozed until/);
  await card.getByRole('button',{name:'Edit Fictional tea ritual'}).click();
  await editor.getByText('Remove ritual',{exact:true}).click();
  await editor.getByRole('button',{name:'Confirm removal'}).click();
  await expect(card).toHaveCount(0);
  expect(await page.evaluate(id=>state.log.some(r=>r.source==='ritual:'+id),id)).toBe(true);
});

test('new Balance can undo a removed moment without rolling back later saves',async({page})=>{
  await page.clock.setFixedTime(new Date(2026,11,10,12));
  await boot(page,'light',false,true,'/?design=new');
  await page.evaluate(()=>commit(()=>state.log.unshift({id:'undo-example',name:'Fictional linked walk',cat:'Foundation',source:'ritual:r',day:date(),intention:3,duration:21})));
  await page.reload();
  const studio=page.locator('#balance-studio'), nav=studio.getByRole('navigation',{name:'Balance screens'}), editor=studio.getByRole('dialog');
  await nav.getByRole('button',{name:'Balance',exact:true}).click();
  await studio.getByRole('button',{name:'History',exact:true}).click();
  await studio.getByRole('button',{name:'Edit Fictional linked walk'}).click();
  await editor.getByText('Remove moment',{exact:true}).click();
  await editor.getByRole('button',{name:'Confirm removal'}).click();
  await expect(studio.getByRole('button',{name:'Undo removal'})).toBeFocused();
  await expect(studio.getByText('Fictional linked walk',{exact:true})).toHaveCount(0);
  await nav.getByRole('button',{name:'Today',exact:true}).click();
  await studio.getByRole('button',{name:'Log moment',exact:true}).click();
  await editor.getByRole('textbox',{name:'Name',exact:true}).fill('Fictional later change');
  await editor.getByRole('button',{name:'Save moment'}).click();
  await nav.getByRole('button',{name:'Balance',exact:true}).click();
  await studio.getByRole('button',{name:'Undo removal'}).click();
  await expect(studio.getByText('Fictional linked walk',{exact:true})).toBeVisible();
  expect(await page.evaluate(()=>state.log.find(x=>x.id==='undo-example'))).toMatchObject({source:'ritual:r',intention:3,duration:21});
  expect(await page.evaluate(()=>state.log.some(x=>x.name==='Fictional later change'))).toBe(true);
});

test('new Balance saves ideas, links plans, exports ICS, and returns from existing tools',async({page,browserName})=>{
  await page.clock.setFixedTime(new Date(2026,11,10,12));
  await page.setViewportSize({width:390,height:844});
  await boot(page,'dark',false,true,'/?design=new');
  const studio=page.locator('#balance-studio'), nav=studio.getByRole('navigation',{name:'Balance screens'}), editor=studio.getByRole('dialog');
  await nav.getByRole('button',{name:'Plans',exact:true}).click();
  await studio.getByRole('button',{name:'Saved ideas',exact:true}).click();
  await studio.getByRole('button',{name:'Save idea',exact:true}).click();
  await editor.getByLabel('Link or note').fill('https://example.org/outdoors');
  await editor.getByLabel('Caption (optional)').fill('Fictional park idea');
  await editor.getByRole('button',{name:'Save idea',exact:true}).click();
  const idea=studio.locator('.ideas-card li').filter({hasText:'Fictional park idea'});
  await expect(idea.getByRole('link',{name:'Open link'})).toHaveAttribute('href','https://example.org/outdoors');
  await idea.getByRole('button',{name:'Make a plan: Fictional park idea'}).click();
  await expect(editor.getByLabel('Name',{exact:true})).toHaveValue('Fictional park idea');
  await editor.getByLabel('Time (optional)').fill('14:00');
  await editor.getByRole('button',{name:'Save plan'}).click();
  await expect(studio.getByRole('button',{name:'Edit Fictional park idea',exact:true})).toBeVisible();
  await studio.getByRole('button',{name:'Edit Fictional park idea',exact:true}).click();
  if(browserName==='chromium'){
    const pending=page.waitForEvent('download');
    await editor.getByRole('button',{name:'Export calendar file'}).click();
    const file=await pending;
    expect(file.suggestedFilename()).toBe('balance-plan.ics');
    const text=require('node:fs').readFileSync(await file.path(),'utf8');
    expect(text).toContain('DTSTART:20261210T140000');
    expect(text).toContain('SUMMARY:Fictional park idea');
  }else await expect(editor.getByRole('button',{name:'Export calendar file'})).toBeEnabled();
  await editor.getByRole('button',{name:'Cancel'}).click();
  await studio.getByRole('button',{name:'Saved ideas',exact:true}).click();
  await expect(idea.getByRole('button',{name:'Edit plan: Fictional park idea'})).toBeVisible();
  await idea.getByRole('button',{name:'Edit idea: Fictional park idea'}).click();
  await editor.getByText('Remove idea',{exact:true}).click();
  await editor.getByRole('button',{name:'Confirm removal'}).click();
  await expect(idea).toHaveCount(0);
  expect(await page.evaluate(()=>state.plans.find(p=>p.name==='Fictional park idea')?.ideaId)).toBeNull();
});

for(const [width,theme] of [[320,'light'],[390,'light'],[430,'dark'],[1024,'dark']]){
  test('Today keeps completed checklist rows at '+width+' in '+theme,async({page})=>{
    await page.setViewportSize({width,height:844});
    await boot(page,theme,false,true,'/?design=new');
    const studio=page.locator('#balance-studio');
    const group=studio.locator('.opportunities .checklist.tone-me');
    await expect(group.locator('.count')).toHaveText('0/1');
    const button=group.getByRole('button',{name:'Complete Morning routine',exact:true});
    await button.click();
    await expect(group.locator('.count')).toHaveText('1/1');
    await expect(group.getByRole('button',{name:'Completed Morning routine',exact:true})).toBeDisabled();
    await page.reload();
    await expect(group.locator('.count')).toHaveText('1/1');
    expect(await studio.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  });
}

test('Balance opens the wellbeing workbook and prepares a report from the same sample session',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await boot(page,'light',false,true,'/?design=new');
  const studio=page.locator('#balance-studio');
  await studio.getByRole('navigation').getByRole('button',{name:'Balance',exact:true}).click();
  await studio.getByRole('link',{name:/Wellbeing.*reports/}).click();
  await expect(page.getByRole('heading',{name:'Mood and activation'})).toBeVisible();
  await page.getByRole('button',{name:'Check in',exact:true}).click();
  await page.getByRole('checkbox',{name:'Rate anxiety'}).check();
  await page.getByRole('slider',{name:'Anxiety rating'}).fill('2');
  await page.getByRole('button',{name:'Save check-in'}).click();
  await expect(page.getByRole('heading',{name:'Wellbeing trends'})).toBeVisible();
  await page.locator('[data-wb-close]').click();
  await page.getByRole('button',{name:'Prepare report'}).click();
  await page.getByRole('button',{name:'Review report'}).click();
  await expect(page.getByRole('button',{name:'Print / Save PDF'})).toBeEnabled();
});

test('old World bookmarks open New Balance and adventures turn into plans',async({page})=>{
  await boot(page,'light',false,true,'/?design=tools&panel=world');
  const studio=page.locator('#balance-studio');
  await expect(page.locator('[data-world-shortcut]')).toHaveCount(0);
  await expect(studio.getByRole('heading',{name:'Upcoming opportunities'})).toBeVisible();
  await studio.getByRole('navigation').getByRole('button',{name:'Actions',exact:true}).click();
  await studio.getByRole('button',{name:'Adventures',exact:true}).click();
  await studio.getByText('Adventure preferences',{exact:true}).click();
  await studio.getByRole('button',{name:'Free',exact:true}).click();
  await expect(studio.locator('.outing-metrics')).toContainText('Free');
  const first=await studio.locator('.outing-idea h3').textContent();
  await studio.getByRole('button',{name:'Another idea'}).click();
  await expect(studio.locator('.outing-idea h3')).not.toHaveText(first);
  const title=await studio.locator('.outing-idea h3').textContent();
  await studio.getByRole('button',{name:'Plan this'}).click();
  const editor=studio.getByRole('dialog');
  await expect(editor.getByRole('textbox').first()).toHaveValue(title);
  await editor.getByRole('button',{name:'Save plan'}).click();
  await expect(editor).toBeHidden();
  expect(await page.evaluate(name=>state.plans.some(p=>p.name===name),title)).toBe(true);
});
test('personal ratings survive lock and reload, drive the report, and restore from encrypted backup',async({page,browser,browserName})=>{
  await page.goto('/personal/');
  const passphrase='fictional synthetic passphrase';
  await page.getByLabel('Passphrase',{exact:true}).fill(passphrase);
  await page.getByLabel('Confirm passphrase').fill(passphrase);
  await page.getByRole('button',{name:'Create vault'}).click();
  const save=page.getByRole('button',{name:'Save check-in'});
  await expect(save).toBeVisible();
  for(const [metric,value] of [['Mood','8'],['Anxiety','0']]){
    await page.locator('#rating').getByRole('checkbox',{name:new RegExp(metric)}).check();
    await page.getByRole('slider',{name:metric+' rating'}).fill(value);
  }
  await save.click();
  await expect(page.locator('#status')).toHaveText('Check-in saved on this device.');
  await page.reload();
  await expect(page.getByRole('table')).toHaveCount(0);
  await page.getByLabel('Passphrase',{exact:true}).fill('wrong fictional passphrase');
  await page.getByRole('button',{name:'Unlock',exact:true}).click();
  await expect(page.locator('#status')).toContainText('Could not open');
  await page.getByLabel('Passphrase',{exact:true}).fill(passphrase);
  await page.getByRole('button',{name:'Unlock',exact:true}).click();
  await expect(page.getByRole('table')).toContainText('—');
  await page.getByRole('button',{name:'Prepare report'}).click();
  const report=page.getByRole('region',{name:'Appointment report preview'});
  await expect(report).toBeFocused();
  await expect(report).toBeInViewport();
  await expect(report).toContainText('Mood: 8.0 / 10 (1 rated)');
  await expect(report).toContainText('Energy: No ratings');
  await expect(report).toContainText('Anxiety: 0.0 / 10 (1 rated)');
  await page.evaluate(()=>Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>false}));
  await report.getByRole('button',{name:'Share report'}).click();
  await report.getByRole('button',{name:'PNG',exact:true}).click();
  const imageDownload=page.waitForEvent('download');
  await report.getByRole('link',{name:/Download .*\.png/}).click();
  const png=require('node:fs').readFileSync(await (await imageDownload).path());
  expect(png.subarray(1,4).toString()).toBe('PNG');
  expect(png.readUInt32BE(16)).toBe(1080);
  await report.getByRole('button',{name:'PDF',exact:true}).click();
  const fileEvent=page.waitForEvent('download');
  await report.getByRole('link',{name:/Download .*\.pdf/}).click();
  const exported=await fileEvent;
  expect(exported.suggestedFilename()).toBe('Balance-appointment-report.pdf');
  const savedPdf=require('node:fs').readFileSync(await exported.path(),'utf8');
  expect(savedPdf).toContain('%PDF-1.4');
  expect(savedPdf).toContain('Mood 8.0');
  expect(savedPdf).toContain('Anxiety 0.0');
  const pages=await page.evaluate(async()=>{const rows=Array.from({length:23},()=>({when:'2026-12-10T12:00',mood:8,energy:null,anxiety:0}));return (await appointmentImages(rows)).map(f=>f.name);});
  expect(pages).toEqual(['Balance-appointment-report-1.png','Balance-appointment-report-2.png']);
  await page.evaluate(()=>{
    Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>true});
    Object.defineProperty(navigator,'share',{configurable:true,value:async({files})=>{window.sharedTypes=files.map(f=>f.type)}});
  });
  for(const [choice,type] of [['PNG','image/png'],['PDF','application/pdf']]){
    await report.getByRole('button',{name:choice,exact:true}).click();
    expect(await page.evaluate(()=>window.sharedTypes)).toEqual([type]);
  }
  await page.emulateMedia({media:'print'});
  await expect(page.getByRole('button',{name:'Print',exact:true})).toBeHidden();
  await expect(report.getByText('Appointment report',{exact:true})).toBeVisible();
  if(browserName==='chromium'){
    const pdf=await page.pdf();
    expect(pdf.subarray(0,5).toString()).toBe('%PDF-');
  }
  await page.emulateMedia({media:'screen'});
  await report.getByRole('button',{name:'Close'}).click();
  await page.getByText('Backup and recovery',{exact:true}).click();
  const download=page.waitForEvent('download');
  await page.getByRole('button',{name:'Download encrypted backup'}).click();
  const path=await (await download).path();
  const envelope=JSON.parse(require('node:fs').readFileSync(path,'utf8'));
  expect(Object.keys(envelope).sort()).toEqual(['ciphertext','nonce','salt','suite','version']);
  const recovered=await browser.newContext();
  try{
    const target=await recovered.newPage();
    await target.goto('http://127.0.0.1:8080/personal/');
    await target.getByText('Restore an encrypted backup').click();
    await target.getByLabel('Encrypted backup',{exact:true}).setInputFiles(path);
    await target.getByLabel('Passphrase',{exact:true}).fill(passphrase);
    await target.getByRole('button',{name:'Restore backup'}).click();
    await expect(target.getByRole('table')).toContainText('8');
    await target.getByRole('button',{name:'Lock',exact:true}).click();
    await expect(target.getByRole('table')).toHaveCount(0);
  }finally{await recovered.close();}
});

test('restored next-completion intention, weighted intention track, day drilldown and plan lifecycle',async({page})=>{
  await boot(page,'light',false,true);
  const studio=page.locator('#balance-studio'), nav=studio.getByRole('navigation',{name:'Balance screens'});
  await page.evaluate(()=>commit(()=>{
    state.responsibilities.find(x=>x.id==='home').intention=2;
    state.log=[{id:'rated-long',name:'Fictional long moment',cat:'Other',day:date(),intention:10,duration:60},{id:'rated-short',name:'Fictional short moment',cat:'Other',day:date(),intention:0,duration:10}];
    state.plans=[{id:'complete-plan',name:'Fictional completed plan',day:date(),time:'12:00'},{id:'cancel-plan',name:'Fictional canceled plan',day:date(),time:'15:00'}];
  }));
  await nav.getByRole('button',{name:'Actions',exact:true}).click();
  await studio.getByRole('slider',{name:'Next log intention for Fictional responsibility'}).fill('8');
  await studio.getByRole('button',{name:'Complete Fictional responsibility',exact:true}).click();
  const snapshot=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('balance-local-v01')));
  expect((await snapshot()).log.find(x=>x.source==='home:home').intention).toBe(8);
  expect((await snapshot()).responsibilities.find(x=>x.id==='home').intention).toBe(2);
  await nav.getByRole('button',{name:'Balance',exact:true}).click();
  const track=studio.locator('.intention-track');
  await expect(studio.getByRole('img',{name:'Mean intention 6.0 out of 10'})).toBeVisible();
  await expect(studio.locator('.intention-gauge')).toHaveCount(0);
  await expect(track.locator('.scale span')).toHaveAttribute('style','--position:60%');
  await studio.getByRole('button',{name:'Time',exact:true}).click();
  await expect(studio.getByRole('img',{name:'Mean intention 8.6 out of 10'})).toBeVisible();
  expect(await track.locator('.scale span').evaluate(el=>parseFloat(el.style.getPropertyValue('--position')))).toBeCloseTo(600/7,4);
  await expect(studio.getByText('Missing time is excluded.',{exact:false})).toBeVisible();
  await studio.locator('[data-history-day]').first().click();
  await expect(studio.getByRole('heading',{name:'Activity history'})).toBeVisible();
  await expect(studio.getByText('Fictional long moment',{exact:true})).toBeVisible();
  await nav.getByRole('button',{name:'Plans',exact:true}).click();
  await studio.getByRole('button',{name:'Edit Fictional completed plan'}).click();
  await studio.getByRole('button',{name:'Complete and log activity'}).click();
  await expect(studio.getByRole('heading',{name:'Complete plan'})).toBeVisible();
  await studio.getByRole('button',{name:'Log completed plan'}).click();
  expect((await snapshot()).log.some(x=>x.name==='Fictional completed plan')).toBe(true);
  expect((await snapshot()).plans.some(x=>x.id==='complete-plan')).toBe(false);
  await studio.getByRole('button',{name:'Edit Fictional canceled plan'}).click();
  await studio.getByText('Cancel plan',{exact:true}).click();
  await studio.getByRole('button',{name:'Confirm removal'}).click();
  expect((await snapshot()).plans.some(x=>x.id==='cancel-plan')).toBe(false);
  expect((await snapshot()).log.some(x=>x.name==='Fictional canceled plan')).toBe(false);
});

test('private check-ins edit, remove, filter and keep notes out of reports',async({page})=>{
  await page.goto('/personal/');
  const pass='fictional test passphrase 223';
  await page.getByLabel('Passphrase',{exact:true}).fill(pass);
  await page.getByLabel('Confirm passphrase').fill(pass);
  await page.getByRole('button',{name:'Create vault'}).click();
  await page.locator('.scale.mood input[type=checkbox]').check();
  await page.getByRole('slider',{name:'Mood rating'}).fill('0');
  await page.getByText('Private note (optional)',{exact:true}).click();
  await page.getByLabel('Note',{exact:true}).fill('Fictional <private> note');
  await page.getByRole('button',{name:'Save check-in'}).click();
  await expect(page.getByRole('table')).toContainText('Fictional <private> note');
  await page.getByRole('button',{name:/Edit check-in/}).click();
  await page.getByRole('slider',{name:'Mood rating'}).fill('7');
  await page.getByRole('button',{name:'Save changes'}).click();
  await expect(page.getByRole('table').locator('tbody tr')).toHaveCount(1);
  await page.locator('#period').selectOption('custom');
  await expect(page.getByLabel('From',{exact:true})).toBeVisible();
  await page.getByLabel('Chart view').selectOption('individual');
  await expect(page.getByRole('img',{name:'Individual mood, energy and anxiety ratings'})).toBeVisible();
  await page.locator('#series input[value=mood]').uncheck();
  await expect(page.locator('#chart circle.mood')).toHaveCount(0);
  await page.getByRole('button',{name:'Prepare report'}).click();
  const report=page.getByRole('region',{name:'Appointment report preview'});
  await expect(report).toContainText('Mood: 7.0 / 10');
  await expect(report).not.toContainText('Fictional <private> note');
  await report.getByRole('button',{name:'Close',exact:true}).click();
  await page.getByRole('button',{name:'Lock',exact:true}).click();
  await expect(page.getByRole('table')).toHaveCount(0);
  await page.getByLabel('Passphrase',{exact:true}).fill(pass);
  await page.getByRole('button',{name:'Unlock',exact:true}).click();
  await expect(page.getByRole('table')).toContainText('Fictional <private> note');
  page.once('dialog',d=>d.accept());
  await page.getByRole('button',{name:/Remove check-in/}).click();
  await expect(page.getByRole('table')).toHaveCount(0);
});
