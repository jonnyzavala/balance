'use strict';
module.exports=(test,expect,boot)=>{
  test('touch feedback preview is honest about browser capability',async({page})=>{
    await page.setViewportSize({width:320,height:700});
    await page.addInitScript(()=>{
      window.__vibrationRequests=[];
      Object.defineProperty(navigator,'vibrate',{configurable:true,value:pattern=>{window.__vibrationRequests.push(pattern);return true;}});
    });
    await boot(page,'light',false,true);
    const studio=page.locator('#balance-studio');
    await studio.getByRole('button',{name:'Settings',exact:true}).click();
    await studio.getByRole('link',{name:/Sound & touch/}).click();
    const dialog=studio.getByRole('dialog',{name:'Sound & touch'});
    await dialog.getByRole('button',{name:'Test vibration'}).click();
    await expect(dialog.getByRole('status')).toContainText('Vibration request accepted by the browser');
    expect(await page.evaluate(()=>window.__vibrationRequests)).toContainEqual([10,35,15]);
    await dialog.getByRole('button',{name:'Cancel',exact:true}).click();
    await page.evaluate(()=>Object.defineProperty(navigator,'vibrate',{configurable:true,value:undefined}));
    await studio.getByRole('link',{name:/Sound & touch/}).click();
    await expect(dialog.getByRole('button',{name:'Test vibration'})).toHaveCount(0);
    await expect(dialog.getByText('This browser does not expose vibration feedback. Genuine iPhone haptics need native app support.')).toBeVisible();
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
    const shift=studio.locator('.landscape[data-scene=shift]');
    await expect(shift).toHaveAttribute('data-atmosphere','shift');
    await expect(shift.locator('.rain-lines,.night-stars')).toHaveCount(0);
    await expect(solar).toHaveAttribute('data-atmosphere','rain');
    expect(await studio.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  });

  test('older Balance installation never silently navigates to a login site from wellbeing shortcuts',async({page})=>{
    await page.setViewportSize({width:320,height:568});
    const outgoing=[];
    await page.route('https://**.chatgpt.site/**',route=>{outgoing.push(route.request().url());return route.abort();});
    await boot(page,'light',false,true);
    const studio=page.locator('#balance-studio'),nav=studio.getByRole('navigation',{name:'Balance screens'});
    const original=page.url();
    async function transition(link,section){
      await link.click();
      const dialog=studio.getByRole('dialog',{name:'Wellbeing is now inside Balance'});
      await expect(dialog).toBeVisible();
      await expect(dialog.getByRole('heading',{name:'Wellbeing is now inside Balance'})).toBeFocused();
      await expect(dialog.getByRole('link',{name:/Open integrated Balance/})).toHaveAttribute('href','https://balance-one-key.wintry-orbit-6576.chatgpt.site/?private='+section);
      await expect(dialog.getByRole('link',{name:/Open integrated Balance/})).toHaveAttribute('rel','noopener noreferrer');
      await expect(page).toHaveURL(original);
      await dialog.getByRole('button',{name:'Stay here'}).click();
      await expect(dialog).toHaveCount(0);
      await expect(link).toBeFocused();
    }
    await transition(studio.getByRole('link',{name:'Check in',exact:true}),'check-in');
    await nav.getByRole('button',{name:'Balance',exact:true}).click();
    await transition(studio.getByRole('link',{name:/Appointment report/}),'report');
    await studio.getByRole('button',{name:'Mood',exact:true}).click();
    await transition(studio.getByRole('link',{name:'Open my check-ins'}),'check-in');
    await transition(studio.getByRole('link',{name:/View trends/}),'trends');
    await studio.getByRole('button',{name:'Patterns',exact:true}).click();
    await transition(studio.getByRole('link',{name:/Open private check-ins/}),'check-in');
    expect(outgoing).toEqual([]);
    expect(await studio.locator('a[href*="balance-personal-checkins"]').count()).toBe(0);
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
      await expect(studio.getByRole('link',{name:/Appointment report/})).toHaveAttribute('href','#private-report');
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
