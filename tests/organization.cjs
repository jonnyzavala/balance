'use strict';
module.exports=(test,expect,boot)=>{
  for(const theme of ['light','dark'])test('intention distinguishes frequency from the full mean and recorded time in '+theme,async({page})=>{
    await page.setViewportSize({width:320,height:568});
    await page.clock.setFixedTime(new Date(2026,11,13,9,0));
    await boot(page,theme,false,true);
    await page.evaluate(()=>commit(()=>{state.log=[
      ...Array.from({length:7},(_,i)=>({id:'me-'+i,name:'Fictional self moment '+i,cat:'Other',day:date(),intention:4,...(i===0?{duration:10}:{})})),
      ...Array.from({length:11},(_,i)=>({id:'us-'+i,name:'Fictional shared moment '+i,cat:'Other',day:date(),intention:5,...(i===0?{duration:30}:{})})),
      ...Array.from({length:5},(_,i)=>({id:'her-'+i,name:'Fictional partner moment '+i,cat:'Other',day:date(),intention:7,...(i===0?{duration:60}:{})}))
    ];}));
    const studio=page.locator('#balance-studio');
    await studio.getByRole('navigation',{name:'Balance screens'}).getByRole('button',{name:'Balance',exact:true}).click();
    const card=studio.locator('.folio.berry');
    const average=card.locator('[data-intention-average]');
    await expect(card.locator('.measure')).toHaveText('Near shared intention');
    await expect(average).toHaveText('5.1 / 10');
    await expect(card.locator('.intention-reading')).toContainText('Average by moments');
    await expect(card.locator('.intention-reading')).toContainText('Slightly toward');
    for(const [group,count,pct] of [['me',7,30],['us',11,48],['her',5,22]]){
      const row=card.locator('.directions .tone-'+group);
      await expect(row.locator('small')).toHaveText(count+' moments');
      await expect(row.locator('strong')).toHaveText(pct+'%');
    }
    await studio.getByRole('button',{name:'Time',exact:true}).click();
    await expect(average).toHaveText('6.1 / 10');
    await expect(card.locator('.measure')).toContainText('Leaning toward');
    await expect(card.locator('.intention-reading')).toContainText('Average by recorded time');
    for(const [group,minutes] of [['me',10],['us',30],['her',60]]){
      const row=card.locator('.directions .tone-'+group);
      await expect(row.locator('small')).toHaveText('1 moment · '+minutes+' min');
      await expect(row.locator('strong')).toHaveText(minutes+'%');
    }
    expect(await studio.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
    await page.evaluate(()=>commit(()=>{state.log=[];}));
    await studio.getByRole('button',{name:'Moments',exact:true}).click();
    await expect(average).toHaveText('—');
    await expect(card.locator('.measure')).toHaveText('Not enough data');
    await expect(card.locator('.directions .tone-me strong')).toHaveText('—');
  });

  for(const theme of ['light','dark'])test('check-in values and ordinary agenda use compact inset cards in '+theme,async({page})=>{
    await page.setViewportSize({width:320,height:568});
    await boot(page,theme,false,true);
    const studio=page.locator('#balance-studio');
    await studio.getByRole('link',{name:'Check in',exact:true}).click();
    const editor=studio.getByRole('dialog',{name:'Check in'});
    await expect(editor.locator('.wellbeing-scale')).toHaveCount(3);
    await expect(editor.locator('.metric-title .symbol')).toHaveCount(3);
    const mood=editor.locator('[data-metric=mood]');
    await expect(mood.locator('[data-metric-caption]')).toHaveText('Not rated');
    await expect(mood.locator('[data-metric-number]')).toHaveText('—');
    await editor.getByRole('slider',{name:'Mood rating'}).fill('0');
    await expect(mood.locator('[data-metric-number]')).toHaveText('0');
    await expect(mood.locator('[data-metric-caption]')).toHaveText('/ 10');
    expect(await mood.locator('[data-metric-number]').evaluate(el=>parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(22);
    await editor.getByRole('button',{name:'Clear Mood rating'}).click();
    await expect(mood.locator('[data-metric-number]')).toHaveText('—');
    await editor.getByRole('button',{name:'Cancel',exact:true}).click();
    await studio.getByRole('navigation',{name:'Balance screens'}).getByRole('button',{name:'Balance',exact:true}).click();
    await studio.getByRole('button',{name:'Mood',exact:true}).click();
    await studio.getByRole('link',{name:/Discussion topics & appointments/}).click();
    const outer=page.locator('#balance-private-dialog');
    await expect(outer).toBeVisible();
    const bounds=await outer.boundingBox();expect(bounds.x).toBeGreaterThanOrEqual(10);expect(bounds.width).toBeLessThan(320);expect(bounds.height).toBeLessThan(568);
    await outer.getByRole('button',{name:'Close private check-ins'}).click();
    await studio.getByRole('link',{name:/Personal report/}).click();
    await expect(page.locator('#balance-report-preparation')).toBeVisible();
    const prep=await outer.boundingBox();expect(prep.width).toBeLessThan(320);expect(prep.height).toBeLessThan(bounds.height);
    await outer.getByRole('button',{name:'Close private check-ins'}).click();
  });

  test('daily navigation restores scroll and preserves the open intention slider',async({page})=>{
    await page.setViewportSize({width:390,height:700});
    await boot(page,'light',false,true);
    const studio=page.locator('#balance-studio'),nav=studio.getByRole('navigation',{name:'Balance screens'});
    await page.evaluate(()=>commit(()=>{
      state.responsibilities.find(x=>x.id==='home').intention=2;
      state.responsibilities.push(...Array.from({length:18},(_,i)=>({id:'scroll-task-'+i,name:'Fictional task '+i,stage:2,repeat:7,intention:5})));
    }));
    await page.reload();
    await expect(studio.locator('.today-chapter')).toBeVisible();
    const move=async top=>studio.evaluate((el,y)=>{el.scrollTop=y;return el.scrollTop},top);
    const position=()=>studio.evaluate(el=>el.scrollTop);
    const todayTop=await move(400);
    expect(todayTop).toBeGreaterThan(200);
    await nav.getByRole('button',{name:'Actions',exact:true}).click();
    await expect.poll(position).toBe(0);
    const toggle=studio.getByRole('button',{name:'Adjust next intention for Fictional responsibility'});
    await toggle.click();
    const slider=studio.getByRole('slider',{name:'Next log intention for Fictional responsibility'});
    await slider.fill('8');
    const actionsTop=await move(250);
    expect(actionsTop).toBeGreaterThan(100);
    await nav.getByRole('button',{name:'Today',exact:true}).click();
    await expect.poll(position).toBe(todayTop);
    await nav.getByRole('button',{name:'Actions',exact:true}).click();
    await expect.poll(position).toBe(actionsTop);
    await expect(toggle).toHaveAttribute('aria-expanded','true');
    await expect(slider).toHaveValue('8');
    await page.evaluate(()=>{document.dispatchEvent(new Event('close'));});
    await expect(toggle).toHaveAttribute('aria-expanded','true');
    await expect(slider).toHaveValue('8');
    await expect.poll(position).toBe(actionsTop);
    await studio.getByRole('button',{name:'Settings',exact:true}).click();
    await expect.poll(position).toBe(0);
    await studio.getByRole('button',{name:'Settings',exact:true}).click();
    await expect.poll(position).toBe(actionsTop);
    await expect(slider).toHaveValue('8');
    await nav.getByRole('button',{name:'Actions',exact:true}).click();
    await expect.poll(position).toBe(0);
    expect(await page.evaluate(()=>state.responsibilities.find(x=>x.id==='home').intention)).toBe(2);
  });

  test('subsections restore independent scroll positions and retain the persistent header',async({page})=>{
    await page.setViewportSize({width:390,height:700});
    await page.clock.setFixedTime(new Date(2026,11,10,12));
    await boot(page,'light',false,true);
    const studio=page.locator('#balance-studio'),nav=studio.getByRole('navigation',{name:'Balance screens'});
    await page.evaluate(()=>commit(()=>{
      state.responsibilities.push(...Array.from({length:24},(_,i)=>({id:'section-scroll-'+i,name:'Fictional task '+i,stage:2,repeat:7,intention:5})));
      state.wellbeing={version:4,records:Array.from({length:18},(_,i)=>({id:'section-mood-'+i,when:'2026-12-09T'+String(i).padStart(2,'0')+':00',mood:6,energy:4,anxiety:2})),topics:[],appointments:[],contexts:[]};
    }));
    await page.reload();
    const move=top=>studio.evaluate((el,y)=>{el.scrollTop=y;return el.scrollTop;},top);
    const position=()=>studio.evaluate(el=>el.scrollTop);
    // Dispatch the same click handler without scrolling the offscreen selector into view.
    const select=name=>studio.getByRole('button',{name,exact:true}).evaluate(el=>el.click());
    await nav.getByRole('button',{name:'Actions',exact:true}).click();
    const taskTop=await move(240);expect(taskTop).toBeGreaterThan(100);
    await select('Little Rituals');await expect.poll(position).toBe(0);
    await select('Tasks');await expect.poll(position).toBe(taskTop);
    const header=studio.locator('.masthead');
    const box=await header.boundingBox();expect(box.y).toBeGreaterThanOrEqual(-1);expect(box.y).toBeLessThan(10);
    await nav.getByRole('button',{name:'Balance',exact:true}).click();
    await select('Mood');
    const moodTop=await move(220);expect(moodTop).toBeGreaterThan(100);
    await select('Intention');await expect.poll(position).toBe(0);
    await select('Mood');await expect.poll(position).toBe(moodTop);
    await nav.getByRole('button',{name:'Actions',exact:true}).click();
    await expect.poll(position).toBe(taskTop);
    await nav.getByRole('button',{name:'Balance',exact:true}).click();
    await expect.poll(position).toBe(moodTop);
    await select('Mood');await expect.poll(position).toBe(0);
    await nav.getByRole('button',{name:'Today',exact:true}).click();
    const padding=await studio.evaluate(el=>parseFloat(getComputedStyle(el).scrollPaddingBottom));
    expect(padding).toBeGreaterThanOrEqual(144);
  });

  test('Today action shortcuts select the intended list instead of a previous Actions subview',async({page})=>{
    await boot(page,'light',false,true);
    const studio=page.locator('#balance-studio'),nav=studio.getByRole('navigation',{name:'Balance screens'});
    await nav.getByRole('button',{name:'Actions',exact:true}).click();
    await studio.getByRole('button',{name:'Adventures',exact:true}).click();
    await nav.getByRole('button',{name:'Today',exact:true}).click();
    await nav.getByRole('button',{name:'Actions',exact:true}).click();
    await expect(studio.getByRole('button',{name:'Adventures',exact:true})).toHaveAttribute('aria-pressed','true');
    await nav.getByRole('button',{name:'Today',exact:true}).click();
    await studio.getByRole('button',{name:'All actions',exact:true}).click();
    await expect(studio.getByRole('button',{name:'Tasks',exact:true})).toHaveAttribute('aria-pressed','true');
    await expect(studio.getByRole('button',{name:'All',exact:true})).toHaveAttribute('aria-pressed','true');
    await studio.getByRole('button',{name:'Little Rituals',exact:true}).click();
    await nav.getByRole('button',{name:'Today',exact:true}).click();
    await studio.getByRole('button',{name:'All actions',exact:true}).click();
    await expect(studio.getByRole('button',{name:'Tasks',exact:true})).toHaveAttribute('aria-pressed','true');
  });

  test('History shows a newly saved moment even when the old search and date would hide it',async({page})=>{
    await page.clock.setFixedTime(new Date(2026,11,10,12));
    await boot(page,'light',false,true);
    const studio=page.locator('#balance-studio'),nav=studio.getByRole('navigation',{name:'Balance screens'});
    await nav.getByRole('button',{name:'Balance',exact:true}).click();
    await studio.getByRole('button',{name:'History',exact:true}).click();
    await studio.getByLabel('Search moments').fill('no matching records');
    await studio.getByRole('button',{name:'Apply filters'}).click();
    await studio.getByRole('button',{name:'Log past',exact:true}).click();
    const editor=studio.getByRole('dialog');
    await editor.getByRole('button',{name:'Yesterday',exact:true}).click();
    await editor.getByLabel('Name',{exact:true}).fill('Fictional visible new moment');
    await editor.locator('[data-intention-pick="5"]').click();
    await editor.getByRole('button',{name:'Save moment'}).click();
    await expect(editor).toBeHidden();
    await expect(studio.getByRole('button',{name:'Edit Fictional visible new moment'})).toBeVisible();
    await expect(studio.getByLabel('Search moments')).toHaveValue('');
    await expect(studio.getByLabel('Specific day')).toHaveValue('2026-12-09');
  });

  test('adventure planning preserves its originating view and selects the saved date in Plans',async({page})=>{
    await page.clock.setFixedTime(new Date(2026,11,10,12));
    await page.setViewportSize({width:390,height:700});
    await boot(page,'light',false,true);
    const studio=page.locator('#balance-studio'),nav=studio.getByRole('navigation',{name:'Balance screens'}),editor=studio.getByRole('dialog');
    await nav.getByRole('button',{name:'Plans',exact:true}).click();
    await studio.getByRole('button',{name:'Saved ideas',exact:true}).click();
    await studio.getByRole('button',{name:'Find an outing'}).click();
    await expect(studio.getByRole('button',{name:'Adventures',exact:true})).toBeFocused();
    const trigger=studio.getByRole('button',{name:'Plan this',exact:true});
    const name=await studio.locator('.outing-idea h3').textContent();
    await trigger.click();
    await editor.getByRole('button',{name:'Cancel',exact:true}).click();
    await expect(trigger).toBeFocused();
    await trigger.click();
    await editor.getByLabel('Date',{exact:true}).fill('2026-12-15');
    await editor.getByRole('button',{name:'Save plan',exact:true}).click();
    await expect(editor).toBeHidden();
    await expect(trigger).toBeFocused();
    await expect(nav.getByRole('button',{name:'Actions',exact:true})).toHaveAttribute('aria-current','page');
    await nav.getByRole('button',{name:'Plans',exact:true}).click();
    await expect(studio.getByRole('button',{name:'Calendar',exact:true})).toHaveAttribute('aria-pressed','true');
    await expect(studio.locator('[data-date="2026-12-15"]')).toHaveAttribute('aria-pressed','true');
    await expect(studio.getByRole('button',{name:'Edit '+name,exact:true})).toBeVisible();
    expect(await page.evaluate(name=>state.plans.filter(x=>x.name===name&&x.day==='2026-12-15').length,name)).toBe(1);
  });

  test('cancelling completion returns to the original calendar plan without changing records',async({page})=>{
    await page.clock.setFixedTime(new Date(2026,11,10,12));
    await boot(page,'light',false,true);
    await page.evaluate(()=>commit(()=>state.plans=[{id:'cancel-completion',name:'Fictional scheduled outing',day:date(),time:'12:00'}]));
    const studio=page.locator('#balance-studio'),nav=studio.getByRole('navigation',{name:'Balance screens'}),editor=studio.getByRole('dialog');
    const before=await page.evaluate(()=>state.log.length);
    await nav.getByRole('button',{name:'Plans',exact:true}).click();
    const trigger=studio.getByRole('button',{name:'Edit Fictional scheduled outing',exact:true});
    await trigger.click();
    await editor.getByRole('button',{name:'Complete and log activity'}).click();
    await expect(editor.getByRole('heading',{name:'Complete plan'})).toBeVisible();
    await editor.getByRole('button',{name:'Cancel',exact:true}).click();
    await expect(trigger).toBeFocused();
    expect(await page.evaluate(()=>state.plans.some(x=>x.id==='cancel-completion'))).toBe(true);
    expect(await page.evaluate(()=>state.log.length)).toBe(before);
  });

  for(const theme of ['light','dark'])test('compact density preserves primary controls on all four tabs in '+theme,async({page})=>{
    await page.setViewportSize({width:320,height:568});
    await boot(page,theme,false,true);
    const studio=page.locator('#balance-studio'),nav=studio.getByRole('navigation',{name:'Balance screens'});
    for(const tab of ['Today','Actions','Plans','Balance']){
      await nav.getByRole('button',{name:tab,exact:true}).click();
      const result=await studio.evaluate(el=>{
        const root=el.shadowRoot,chapter=root.querySelector('.chapter');
        const control=({Today:'.quick-action',Actions:'.action-switch button',Plans:'.plan-views button',Balance:'.report-shortcut'})[root.querySelector('.surface').dataset.chapter];
        return {padding:parseFloat(getComputedStyle(chapter).paddingBottom),width:el.clientWidth,scroll:el.scrollWidth,controls:[...root.querySelectorAll(control)].map(n=>n.getBoundingClientRect().height)};
      });
      expect(result.padding).toBeLessThanOrEqual(10);
      expect(result.scroll).toBeLessThanOrEqual(result.width+1);
      expect(result.controls.length).toBeGreaterThan(0);
      for(const height of result.controls)expect(height).toBeGreaterThanOrEqual(44);
    }
  });

  test('solar atmosphere changes without changing real daylight or shift timing',async({page})=>{
    await page.clock.setFixedTime(new Date(2026,11,10,7,30));
    await page.setViewportSize({width:390,height:844});
    await boot(page,'light',false,true);
    const studio=page.locator('#balance-studio'),solar=studio.locator('.landscape:not([data-scene=shift])');
    const backgrounds=[];
    for(const [hour,minute,phase,night] of [[7,30,'morning',false],[12,0,'day',false],[16,0,'sunset',false],[19,0,'night',true]]){
      await page.clock.setFixedTime(new Date(2026,11,10,hour,minute));
      await page.reload();
      await expect(solar).toHaveAttribute('data-atmosphere',phase);
      await expect(solar).toHaveAttribute('data-daylight',String(!night));
      await expect(solar.locator('.arc')).toHaveAttribute('aria-label',night?'Night progress':'Daylight progress');
      await expect(solar.locator('.night-stars')).toHaveCount(night?1:0);
      await expect(solar.locator('.sky-reading h2')).toHaveText(await page.evaluate(()=>{const c=daylightContext();return shiftDuration(c.night?(c.minutes<c.start?c.start-c.minutes:1440-c.minutes+c.start):c.end-c.minutes);}));
      backgrounds.push(await solar.evaluate(el=>getComputedStyle(el).backgroundImage));
    }
    expect(new Set(backgrounds).size).toBe(4);
    await page.clock.setFixedTime(new Date(2026,11,10,12));
    await page.evaluate(()=>commit(()=>{state.mode='rain'}));
    await page.reload();
    await expect(solar).toHaveAttribute('data-atmosphere','rain');
    await expect(solar).toHaveAttribute('data-daylight','true');
    await expect(solar.locator('.rain-lines path')).toHaveCount(22);
    await expect(solar.locator('.retreat-window')).toHaveCount(1);
    await expect(solar.locator('.sky-reading h2')).toHaveText(await page.evaluate(()=>{const c=daylightContext();return shiftDuration(c.end-c.minutes)}));
    await page.emulateMedia({reducedMotion:'reduce'});
    await expect(solar.locator('.rain-lines')).toHaveCSS('animation-name','none');
    await page.emulateMedia({reducedMotion:'no-preference'});
    await expect(solar.locator('.rain-lines')).toHaveCSS('animation-name','scene-rain');
    await page.evaluate(()=>saveWorkShift({day:date(),start:'09:00',end:'21:30'}));
    await page.reload();
    const shift=studio.locator('.landscape[data-shift=true]');
    await expect(studio.locator('.landscape')).toHaveCount(1);
    await expect(shift).toHaveAttribute('data-atmosphere','rain');
    await expect(shift.locator('.rain-lines path')).toHaveCount(22);
    await expect(shift.locator('.arc')).toHaveAttribute('aria-label','Shift progress');
    await expect(shift.locator('.shift-daylight')).toContainText('Daylight remaining');
    expect(await studio.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  });

  for(const theme of ['light','dark'])test('workday uses one atmospheric card and pauses unsolicited suggestions in '+theme,async({page})=>{
    await page.clock.setFixedTime(new Date(2026,11,10,12));
    await page.setViewportSize({width:320,height:568});
    await boot(page,theme,false,true);
    const studio=page.locator('#balance-studio'),card=studio.locator('.landscape'),nav=studio.getByRole('navigation',{name:'Balance screens'});
    await expect(card).toHaveCount(1);
    await expect(card).toHaveAttribute('data-shift','false');
    await expect(studio.locator('.today-discover .outing')).toBeVisible();
    const palette=await card.evaluate(el=>({background:getComputedStyle(el).backgroundImage,color:getComputedStyle(el).color}));
    const settings=studio.getByRole('button',{name:'Day settings'});
    const dayButtonStyle=await settings.evaluate(el=>({background:getComputedStyle(el).backgroundColor,color:getComputedStyle(el).color}));
    const editor=studio.locator('dialog[data-editor=day]');
    await settings.click();
    await editor.getByRole('checkbox',{name:'Workday',exact:true}).check();
    await editor.getByRole('button',{name:'Save day'}).click();
    await expect(editor).toHaveCount(0);
    await expect(card).toHaveCount(1);
    await expect(card).toHaveAttribute('data-shift','true');
    await expect(card).toContainText('Shift hours not set');
    await expect(card.locator('.shift-daylight')).toContainText('Sunset');
    await expect(studio.locator('.today-discover .outing')).toHaveCount(0);
    await expect(studio.getByText('Room for a little adventure')).toHaveCount(0);
    await expect(studio.locator('.home-by')).toHaveCount(0);
    await expect(studio.getByText('Workday · suggestions paused.')).toBeVisible();
    expect(await card.evaluate(el=>({background:getComputedStyle(el).backgroundImage,color:getComputedStyle(el).color}))).toEqual(palette);
    expect(await settings.evaluate(el=>({background:getComputedStyle(el).backgroundColor,color:getComputedStyle(el).color}))).toEqual(dayButtonStyle);
    await settings.click();
    await editor.getByLabel('Starts',{exact:true}).fill('09:00');
    await editor.getByLabel('Ends',{exact:true}).fill('21:30');
    await editor.getByRole('checkbox',{name:'Pause normal reminders'}).check();
    await editor.getByRole('button',{name:'Save day'}).click();
    await expect(card.locator('.sky-reading h2')).toHaveText('9h 30m');
    await expect(card).toContainText('30 min lunch included');
    await expect(card).toContainText('Until clock-out');
    await expect(card.locator('.arc')).toHaveAttribute('aria-label','Shift progress');
    await expect(studio.getByRole('button',{name:'Adjust clock-out'})).toBeVisible();
    await expect(studio.locator('.today-discover .outing')).toHaveCount(0);
    await expect(studio.getByText('Room for a little adventure')).toHaveCount(0);
    await expect(studio.getByRole('link',{name:'Check in',exact:true})).toBeVisible();
    await expect(studio.getByText('Scheduled plans',{exact:true})).toBeVisible();
    expect(await studio.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
    await nav.getByRole('button',{name:'Plans',exact:true}).click();
    await expect(studio.locator('.date[data-date="2026-12-10"] [data-marker=Workday]')).toBeVisible();
    await nav.getByRole('button',{name:'Today',exact:true}).click();
    await settings.click();
    await editor.getByRole('checkbox',{name:'Workday',exact:true}).uncheck();
    await editor.getByRole('checkbox',{name:'Pause normal reminders'}).uncheck();
    await editor.getByRole('button',{name:'Save day'}).click();
    await expect(card).toHaveCount(1);
    await expect(card).toHaveAttribute('data-shift','false');
    await expect(studio.locator('.today-discover .outing')).toBeVisible();
    await expect(studio.locator('.home-by')).toBeVisible();
  });

  for(const theme of ['light','dark'])test('native check-in uses the shared editor and saves only touched ratings in '+theme,async({page})=>{
    await page.setViewportSize({width:320,height:568});
    await page.clock.setFixedTime(new Date(2026,11,10,12));
    const outgoing=[];page.on('request',r=>{if(r.url().includes('chatgpt.site')||r.url().includes('balance_vault_rpc'))outgoing.push(r.url());});
    await boot(page,theme,false,true);
    const studio=page.locator('#balance-studio'),nav=studio.getByRole('navigation',{name:'Balance screens'});
    const original=page.url(),before=await page.evaluate(()=>JSON.parse(JSON.stringify(state)));
    await studio.getByRole('link',{name:'Check in',exact:true}).click();
    const editor=studio.locator('dialog[data-editor=checkin]');
    await expect(editor).toBeVisible();
    await expect(page.locator('#balance-private-dialog')).toHaveCount(0);
    await expect(editor.getByRole('button',{name:'Today',exact:true})).toHaveAttribute('aria-pressed','true');
    await expect(editor.locator('input[type=checkbox]')).toHaveCount(0);
    await expect(editor.getByLabel('Note',{exact:false})).toBeVisible();
    await expect(editor.locator('.metric-ticks i')).toHaveCount(33);
    await editor.getByRole('button',{name:'Save check-in'}).click();
    await expect(editor.getByRole('alert')).toContainText('Set at least one rating');
    await editor.getByRole('button',{name:'Yesterday',exact:true}).click();
    await editor.getByRole('slider',{name:'Mood rating'}).fill('8');
    await editor.getByRole('button',{name:'Energy 5 of 10',exact:true}).click();
    await editor.getByRole('button',{name:'Clear Energy rating'}).click();
    await editor.getByRole('slider',{name:'Anxiety rating'}).fill('0');
    await editor.locator('#note').fill('Fictional note');
    expect(await editor.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
    await editor.getByRole('button',{name:'Save check-in'}).click();
    await expect(editor).toHaveCount(0);
    const after=await page.evaluate(()=>JSON.parse(localStorage.getItem('balance-local-v01')));
    expect(after.wellbeing.records).toHaveLength(1);
    expect(after.wellbeing.records[0]).toMatchObject({when:'2026-12-09T12:00',mood:8,energy:null,anxiety:0,note:'Fictional note'});
    const {wellbeing,...ordinary}=after;expect(ordinary).toEqual(before);
    await page.reload();
    await nav.getByRole('button',{name:'Balance',exact:true}).click();
    await studio.getByRole('button',{name:'Mood',exact:true}).click();
    await studio.getByRole('link',{name:'Check in',exact:false}).click();
    await expect(editor).toHaveAttribute('data-origin-tab','Balance');
    await editor.getByRole('button',{name:'Cancel'}).click();
    await studio.getByRole('link',{name:/Personal report/}).click();
    const prep=page.locator('#balance-report-preparation');
    await expect(prep).toBeVisible();
    await prep.locator('#preview').click();
    await expect(page.locator('#balance-report-preview .native-report-content')).toContainText('Mood: 8.0 / 10');
    await expect(page.locator('#balance-report-preview .native-report-content')).not.toContainText('Fictional note');
    await page.getByRole('button',{name:'Close private check-ins'}).click();
    expect(outgoing).toEqual([]);await expect(page).toHaveURL(original);
  });
  for(const theme of ['light','dark'])test('Balance displays native wellbeing trends, missing ratings and dated edits in '+theme,async({page})=>{
    await page.clock.setFixedTime(new Date(2026,11,10,12));
    await page.setViewportSize({width:320,height:568});
    await boot(page,theme,false,true);
    await page.evaluate(()=>commit(()=>{state.wellbeing={version:4,records:[
      {id:'m1',when:'2026-12-04T09:00',mood:0,energy:null,anxiety:3},
      {id:'m2',when:'2026-12-05T12:00',mood:8,energy:4,anxiety:null},
      {id:'m3',when:'2026-12-08T12:00',mood:4,energy:8,anxiety:null,note:'Fictional note'}
    ],topics:[],appointments:[],contexts:[]};}));
    const studio=page.locator('#balance-studio');
    await studio.getByRole('navigation',{name:'Balance screens'}).getByRole('button',{name:'Balance',exact:true}).click();
    await studio.getByRole('button',{name:'Mood',exact:true}).click();
    await expect(page.locator('#balance-private-dialog')).toHaveCount(0);
    const chart=studio.getByRole('img',{name:'Daily wellbeing averages'});
    await expect(chart.locator('.chart-day-label')).toHaveCount(7);
    await expect(chart.locator('[data-chart-day="2026-12-04"]')).toContainText('Fri');
    await expect(chart.locator('[data-chart-day="2026-12-04"] .chart-date')).toHaveText('12/04');
    await expect(chart.locator('.mood-point[data-series=mood]')).toHaveCount(3);
    await expect(chart.locator('.mood-trace[data-series=mood]')).toHaveCount(1);
    await expect(studio.locator('[data-mood-metric=mood]')).toContainText('4.0');
    await expect(studio.locator('[data-mood-metric=energy]')).toContainText('6.0');
    await expect(studio.locator('[data-mood-metric=energy]')).toContainText('2 rated');
    await expect(chart.locator('.mood-point[data-series=mood]').first()).toHaveAttribute('cy','122');
    await studio.locator('[data-mood-metric=energy]').click();
    await expect(chart.locator('[data-series=energy]')).toHaveCount(0);
    await studio.getByRole('button',{name:'Individual readings',exact:true}).click();
    await expect(studio.getByRole('img',{name:'Individual wellbeing readings'}).locator('.mood-trace')).toHaveCount(0);
    await studio.getByRole('button',{name:'Custom',exact:true}).click();
    await studio.getByLabel('From',{exact:true}).fill('2026-12-08');
    await studio.getByLabel('Through',{exact:true}).fill('2026-12-08');
    await expect(studio.locator('.mood-history li')).toHaveCount(1);
    await expect(studio.locator('[data-mood-metric=mood]')).toContainText('4.0');
    expect(await studio.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
    await studio.getByRole('button',{name:'Edit check-in 2026-12-08 12:00'}).click();
    const editor=studio.locator('dialog[data-editor=checkin]');
    await expect(editor.getByRole('slider',{name:'Mood rating'})).toHaveValue('4');
    await editor.getByRole('slider',{name:'Mood rating'}).fill('9');
    await editor.getByRole('button',{name:'Save changes'}).click();
    await expect(studio.locator('[data-mood-metric=mood]')).toContainText('9.0');
    expect(await page.evaluate(()=>state.wellbeing.records.find(r=>r.id==='m3'))).toMatchObject({when:'2026-12-08T12:00',mood:9,energy:8,anxiety:null,note:'Fictional note'});
    await studio.getByRole('button',{name:'Edit check-in 2026-12-08 12:00'}).click();
    await editor.getByText('Remove check-in',{exact:true}).click();
    await editor.getByRole('button',{name:'Confirm removal'}).click();
    await expect(studio.locator('.mood-history li')).toHaveCount(0);
    expect(await page.evaluate(()=>state.wellbeing.records.length)).toBe(2);
  });
  for(const theme of ['light','dark'])test('native Mood shares readable calendar axes across short and long date ranges in '+theme,async({page})=>{
    await page.clock.setFixedTime(new Date(2026,11,10,12));
    await page.setViewportSize({width:320,height:568});
    await boot(page,theme,false,true);
    await page.evaluate(()=>commit(()=>{state.workDays=['2026-12-08'];state.exceptionDays=['2026-12-09'];state.wellbeing={version:4,records:[
      {id:'axis-first',when:'2026-12-08T09:00',mood:0,energy:null,anxiety:2},
      {id:'axis-last',when:'2026-12-10T09:00',mood:8,energy:5,anxiety:null}
    ],topics:[],appointments:[],contexts:[]};}));
    const studio=page.locator('#balance-studio');
    await studio.getByRole('navigation',{name:'Balance screens'}).getByRole('button',{name:'Balance',exact:true}).click();
    await studio.getByRole('button',{name:'Mood',exact:true}).click();
    const chart=studio.getByRole('img',{name:'Daily wellbeing averages'});
    for(const [range,first] of [['7','2026-12-04'],['14','2026-11-27'],['30','2026-11-11'],['90','2026-09-12']]){
      await studio.locator('[data-mood-range="'+range+'"]').click();
      const expected=await page.evaluate(start=>BalanceReportLayout.personalDayAxis(start,'2026-12-10'),first);
      await expect(chart.locator('.mood-day-mark')).toHaveCount(Number(range));
      await expect(chart.locator('.chart-day-label')).toHaveCount(7);
      expect(await chart.locator('.chart-day-label').evaluateAll(nodes=>nodes.map(n=>n.dataset.chartDay))).toEqual(expected.labels.map(m=>m.day));
      await expect(chart.locator('.chart-day-label').first()).toHaveAttribute('data-chart-day',first);
      await expect(chart.locator('.chart-day-label').last().locator('.chart-date')).toHaveText('12/10');
      await expect(chart.locator('[data-chart-tick="2026-12-08"]')).toHaveAttribute('data-day-type','work');
      await expect(chart.locator('[data-chart-tick="2026-12-09"]')).toHaveAttribute('data-day-type','exception');
      await expect(studio.locator('.mood-day-key')).toBeVisible();
      await expect(chart.locator('.mood-trace')).toHaveCount(0);
      for(const width of [320,390,430]){
        await page.setViewportSize({width,height:844});
        const bounds=await chart.locator('.chart-day-label').evaluateAll(nodes=>nodes.map(n=>{const r=n.getBoundingClientRect();return {left:r.left,right:r.right,width:r.width};}));
        expect(bounds.every(r=>r.width>0)).toBe(true);
        for(let i=1;i<bounds.length;i++)expect(bounds[i].left).toBeGreaterThanOrEqual(bounds[i-1].right-.5);
        expect(await studio.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
      }
    }
    await studio.getByRole('button',{name:'Individual readings',exact:true}).click();
    const individual=studio.getByRole('img',{name:'Individual wellbeing readings'});
    await expect(individual.locator('.chart-day-label')).toHaveCount(7);
    await expect(individual.locator('.mood-point[data-series=mood]')).toHaveCount(2);
    expect(await page.evaluate(()=>state.wellbeing.records.length)).toBe(2);
  });

  test('Mood date selection and history remain coherent after saving a backdated check-in',async({page})=>{
    await page.clock.setFixedTime(new Date(2026,11,10,12));
    await page.setViewportSize({width:320,height:568});
    await boot(page,'light',false,true);
    const studio=page.locator('#balance-studio');
    await studio.getByRole('navigation',{name:'Balance screens'}).getByRole('button',{name:'Balance',exact:true}).click();
    await studio.getByRole('button',{name:'Mood',exact:true}).click();
    await studio.getByRole('button',{name:'Individual readings',exact:true}).click();
    await studio.locator('[data-mood-metric=energy]').click();
    await studio.getByRole('button',{name:'Custom',exact:true}).click();
    const from=studio.getByLabel('From',{exact:true});
    await from.focus();
    await from.fill('2026-12-09');
    await expect(from).toBeFocused();
    await studio.getByLabel('Through',{exact:true}).fill('2026-12-09');
    const editor=studio.locator('dialog[data-editor=checkin]');
    await studio.locator('[data-private-section="check-in"]').click();
    await editor.getByRole('button',{name:'Cancel',exact:true}).click();
    await expect(from).toHaveValue('2026-12-09');
    await studio.locator('[data-private-section="check-in"]').click();
    await editor.getByRole('slider',{name:'Mood rating'}).fill('8');
    await editor.getByRole('button',{name:'Save check-in'}).click();
    await expect(editor).toBeHidden();
    await expect(from).toHaveValue('2026-12-10');
    await expect(studio.getByLabel('Through',{exact:true})).toHaveValue('2026-12-10');
    await expect(studio.locator('.mood-history li')).toHaveCount(1);
    await expect(studio.locator('[data-mood-metric=energy]')).toHaveAttribute('aria-pressed','false');
    await expect(studio.getByRole('button',{name:'Individual readings',exact:true})).toHaveAttribute('aria-pressed','true');
    await studio.locator('.mood-history [data-open=checkin]').click();
    await editor.getByRole('button',{name:'Yesterday',exact:true}).click();
    await editor.getByRole('button',{name:'Save changes'}).click();
    await expect(editor).toBeHidden();
    await expect(from).toHaveValue('2026-12-09');
    await expect(studio.getByLabel('Through',{exact:true})).toHaveValue('2026-12-09');
    await expect(studio.locator('.mood-history li')).toHaveCount(1);
    expect(await page.evaluate(()=>state.wellbeing.records.map(({when,mood})=>({when,mood})))).toEqual([{when:'2026-12-09T12:00',mood:8}]);
  });
  test('reports inherit native Mood dates without inheriting hidden metric or recipient choices',async({page})=>{
    await page.clock.setFixedTime(new Date(2026,11,10,12));
    await page.setViewportSize({width:390,height:844});
    await boot(page,'light',false,true);
    await page.evaluate(()=>commit(()=>{state.wellbeing={version:4,records:[
      {id:'older',when:'2026-11-28T10:00',mood:2,energy:6,anxiety:0,note:'Fictional excluded note'},
      {id:'recent',when:'2026-12-09T10:00',mood:8,energy:4,anxiety:3}
    ],topics:[],appointments:[],contexts:[]};}));
    const studio=page.locator('#balance-studio');
    await studio.getByRole('navigation',{name:'Balance screens'}).getByRole('button',{name:'Balance',exact:true}).click();
    await studio.getByRole('button',{name:'Mood',exact:true}).click();
    await studio.locator('[data-mood-metric=energy]').click();
    await studio.getByRole('button',{name:'Custom',exact:true}).click();
    await studio.getByLabel('From',{exact:true}).fill('2026-11-28');
    await studio.getByLabel('Through',{exact:true}).fill('2026-11-28');
    const shortcut=studio.getByRole('link',{name:/Personal report/}),outer=page.locator('#balance-private-dialog'),prep=page.locator('#balance-report-preparation');
    await expect(shortcut).toContainText('Use viewed dates');
    await shortcut.click();
    await expect(prep.getByLabel('Report start date')).toHaveValue('2026-11-28');
    await expect(prep.getByLabel('Report end date')).toHaveValue('2026-11-28');
    await expect(prep.locator('#reportClinician')).toBeHidden();
    await expect(prep.locator('#reportSections')).toBeHidden();
    await expect(prep.locator('#reportEntries')).toBeHidden();
    expect(await outer.locator('iframe').getAttribute('src')).not.toContain('2026-11-28');
    await prep.locator('#preview').click();
    await expect(page.locator('#balance-report-preview .native-report-content')).toContainText('Energy: 6.0 / 10');
    await expect(page.locator('#balance-report-preview .native-report-content')).not.toContainText('Fictional excluded note');
    await outer.getByRole('button',{name:'Close private check-ins'}).click();
    await studio.locator('[data-mood-range="30"]').click();
    await shortcut.click();
    await expect(prep.locator('#reportPeriod')).toHaveValue('2');
    await outer.getByRole('button',{name:'Close private check-ins'}).click();
    await studio.getByRole('button',{name:'Intention',exact:true}).click();
    await shortcut.click();
    await expect(prep.locator('#reportPeriod')).toHaveValue('0');
    await expect(prep.locator('#reportCustomDates')).toBeHidden();
  });
  for(const theme of ['light','dark'])test('ordinary appointment preparation opens focused sections with safe custom dates in '+theme,async({page})=>{
    await page.clock.setFixedTime(new Date(2026,11,10,12));
    await page.setViewportSize({width:320,height:568});
    await boot(page,theme,false,true);
    await page.evaluate(()=>commit(()=>{state.wellbeing={version:4,records:[{id:'focused-mood',when:'2026-12-09T12:00',mood:8,energy:5,anxiety:0,note:'Fictional excluded note'}],topics:[],appointments:[],contexts:[]};}));
    const studio=page.locator('#balance-studio'),nav=studio.getByRole('navigation',{name:'Balance screens'});
    await nav.getByRole('button',{name:'Balance',exact:true}).click();
    await studio.getByRole('link',{name:/Personal report/}).click();
    const outer=page.locator('#balance-private-dialog'),frame=page.frameLocator('#balance-private-dialog iframe');
    const prep=page.locator('#balance-report-preparation');
    await expect(outer).toHaveAttribute('aria-label','Personal report');
    await expect(prep.locator('#reportSetup')).toBeVisible();
    await expect(outer.locator('iframe')).toBeHidden();
    await expect(prep.locator('#preview')).toBeVisible();
    for(const id of ['editor','ratings','clinical','lifestyle','ownerToolbar'])await expect(frame.locator('#'+id)).toBeHidden();
    await expect(frame.locator('.section-switch')).toBeHidden();
    await expect(prep.locator('#reportCustomDates')).toBeHidden();
    await expect(prep.locator('#reportPeriod')).toHaveValue('0');
    await expect(prep.locator('.report-period-ticks i')).toHaveCount(6);
    await prep.getByRole('button',{name:'Custom',exact:true}).click();
    await prep.getByLabel('Report start date').fill('2026-12-09');
    await prep.getByLabel('Report end date').fill('2026-12-09');
    const bounds=await prep.locator('#reportCustomDates').evaluate(el=>{const p=el.getBoundingClientRect(),inputs=[...el.querySelectorAll('input')].map(x=>x.getBoundingClientRect());return {inside:inputs.every(x=>x.left>=p.left-1&&x.right<=p.right+1),separate:inputs[0].bottom<=inputs[1].top+1||inputs[0].right<=inputs[1].left+1};});
    expect(bounds).toEqual({inside:true,separate:true});
    await expect(prep.locator('#reportSelectionSummary')).toContainText('1 regular-day check-ins');
    await prep.locator('#preview').click();
    await expect(page.locator('#balance-report-preview .native-report-content')).toContainText('Mood: 8.0 / 10');
    await expect(page.locator('#balance-report-preview .native-report-content')).not.toContainText('Fictional excluded note');
    await page.locator('#balance-report-preview').getByRole('button',{name:'Change dates',exact:true}).click();
    await outer.getByRole('button',{name:'Close private check-ins'}).click();
    await studio.getByRole('button',{name:'Mood',exact:true}).click();
    await studio.getByRole('link',{name:/Discussion topics & appointments/}).click();
    await expect(frame.locator('#clinical')).toBeVisible();
    await expect(frame.locator('#clinicalDetails')).toHaveAttribute('open','');
    await expect(frame.locator('#reportSetup')).toBeHidden();
    await expect(frame.locator('#editor')).toBeHidden();
    await outer.getByRole('button',{name:'Close private check-ins'}).click();
    await studio.getByRole('button',{name:'Patterns',exact:true}).click();
    await expect(studio.locator('.lifestyle-native')).toBeVisible();
    await expect(studio.getByRole('link',{name:/Lifestyle comparisons/})).toHaveCount(0);
    await expect(outer).toBeHidden();
  });

  test('supported lifestyle groups appear once per factor and exclude exception days',async({page})=>{
    await page.clock.setFixedTime(new Date(2026,11,10,12));
    await boot(page,'light',false,true);
    await page.evaluate(()=>commit(()=>{
      const days=['04','05','06','07','08','09','10'];
      state.workDays=days.slice(0,3).map(x=>'2026-12-'+x);
      state.exceptionDays=['2026-12-10'];
      state.wellbeing={version:4,records:days.map((x,i)=>({id:'supported-'+i,when:'2026-12-'+x+'T10:00',mood:i<3?4:i===6?10:7,energy:i<3?3:8,anxiety:i<3?6:2})),topics:[],appointments:[],contexts:[]};
    }));
    const studio=page.locator('#balance-studio');
    await studio.getByRole('navigation',{name:'Balance screens'}).getByRole('button',{name:'Balance',exact:true}).click();
    await studio.getByRole('button',{name:'Patterns',exact:true}).click();
    const live=studio.locator('.lifestyle-native'),card=live.locator('.lifestyle-factor-card').filter({hasText:'Work & wellbeing'});
    await expect(card).toHaveCount(1);
    await expect(card.locator('.lifestyle-metric')).toHaveCount(3);
    await expect(card.locator('[data-series=mood] .lifestyle-group strong')).toHaveText(['4.0','7.0']);
    await expect(live.locator('details')).toHaveCount(0);
    await studio.getByRole('link',{name:/Personal report/}).click();
    await page.locator('#balance-report-preparation #preview').click();
    await expect(page.locator('#balance-report-preview')).toContainText('Mood averaged 7.0/10');
    await expect(page.locator('#balance-report-preview')).not.toContainText('Not enough recorded days in both groups');
  });

  test('live lifestyle matches existing records and reports sleep without importing summaries',async({page})=>{
    await page.clock.setFixedTime(new Date(2026,11,10,12));
    await page.setViewportSize({width:390,height:844});
    await boot(page,'light',false,true);
    await page.evaluate(()=>commit(()=>{
      state.sleep=[{day:'2026-12-07',onset:'23:00',wake:'05:00'},{day:'2026-12-08',onset:'22:00',wake:'06:00'}];
      state.workDays=['2026-12-08'];
      state.wellbeing={version:4,records:[
        {id:'fictional-a',when:'2026-12-08T10:00',mood:3,energy:4,anxiety:8,note:'Fictional excluded note'},
        {id:'fictional-b',when:'2026-12-09T10:00',mood:7,energy:8,anxiety:2}
      ],topics:[],appointments:[],contexts:[]};
    }));
    const studio=page.locator('#balance-studio'),outer=page.locator('#balance-private-dialog');
    await studio.getByRole('navigation',{name:'Balance screens'}).getByRole('button',{name:'Balance',exact:true}).click();
    await studio.getByRole('button',{name:'Patterns',exact:true}).click();
    const live=studio.locator('.lifestyle-native');
    await expect(live).toContainText('at least 3 rated days');
    await expect(live.locator('.lifestyle-factor-card')).toHaveCount(0);
    await expect(live.locator('details')).toHaveCount(0);
    await expect(outer).toBeHidden();
    await studio.getByRole('link',{name:/Personal report/}).click();
    const prep=page.locator('#balance-report-preparation');
    await expect(prep.locator('#reportSections')).toBeHidden();
    await expect(prep.locator('#reportContext')).toBeHidden();
    await expect(prep.locator('#reportSelectionSummary')).toContainText('1 regular-day check-ins');
    await expect(prep.locator('#reportSelectionSummary')).toContainText('1 nights');
    await prep.locator('#preview').click();
    const report=page.locator('#balance-report-preview');
    await expect(report.getByRole('heading',{name:'Sleep patterns'})).toBeVisible();
    await expect(report).toContainText('8h 0m average');
    await expect(report).toContainText('2026-12-08 · Workday');
    await expect(report).toContainText('1 check-ins outside routine averages');
    await expect(report).not.toContainText('Lifestyle comparisons');
    await expect(report).not.toContainText('Not enough recorded days in both groups');
    await expect(report).not.toContainText('Daily trends');
    for(const title of ['Sleep patterns','Recorded sleep']){
      const heading=report.locator('.personal-card[data-tone=sleep]').getByRole('heading',{name:title,exact:true});
      await expect(heading.locator('.personal-icon')).toHaveCount(1);
    }
    await expect(report).not.toContainText('Fictional excluded note');
    await outer.getByRole('button',{name:'Close private check-ins'}).click();
    expect(await page.evaluate(()=>state.wellbeing.contexts)).toEqual([]);
    await studio.getByRole('button',{name:'Mood',exact:true}).click();
    await studio.getByRole('link',{name:/Discussion topics & appointments/}).click();
    const frame=page.frameLocator('#balance-private-dialog iframe');
    await frame.getByText('Paste discussion topics',{exact:true}).click();
    await frame.locator('#bulkTopicText').fill('Fictional topic A\nFictional topic B');
    await frame.getByRole('button',{name:'Save pasted topics'}).click();
    await expect(frame.locator('#bulkTopicStatus')).toContainText('2 topic changes saved');
    await expect(frame.locator('#topicList')).toContainText('Fictional topic A');
    await frame.locator('#bulkTopicText').fill('Fictional topic A');
    await frame.getByRole('button',{name:'Save pasted topics'}).click();
    await expect(frame.locator('#bulkTopicStatus')).toContainText('already saved');
    expect(await page.evaluate(()=>state.wellbeing.topics.length)).toBe(2);
  });

  for(const theme of ['light','dark'])test('automatic personal report preview excludes exception days from routine and restores dates in '+theme,async({page,browserName})=>{
    await page.clock.setFixedTime(new Date(2026,11,10,12));
    await page.setViewportSize({width:320,height:568});
    await page.addInitScript(()=>{
      Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>false});
      window.print=()=>{window.__nativeReportPrint=true;};
      const create=URL.createObjectURL.bind(URL),revoke=URL.revokeObjectURL.bind(URL);
      window.__nativeReportBlobs=new Map();
      URL.createObjectURL=blob=>{const url=create(blob);window.__nativeReportBlobs.set(url,blob);return url;};
      URL.revokeObjectURL=url=>{window.__nativeReportBlobs.delete(url);revoke(url);};
    });
    await boot(page,theme,false,true);
    await page.evaluate(()=>commit(()=>{state.exceptionDays=['2026-12-08'];state.wellbeing={version:4,records:[
      {id:'include-reading',when:'2026-12-09T12:00',mood:8,energy:null,anxiety:0,note:'SYNTHETIC EXCLUDED NOTE'},
      {id:'omit-reading',when:'2026-12-08T12:00',mood:2,energy:4,anxiety:9}
    ],topics:[],appointments:[],contexts:[]};}));
    const studio=page.locator('#balance-studio'),outer=page.locator('#balance-private-dialog'),prep=page.locator('#balance-report-preparation');
    await studio.getByRole('navigation',{name:'Balance screens'}).getByRole('button',{name:'Balance',exact:true}).click();
    await studio.getByRole('link',{name:/Personal report/}).click();
    await expect(prep.locator('#reportEntries')).toBeHidden();
    await expect(prep.locator('#reportSections')).toBeHidden();
    await prep.locator('#preview').click();
    const preview=page.locator('#balance-report-preview');
    await expect(preview).toBeVisible();
    await expect(preview).toBeFocused();
    await expect(outer.locator('iframe')).toBeHidden();
    await expect(preview).toContainText('Mood: 8.0 / 10');
    await expect(preview.locator('.report-axis-label')).toHaveCount(0);
    await expect(preview).not.toContainText('SYNTHETIC EXCLUDED NOTE');
    await expect(preview).toContainText('2026-12-08 · Exception day');
    await expect(preview.locator('.personal-report-grid')).toBeVisible();
    const boxes=await preview.locator('.personal-report-grid > .personal-card').evaluateAll(nodes=>nodes.slice(0,2).map(n=>{const r=n.getBoundingClientRect();return {left:r.left,top:r.top,width:r.width};}));
    expect(Math.abs(boxes[0].top-boxes[1].top)).toBeLessThan(1);
    expect(boxes[1].left).toBeGreaterThan(boxes[0].left);
    expect(Math.abs(boxes[0].width-boxes[1].width)).toBeLessThan(1);
    expect(await preview.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
    await preview.getByRole('button',{name:'Print',exact:true}).click();
    expect(await page.evaluate(()=>window.__nativeReportPrint)).toBe(true);
    await preview.getByRole('button',{name:'Share report',exact:true}).click();
    await preview.getByRole('button',{name:'PDF',exact:true}).click();
    const pdf=preview.getByRole('link',{name:'Download Balance-appointment-report.pdf'});
    await expect(pdf).toBeVisible();
    const pdfText=await pdf.evaluate(a=>window.__nativeReportBlobs.get(a.href).text());
    expect(pdfText.startsWith('%PDF-')).toBe(true);
    expect(pdfText).not.toContain('SYNTHETIC EXCLUDED NOTE');
    expect(pdfText).toContain('/MediaBox [0 0 540 900]');
    if(browserName==='chromium'){
      const pending=page.waitForEvent('download');await pdf.click();const download=await pending;
      expect(download.suggestedFilename()).toBe('Balance-appointment-report.pdf');
      expect(require('node:fs').readFileSync(await download.path(),'utf8')).toBe(pdfText);
    }
    await expect(preview.getByRole('button',{name:'PNG',exact:true})).toBeEnabled();
    await preview.getByRole('button',{name:'PNG',exact:true}).click();
    const png=preview.getByRole('link',{name:/Download Balance-appointment-report(?:-\d+)?\.png/}).first();
    await expect(png).toBeVisible();
    const pngHeader=await png.evaluate(async a=>[...new Uint8Array(await window.__nativeReportBlobs.get(a.href).arrayBuffer()).slice(0,8)]);
    expect(pngHeader).toEqual([137,80,78,71,13,10,26,10]);
    await preview.getByRole('button',{name:'Change dates',exact:true}).click();
    await expect(preview).toHaveCount(0);
    expect(await page.evaluate(()=>window.__nativeReportBlobs.size)).toBe(0);
    await expect(prep.locator('#reportSetup')).toBeVisible();
    await expect(prep.locator('#preview')).toBeFocused();
    await expect(prep.locator('#reportSelectionSummary')).toContainText('1 regular-day check-ins');
    await prep.locator('#preview').click();
    await expect(preview).toBeVisible();
    await outer.getByRole('button',{name:'Close private check-ins'}).click();
    await expect(preview).toHaveCount(0);
    await expect(outer.locator('iframe')).toHaveCount(0);
    await expect(prep).toHaveCount(0);
    expect(await page.evaluate(()=>state.wellbeing.records.length)).toBe(2);
  });
  for(const theme of ['light','dark'])test('personal report preview marks both endpoints and calendar days in '+theme,async({page})=>{
    await page.clock.setFixedTime(new Date(2026,11,10,12));
    await page.setViewportSize({width:320,height:568});
    await boot(page,theme,false,true);
    await page.evaluate(()=>commit(()=>{state.wellbeing={version:4,records:[
      {id:'first-axis',when:'2026-11-27T12:00',mood:0,energy:null,anxiety:2},
      {id:'last-axis',when:'2026-12-10T12:00',mood:8,energy:5,anxiety:null}
    ],topics:[],appointments:[],contexts:[]};}));
    const studio=page.locator('#balance-studio');
    await studio.getByRole('navigation',{name:'Balance screens'}).getByRole('button',{name:'Balance',exact:true}).click();
    await studio.getByRole('link',{name:/Personal report/}).click();
    const prep=page.locator('#balance-report-preparation');
    await prep.getByRole('button',{name:'Custom',exact:true}).click();
    await prep.getByLabel('Report start date').fill('2026-11-27');
    await prep.getByLabel('Report end date').fill('2026-12-10');
    await prep.locator('#preview').click();
    const preview=page.locator('#balance-report-preview'),chart=preview.getByRole('img',{name:'Daily mood, energy and anxiety ratings'});
    await expect(chart).toBeVisible();
    await expect(chart.locator('.report-day-mark')).toHaveCount(14);
    await expect(chart.locator('.report-axis-label')).toHaveCount(7);
    await expect(chart.locator('[data-chart-day="2026-11-27"]')).toContainText('Fri');
    await expect(chart.locator('[data-chart-day="2026-11-27"] .chart-date')).toHaveText('11/27');
    await expect(chart.locator('[data-chart-day="2026-12-10"]')).toContainText('Thu');
    await expect(chart.locator('[data-chart-day="2026-12-10"] .chart-date')).toHaveText('12/10');
    await expect(chart.locator('.trace')).toHaveCount(0);
    expect(await preview.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
    await page.locator('#balance-private-dialog').getByRole('button',{name:'Close private check-ins'}).click();
    expect(await page.evaluate(()=>state.wellbeing.records.length)).toBe(2);
  });

  test('unified ordinary agenda opens the same personal report with latest appointment dates and all saved topics',async({page})=>{
    await page.clock.setFixedTime(new Date(2026,11,10,12));
    await boot(page,'light',false,true);
    await page.evaluate(()=>commit(()=>{state.wellbeing={version:4,records:[{id:'report-reading',when:'2026-12-09T12:00',mood:8,energy:null,anxiety:0}],topics:[
      {id:'topic-a',text:'Fictional older topic A',created:'2026-10-01',recipients:['therapist'],discussed:{therapist:false,psychiatrist:false}},
      {id:'topic-b',text:'Fictional older topic B',created:'2026-10-02',recipients:['psychiatrist'],discussed:{therapist:false,psychiatrist:false}}
    ],appointments:[{id:'visit-a',clinician:'therapist',day:'2026-12-01',takeaways:'Fictional excluded appointment note',recommendations:''},{id:'visit-b',clinician:'psychiatrist',day:'2026-12-07',takeaways:'',recommendations:''}],contexts:[]};}));
    const studio=page.locator('#balance-studio'),frame=page.frameLocator('#balance-private-dialog iframe'),prep=page.locator('#balance-report-preparation');
    await studio.getByRole('navigation',{name:'Balance screens'}).getByRole('button',{name:'Balance',exact:true}).click();
    await studio.getByRole('button',{name:'Mood',exact:true}).click();
    await studio.getByRole('link',{name:/Discussion topics & appointments/}).click();
    await expect(frame.locator('.clinician-switch')).toBeHidden();
    await expect(frame.locator('#topicList')).toContainText('Fictional older topic A');
    await expect(frame.locator('#topicList')).toContainText('Fictional older topic B');
    await frame.locator('#sinceVisit').click();
    await expect(prep.locator('#reportClinician')).toBeHidden();
    await expect(prep.locator('#reportSections')).toBeHidden();
    await expect(prep.getByLabel('Report start date')).toHaveValue('2026-12-07');
    await expect(prep.locator('#returnAgenda')).toBeVisible();
    await prep.locator('#preview').click();
    const report=page.locator('#balance-report-preview');
    await expect(report).toContainText('Fictional older topic A');
    await expect(report).toContainText('Fictional older topic B');
    await expect(report).not.toContainText('Fictional excluded appointment note');
    await report.getByRole('button',{name:'Change dates',exact:true}).click();
    await prep.locator('#returnAgenda').click();
    await expect(frame.locator('#clinical')).toBeVisible();
    await expect(frame.locator('#sinceVisit')).toBeFocused();
    await frame.getByRole('checkbox',{name:'Discussed: Fictional older topic B'}).check();
    await expect.poll(()=>page.evaluate(()=>state.wellbeing.topics.find(t=>t.id==='topic-b').discussed.psychiatrist)).toBe(true);
    expect(await page.evaluate(()=>state.wellbeing.topics.find(t=>t.id==='topic-b').recipients)).toEqual(['psychiatrist']);
  });

  for(const theme of ['light','dark'])test('shared date and slider controls preserve context at narrow widths in '+theme,async({page})=>{
    await page.clock.setFixedTime(new Date(2026,11,10,12));
    await page.setViewportSize({width:320,height:568});
    await boot(page,theme,false,true);
    const studio=page.locator('#balance-studio'),nav=studio.getByRole('navigation',{name:'Balance screens'}),editor=studio.getByRole('dialog');
    await studio.getByRole('button',{name:'Log sleep',exact:true}).click();
    await expect(editor.getByRole('button',{name:'Yesterday',exact:true})).toHaveAttribute('aria-pressed','true');
    await expect(editor.locator('.stepped-choice .duration-ticks i')).toHaveCount(3);
    await editor.getByRole('button',{name:'Today',exact:true}).click();
    await expect(editor.getByLabel('Night starting on')).toHaveValue('2026-12-10');
    await editor.getByRole('button',{name:'Yesterday',exact:true}).click();
    await expect(editor.getByLabel('Night starting on')).toHaveValue('2026-12-09');
    const fitting=()=>editor.evaluate(el=>{const p=el.getBoundingClientRect();return [...el.querySelectorAll('input:not([type=hidden])')].filter(x=>x.getClientRects().length).every(x=>{const b=x.getBoundingClientRect();return b.left>=p.left-1&&b.right<=p.right+1;});});
    expect(await fitting()).toBe(true);
    await editor.getByRole('button',{name:'Cancel'}).click();
    await nav.getByRole('button',{name:'Balance',exact:true}).click();
    await expect(studio.locator('.chart-period .duration-ticks i')).toHaveCount(3);
    await studio.getByRole('button',{name:'History',exact:true}).click();
    await studio.getByRole('button',{name:'Log past',exact:true}).click();
    await expect(editor).toHaveAttribute('data-editor','moment');
    await expect(editor).toHaveAttribute('data-origin-tab','Balance');
    await expect(editor.getByRole('button',{name:'Today',exact:true})).toHaveAttribute('aria-pressed','true');
    await editor.getByRole('button',{name:'Yesterday',exact:true}).click();
    await editor.getByLabel('Name',{exact:true}).fill('Fictional shared editor moment');
    await editor.locator('[data-intention-pick="5"]').click();
    await editor.getByRole('button',{name:'Save moment'}).click();
    await expect(editor).toBeHidden();
    expect(await page.evaluate(()=>state.log.find(x=>x.name==='Fictional shared editor moment').day)).toBe('2026-12-09');
    await expect(studio.getByRole('button',{name:'Log past',exact:true})).toBeFocused();
  });

  test('new moments and recurring completions default to today and honor selected backdates',async({page})=>{
    await page.clock.setFixedTime(new Date(2026,11,10,12));
    await boot(page,'light',false,true);
    const studio=page.locator('#balance-studio'),editor=studio.getByRole('dialog');
    await studio.getByRole('button',{name:'Log moment',exact:true}).click();
    await expect(editor.getByRole('button',{name:'Today',exact:true})).toHaveAttribute('aria-pressed','true');
    await editor.getByRole('button',{name:'Yesterday',exact:true}).click();
    await editor.getByLabel('Name',{exact:true}).fill('Fictional yesterday moment');
    await editor.locator('[data-intention-pick="5"]').click();
    await editor.getByRole('button',{name:'Save moment'}).click();
    await expect(editor).toBeHidden();
    expect(await page.evaluate(()=>state.log.find(x=>x.name==='Fictional yesterday moment').day)).toBe('2026-12-09');
    await studio.getByRole('button',{name:'Complete Fictional responsibility',exact:true}).click();
    await expect(editor.getByRole('button',{name:'Today',exact:true})).toHaveAttribute('aria-pressed','true');
    await editor.getByRole('button',{name:'Custom',exact:true}).click();
    await editor.getByLabel('Activity date',{exact:true}).fill('2026-12-08');
    await editor.locator('[data-intention-pick="5"]').click();
    await editor.getByRole('button',{name:'Log action'}).click();
    await expect(editor).toBeHidden();
    expect(await page.evaluate(()=>({logged:state.log.find(x=>x.source==='home:home').day,next:state.responsibilities.find(x=>x.id==='home').next,today:homeLast(state.responsibilities.find(x=>x.id==='home'))===date()}))).toEqual({logged:'2026-12-08',next:'2026-12-15',today:false});
  });


  for(const theme of ['light','dark']){
    test('compact activity matrix and sleep palette in '+theme,async({page})=>{
      await page.clock.setFixedTime(new Date(2026,11,10,12));
      await page.setViewportSize({width:320,height:568});
      await boot(page,theme,false,true);
      await page.evaluate(()=>commit(()=>{
        state.log=[{id:'reading-one',name:'Reading',cat:'Restoration',day:'2026-12-08',intention:3},
          {id:'reading-two',name:'Reading',cat:'Restoration',day:'2026-12-08',intention:4}];
        state.sleep=[
          {day:'2026-12-06',onset:'23:00',wake:'05:00'},
          {day:'2026-12-07',onset:'23:00',wake:'06:00',sharedBed:false},
          {day:'2026-12-08',onset:'23:00',wake:'07:00',sharedBed:true},
          {day:'2026-12-09',onset:'23:00'}];
        state.workDays=['2026-12-08'];
        state.exceptionDays=['2026-12-07'];
      }));
      await page.reload();
      const studio=page.locator('#balance-studio'),nav=studio.getByRole('navigation',{name:'Balance screens'});
      await nav.getByRole('button',{name:'Balance',exact:true}).click();
      await studio.getByRole('button',{name:'Patterns',exact:true}).click();
      const matrix=studio.locator('.pattern-grid'),reading=matrix.locator('.pattern-row').filter({hasText:'Reading'});
      await expect(matrix.locator('.week-days small')).toHaveCount(7);
      await expect(matrix.locator('.week-days small').last()).toHaveText('12/10');
      await expect(matrix.locator('.pattern-row')).toHaveCount(6);
      await expect(reading).toContainText('1 / 7 days');
      await expect(reading.locator('[data-logged=true]')).toHaveCount(1);
      await expect(reading.locator('[data-logged=true]')).toHaveAttribute('data-context','work');
      await expect(reading.locator('[data-context=exception]')).toHaveCount(1);
      await expect(studio.getByText('Red outline: workday. Striped: exception. Blank: no entry.')).toBeVisible();
      for(const width of [320,390,430]){
        await page.setViewportSize({width,height:844});
        const geometry=await matrix.evaluate(el=>{
          const box=e=>e.getBoundingClientRect();
          const header=[...el.querySelectorAll('.week-days > span')].map(box);
          return {scrollWidth:el.scrollWidth,clientWidth:el.clientWidth,header:header.map(x=>x.left+x.width/2),
            rows:[...el.querySelectorAll('.pattern-row')].map(row=>({label:box(row.querySelector('.pattern-label')).right,
              segments:box(row.querySelector('.segments')).left,
              cells:[...row.querySelectorAll('.segments > span')].map(box).map(x=>x.left+x.width/2)}))};
        });
        expect(geometry.scrollWidth).toBeLessThanOrEqual(geometry.clientWidth+1);
        expect(geometry.header).toHaveLength(7);
        for(const row of geometry.rows){
          expect(row.label).toBeLessThanOrEqual(row.segments);
          expect(row.cells).toHaveLength(7);
          row.cells.forEach((x,i)=>expect(Math.abs(x-geometry.header[i])).toBeLessThan(1));
        }
      }
      await studio.getByRole('button',{name:'Sleep',exact:true}).click();
      await expect(studio.getByRole('img',{name:/Sleep schedule/})).toBeVisible();
      await expect(studio.getByText('7h 00m average')).toBeVisible();
      await expect(studio.locator('[data-night] .sleep-total')).toHaveCount(7);
      await expect(studio.locator('[data-night="2026-12-08"] .sleep-total')).toHaveText('8h00');
      await expect(studio.locator('[data-night="2026-12-09"] .sleep-total')).toHaveText('—');
      await expect(studio.locator('[data-night="2026-12-08"] .chart-day-label')).toContainText('Tue');
      await expect(studio.locator('[data-night="2026-12-08"] .chart-date')).toHaveText('12/08');
      await expect(studio.locator('[data-night] .sleep-band')).toHaveCount(3);
      await expect(studio.locator('[data-night="2026-12-09"] .sleep-band')).toHaveCount(0);
      const fills=await studio.locator('.schedule-chart').evaluate(el=>{
        const root=el.getRootNode(),fill=s=>getComputedStyle(el.querySelector(s)).fill;
        return {shared:fill('.sleep-band[data-shared=true]'),separate:fill('.sleep-band[data-shared=false]'),
          unknown:fill('.sleep-band[data-shared=undefined]'),
          sharedKey:getComputedStyle(root.querySelector('.sleep-key .sleep-partner')).backgroundColor,
          separateKey:getComputedStyle(root.querySelector('.sleep-key .sleep-separate')).backgroundColor,
          unknownKey:getComputedStyle(root.querySelector('.sleep-key .sleep-band')).backgroundColor};
      });
      expect(fills.shared).toBe(theme==='dark'?'rgb(140, 194, 223)':'rgb(120, 171, 197)');
      expect(fills.separate).toBe(theme==='dark'?'rgb(190, 167, 222)':'rgb(170, 147, 198)');
      expect(fills.sharedKey).toBe(fills.shared);
      expect(fills.separateKey).toBe(fills.separate);
      expect(fills.unknownKey).toBe(fills.unknown);
    });
  }

  test('Today edits and restores a recent moment without leaving the dashboard',async({page})=>{
    await page.setViewportSize({width:320,height:568});
    await page.clock.install({time:new Date(2026,11,10,13,0,0)});
    await boot(page,'light',false,true);
    await page.evaluate(()=>commit(()=>{
      state.log=[{id:'recent-one',name:'Fictional recent moment',cat:'Other',day:date(),duration:15,intention:5},
        {id:'recent-two',name:'Fictional other moment',cat:'Other',day:date(),intention:2}];
      state.plans=[{id:'tomorrow',name:'Fictional tomorrow',day:addDateDays(date(),1),time:'15:00'},
        {id:'later',name:'Fictional later',day:addDateDays(date(),3)}];
    }));
    const studio=page.locator('#balance-studio'),recent=studio.locator('.recent');
    await expect(studio.locator('.opportunities-list').getByRole('button',{name:/Fictional tomorrow/})).toContainText('Tomorrow');
    await expect(studio.locator('.opportunities-list').getByRole('button',{name:/Fictional later/})).toContainText('In 3 days');
    const row=recent.getByRole('button',{name:'Edit Fictional recent moment',exact:true});
    await expect(row).toBeVisible();
    expect((await row.boundingBox()).height).toBeGreaterThanOrEqual(44);
    await row.click();
    const editor=studio.getByRole('dialog',{name:'Edit moment'});
    await expect(editor.getByRole('heading',{name:'Edit moment'})).toBeFocused();
    await editor.getByRole('textbox',{name:'Name',exact:true}).fill('Fictional edited moment');
    await editor.getByRole('button',{name:'Save changes'}).click();
    const edited=recent.getByRole('button',{name:'Edit Fictional edited moment'});
    await expect(edited).toBeFocused();
    await edited.click();
    await editor.getByText('Remove moment',{exact:true}).click();
    await editor.getByRole('button',{name:'Confirm removal'}).click();
    const undo=recent.getByRole('button',{name:'Undo removal'});
    await expect(undo).toBeFocused();
    await expect(edited).toHaveCount(0);
    expect(await page.evaluate(()=>state.log.some(x=>x.id==='recent-two'))).toBe(true);
    await undo.click();
    await expect(edited).toBeVisible();
    await expect(undo).toHaveCount(0);
    expect(await page.evaluate(()=>state.log.find(x=>x.id==='recent-one'))).toMatchObject({id:'recent-one',name:'Fictional edited moment',duration:15,intention:5});
    await expect(studio.getByRole('navigation',{name:'Balance screens'}).getByRole('button',{name:'Today',exact:true})).toHaveAttribute('aria-current','page');
  });

  test('Today greeting settles once without moving focus or resetting the editor',async({page})=>{
    await page.clock.install({time:new Date(2026,11,10,13,0,0)});
    await boot(page,'light',false,true);
    const studio=page.locator('#balance-studio'),title=studio.locator('.today-title');
    await expect(title).toHaveAccessibleName('Good afternoon, Demo.');
    const before=await studio.locator('.today-chapter').boundingBox();
    await page.clock.fastForward(9000);
    await expect(title).toHaveAttribute('data-settled','false');
    await studio.getByRole('button',{name:'Log moment',exact:true}).click();
    const editor=studio.getByRole('dialog');
    await editor.getByRole('textbox',{name:'Name',exact:true}).fill('Fictional draft');
    await page.clock.fastForward(1100);
    await expect(editor.getByRole('textbox',{name:'Name',exact:true})).toHaveValue('Fictional draft');
    await expect(editor.getByRole('textbox',{name:'Name',exact:true})).toBeFocused();
    await expect(title).toHaveAccessibleName('Today');
    await editor.getByRole('button',{name:'Cancel',exact:true}).click();
    const after=await studio.locator('.today-chapter').boundingBox();
    expect(Math.abs(before.height-after.height)).toBeLessThan(1);
    const nav=studio.getByRole('navigation',{name:'Balance screens'});
    await nav.getByRole('button',{name:'Actions',exact:true}).click();
    await nav.getByRole('button',{name:'Today',exact:true}).click();
    await expect(title).toHaveAccessibleName('Today');
    await expect(studio.locator('.welcome-today')).toHaveCSS('opacity','1');
  });

  test('Today and Balance controls stay organized at narrow phone widths',async({page})=>{
    await boot(page,'dark',false,true);
    const studio=page.locator('#balance-studio'),nav=studio.getByRole('navigation',{name:'Balance screens'});
    for(const width of [320,390,430]){
      await page.setViewportSize({width,height:844});
      await nav.getByRole('button',{name:'Today',exact:true}).click();
      const dock=studio.getByRole('group',{name:'Quick logging'});
      const boxes=await dock.locator('a,button').evaluateAll(nodes=>nodes.map(n=>{const r=n.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,right:r.right};}));
      expect(boxes).toHaveLength(4);
      expect(Math.max(...boxes.map(r=>r.width))-Math.min(...boxes.map(r=>r.width))).toBeLessThan(1);
      for(const box of boxes){expect(box.x).toBeGreaterThanOrEqual(0);expect(box.right).toBeLessThanOrEqual(width);expect(box.height).toBeGreaterThanOrEqual(44);}
      const order=await studio.evaluate(el=>{const root=el.shadowRoot;return ['.scenes','.today-discover','.today-intentions','.moment-distribution'].map(s=>root.querySelector(s).getBoundingClientRect().top);});
      expect(order.every((v,i)=>i===0||v>order[i-1])).toBe(true);
      await expect(studio.locator('.day-context').getByRole('button',{name:'Day settings'})).toBeVisible();
      await expect(studio.locator('.home-by')).toContainText('30 min before sunset');
      await nav.getByRole('button',{name:'Balance',exact:true}).click();
      const tabs=studio.getByRole('group',{name:'Balance views'});
      const widths=await tabs.getByRole('button').evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().width));
      expect(Math.max(...widths)-Math.min(...widths)).toBeLessThan(1);
      await expect(studio.getByRole('link',{name:/Personal report/})).toHaveAttribute('href','#private-report');
      await studio.getByRole('button',{name:'Intention',exact:true}).click();
      await studio.getByRole('slider',{name:'Date range',exact:true}).fill('2');
      await expect(studio.getByRole('slider',{name:'Date range',exact:true})).toHaveAttribute('aria-valuetext','90 days');
      expect(await studio.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
    }
  });

  test('Needs intention queue preserves historical details until an explicit attribution is saved',async({page})=>{
    await boot(page,'light',false,true);
    await page.evaluate(()=>commit(()=>{
      state.log=[{id:'unfinished',name:'Fictional unfinished entry',cat:'Other',day:date(),duration:17,source:'legacy:example'},
        {id:'coarse',name:'Fictional attributed legacy entry',cat:'Other',day:date(),audience:'us'}];
    }));
    const studio=page.locator('#balance-studio'),nav=studio.getByRole('navigation',{name:'Balance screens'});
    await nav.getByRole('button',{name:'Balance',exact:true}).click();
    await expect(studio.locator('.pending-logs')).toContainText('1 moment needs an intention');
    await studio.getByRole('button',{name:/Finish logging/}).click();
    await expect(studio.getByRole('heading',{name:'Activity history'})).toBeFocused();
    await expect(studio.getByText('Fictional attributed legacy entry',{exact:true})).toHaveCount(0);
    await studio.getByRole('button',{name:'Edit Fictional unfinished entry'}).click();
    const editor=studio.getByRole('dialog');
    await editor.getByRole('button',{name:'Save changes',exact:true}).click();
    await expect(editor).toBeVisible();
    expect(await page.evaluate(()=>state.log.find(x=>x.id==='unfinished').intention)).toBeUndefined();
    await editor.locator('[data-intention-pick="5"]').click();
    await editor.getByRole('button',{name:'Save changes',exact:true}).click();
    await expect(editor).toHaveCount(0);
    await expect(studio.locator('.history-day')).toHaveCount(0);
    const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('balance-local-v01')).log);
    expect(saved.find(x=>x.id==='unfinished')).toMatchObject({name:'Fictional unfinished entry',duration:17,source:'legacy:example',cat:'Other',intention:5,audience:'us'});
    expect(saved.find(x=>x.id==='unfinished')).not.toHaveProperty('together');
    expect(saved.find(x=>x.id==='coarse')).not.toHaveProperty('intention');
  });

  test('Today asks for an intention before logging an unrated saved action',async({page})=>{
    await boot(page,'light',false,true);
    const studio=page.locator('#balance-studio');
    const before=await page.evaluate(()=>state.log.length);
    await studio.getByRole('button',{name:'Complete Fictional responsibility',exact:true}).click();
    const editor=studio.getByRole('dialog',{name:'Log action'});
    await expect(editor).toBeVisible();
    expect(await page.evaluate(()=>state.log.length)).toBe(before);
    await editor.locator('[data-intention-pick="5"]').click();
    await editor.getByRole('button',{name:'Log action',exact:true}).click();
    await expect(editor).toHaveCount(0);
    expect(await page.evaluate(()=>state.log.find(x=>x.source==='home:home').intention)).toBe(5);
    expect(await page.evaluate(()=>state.responsibilities.find(x=>x.id==='home').intention)).toBeUndefined();
  });

  test('Tasks uses the same one-step completion editor as Today for unrated actions',async({page})=>{
    await boot(page,'light',false,true);
    const studio=page.locator('#balance-studio');
    const before=await page.evaluate(()=>state.log.length);
    await studio.getByRole('navigation',{name:'Balance screens'}).getByRole('button',{name:'Actions',exact:true}).click();
    const complete=studio.getByRole('button',{name:'Complete Fictional responsibility',exact:true});
    await complete.click();
    const editor=studio.getByRole('dialog',{name:'Log action'});
    await expect(editor).toBeVisible();
    await editor.getByRole('button',{name:'Log action',exact:true}).click();
    await expect(editor.getByRole('alert')).toContainText('Choose who this was for');
    await editor.getByRole('button',{name:'Cancel',exact:true}).click();
    expect(await page.evaluate(()=>state.log.length)).toBe(before);
    await complete.click();
    await editor.locator('[data-intention-pick="5"]').click();
    await editor.getByRole('button',{name:'Log action',exact:true}).click();
    await expect(editor).toHaveCount(0);
    expect(await page.evaluate(()=>state.log.filter(x=>x.source==='home:home').length)).toBe(1);
    expect(await page.evaluate(()=>state.log.find(x=>x.source==='home:home').intention)).toBe(5);
    expect(await page.evaluate(()=>state.responsibilities.find(x=>x.id==='home').intention)).toBeUndefined();
  });

  test('sleep edits preserve unknown sharing and distinguish explicit separate and together',async({page})=>{
    await boot(page,'light',false,true);
    const night=await page.evaluate(()=>{const day=addDateDays(date(),-1);commit(()=>state.sleep=[{day,onset:'23:00',wake:'07:00',rise:'07:20'}]);return day;});
    const studio=page.locator('#balance-studio');
    await studio.getByRole('button',{name:'Log sleep',exact:true}).click();
    let editor=studio.getByRole('dialog');
    await expect(editor.getByRole('slider',{name:'Bedtime together'})).toHaveAttribute('aria-valuetext','Not set');
    await editor.getByLabel('Went to bed',{exact:true}).fill('23:15');
    await editor.getByRole('button',{name:'Save sleep'}).click();
    let row=await page.evaluate(day=>state.sleep.find(x=>x.day===day),night);
    expect(row).toMatchObject({onset:'23:15',wake:'07:00',rise:'07:20'});expect(row).not.toHaveProperty('sharedBed');
    for(const [position,expected] of [['2',true],['0',false]]){
      await studio.getByRole('button',{name:'Log sleep',exact:true}).click();
      editor=studio.getByRole('dialog');
      await editor.getByRole('slider',{name:'Bedtime together'}).fill(position);
      await editor.getByRole('button',{name:'Save sleep'}).click();
      expect(await page.evaluate(day=>state.sleep.find(x=>x.day===day).sharedBed,night)).toBe(expected);
    }
  });
};
