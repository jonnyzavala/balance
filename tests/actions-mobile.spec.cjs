const {test,expect}=require('@playwright/test');

async function openActions(page,theme='light',width=390){
  await page.setViewportSize({width,height:844});
  await page.clock.setFixedTime(new Date(2026,11,10,10,0));
  await page.route(/https?:\/\/[^/]+\.supabase\.co\//,r=>r.abort());
  await page.route(/https:\/\/.*open-meteo\.com\//,r=>r.abort());
  await page.addInitScript(({theme})=>{
    if(localStorage.getItem('balance-local-v01'))return;
    const now=new Date(),day=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
    const later=new Date(now);later.setDate(later.getDate()+2);
    const planned=[later.getFullYear(),String(later.getMonth()+1).padStart(2,'0'),String(later.getDate()).padStart(2,'0')].join('-');
    const data={profile:{brand:'Balance',name:'Demo',partner:'Companion'},sound:false,foundationMode:'full',
      routines:[{id:'morning',name:'Open the blinds',level:'recovery',intention:2}],
      responsibilities:[{id:'home',name:'Fresh groceries',stage:2,repeat:7,audience:'us',intention:5},{id:'later',name:'Water the plants',stage:2,repeat:0,planned,audience:'her',intention:8},{id:'done',name:'Fold laundry',stage:5,repeat:0,audience:'us',intention:5},{id:'missing',name:'Read a chapter',stage:2,repeat:0}],
      log:[{id:'done-log',name:'Fold laundry',cat:'Household',day,source:'home:done',intention:3}],
      rituals:[{id:'ritual',name:'Tea together',interval:7}],plans:[],ideas:[],sleep:[]};
    localStorage.setItem('balance-local-v01',JSON.stringify(data));
    localStorage.setItem('balance-appearance-v1',theme);localStorage.setItem('balance-launch-intro-v1','off');
  },{theme});
  await page.goto('/');
  const studio=page.locator('#balance-studio');
  await studio.getByRole('navigation',{name:'Balance screens'}).getByRole('button',{name:'Actions',exact:true}).click();
  return studio;
}

for(const theme of ['light','dark'])test('compact Actions align tabs and preserve readable rows in '+theme,async({page})=>{
  const studio=await openActions(page,theme,320);
  for(const width of [320,390,430]){
    await page.setViewportSize({width,height:844});
    const switcher=studio.getByRole('group',{name:'Action views'});
    const boxes=await switcher.getByRole('button').evaluateAll(buttons=>buttons.map(b=>{const r=b.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height}}));
    expect(boxes).toHaveLength(3);
    expect(Math.max(...boxes.map(x=>x.width))-Math.min(...boxes.map(x=>x.width))).toBeLessThan(1);
    expect(Math.max(...boxes.map(x=>x.y))-Math.min(...boxes.map(x=>x.y))).toBeLessThan(1);
    expect(boxes.every(x=>x.height>=44)).toBe(true);
    const rows=await studio.locator('.action-card[data-editable=true] li').evaluateAll(items=>items.map(el=>({height:el.getBoundingClientRect().height,scroll:el.scrollWidth,client:el.clientWidth})));
    expect(rows.every(x=>x.height<96&&x.scroll<=x.client+1)).toBe(true);
    await expect(studio.getByRole('slider',{name:/Next log intention/})).toHaveCount(0);
  }
  for(const mode of ['Little Rituals','Adventures','Tasks']){
    await studio.getByRole('button',{name:mode,exact:true}).click();
    await expect(studio.getByRole('group',{name:'Action views'}).locator('[aria-pressed=true]')).toHaveText(mode);
  }
  await studio.getByRole('button',{name:'All',exact:true}).click();
  await expect(studio.locator('[data-action-key="home:later"] .next-rating-summary')).toContainText('Next time');
  await expect(studio.locator('[data-action-key="home:done"] .next-rating-summary')).toContainText('Logged');
  await expect(studio.locator('[data-action-key="home:done"] [data-next-value]')).toHaveText('Me');
  await expect(studio.getByRole('button',{name:'Complete Water the plants',exact:true})).toBeDisabled();
});

test('next intention requires an explicit choice and preserves zero and saved defaults',async({page})=>{
  const studio=await openActions(page);
  const homeToggle=studio.getByRole('button',{name:'Adjust next intention for Fresh groceries',exact:true});
  const routineToggle=studio.getByRole('button',{name:'Adjust next intention for Open the blinds',exact:true});
  await homeToggle.click();
  await expect(homeToggle).toHaveAttribute('aria-expanded','true');
  const homeSlider=studio.getByRole('slider',{name:'Next log intention for Fresh groceries',exact:true});
  await homeSlider.fill('8');
  await expect(homeToggle.locator('[data-next-value]')).toHaveText('Partner');
  const snapshot=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('balance-local-v01')));
  expect((await snapshot()).responsibilities.find(x=>x.id==='home').intention).toBe(5);
  await routineToggle.click();
  await expect(homeToggle).toHaveAttribute('aria-expanded','false');
  await expect(homeSlider).toBeHidden();
  await studio.getByRole('slider',{name:'Next log intention for Open the blinds',exact:true}).fill('0');
  await expect(routineToggle.locator('[data-next-value]')).toHaveText('Me');
  await homeToggle.click();
  await expect(studio.locator('.next-rating:not([hidden])')).toHaveCount(1);
  await expect(homeSlider).toHaveValue('8');
  await expect(studio.getByRole('button',{name:/Leave next intention unrated/})).toHaveCount(0);
  await expect(homeSlider).toHaveAttribute('aria-valuetext','More for Companion');
  const ticks=studio.locator('.next-rating:not([hidden]) .next-ticks i');
  await expect(ticks).toHaveCount(11);
  const heights=await ticks.evaluateAll(items=>items.map(el=>el.getBoundingClientRect().height));
  expect(heights[5]).toBeGreaterThan(heights[4]);
  await studio.getByRole('button',{name:'Complete Fresh groceries',exact:true}).click();
  await studio.getByRole('dialog',{name:'Log action'}).getByRole('button',{name:'Log action',exact:true}).click();
  await studio.getByRole('button',{name:'Complete Open the blinds',exact:true}).click();
  await studio.getByRole('dialog',{name:'Log action'}).getByRole('button',{name:'Log action',exact:true}).click();
  const missingToggle=studio.getByRole('button',{name:'Adjust next intention for Read a chapter',exact:true});
  await expect(missingToggle.locator('[data-next-value]')).toHaveText('Choose');
  await studio.getByRole('button',{name:'Complete Read a chapter',exact:true}).click();
  expect((await snapshot()).log.some(x=>x.source==='home:missing')).toBe(false);
  const editor=studio.getByRole('dialog',{name:'Log action'});
  await expect(editor).toBeVisible();
  await expect(editor.locator('#intention')).toHaveValue('');
  await editor.getByRole('button',{name:'Log action',exact:true}).click();
  await expect(editor.getByRole('alert')).toContainText('Choose who this was for');
  expect((await snapshot()).log.some(x=>x.source==='home:missing')).toBe(false);
  await editor.getByRole('button',{name:'Cancel',exact:true}).click();
  await expect(missingToggle.locator('[data-next-value]')).toHaveText('Choose');
  await missingToggle.click();
  await expect(missingToggle).toHaveAttribute('aria-expanded','true');
  await expect(studio.getByRole('slider',{name:'Next log intention for Read a chapter',exact:true})).toHaveAttribute('aria-valuetext','Choose who this is for');
  await studio.getByRole('button',{name:'Set next intention for Read a chapter to Us',exact:true}).click();
  await expect(missingToggle.locator('[data-next-value]')).toHaveText('Us');
  await studio.getByRole('button',{name:'Complete Read a chapter',exact:true}).click();
  await expect(editor.locator('#intention')).toHaveValue('5');
  await editor.getByRole('button',{name:'Log action',exact:true}).click();
  const saved=await snapshot();
  expect(saved.log.find(x=>x.source==='home:missing').intention).toBe(5);
  expect(saved.responsibilities.find(x=>x.id==='missing').intention).toBeUndefined();
  expect(saved.log.find(x=>x.source==='home:home').intention).toBe(8);
  expect(saved.log.find(x=>x.source==='routine:morning').intention).toBe(0);
  expect(saved.responsibilities.find(x=>x.id==='home').intention).toBe(5);
  expect(saved.routines.find(x=>x.id==='morning').intention).toBe(2);
  await page.reload();
  expect((await snapshot()).log).toEqual(saved.log);
});
