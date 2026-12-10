const {test,expect}=require('@playwright/test');
const release=require('../release.json').version;
const widths=[{width:320,height:568},{width:360,height:780},{width:375,height:812},{width:390,height:844},{width:430,height:932},{width:844,height:390},{width:768,height:1024},{width:1280,height:800}];
const views=['Today','Care','Adventures','Insights','Me','Our home','Little rituals','Our world','History'];
async function go(page,view){if(await page.locator('#focusEditor').isVisible())await page.locator('[data-editor-close]').click();const sub={Me:['Actions','Foundation'],'Our home':['Actions','Our home'],'Little rituals':['Actions','Little rituals'],'Our world':['Balance','Our world'],History:['Balance','History']}[view],label=({Care:'Actions',Adventures:'Plans',Insights:'Balance'})[view]||view;await page.locator('#nav').getByRole('button',{name:sub?sub[0]:label,exact:true}).click();if(sub){if(sub[1]==='Little rituals'){await page.locator('.journal-ritual-shortcut [data-tab="Little rituals"]').click()}else if(sub[0]==='Actions'){const d=page.locator('.care-tools');await d.evaluate(el=>el.open=true);await d.locator('[data-tab="'+sub[1]+'"]').click()}else await page.locator('#view [data-tab="'+sub[1]+'"]').click()}}
function fixture(){const day=new Date().toISOString().slice(0,10);return {profile:{brand:'Balance',name:'Demo',partner:'Demo partner'},log:Array.from({length:27},(_,i)=>({id:'log'+i,name:i===0?'LongActivityName'.repeat(7):'Fictional moment '+i,cat:i%2?'Connection':'Foundation',day})),rituals:[{id:'r',name:'Fictional ritual',linked:'',interval:14}],plans:[{id:'p',name:'Fictional plan',day,time:'12:00'}],ideas:[{id:'i',link:'https://example.org/'+('long-link-'.repeat(30)),note:'Demo idea'}],sleep:[{day,join:'22:00',onset:'23:00',wake:'07:00',rise:'07:20'}],routines:[{id:'routine',name:'Morning routine',level:'recovery'}],responsibilities:[{id:'home',name:'Fictional responsibility',stage:2,repeat:7}],awards:[],reflections:[],mode:'auto',sunrise:'06:35',sunset:'16:45',buffer:30,foundationMode:'full',filter:{budget:'any',duration:'any',energy:'any',setting:'any'},sound:false}}
async function boot(page,theme,paired=false,preserveOnReload=false,path='/'){const data=fixture();await page.route(/https?:\/\/[^/]+\.supabase\.co\//,async r=>{if(!paired)return r.abort();let body;try{body=r.request().postDataJSON()}catch{return r.abort()}if(body.action==='devices')return r.fulfill({json:{devices:[{id:'current',name:'Fictional phone',current:true},{id:'other',name:'Fictional laptop',current:false},{id:'third',name:'Fictional tablet',current:false}],recovery_enabled:true}});if(body.action==='pull')return r.fulfill({json:{workspace:'fictional-workspace',device:'current',revision:1,snapshot:data}});if(body.action==='push')return r.fulfill({json:{conflict:false,revision:2}});return r.abort()});await page.route('**/release.json?*',r=>r.fulfill({json:{version:release}}));await page.route(/https:\/\/.*open-meteo\.com\//,r=>r.abort());await page.addInitScript(({data,theme,paired,preserveOnReload})=>{if(preserveOnReload&&localStorage.getItem('balance-local-v01'))return;localStorage.setItem('balance-local-v01',JSON.stringify(data));localStorage.setItem('balance-appearance-v1',theme);localStorage.setItem('balance-launch-intro-v1','off');if(paired){localStorage.setItem('balance-owner-session-v1',JSON.stringify({access_token:'fake',refresh_token:'fake',expires_at:9999999999}));localStorage.setItem('balance-owner-sync-v1',JSON.stringify({workspace:'fictional-workspace',device:'current',revision:1,baseline:''}))}},{data,theme,paired,preserveOnReload});await page.goto(path);if(path==='/')await expect(page.locator('#view')).toBeVisible();}
async function assertLayout(page,label){const issues=await page.evaluate(()=>{let problems=[];const w=document.documentElement.clientWidth;if(document.documentElement.scrollWidth>w+2)problems.push('document horizontally overflows '+document.documentElement.scrollWidth+' / '+w);for(const field of document.querySelectorAll('#view input:not([type=checkbox]),#view select,#view textarea')){if(!field.getClientRects().length)continue;const card=field.closest('.panel');if(!card)continue;const a=field.getBoundingClientRect(),b=card.getBoundingClientRect();if(a.right>b.right+2||a.left<b.left-2)problems.push('field exceeds card: '+field.name)}return problems});expect(issues,label).toEqual([])}
for(const viewport of widths)for(const theme of ['light','dark'])test('layout '+viewport.width+'x'+viewport.height+' '+theme,async({page})=>{await page.setViewportSize(viewport);const errors=[];page.on('pageerror',e=>errors.push(String(e)));await boot(page,theme);for(const view of views){await go(page,view);await assertLayout(page,view)}await page.locator('#settingsButton').click();await assertLayout(page,'Settings');for(const [button,dialog] of [['#appearanceButton','#appearanceDialog'],['#version','#changes'],['#brandEmblem','#brandDialog'],['#syncStatus','#cloudDialog']]){await page.locator(button).click();const d=page.locator(dialog);await expect(d).toBeVisible();const close=d.locator('.menu-close'),heading=d.locator('.menu-heading');await expect(close).toBeVisible();const [a,b,c]=await Promise.all([close.boundingBox(),heading.boundingBox(),d.boundingBox()]);expect(a.y+a.height).toBeLessThanOrEqual(b.y+b.height+2);expect(a.x+a.width).toBeLessThanOrEqual(c.x+c.width+2);await close.click();await expect(d).not.toBeVisible()}expect(errors).toEqual([])});
test('mobile drafts, date fields and planning',async({page})=>{await page.setViewportSize({width:390,height:844});await boot(page,'light');await page.locator('[data-editor=moment]').click();await page.locator('#customLog input[name=name]').fill('Unsubmitted fictional text');await go(page,'Me');await page.locator('#sleepForm input[name=onset]').fill('23:30');await page.locator('#sleepForm input[name=wake]').fill('07:00');await page.locator('#sleepForm button[type=submit],#sleepForm button.primary').click();await expect(page.locator('#sleepForm input[name=onset]')).toHaveValue('23:30');await page.locator('#nav').getByRole('button',{name:'Today',exact:true}).click();await page.locator('[data-editor=moment]').click();await expect(page.locator('#customLog input[name=name]')).toHaveValue('Unsubmitted fictional text');await page.locator('[data-editor-close]').click();await expect(page.locator('#draftNotice')).toBeVisible();await page.locator('#nav').getByRole('button',{name:'Plans',exact:true}).click();await page.locator('[data-editor=plan]').click();await page.locator('#planForm input[name=name]').fill('Fictional new plan');await page.locator('#planForm button.primary').click();await expect(page.locator('#view')).toContainText('Fictional new plan')});
test('paired sync menu compact controls and device list',async({page})=>{await page.setViewportSize({width:390,height:844});await boot(page,'dark',true);await page.locator('#syncStatus').click();await expect(page.locator('#cloudView')).toContainText('Fictional phone');await expect(page.locator('#cloudView')).toContainText('Saved owner key');await expect(page.locator('#cloudView [data-cloud=sync]')).toBeVisible();await expect(page.locator('#cloudView [data-cloud=revoke]')).toHaveCount(2);const b=await page.locator('#cloudDialog').boundingBox();expect(b.height).toBeLessThanOrEqual(844);await page.locator('#cloudDialog .menu-close').click();await expect(page.locator('#cloudDialog')).not.toBeVisible()});

test('island unlock, customization and image export',async({page})=>{await page.setViewportSize({width:390,height:844});await boot(page,'light');await page.locator('[data-editor=moment]').click();await page.locator('#customLog [name=name]').fill('Little adventure');await page.locator('#customLog button.primary').click();await go(page,'Our world');await expect(page.locator('[data-island-scene="shore"]')).toBeEnabled();await page.locator('[data-island-scene="shore"]').click();await expect(page.locator('#islandArt')).toHaveAttribute('aria-label',/shore/);await page.getByText('Customize your little world',{exact:true}).click();await page.locator('#islandPrefs select[name=avatarA]').selectOption('jade');await page.locator('#islandPrefs input[name=companion]').uncheck();await page.locator('#islandPrefs button').click();await expect(page.locator('#islandArt .pixel-idle')).toHaveCount(1);await assertLayout(page,'Island customization');await page.evaluate(()=>Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>false}));const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#exportIsland').click()]);expect(download.suggestedFilename()).toBe('balance-island.png')});
test('validated backup restoration and invalid backup protection',async({page})=>{await page.setViewportSize({width:375,height:812});await boot(page,'dark');await page.locator('#settingsButton').click();const data=fixture();data.profile.name='Recovered fictional user';page.on('dialog',d=>d.accept());await page.locator('#backupFile').setInputFiles({name:'valid.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});await expect.poll(()=>page.evaluate(()=>state.profile?.name)).toBe('Recovered fictional user');await page.locator('#settingsButton').click();const before=await page.evaluate(()=>localStorage.getItem('balance-local-v01'));await page.locator('#backupFile').setInputFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({...data,log:[{id:'bad'}]}))});await expect(page.locator('#toast')).toContainText('Backup rejected');expect(await page.evaluate(()=>localStorage.getItem('balance-local-v01'))).toBe(before)});
test('unreadable local records are preserved until explicit recovery',async({page})=>{await page.setViewportSize({width:320,height:568});await page.route('**/release.json?*',r=>r.fulfill({json:{version:release}}));await page.addInitScript(()=>{localStorage.setItem('balance-local-v01','{invalid');localStorage.setItem('balance-launch-intro-v1','off')});await page.goto('/');await expect(page.locator('#view')).toContainText('Local recovery needed');expect(await page.evaluate(()=>localStorage.getItem('balance-local-v01'))).toBe('{invalid');page.on('dialog',d=>d.accept());await page.locator('#backupFile').setInputFiles({name:'valid.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(fixture()))});await expect(page.locator('[data-editor=moment]')).toBeVisible();expect(await page.evaluate(()=>state.profile.name)).toBe('Demo');await assertLayout(page,'Recovered Today')});
test('mobile activity minutes, routine and insight period',async({page})=>{await page.setViewportSize({width:360,height:780});await boot(page,'light');await page.locator('[data-editor=moment]').click();await page.locator('#customLog input[name=name]').fill('Fictional reading');await page.locator('#customLog input[name=duration]').fill('20');await page.locator('#customLog button.primary').click();await go(page,'Me');await page.locator('[data-daily=done][data-id=routine]').click();await expect(page.locator('[data-daily=done][data-id=routine]')).toBeDisabled();await page.locator('#nav').getByRole('button',{name:'Balance',exact:true}).click();await page.locator('[data-choice=insight-view]').fill('1');await page.locator('[data-choice=insight-period]').fill('0');await expect(page.locator('[data-choice=insight-period]')).toHaveValue('0');await assertLayout(page,'Insights');const log=await page.evaluate(()=>JSON.parse(localStorage.getItem('balance-local-v01')).log);expect(log.filter(x=>x.source==='routine:routine')).toHaveLength(1);expect(log.find(x=>x.name==='Fictional reading').duration).toBe(20)});

test('iPhone touch emulation and rotate with menu open',async({browser})=>{const {devices}=require('@playwright/test');const context=await browser.newContext({...devices['iPhone 13'],baseURL:'http://127.0.0.1:8080',serviceWorkers:'block',reducedMotion:'reduce'});try{const page=await context.newPage();await boot(page,'light');await page.locator('#appearanceButton').tap();await expect(page.locator('#appearanceDialog')).toBeVisible();await page.setViewportSize({width:844,height:390});await expect(page.locator('#appearanceDialog .menu-close')).toBeVisible();await page.locator('#appearanceDialog .menu-close').tap();await page.setViewportSize({width:390,height:844});await go(page,'Me');await page.locator('#sleepForm input[name=onset]').fill('23:45');await assertLayout(page,'iPhone touch emulation')}finally{await context.close()}});
test('offline shell reload and local event persistence',async({browser,browserName})=>{test.skip(browserName==='webkit','WebKit offline support differs by platform; Chromium integration plus native iPhone acceptance gate.');const context=await browser.newContext({baseURL:'http://127.0.0.1:8080',viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'allow',reducedMotion:'reduce'});try{const page=await context.newPage();await page.addInitScript(data=>{if(!localStorage.getItem('balance-local-v01'))localStorage.setItem('balance-local-v01',JSON.stringify(data));localStorage.setItem('balance-launch-intro-v1','off')},fixture());await page.goto('/');await page.waitForFunction(()=>!!navigator.serviceWorker.controller,{},{timeout:15000});await context.setOffline(true);await page.locator('[data-editor=moment]').tap();await page.locator('#customLog [name=name]').fill('Flowers');await page.locator('#customLog button.primary').tap();const count=await page.evaluate(()=>JSON.parse(localStorage.getItem('balance-local-v01')).log.length);await page.reload({waitUntil:'domcontentloaded'});await expect(page.locator('[data-editor=moment]')).toBeVisible();expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('balance-local-v01')).log.length)).toBe(count);expect(await page.evaluate(async()=>{const keys=await caches.keys();const current='balance-shell-v'+document.querySelector('meta[name=balance-release]').content;return keys.some(key=>key===current||key.startsWith(current+'-'))})).toBe(true);await context.setOffline(false)}finally{await context.close()}});

test('city forecast setup, cozy suggestions and exact plan selection',async({page})=>{await page.setViewportSize({width:390,height:844});await boot(page,'light');const day=new Date().toISOString().slice(0,10);await page.route('https://geocoding-api.open-meteo.com/v1/search?*',r=>r.fulfill({json:{results:[{name:'Example City',latitude:40.12,longitude:-75.12,timezone:'UTC',country:'Example'}]}}));await page.route('https://api.open-meteo.com/v1/forecast?*',r=>r.fulfill({json:{daily:{time:[day],sunrise:[day+'T06:30'],sunset:[day+'T17:00']},current:{weather_code:61,temperature_2m:60}}}));await page.locator('#settingsButton').click();await page.locator('#citySearch').fill('Example City');await page.locator('#weatherSearch button').click();await page.locator('[data-weather-city="0"]').click();await expect(page.locator('#weatherPrefs')).toContainText('Forecast updated');await page.locator('#nav').getByRole('button',{name:'Today',exact:true}).click();await expect(page.locator('.solar')).toContainText('The Jasmine Dragon');await page.locator('#nav').getByRole('button',{name:'Plans',exact:true}).click();await page.locator('[data-choice=plan-surface]').fill('1');await page.locator('.adventure-preferences summary').click();await page.locator('#adventureFilters [data-segment-field=weather][data-value=cozy]').click();await page.locator('#adventureFilters button.primary').click();expect(await page.evaluate(()=>filteredIdeas().every(x=>x[4]!=='outside'))).toBe(true);const title=await page.locator('[data-idea=use]').evaluate(b=>b.closest('.suggestion-stage').querySelector('h3').textContent);await page.locator('[data-idea=use]').click();await expect(page.locator('#planForm input[name=name]')).toHaveValue(title);await assertLayout(page,'Weather-aware adventures')});
test('explicit paired recovery of a validated cloud copy',async({page})=>{await page.setViewportSize({width:375,height:812});const data=fixture();data.profile.name='Recovered cloud fixture';await page.route('**/release.json?*',r=>r.fulfill({json:{version:release}}));await page.route(/https?:\/\/[^/]+\.supabase\.co\//,r=>{let body;try{body=r.request().postDataJSON()}catch{return r.abort()}if(body.action==='pull')return r.fulfill({json:{workspace:'fictional-workspace',device:'current',revision:4,snapshot:data}});return r.abort()});await page.addInitScript(()=>{localStorage.setItem('balance-local-v01','{invalid');localStorage.setItem('balance-launch-intro-v1','off');localStorage.setItem('balance-owner-session-v1',JSON.stringify({access_token:'fake',refresh_token:'fake',expires_at:9999999999}));localStorage.setItem('balance-owner-sync-v1',JSON.stringify({workspace:'fictional-workspace',device:'current',revision:1,baseline:''}))});await page.goto('/');await expect(page.locator('#view')).toContainText('Local recovery needed');expect(await page.evaluate(()=>localStorage.getItem('balance-local-v01'))).toBe('{invalid');page.on('dialog',d=>d.accept());await page.locator('#recoveryCloud').click();await expect.poll(()=>page.evaluate(()=>state.profile?.name)).toBe('Recovered cloud fixture');expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('balance-owner-sync-v1')).revision)).toBe(4)});

test('320px calendar navigation, plan date and history day filter',async({page})=>{await page.setViewportSize({width:320,height:568});await boot(page,'dark');await page.locator('#nav').getByRole('button',{name:'Plans',exact:true}).click();await page.locator('[data-choice=plan-surface]').fill('0');await assertLayout(page,'Calendar open');await page.locator('[data-cal-move="1"]').click();const selected=await page.locator('.calendar-day[aria-pressed=true]').getAttribute('data-cal-day');await page.locator('[data-cal-plan]').click();await expect(page.locator('#planForm input[name=day]')).toHaveValue(selected);await page.locator('#planForm input[name=name]').fill('Calendar fixture plan');await page.locator('#planForm button.primary').click();await expect(page.locator('#view')).toContainText('Calendar fixture plan');await go(page,'History');await page.locator('.calendar-panel summary').click();await page.locator('[data-cal-today=history]').click();await page.locator('[data-cal-history]').click();await expect(page.locator('#clearHistoryDay')).toBeVisible();await assertLayout(page,'History calendar');await page.locator('#clearHistoryDay').click();await expect(page.locator('#clearHistoryDay')).toHaveCount(0)});
test('inbox stages, link safety, plan duration and completion',async({page})=>{await page.setViewportSize({width:375,height:812});await boot(page,'light');await page.locator('#nav').getByRole('button',{name:'Plans',exact:true}).click();await page.locator('[data-choice=plan-surface]').fill('2');await page.locator('[data-editor=idea]').click();await page.locator('#ideaForm input[name=link]').fill('https://example.org/outing');await page.locator('#ideaForm textarea[name=note]').fill('Fictional outing');await page.locator('#ideaForm button.primary').click();let card=page.locator('.idea-card').filter({hasText:'Fictional outing'});await expect(card).toContainText('Saved ideas');await expect(card.locator('a')).toHaveAttribute('href','https://example.org/outing');await card.locator('[data-planidea]').click();await page.locator('#planForm input[name=time]').fill('12:30');await page.locator('#planForm input[name=duration]').fill('45');await page.locator('#planForm button.primary').click();await expect(card).toContainText('Planned');await card.locator('[data-planidea]').click();await expect(page.locator('#planForm input[name=duration]')).toHaveValue('45');await page.locator('#planForm button.primary').click();const plans=await page.evaluate(()=>JSON.parse(localStorage.getItem('balance-local-v01')).plans.filter(p=>p.name==='Fictional outing'));expect(plans).toHaveLength(1);expect(plans[0].duration).toBe(45);const ics=await page.evaluate(p=>icsContent(p),plans[0]);expect(ics).toContain('DURATION:PT45M');expect(await page.evaluate(()=>safeIdeaLink('javascript:alert(1)'))).toBe('');await page.locator('[data-choice=plan-surface]').fill('1');await page.locator('.plan-item').filter({hasText:'Fictional outing'}).locator('[data-doneplan]').click();await page.locator('#completePlan button.primary').click();await page.locator('[data-choice=plan-surface]').fill('2');await expect(page.locator('summary').filter({hasText:'Remembered ideas'})).toBeVisible();const data=await page.evaluate(()=>JSON.parse(localStorage.getItem('balance-local-v01')));expect(data.ideas.find(x=>x.note==='Fictional outing').stage).toBe('completed');expect(data.log.find(x=>x.name==='Fictional outing').duration).toBeUndefined();await assertLayout(page,'Inbox complete')});
test('calendar export escapes and folds UTF-8 without inventing actual time',async({page})=>{await boot(page,'light');const check=await page.evaluate(()=>{const s=icsContent({id:'fixture',name:'A, B; C\\D\r\n'+('🌸'.repeat(50)),day:'2026-11-26',time:'12:00',duration:60});return {max:Math.max(...s.split('\r\n').map(l=>new TextEncoder().encode(l).length)),duration:s.includes('DURATION:PT60M'),escaped:s.includes('A\\, B\\; C\\\\D\\n'),allDay:icsContent({id:'all-day',name:'Day',day:'2026-11-26',time:'',duration:60})}});expect(check.max).toBeLessThanOrEqual(75);expect(check.duration).toBe(true);expect(check.escaped).toBe(true);expect(check.allDay).toContain('DTSTART;VALUE=DATE:20261126');expect(check.allDay).not.toContain('DURATION:')});

test('phone Today exposes quick logging and keeps the calendar clear of bottom tabs',async({page})=>{await page.setViewportSize({width:390,height:844});await boot(page,'light');expect(await page.locator('[data-editor=moment]').evaluate(e=>e.getBoundingClientRect().top)).toBeLessThan(844);await page.setViewportSize({width:320,height:568});await page.locator('#nav').getByRole('button',{name:'Plans',exact:true}).click();await page.locator('[data-choice=plan-surface]').fill('0');await page.locator('.calendar-panel').evaluate(el=>el.scrollIntoView({block:'start',behavior:'instant'}));const bounds=await page.evaluate(()=>({nav:document.querySelector('#nav').getBoundingClientRect().top,heading:document.querySelector('.calendar-panel').getBoundingClientRect().top}));expect(bounds.heading+44).toBeLessThan(bounds.nav);await assertLayout(page,'Bottom navigation clearance')});

test('ordered section colors and coordinated daylight glow',async({page})=>{await page.setViewportSize({width:390,height:844});await page.clock.setFixedTime(new Date(2026,10,26,12,0));await boot(page,'light');await page.emulateMedia({reducedMotion:'no-preference'});const colors=['#E5BD7D','#A9C68E','#81B8D7','#CB9DCB'];expect(await page.locator('#nav button').evaluateAll(bs=>bs.map(b=>b.style.getPropertyValue('--tab')))).toEqual(colors);expect(await page.locator('#nav button .outline-icon').count()).toBe(4);for(let i=0;i<colors.length;i++){await page.locator('#nav button').nth(i).click();expect(await page.evaluate(()=>document.documentElement.style.getPropertyValue('--section-hue'))).toBe(colors[i]);await assertLayout(page,'Spectrum '+i)}await page.locator('#nav button').first().click();for(const selector of ['.solar-countdown','.sunarc .sun-halo']){await expect(page.locator(selector)).toBeVisible();expect(await page.locator(selector).evaluate(e=>getComputedStyle(e).animationDuration)).toBe('5s')}await page.emulateMedia({reducedMotion:'reduce'});expect(await page.locator('.solar-countdown').evaluate(e=>getComputedStyle(e).animationName)).toBe('none')});

test('atmosphere changes every section while stable tab identity and fixed theme survive',async({page})=>{await page.setViewportSize({width:390,height:844});await boot(page,'light');await page.locator('#nav').getByRole('button',{name:'Plans',exact:true}).click();const read=()=>page.evaluate(()=>({theme:document.documentElement.dataset.theme,hue:document.documentElement.style.getPropertyValue('--section-hue'),scene:document.documentElement.dataset.atmosphere,background:getComputedStyle(document.body).backgroundImage,header:getComputedStyle(document.querySelector('.main-header')).backgroundImage,chrome:document.querySelector('meta[name=theme-color]').content,edge:getComputedStyle(document.documentElement).getPropertyValue('--chrome').trim()}));const snapshots=[];for(const mode of ['morning','afternoon','rain','night']){await page.evaluate(m=>{state.mode=m;applyAppearance()},mode);const v=await read();expect(v.hue).toBe('#81B8D7');expect(v.theme).toBe('light');expect(v.chrome).toBe(v.edge);snapshots.push(v)}expect(new Set(snapshots.map(x=>x.background)).size).toBe(4);expect(new Set(snapshots.map(x=>x.header)).size).toBe(4);expect(new Set(snapshots.map(x=>x.chrome)).size).toBe(4);await go(page,'Me');const v=await read();expect(v.hue).toBe('#A9C68E');expect(v.scene).toBe('night');expect(v.background).not.toBe(snapshots.at(-1).background);await assertLayout(page,'Contextual section atmosphere')});

test('visual rituals, interval presets and actual log-linked progress',async({page})=>{await page.setViewportSize({width:320,height:568});await boot(page,'light');await go(page,'Little rituals');const card=page.locator('.ritual-card').first();await card.locator('summary').click();await expect(card.locator('.ritual-ring')).toBeVisible();await expect(card.locator('input[type=range]')).toBeVisible();await card.locator('[data-range-preset][data-value="30"]').click();await expect(card.locator('output')).toHaveText('30 days');await card.locator('button.primary').click();await expect(card).toContainText('Every 30 days');await card.locator('[data-ritual]').click();await expect(card).toContainText('Remembered today');await assertLayout(page,'Ritual timer')});
test('calendar first, optional ideas sliders and segment preferences persist',async({page})=>{await page.setViewportSize({width:390,height:844});await boot(page,'dark');await page.locator('#nav').getByRole('button',{name:'Plans',exact:true}).click();await page.locator('[data-choice=plan-surface]').fill('1');await expect(page.locator('.suggestion-stage h3')).toBeVisible();await expect(page.locator('#adventureFilters')).not.toBeVisible();await page.locator('.adventure-preferences summary').click();const budget=page.locator('#adventureFilters input[name=budget]');await budget.fill('10');await expect(page.locator('[data-range-output=budget]')).toHaveText('$10 max');await page.locator('[data-segment-field=energy][data-value=low]').click();await page.locator('#nav').getByRole('button',{name:'Today',exact:true}).click();await page.locator('#nav').getByRole('button',{name:'Plans',exact:true}).click();await expect(budget).toHaveValue('10');await expect(page.locator('[data-segment-field=energy][data-value=low]')).toHaveAttribute('aria-pressed','true');await page.locator('#adventureFilters button.primary').click();expect(await page.evaluate(()=>filteredIdeas().every(x=>x[1]<=10&&x[3]==='low'))).toBe(true);await assertLayout(page,'Adventure filters')});
test('selected saved actions log once and gaming preferences retain weekdays',async({page})=>{await page.setViewportSize({width:375,height:812});await boot(page,'light');await go(page,'Care');await page.locator('[data-choice=action-status]').fill('2');await page.locator('[data-intent=routine][data-id=routine]').click();expect(await page.evaluate(()=>state.log.filter(x=>x.source==='routine:routine'&&x.day===date()).length)).toBe(1);await go(page,'Me');await page.locator('#gamingForm input[name=allowance]').fill('3');await page.locator('#gamingForm input[name=nights][value="1"]').check();await page.locator('#gamingForm input[name=nights][value="5"]').check();await page.locator('#gamingForm input[name=bedtime]').fill('00:30');await page.locator('#gamingForm input[name=wake]').fill('07:00');await expect(page.locator('#gamingPreview')).toContainText('12:00 AM');await expect(page.locator('#gamingCount')).toHaveText('2 / 3');await page.locator('#gamingForm button.primary').click();expect(await page.evaluate(()=>state.gaming.nights)).toEqual([1,5]);await assertLayout(page,'Gaming nights')});
test('weekly chart uses distinct days and sleep timeline preserves missing data',async({page})=>{await page.setViewportSize({width:320,height:568});await boot(page,'light');await page.locator('#nav').getByRole('button',{name:'Balance',exact:true}).click();await page.locator('[data-choice=insight-view]').fill('2');await expect(page.locator('.weekly-row')).toHaveCount(6);await expect(page.locator('.week-segments span')).toHaveCount(42);await page.locator('[data-choice=insight-view]').fill('1');await expect(page.locator('.sleep-timeline')).toBeVisible();await assertLayout(page,'Weekly balance');await go(page,'Our world');await expect(page.locator('.collectible-medal').first()).toBeAttached();await assertLayout(page,'Collectibles')});

test('Her World everyday notes, category counts and safe editing',async({page})=>{await page.setViewportSize({width:320,height:568});await boot(page,'light');await go(page,'Our home');await expect(page.locator('.partner-tile')).toHaveCount(6);await page.locator('[data-partner-category=gifts]').click();await page.locator('.partner-category summary').filter({hasText:'Add a detail'}).click();await page.locator('#partnerAdd-gifts input[name=title]').fill('Fictional favorite book');await page.locator('#partnerAdd-gifts textarea[name=note]').fill('Ordinary example only');await page.locator('#partnerAdd-gifts button.primary').click();await expect(page.locator('[data-partner-category=gifts]')).toContainText('1 saved');await expect(page.locator('.partner-note')).toContainText('Fictional favorite book');await page.locator('.partner-note summary').click();await page.locator('.partner-note input[name=title]').fill('Fictional edited book');await page.locator('.partner-note form button').click();await expect(page.locator('.partner-note')).toContainText('Fictional edited book');await page.locator('[data-partner-category=joys]').click();await expect(page.locator('.partner-note')).toHaveCount(0);await page.locator('[data-partner-category=gifts]').click();await expect(page.locator('.partner-note')).toHaveCount(1);expect(await page.evaluate(()=>validSnapshot(state))).toBe(true);await assertLayout(page,'Her world')});
test('older synchronized snapshot baseline migrates without a false local edit',async({page})=>{await boot(page,'light');const result=await page.evaluate(async()=>{const current=cleanSnapshot({...fresh(),profile:{name:'Fictional',brand:'Balance',partner:''}}),old={...current};delete old.intentions;delete old.gaming;delete old.partnerNotes;delete old.exceptionDays;delete old.workDays;delete old.workShifts;const baseline=await fingerprint(old),hash=await fingerprint(current);return {compatible:await matchesSyncBaseline(current,hash,baseline),changed:await matchesSyncBaseline({...current,gaming:{...current.gaming,allowance:4}},await fingerprint({...current,gaming:{...current.gaming,allowance:4}}),baseline)}});expect(result.compatible).toBe(true);expect(result.changed).toBe(false)});

test('five island scenes and permanent discoveries render on a narrow phone',async({page})=>{await page.setViewportSize({width:320,height:568});await boot(page,'light');await go(page,'Our world');await expect(page.locator('[data-island-scene]')).toHaveCount(5);await expect(page.locator('[data-island-scene=tea]')).toBeDisabled();await page.evaluate(()=>commit(()=>{for(const id of ['jasmine','ship-log','waltz','factory'])if(!hasAward(id))state.awards.push({id,day:date()})}));await page.locator('[data-island-scene=tea]').click();await expect(page.locator('#islandArt')).toHaveAttribute('aria-label',/tea/);await expect(page.locator('#islandArt .pixel-glow').first()).toBeAttached();await page.locator('[data-island-scene=lookout]').click();await expect(page.locator('#islandArt')).toHaveAttribute('aria-label',/lookout/);await page.locator('.island-decor summary').click();await expect(page.locator('.decor-item')).toHaveCount(9);expect(await page.locator('.decor-item.earned').count()).toBeGreaterThanOrEqual(4);await assertLayout(page,'Expanded island');await page.locator('#islandPrefs').evaluate(f=>{f.closest('details').open=true});await page.locator('#islandPrefs input[name=motion]').uncheck();await page.locator('#islandPrefs button').click();await expect(page.locator('#islandArt')).not.toHaveClass(/island-motion/)});
test('wind-down reminder handles midnight without counting the following evening',async({page})=>{await page.setViewportSize({width:375,height:812});await page.clock.setFixedTime(new Date(2026,10,27,0,10));await boot(page,'dark');const result=await page.evaluate(()=>{const g={...gamingPrefs(),nights:[3],bedtime:'00:30',lead:45};return {before:!!windDownWindow(new Date(2026,10,26,23,44),g),during:!!windDownWindow(new Date(2026,10,26,23,50),g),afterMidnight:!!windDownWindow(new Date(2026,10,27,0,10),g),ended:!!windDownWindow(new Date(2026,10,27,0,30),g),wrongDay:!!windDownWindow(new Date(2026,10,28,0,10),g)}});expect(result).toEqual({before:false,during:true,afterMidnight:true,ended:false,wrongDay:false});await page.evaluate(()=>commit(()=>state.gaming={...gamingPrefs(),nights:[3],bedtime:'00:30',lead:45}));await expect(page.locator('.winddown-card')).toContainText('20 minutes away');await page.locator('[data-winddown=log]').click();await expect(page.locator('.winddown-card')).toHaveCount(0);expect(await page.evaluate(()=>state.log.filter(x=>x.name==='Evening wind-down').length)).toBe(1);await go(page,'Me');await expect(page.locator('.winddown-card')).toHaveCount(0);await assertLayout(page,'Wind-down')});
test('device audio preferences and explicit rain toggle',async({page})=>{await page.setViewportSize({width:390,height:844});await boot(page,'light');await page.locator('#settingsButton').click();await page.locator('#audioPrefs input[name=volume]').fill('65');await expect(page.locator('#audioPrefs output')).toHaveText('65%');await page.locator('#audioPrefs button.primary').click();expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('balance-audio-device-v1')).volume)).toBe(65);await page.locator('.settings-sound-previews summary').click();await page.locator('[data-sound-preview=milestone]').click();await go(page,'Our world');await expect(page.locator('#ambientToggle')).toHaveAttribute('aria-pressed','false');await page.locator('#ambientToggle').click();await expect(page.locator('#ambientToggle')).toHaveAttribute('aria-pressed','true');await page.locator('#nav').getByRole('button',{name:'Today',exact:true}).click();expect(await page.evaluate(()=>ambience===null)).toBe(true);await assertLayout(page,'Sound controls')});

test('Our Home one-tap completion, undo and automatic recurring return',async({page})=>{await page.setViewportSize({width:320,height:568});await boot(page,'light');await go(page,'Our home');await expect(page.locator('.simple-home')).not.toContainText('Anticipate');await expect(page.locator('.simple-home')).toContainText('Ready to handle');await page.locator('[data-daily=handle][data-id=home]').click();expect(await page.evaluate(()=>state.log.filter(x=>x.source==='home:home').length)).toBe(1);await expect(page.locator('.home-later summary').first()).toContainText('Coming up');await page.locator('.simple-home #undo').click();await expect(page.locator('[data-daily=handle][data-id=home]')).toBeVisible();expect(await page.evaluate(()=>state.log.filter(x=>x.source==='home:home').length)).toBe(0);await page.locator('[data-daily=handle][data-id=home]').click();await page.evaluate(()=>commit(()=>state.responsibilities.find(x=>x.id==='home').next=date()));await expect(page.locator('[data-daily=handle][data-id=home]')).toBeVisible();await assertLayout(page,'Simple household checklist')});
test('optional household planning date and shared Today completion',async({page})=>{await page.clock.setFixedTime(new Date(2026,10,28,12,0));await page.setViewportSize({width:390,height:844});await boot(page,'dark');await go(page,'Our home');await page.locator('.home-add > summary').click();await page.locator('#homeForm input[name=name]').fill('Fictional repair');await page.locator('#homeForm input[name=planned]').fill(await page.evaluate(()=>nextDate(2)));await page.locator('#homeForm button.primary').click();await expect(page.locator('.home-later')).toContainText('Fictional repair');await page.evaluate(()=>commit(()=>state.intentions={home:['home'],connection:[]}));await page.locator('#nav').getByRole('button',{name:'Today',exact:true}).click();await page.locator('[data-intent=home][data-id=home]').click();await expect(page.locator('[data-intent=home][data-id=home]')).toHaveCount(0);expect(await page.evaluate(()=>state.log.filter(x=>x.source==='home:home').length)).toBe(1);await assertLayout(page,'Today household completion')});

test('dated household tasks appear in calendar and completion moves recurring marker',async({page})=>{await page.setViewportSize({width:320,height:568});await boot(page,'light');await go(page,'Our home');await page.locator('.home-add > summary').click();await page.locator('#homeForm input[name=name]').fill('Fictional supplies');await page.locator('#homeForm input[name=repeat]').fill('7');const day=await page.evaluate(()=>nextDate(2));await page.locator('#homeForm input[name=planned]').fill(day);await page.locator('#homeForm button.primary').click();const id=await page.evaluate(()=>state.responsibilities.find(x=>x.name==='Fictional supplies').id);await page.locator('.home-later summary').first().click();await page.locator('[data-home-calendar="'+id+'"]').click();await expect(page.locator('.calendar-day[data-cal-day="'+day+'"] .home-dot')).toBeVisible();await expect(page.locator('[data-calendar-home="'+id+'"]')).toContainText('Fictional supplies');await assertLayout(page,'Home calendar');await page.locator('[data-calendar-home="'+id+'"]').click();await expect(page.locator('#focusEditor input[name=name]')).toHaveValue('Fictional supplies');await go(page,'Care');await page.locator('[data-choice=action-status]').fill('2');await page.locator('.unified-action').filter({hasText:'Fictional supplies'}).locator('.saved-action-check').click();expect(await page.evaluate(id=>({entries:state.log.filter(x=>x.source==='home:'+id).length,plans:state.plans.filter(x=>x.name==='Fictional supplies').length,date:homeCalendarDate(state.responsibilities.find(x=>x.id===id))}),id)).toEqual({entries:1,plans:0,date:await page.evaluate(()=>nextDate(7))});await assertLayout(page,'Home recurring calendar')});

test('exception range pauses normal expectations and preserves actual history',async({page})=>{await page.setViewportSize({width:320,height:568});await boot(page,'light');const before=await page.evaluate(()=>({mode:state.foundationMode,log:state.log.length}));await page.locator('[data-editor=day]').click();await page.locator('.exception-panel summary').click();await page.locator('#exceptionForm input[name=end]').fill(await page.evaluate(()=>nextDate(2)));await page.locator('#exceptionForm button.primary').click();await expect(page.locator('.intentions-panel')).toContainText('paused');expect(await page.evaluate(()=>state.exceptionDays.length)).toBe(3);expect(await page.evaluate(()=>({mode:state.foundationMode,log:state.log.length}))).toEqual(before);if(await page.locator('#focusEditor').isVisible())await page.locator('[data-editor-close]').click();await page.locator('#nav').getByRole('button',{name:'Balance',exact:true}).click();if(await page.locator('.weekly-balance').count()===0)await page.locator('[data-choice=insight-view]').fill('2');await expect(page.locator('.week-segments .exempt-segment')).toHaveCount(6);if(await page.locator('#focusEditor').isVisible())await page.locator('[data-editor-close]').click();await page.locator('#nav').getByRole('button',{name:'Plans',exact:true}).click();await page.locator('[data-choice=plan-surface]').fill('0');await page.locator('[data-cal-today=adventures]').click();await expect(page.locator('.calendar-day.today')).toHaveClass(/calendar-exempt/);await page.locator('[data-exception-calendar]').click();await expect(page.locator('.calendar-day.today')).not.toHaveClass(/calendar-exempt/);if(await page.locator('#focusEditor').isVisible())await page.locator('[data-editor-close]').click();await page.locator('#nav').getByRole('button',{name:'Today',exact:true}).click();await expect(page.locator('.intentions-panel')).not.toContainText('Paused for this exception day');expect(await page.evaluate(()=>state.exceptionDays.length)).toBe(2);await assertLayout(page,'Exception days')});

test('irregular work dates lighten daily expectations and show separate context',async({page})=>{await page.setViewportSize({width:390,height:844});await boot(page,'light');await page.evaluate(()=>commit(()=>{state.routines.push({id:'full-only',name:'Fictional full routine',level:'full'});state.intentions={home:['home'],connection:[0]}}));await page.locator('[data-editor=day]').click();await page.locator('.work-panel [role=switch]').click();await expect(page.locator('.work-panel')).toContainText('Workday');expect(await page.evaluate(()=>({mode:state.foundationMode,effective:effectiveRoutineMode(),context:dayContext(),count:intentionGroups()[1].rows.length,full:availableRoutine(state.routines.find(x=>x.id==='full-only'))}))).toEqual({mode:'full',effective:'reduced',context:'work',count:0,full:false});if(await page.locator('#focusEditor').isVisible())await page.locator('[data-editor-close]').click();await page.locator('#nav').getByRole('button',{name:'Plans',exact:true}).click();await page.locator('[data-choice=plan-surface]').fill('0');await page.locator('[data-cal-today=adventures]').click();await expect(page.locator('.calendar-day.today .work-dot')).toBeVisible();await page.locator('[data-exception-calendar]').click();await expect(page.locator('.calendar-day.today')).toHaveClass(/calendar-exempt/);expect(await page.evaluate(()=>({context:dayContext(),work:workday()}))).toEqual({context:'exception',work:true});if(await page.locator('#focusEditor').isVisible())await page.locator('[data-editor-close]').click();await page.locator('#nav').getByRole('button',{name:'Balance',exact:true}).click();await page.locator('[data-choice=insight-view]').fill('2');await page.locator('.quiet-report > summary').click();await expect(page.locator('.context-summary')).toContainText('Exception days');if(await page.locator('.weekly-balance').count()===0)await page.locator('[data-choice=insight-view]').fill('2');await expect(page.locator('.week-segments .exempt-segment')).toHaveCount(6);await assertLayout(page,'Workday insights');if(await page.locator('#focusEditor').isVisible())await page.locator('[data-editor-close]').click();await page.locator('#nav').getByRole('button',{name:'Today',exact:true}).click();await page.locator('[data-editor=day]').click();await page.locator('.exception-panel [role=switch]').click();await expect(page.locator('.intentions-panel')).toContainText('Workday');await expect(page.locator('.work-panel')).toContainText('Workday');await assertLayout(page,'Workday Today')});
test('migration accepts prior release defaults but not real schedule edits',async({page})=>{await boot(page,'light');const result=await page.evaluate(async()=>{const cur=cleanSnapshot({...fresh(),profile:{name:'Fictional',brand:'Balance',partner:''}}),old={...cur};delete old.workDays;delete old.workShifts;delete old.exceptionDays;const baseline=await fingerprint(old),hash=await fingerprint(cur),changed={...cur,workDays:[date()]};return {ok:await matchesSyncBaseline(cur,hash,baseline),changed:await matchesSyncBaseline(changed,await fingerprint(changed),baseline)}});expect(result).toEqual({ok:true,changed:false})});

test('timed workday presets, shift phases, partner countdown and calendar edit',async({page})=>{await page.setViewportSize({width:320,height:568});await page.clock.setFixedTime(new Date(2026,10,28,13,30));await boot(page,'light');await page.evaluate(()=>commit(()=>state.profile.partner='Fictional partner'));await page.locator('[data-editor=day]').click();await page.locator('.work-panel [role=switch]').click();await expect(page.locator('.shift-hero')).toContainText('Set shift hours');await page.locator('[data-editor-close]').click();await page.locator('.shift-hero [data-work-edit]').click();await page.locator('#workForm [data-shift-preset=early]').click();await expect(page.locator('#workForm input[name=start]')).toHaveValue('07:00');await expect(page.locator('#workForm input[name=end]')).toHaveValue('19:30');await page.locator('#workForm button.primary').click();await expect(page.locator('.shift-hero .solar-countdown')).toHaveText('6h 00m');await expect(page.locator('.shift-hero')).toContainText('Fictional partner');await expect(page.locator('.shift-hero [role=progressbar]')).toHaveAttribute('aria-valuenow','390');await expect(page.locator('.today-lower')).not.toContainText('Things to look forward to');await expect(page.locator('#customLog')).toHaveCount(0);expect(await page.evaluate(()=>({before:shiftContext(new Date(2026,10,28,6,0)).phase,during:shiftContext(new Date(2026,10,28,7,0)).phase,after:shiftContext(new Date(2026,10,28,19,30)).phase,next:shiftContext(new Date(2026,10,29,13,0)),valid:validSnapshot(state)}))).toEqual({before:'before',during:'during',after:'after',next:null,valid:true});await assertLayout(page,'Timed shift Today');if(await page.locator('#focusEditor').isVisible())await page.locator('[data-editor-close]').click();await page.locator('#nav').getByRole('button',{name:'Plans',exact:true}).click();await page.locator('[data-choice=plan-surface]').fill('0');await page.locator('[data-cal-today=adventures]').click();await expect(page.locator('.calendar-shift-hours')).toHaveText('7:00 AM – 7:30 PM');await page.locator('.calendar-summary [data-work-edit]').click();await expect(page.locator('#workForm input[name=start]')).toHaveValue('07:00');await page.locator('#workForm [data-shift-preset=late]').click();await page.locator('#workForm button.primary').click();if(await page.locator('#focusEditor').isVisible())await page.locator('[data-editor-close]').click();await page.locator('#nav').getByRole('button',{name:'Today',exact:true}).click();await expect(page.locator('.shift-hero .solar-countdown')).toHaveText('8h 00m');await page.clock.setFixedTime(new Date(2026,10,28,21,30));await page.evaluate(()=>window.dispatchEvent(new Event('focus')));await expect(page.locator('.shift-hero')).toContainText('Home awaits');await page.locator('[data-editor=day]').click();await page.locator('.work-panel [role=switch]').click();expect(await page.evaluate(()=>Object.keys(state.workShifts).length)).toBe(0);await expect(page.locator('.shift-hero')).toHaveCount(0);await assertLayout(page,'Restored day off')});
test('shift validation and v0.12.3 migration preserve real edits',async({page})=>{await boot(page,'dark');const result=await page.evaluate(async()=>{const day=date(),current=cleanSnapshot({...fresh(),profile:{name:'Fictional',brand:'Balance',partner:''},workDays:[day]}),old={...current};delete old.workShifts;const baseline=await fingerprint(old),changed={...current,workShifts:{[day]:{start:'09:00',end:'21:00'}}},invalid={...current,workShifts:{[day]:{start:'21:00',end:'09:00'}}};return {compatible:await matchesSyncBaseline(current,await fingerprint(current),baseline),changed:await matchesSyncBaseline(changed,await fingerprint(changed),baseline),valid:validSnapshot(changed),invalid:validSnapshot(invalid),orphan:validSnapshot({...changed,workDays:[]})}});expect(result).toEqual({compatible:true,changed:false,valid:true,invalid:false,orphan:false})});

test('flex home adjusts countdown without replacing original schedule and can be undone',async({page})=>{await page.setViewportSize({width:320,height:568});await page.clock.setFixedTime(new Date(2026,10,28,13,30));await boot(page,'light');await page.evaluate(()=>saveWorkShift({day:date(),start:'07:00',end:'19:30'}));await expect(page.locator('.shift-hero .solar-countdown')).toHaveText('6h 00m');await page.locator('.shift-hero [data-flex-edit]').click();await expect(page.locator('#flexDialog')).toBeVisible();await expect(page.locator('#flexOriginal')).toContainText('7:30 PM');await page.locator('#flexTime').fill('15:00');await page.locator('#flexForm button.primary').click();await expect(page.locator('#flexDialog')).not.toBeVisible();await expect(page.locator('.shift-hero .solar-countdown')).toHaveText('1h 30m');await expect(page.locator('.flex-gift')).toContainText('+4h 30m');expect(await page.evaluate(()=>({shift:shiftFor(),valid:validSnapshot(state),phase:shiftContext(new Date(2026,10,28,15,0)).phase}))).toEqual({shift:{start:'07:00',end:'19:30',flexEnd:'15:00'},valid:true,phase:'after'});await assertLayout(page,'Flex home');await page.locator('.shift-hero [data-flex-edit]').click();await page.locator('#flexTime').fill('20:00');await page.locator('#flexForm button.primary').click();await expect(page.locator('#flexDialog')).toBeVisible();expect(await page.evaluate(()=>shiftFor().flexEnd)).toBe('15:00');await page.locator('#flexTime').fill('16:00');await page.locator('#flexForm button.primary').click();await expect(page.locator('.shift-hero .solar-countdown')).toHaveText('2h 30m');await page.locator('.shift-hero [data-flex-edit]').click();await page.locator('#flexRemove').click();await expect(page.locator('.shift-hero .solar-countdown')).toHaveText('6h 00m');expect(await page.evaluate(()=>shiftFor())).toEqual({start:'07:00',end:'19:30'});await expect(page.locator('.flex-gift')).toHaveCount(0);await assertLayout(page,'Flex restored')});
test('flex times remain associated with the date and survive schedule edits',async({page})=>{await boot(page,'dark');const result=await page.evaluate(()=>{const day=date(),tomorrow=nextDate(1);saveWorkShift({day,start:'09:00',end:'21:30'});saveWorkShift({day:tomorrow,start:'07:00',end:'19:30'});saveFlexEnd(day,'17:00');const rejected=saveWorkShift({day,start:'09:00',end:'16:00'});saveWorkShift({day,start:'08:00',end:'21:00'});const valid=validSnapshot(state),invalid=validSnapshot({...state,workShifts:{...state.workShifts,[day]:{start:'08:00',end:'21:00',flexEnd:'22:00'}}});return {rejected,valid,invalid,today:shiftFor(day),tomorrow:shiftFor(tomorrow)}});expect(result).toEqual({rejected:false,valid:true,invalid:false,today:{start:'08:00',end:'21:00',flexEnd:'17:00'},tomorrow:{start:'07:00',end:'19:30'}})});

test('compact shift form keeps save and help separate and loads each date hours',async({page})=>{await page.setViewportSize({width:320,height:568});await boot(page,'light');await page.evaluate(()=>{saveWorkShift({day:date(),start:'09:00',end:'21:30'});saveWorkShift({day:nextDate(2),start:'07:00',end:'19:30'})});await page.locator('[data-editor=day]').click();await page.locator('.work-panel details').evaluate(el=>el.open=true);const form=page.locator('#workForm');await expect(form.locator('[data-shift-preset=late]')).toHaveAttribute('aria-pressed','true');const save=await form.locator('button.primary').boundingBox(),help=await form.locator('.work-help').boundingBox();expect(help.y).toBeGreaterThanOrEqual(save.y+save.height-1);await form.locator('[name=day]').fill(await page.evaluate(()=>nextDate(2)));await expect(form.locator('[name=start]')).toHaveValue('07:00');await expect(form.locator('[data-shift-preset=early]')).toHaveAttribute('aria-pressed','true');await form.locator('[name=day]').fill(await page.evaluate(()=>nextDate(3)));await expect(form.locator('[name=start]')).toHaveValue('');await expect(form.locator('[data-shift-preset=unknown]')).toHaveAttribute('aria-pressed','true');await assertLayout(page,'Compact work form')});
test('original sound scores have distinct durations, explicit previews and stop controls',async({page})=>{await page.setViewportSize({width:320,height:568});await boot(page,'dark');await page.locator('#settingsButton').click();await expect(page.locator('[data-sound-preview=intro]')).toBeVisible();await page.locator('#audioPrefs input[name=intro]').check();await page.locator('#audioPrefs button.primary').click();expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('balance-audio-device-v1')).intro)).toBe(true);const scores=await page.evaluate(()=>({count:Object.keys(soundScores).length,length:Math.max(...soundScores.intro.map(n=>n[0]+n[2])),variety:new Set(soundScores.intro.map(n=>n[2])).size,distinct:new Set(Object.values(soundScores).map(JSON.stringify)).size}));expect(scores.count).toBe(11);expect(scores.length).toBeGreaterThan(5);expect(scores.variety).toBeGreaterThan(5);expect(scores.distinct).toBe(11);await page.locator('[data-sound-preview=intro]').click();expect(await page.evaluate(()=>activeCues.size)).toBeGreaterThan(0);await page.locator('[data-stop-audio]').click();expect(await page.evaluate(()=>activeCues.size)).toBe(0);await page.locator('#toggleInteractionSound').click();expect(await page.evaluate(()=>state.sound)).toBe(true);await page.locator('#toggleInteractionSound').click();expect(await page.evaluate(()=>state.sound)).toBe(false);await assertLayout(page,'Sound palette')});

test('intention direction, time weighting and day drilldown use actual records',async({page})=>{await boot(page,'light');await page.evaluate(()=>commit(()=>{state.log=[{id:'m1',name:'Fictional reading',cat:'Restoration',day:date(),duration:45,intention:2},{id:'m2',name:'Fictional shared game',cat:'Connection',day:date(),duration:15,intention:8,together:true},{id:'m3',name:'Fictional unclear',cat:'Other',day:date()}]}));await go(page,'Insights');await expect(page.locator('.balance-direction')).toContainText('Near shared intention');await page.locator('[data-choice=balance-measure]').fill('1');await expect(page.locator('.balance-direction')).toContainText('Leaning toward me');const today=await page.evaluate(()=>date());await page.locator('[data-balance-day="'+today+'"]').click();await expect(page.locator('#balanceDayDetail')).toContainText('Fictional reading');await expect(page.locator('#balanceDayDetail')).toContainText('Fictional unclear');await page.locator('#balanceDayDialog .menu-close').click();await assertLayout(page,'Intention report')});
test('ritual suggestions are opt-in and legacy categories remain unassigned until edited',async({page})=>{await page.setViewportSize({width:390,height:844});await boot(page,'dark');await go(page,'Little rituals');await expect(page.locator('.ritual-category')).toContainText('Choose a category');await page.locator('.ritual-inspiration summary').click();await page.locator('[data-ritual-idea="3"]').click();const added=page.locator('.ritual-category[data-audience=us]');await expect(added).toHaveCount(1);await expect(added.locator(':scope > .feature-row')).toContainText('For us');await expect(added).toContainText('Intentional parallel play');await added.locator('[data-ritual]').click();expect(await page.evaluate(()=>({valid:validSnapshot(state),audience:state.log.find(x=>x.name==='Parallel play').audience,count:state.rituals.filter(x=>x.linked==='Parallel play').length}))).toEqual({valid:true,audience:'us',count:1});await expect(page.locator('[data-ritual-idea="3"]')).toBeDisabled();await assertLayout(page,'Categorized rituals')});
test('fictional capacity demo is absent from daily use',async({page})=>{await boot(page,'light');await go(page,'Me');await expect(page.locator('.capacity-demo')).toHaveCount(0);await assertLayout(page,'Simplified routines')});

test('unrated historical records stay unrated and no old dashboard strip is displayed',async({page})=>{await boot(page,'light');await page.evaluate(()=>commit(()=>{state.log=[{id:'s',name:'Study time',cat:'Foundation',day:date(),duration:120},{id:'r',name:'Reading',cat:'Restoration',day:date(),audience:'me'},{id:'r2',name:'Art',cat:'Restoration',day:date(),audience:'us'}]}));await go(page,'Insights');await expect(page.locator('#balanceStrip')).toBeHidden();await expect(page.locator('.balance-direction')).toContainText('2/3 rated · 1 unrated');await page.locator('[data-choice=balance-measure]').fill('1');await expect(page.locator('.balance-direction')).toContainText('No rated moments yet');await assertLayout(page,'Unrated records')});

test('guided starting points fill drafts only and log chosen audience after explicit save',async({page})=>{await page.setViewportSize({width:320,height:568});await boot(page,'light');await page.locator('[data-editor=moment]').click();const before=await page.evaluate(()=>state.log.length);await page.locator('#customLog [name=name]').fill('Read side by side');await page.locator('#customLog [data-intention-choice="5"]').click();await expect(page.locator('#customLog input[name=name]')).toHaveValue('Read side by side');await expect(page.locator('#customLog input[name=intention]')).toHaveValue('5');expect(await page.evaluate(()=>state.log.length)).toBe(before);await page.locator('#customLog button.primary').click();expect(await page.evaluate(()=>state.log.find(x=>x.name==='Read side by side').audience)).toBe('us');await go(page,'Me');await page.locator('summary').filter({hasText:'Manage routines'}).click();await page.locator('#routineForm .starter-prompts summary').click();await page.locator('#routineForm [data-starter="routine:0"]').click();await expect(page.locator('#routineForm input[name=name]')).toHaveValue('Open the blinds');await expect(page.locator('#routineForm select[name=level]')).toHaveValue('recovery');await page.locator('#routineForm button').filter({hasText:'Add routine'}).click();expect(await page.evaluate(()=>state.routines.some(x=>x.name==='Open the blinds'))).toBe(true);await go(page,'Our home');await page.locator('.home-add > summary').click();await page.locator('#homeForm .starter-prompts summary').click();await page.locator('#homeForm [data-starter="home:1"]').click();await expect(page.locator('#homeForm input[name=name]')).toHaveValue('Laundry');await expect(page.locator('#homeForm input[name=repeat]')).toHaveValue('7');await page.locator('#homeForm button.primary').click();await page.locator('[data-partner-category=joys]').click();await page.locator('.partner-category summary').filter({hasText:'Add a detail'}).click();await page.locator('#partnerAdd-joys .starter-prompts summary').click();await page.locator('#partnerAdd-joys [data-starter="joys:0"]').click();await expect(page.locator('#partnerAdd-joys input[name=title]')).toHaveValue('Favorite drink');await expect(page.locator('#partnerAdd-joys textarea[name=note]')).toHaveValue('');expect(await page.evaluate(()=>state.partnerNotes.some(x=>x.title==='Favorite drink'))).toBe(false);await assertLayout(page,'Guided forms')});

test('old standard shift records correct once across past and future while preserving flex and custom schedules',async({page})=>{await boot(page,'light');const result=await page.evaluate(()=>{const dates=[-3,0,2,3,4,5].map(i=>addDateDays(date(),i));const x={...fresh(),workDays:dates,workShifts:{[dates[0]]:{start:'07:00',end:'19:00'},[dates[1]]:{start:'09:00',end:'21:00',flexEnd:'16:00'},[dates[2]]:{start:'07:00',end:'19:00'},[dates[3]]:{start:'08:00',end:'19:00'},[dates[4]]:{start:'09:00',end:'21:00',customHours:true}}};const fixed=correctLegacyShiftSnapshot(x);commit(()=>{state.workDays=dates;state.workShifts=x.workShifts});const persisted=correctSavedShifts(),saved=JSON.parse(localStorage.getItem(key));return {count:fixed.count,again:correctLegacyShiftSnapshot(fixed.snapshot).count,unchanged:x.workShifts[dates[0]].end,valid:validSnapshot(fixed.snapshot),persisted,savedEnds:dates.map(d=>saved.workShifts[d]?.end||null),flex:saved.workShifts[dates[1]].flexEnd}});expect(result).toEqual({count:3,again:0,unchanged:'19:00',valid:true,persisted:3,savedEnds:['19:30','21:30','19:30','19:00','21:00',null],flex:'16:00'})});
test('household audience is optional, filterable and copied into new completion logs without rewriting history',async({page})=>{await page.setViewportSize({width:320,height:568});await boot(page,'dark');await go(page,'Our home');await expect(page.locator('[data-home-task=home] .home-audience')).toHaveText('Uncategorized');await page.locator('.home-add > summary').click();await page.locator('#homeForm input[name=name]').fill('Fictional shared laundry');await page.locator('#homeForm select[name=audience]').selectOption('us');await page.locator('#homeForm button.primary').click();await page.locator('[data-home-audience-filter=us]').click();await expect(page.locator('[data-home-task]')).toHaveCount(1);const task=page.locator('[data-home-task]').first();await expect(task.locator('.home-audience')).toHaveText('For us');await task.locator('[data-daily=handle]').click();expect(await page.evaluate(()=>{const x=state.log.find(x=>x.name==='Fictional shared laundry');return {cat:x.cat,audience:x.audience,valid:validSnapshot(state)}})).toEqual({cat:'Household',audience:'us',valid:true});await page.locator('[data-home-audience-filter=all]').click();await page.locator('[data-home-task=home] .home-options > summary').click();await page.locator('#homeEdit-home select[name=audience]').selectOption('her');await page.locator('#homeEdit-home button').filter({hasText:'Save changes'}).click();await expect(page.locator('[data-home-task=home] .home-audience')).toHaveText('For her');await assertLayout(page,'Household categories')});

test('Care groups existing actions by audience and adds actions without ritual or task classification',async({page})=>{await page.setViewportSize({width:390,height:844});await boot(page,'light');await page.evaluate(()=>commit(()=>{state.responsibilities=[{id:'h',name:'Fictional shared laundry',stage:0,repeat:7,audience:'her'}];state.rituals=[{id:'r',name:'Fictional small kindness',interval:3,audience:'her',linked:''}]}));await go(page,'Care');await expect(page.locator('#nav button')).toHaveCount(4);await expect(page.locator('.audience-filter')).toHaveCount(0);await expect(page.locator('.care-panel')).toContainText('Fictional shared laundry');await expect(page.locator('.care-panel')).toContainText('Fictional small kindness');await page.locator('[data-editor=action]:not([data-key])').click();await page.locator('#careForm input[name=name]').fill('Fictional helpful errand');await page.locator('#careForm [data-intention-choice="10"]').click();await page.locator('#careForm button.primary').click();await expect(page.locator('.care-panel')).toContainText('Fictional helpful errand');await page.locator('.care-row').filter({hasText:'Fictional helpful errand'}).locator('.intention-row').click();const saved=await page.evaluate(()=>({valid:validSnapshot(state),entry:state.log.find(x=>x.name==='Fictional helpful errand')}));expect(saved.valid).toBe(true);expect(saved.entry.audience).toBe('her');expect(saved.entry.cat).toBe('Other');await assertLayout(page,'Unified Care')});
test('Today suggestions need no configuration and can be skipped without making a log',async({page})=>{await page.clock.setFixedTime(new Date(2026,11,8,10,0));await boot(page,'light');await page.evaluate(()=>commit(()=>{state.intentions={home:[],connection:[]};state.responsibilities=[{id:'h',name:'Fictional task',stage:0,repeat:0,audience:'us'}];state.rituals=[{id:'r',name:'Fictional gesture',interval:3,audience:'her',linked:''}]}));await expect(page.locator('.intentions-panel')).not.toContainText('0/0');await expect(page.locator('[data-intent=home][data-id=h]')).toBeVisible();await expect(page.locator('[data-intent=ritual][data-id=r]')).toBeVisible();const before=await page.evaluate(()=>state.log.length);await page.locator('[data-intent-skip="home:h"]').click();await expect(page.locator('[data-intent=home][data-id=h]')).toHaveCount(0);expect(await page.evaluate(()=>state.log.length)).toBe(before);await page.locator('[data-intent-reset]').click();await page.locator('[data-intent=home][data-id=h]').click();await expect(page.locator('[data-intent=home][data-id=h]')).toHaveCount(0)});
test('one quick moment can create a recurring reminder with explicit audience and no duplicate same-day ritual',async({page})=>{await boot(page,'light');await page.locator('[data-editor=moment]').click();await page.locator('#customLog input[name=name]').fill('Fictional coordinated outfits');await page.locator('#customLog [data-intention-choice="10"]').click();await expect(page.locator('#customLog input[name=intention]')).toHaveValue('10');await page.locator('#customLog input[name=remember]').check();await page.locator('#customLog input[name=repeat]').fill('7');await expect(page.locator('#customLog output[data-range-output=repeat]')).toHaveText('Weekly');await page.locator('#customLog button.primary').click();expect(await page.evaluate(()=>{const r=state.responsibilities.find(x=>x.name==='Fictional coordinated outfits');return {audience:r.audience,interval:r.repeat,done:homeLast(r)===date(),count:state.log.filter(x=>x.source==='home:'+r.id).length,second:homeDue(r),valid:validSnapshot(state)}})).toEqual({audience:'her',interval:7,done:true,count:1,second:false,valid:true})});
test('specific ritual name and linked activity match but unrelated broad routine does not',async({page})=>{await boot(page,'light');const result=await page.evaluate(()=>{state.log=[{id:'a',name:'Morning routine',cat:'Foundation',day:date()},{id:'b',name:'Fictional eyebrows',cat:'Other',day:date()}];const a={id:'r1',name:'Fictional matching outfits',linked:'Morning routine',interval:1},b={id:'r2',name:'Fictional eyebrows',linked:'Fictional grooming',interval:7};return {a:last(a)||null,b:last(b),today:date()}});expect(result.a).toBeNull();expect(result.b).toBe(result.today)});

test('flexible Care actions return another day without imposing a quota',async({page})=>{await boot(page,'light');await go(page,'Care');await expect(page.locator('.audience-filter')).toHaveCount(0);await page.locator('[data-editor=action]:not([data-key])').click();await page.locator('#careForm input[name=name]').fill('Fictional thoughtful gesture');await page.locator('#careForm input[name=doneNow]').check();await page.locator('#careForm button.primary').click();const result=await page.evaluate(()=>{const r=state.responsibilities.find(x=>x.name==='Fictional thoughtful gesture'),entry=state.log.find(x=>x.source==='home:'+r.id),sameDay=homeDue(r);entry.day=addDateDays(date(),-1);return {flexible:r.flexible,repeat:r.repeat,sameDay,nextDay:homeDue(r),noCalendar:homeCalendarDate(r)===null,valid:validSnapshot(state)}});expect(result).toEqual({flexible:true,repeat:0,sameDay:false,nextDay:true,noCalendar:true,valid:true})});

test('quiet screens show one report at a time and compact adventure inputs',async({page})=>{await page.setViewportSize({width:320,height:568});await boot(page,'light');await go(page,'Insights');await expect(page.locator('.time-balance')).toBeVisible();await expect(page.locator('.weekly-balance')).toHaveCount(0);await expect(page.locator('.sleep-timeline')).toHaveCount(0);await expect(page.locator('#connectionForecast')).not.toBeVisible();await page.locator('[data-choice=insight-view]').fill('2');await expect(page.locator('.weekly-balance')).toBeVisible();await expect(page.locator('#balanceStrip')).toBeHidden();await expect(page.locator('.context-summary')).not.toBeVisible();await page.locator('[data-choice=insight-view]').fill('1');await expect(page.locator('.sleep-timeline')).toBeVisible();await expect(page.locator('.weekly-balance')).toHaveCount(0);await go(page,'Adventures');await expect(page.locator('#planForm')).not.toBeVisible();await expect(page.locator('#ideaForm')).not.toBeVisible();await page.locator('[data-editor=plan]').click();await page.locator('[data-plan-minutes="30"]').click();await expect(page.locator('#planForm input[name=duration]')).toHaveValue('30');const fields=await page.locator('#planForm .compact-fields').first().evaluate(el=>Array.from(el.querySelectorAll('input')).map(x=>({top:x.getBoundingClientRect().top,width:x.getBoundingClientRect().width})));expect(Math.abs(fields[0].top-fields[1].top)).toBeLessThan(5);await assertLayout(page,'Compact plan');expect(await page.locator('#nav').evaluate(el=>el.scrollWidth<=el.clientWidth+2)).toBe(true)});


test('calm Today bounds suggestions, keeps advanced controls closed and saves a flexible gesture in one step',async({page})=>{await page.clock.setFixedTime(new Date(2026,11,8,10,0));await page.setViewportSize({width:390,height:844});await boot(page,'light');await page.locator('[data-editor=moment]').click();await page.evaluate(()=>commit(()=>{state.intentions={home:[],connection:[]};state.responsibilities=Array.from({length:12},(_,i)=>({id:'h'+i,name:'Optional task '+i,stage:0,repeat:0,audience:['me','us','her'][i%3]}));state.rituals=[]}));await expect(page.locator('.calm-suggestion')).toHaveCount(3);await expect(page.locator('[data-editor=day]')).toBeAttached();await expect(page.locator('#customLog .moment-reminder')).toBeHidden();await expect(page.locator('#customLog [name=cat]')).toBeHidden();await page.locator('#customLog input[name=name]').fill('Fictional matching outfits');await page.locator('#customLog [data-intention-choice="10"]').click();await page.locator('#customLog input[name=remember]').check();await page.locator('#customLog button.primary').click();expect(await page.evaluate(()=>{const r=state.responsibilities.find(x=>x.name==='Fictional matching outfits');return {flexible:r.flexible,audience:r.audience,logged:state.log.filter(x=>x.source==='home:'+r.id).length,valid:validSnapshot(state)}})).toEqual({flexible:true,audience:'her',logged:1,valid:true});await page.evaluate(()=>commit(()=>{state.workDays=[date()];state.exceptionDays=[]}));expect(await page.locator('.calm-suggestion').count()).toBeLessThanOrEqual(1);await page.evaluate(()=>commit(()=>state.exceptionDays=[date()]));await expect(page.locator('.calm-suggestion')).toHaveCount(0);await assertLayout(page,'Calm Today')});
test('spectrum log, edit and saved action use the exact slider value',async({page})=>{await boot(page,'light');await page.locator('[data-editor=moment]').click();const f=page.locator('#customLog');await f.locator('input[name=name]').fill('Fictional shared movie');await f.locator('input[name=intentionSlider]').fill('3');await f.locator('[data-choice=together]').fill('2');await f.locator('input[name=remember]').check();await f.locator('button.primary').click();expect(await page.evaluate(()=>{const x=state.log.find(y=>y.name==='Fictional shared movie'),a=state.responsibilities.find(y=>y.name===x.name);return [x.intention,x.together,a.intention,validSnapshot(state)]})).toEqual([3,true,3,true]);await go(page,'History');await page.locator('#historyFilter input[name=text]').fill('Fictional shared movie');await page.locator('#historyFilter button').filter({hasText:'Filter'}).click();const row=page.locator('.history-moment').filter({hasText:'Fictional shared movie'});await row.locator('.record-edit').click();await page.locator('#focusEditor input[name=intentionSlider]').fill('7');await page.locator('#focusEditor button').filter({hasText:'Save edit'}).click();expect(await page.evaluate(()=>[state.log.find(y=>y.name==='Fictional shared movie').intention,state.responsibilities.find(y=>y.name==='Fictional shared movie').intention])).toEqual([7,3]);await go(page,'Care');await expect(page.locator('#nav button')).toHaveCount(4);await assertLayout(page,'Unified actions')});

test('prototype balance gauge, live percentages and center-out daily bars',async({page})=>{
  await page.setViewportSize({width:390,height:844});await boot(page,'dark');await page.locator('[data-editor=moment]').click();
  const f=page.locator('#customLog');await expect(f.locator('[data-intention-split]')).toContainText('Not included');
  await expect(f.locator('.spectrum-ticks i')).toHaveCount(11);
  expect(await f.locator('.spectrum-anchors button').first().evaluate(e=>getComputedStyle(e).backgroundColor)).toBe('rgba(0, 0, 0, 0)');
  await f.locator('input[name=intentionSlider]').fill('3');await expect(f.locator('[data-intention-split]')).toContainText('70% Me');await expect(f.locator('[data-intention-split]')).toContainText('30% Demo partner');
  await f.locator('[data-intention-choice="5"]').click();await expect(f.locator('[data-intention-split]')).toContainText('50% Me');
  await f.locator('[data-intention-choice=""]').click();await expect(f.locator('[data-intention-split]')).toContainText('Not included');
  const nav=await page.locator('#nav').evaluate(e=>getComputedStyle(e).gridTemplateColumns.split(' ').length);expect(nav).toBe(4);
  await expect(page.locator('#nav button small')).toHaveText(['Live','Do','Anticipate','Reflect']);
  await page.evaluate(()=>commit(()=>{state.log=[{id:'left',name:'Sample left',cat:'Other',day:date(),intention:3,duration:45},{id:'right',name:'Sample right',cat:'Other',day:addDateDays(date(),-1),intention:8,duration:15},{id:'middle',name:'Sample middle',cat:'Other',day:addDateDays(date(),-2),intention:5},{id:'unknown',name:'Sample unrated',cat:'Other',day:addDateDays(date(),-3),intention:null}]}));
  await go(page,'Insights');await expect(page.locator('.gauge-needle')).toHaveCount(1);expect(await page.locator('.spectrum-day').first().evaluate(e=>getComputedStyle(e).backgroundImage)).toBe('none');await expect(page.locator('.balance-direction .split-labels')).toContainText('47% Me');await expect(page.locator('.daily-track[data-direction=me]')).toHaveCount(1);await expect(page.locator('.daily-track[data-direction=her]')).toHaveCount(1);await expect(page.locator('.daily-track[data-direction=center] .daily-dot')).toHaveCount(1);await expect(page.locator('.daily-track[data-direction=none] .daily-dot')).toHaveCount(0);
  await page.locator('[data-choice=balance-measure]').fill('1');await expect(page.locator('.balance-direction .split-labels')).toContainText('57% Me');await assertLayout(page,'Gauge');
});
test('saved action name opens editor and separate check logs exact default',async({page})=>{
 await boot(page,'light');await page.evaluate(()=>commit(()=>{state.routines=[];state.rituals=[];state.responsibilities=[{id:'visual-action',name:'Read a few pages',stage:0,repeat:0,flexible:true,genericAction:true,intention:2}]}));await go(page,'Care');
 const row=page.locator('.unified-action');await expect(row.locator('.saved-action-summary .feature-icon')).toBeVisible();await expect(row.locator('.saved-action-summary')).toContainText('Whenever');
 await row.locator('.saved-action-summary').click();await expect(page.locator('#focusEditor form')).toBeVisible();await page.locator('#focusEditor [name=intentionSlider]').fill('4');await page.locator('#focusEditor button.primary').click();await row.locator('.saved-action-check').click();expect(await page.evaluate(()=>state.log.find(r=>r.source==='home:visual-action').intention)).toBe(4);
});
test('compact mobile forms center Us, expose real choices and hide irrelevant timing',async({page})=>{
 await page.setViewportSize({width:320,height:568});await boot(page,'light');await page.locator('[data-editor=moment]').click();
 const f=page.locator('#customLog'),anchors=f.locator('.spectrum-anchors'),us=f.locator('[data-intention-choice="5"]'),range=f.locator('[name=intentionSlider]');
 const center=async l=>l.evaluate(e=>{const r=e.getBoundingClientRect();return (r.left+r.right)/2});
 expect(Math.abs(await center(us)-await center(range))).toBeLessThan(1);
 const row=f.locator('.together-detail');await expect(row.locator('[data-choice=together]')).toBeVisible();await expect(row.locator('[data-choice=together]')).toHaveAttribute('max','2');await expect(f.locator('.more-moments')).toHaveCount(0);
 await expect(f.locator('#momentNames option[value=Reading]')).toHaveCount(1);await f.locator('[name=name]').fill('Reading');
 await go(page,'Care');await page.locator('[data-editor=action]:not([data-key])').click();const add=page.locator('#careForm');
 await expect(add.locator('[name=repeat]')).toBeHidden();await expect(add.locator('[name=planned]')).toBeHidden();
 await add.locator('[data-choice=timing]').fill('2');await expect(add.locator('[name=repeat]')).toBeVisible();await expect(add.locator('[name=planned]')).toBeVisible();
 await add.locator('[data-choice=timing]').fill('1');await expect(add.locator('[name=repeat]')).toBeHidden();await expect(add.locator('[name=planned]')).toBeVisible();
 await add.locator('[data-choice=timing]').fill('0');await expect(add.locator('[name=planned]')).toBeHidden();
 await add.locator('[name=name]').fill('Sample compact action');await add.locator('button.primary').click();await expect(page.locator('#focusEditor')).toHaveCount(0);
 const item=page.locator('.unified-action').filter({hasText:'Sample compact action'}),edit=item.locator('.saved-action-summary'),check=item.locator('.saved-action-check');
 await expect(edit).toHaveAttribute('aria-label','Edit Sample compact action');const eb=await edit.boundingBox(),cb=await check.boundingBox();expect(eb.x+eb.width).toBeLessThan(cb.x);const rb=await item.boundingBox();expect(cb.y).toBeGreaterThanOrEqual(rb.y);expect(cb.y+cb.height).toBeLessThanOrEqual(rb.y+rb.height);
 await edit.click();await expect(page.locator('#focusEditor form')).toBeVisible();await page.locator('#focusEditor button.primary').click();await expect(page.locator('#focusEditor')).toHaveCount(0);await assertLayout(page,'Compact editor');
});

test('daylight and shift progress use a moving sun or moon on the arc',async({page})=>{
 await page.clock.setFixedTime(new Date(2026,10,28,12,0));await boot(page,'dark');
 const arc=page.locator('.solar .progress-arc');await expect(arc).toHaveAttribute('aria-label','Daylight progress');
 const first=Number(await arc.locator('.sun-halo').getAttribute('cx'));await page.clock.setFixedTime(new Date(2026,10,28,14,0));await page.evaluate(()=>render());
 expect(Number(await arc.locator('.sun-halo').getAttribute('cx'))).toBeGreaterThan(first);
 await page.clock.setFixedTime(new Date(2026,10,28,21,0));await page.evaluate(()=>render());await expect(arc).toHaveAttribute('aria-label','Night progress');await expect(arc.locator('.moon-core')).toBeVisible();
 await page.clock.setFixedTime(new Date(2026,10,28,13,30));await page.evaluate(()=>saveWorkShift({day:date(),start:'07:00',end:'19:30'}));await expect(arc).toHaveAttribute('aria-label','Shift progress');await expect(arc).toContainText('7:00 AM');await expect(arc).toContainText('7:30 PM');expect(Number(await arc.locator('.sun-halo').getAttribute('cx'))).toBeCloseTo(144.8,1);
});

test('inline action slider changes only next completion and balance record is independently editable',async({page})=>{
 await boot(page,'dark');await page.evaluate(()=>commit(()=>{state.routines=[];state.rituals=[];state.log=[];state.responsibilities=[{id:'a',name:'Sample movie',stage:0,repeat:0,genericAction:true,flexible:true,intention:5}]}));
 await go(page,'Care');const row=page.locator('.unified-action');await row.locator('[data-next-action]').fill('2');
 expect(await page.evaluate(()=>[state.responsibilities[0].intention,state.log.length])).toEqual([5,0]);
 await row.locator('.saved-action-check').click();expect(await page.evaluate(()=>[state.responsibilities[0].intention,state.log[0].intention])).toEqual([5,2]);
 await go(page,'Insights');await page.locator('[data-balance-day]').last().click();await page.locator('[data-record-rating]').fill('6');expect(await page.evaluate(()=>[state.responsibilities[0].intention,state.log[0].intention])).toEqual([5,6]);await page.locator('[data-edit-moment]').click();
 await page.locator('form[data-form=editLog] [name=intentionSlider]').fill('7');await page.locator('form[data-form=editLog] button').filter({hasText:'Save edit'}).click();
 expect(await page.evaluate(()=>[state.responsibilities[0].intention,state.log[0].intention,validSnapshot(state)])).toEqual([5,7,true]);
});
test('calendar is default, moment editor has inline compact choices and no classification',async({page})=>{
 await page.setViewportSize({width:390,height:844});await boot(page,'light');await go(page,'Adventures');await expect(page.locator('.calendar-grid')).toBeVisible();await expect(page.locator('[data-choice=plan-surface]')).toHaveValue('0');
 await go(page,'Today');const trigger=page.locator('[data-editor=moment]');expect((await trigger.boundingBox()).width).toBeLessThan(230);
 await trigger.click();const f=page.locator('#customLog');await expect(f.locator('[data-choice=together]')).toBeVisible();await expect(f.locator('[name=cat]')).toBeHidden();await expect(f.locator('.moment-reminder')).toBeHidden();
 await f.locator('[name=remember]').check();await expect(f.locator('[name=repeat]')).toBeVisible();await f.locator('[name=remember]').uncheck();await expect(f.locator('[name=repeat]')).toBeHidden();
});

test('midnight suggestions stay relevant, compact log preserves unrated and flexible scheduling',async({page})=>{
 await page.clock.setFixedTime(new Date(2026,11,8,0,3));await boot(page,'dark');await page.evaluate(()=>commit(()=>{state.routines=[{id:'m',name:'Open blinds',level:'recovery'},{id:'e',name:'Evening wind-down',level:'recovery'}];state.log=[];state.rituals=[];state.responsibilities=[]}));
 await expect(page.locator('.calm-suggestions')).not.toContainText('Open blinds');await expect(page.locator('.calm-suggestions')).toContainText('Evening wind-down');await expect(page.locator('.solar-countdown')).toHaveText('6h 32m');await page.locator('[data-editor=moment]').click();const f=page.locator('#customLog');await expect(f.locator('[name=intention]')).toHaveValue('');await expect(f.locator('.split-bar')).toHaveCount(0);await f.locator('[name=remember]').check();await expect(f.locator('[data-range-output=repeat]')).toHaveText('Whenever');await expect(f.locator('.more-moments')).toHaveCount(0);
});
test('past shifts omit live flex and day controls preserve the calendar selection',async({page})=>{
 await page.clock.setFixedTime(new Date(2026,11,8,13,0));await boot(page,'light');await page.evaluate(()=>saveWorkShift({day:addDateDays(date(),-1),start:'07:00',end:'19:30'}));await go(page,'Adventures');const past=await page.evaluate(()=>addDateDays(date(),-1));await page.locator('[data-cal-day="'+past+'"]').click();await expect(page.locator('.calendar-detail-heading')).toContainText('Past');await expect(page.locator('.calendar-summary [data-flex-edit]')).toHaveCount(0);await page.locator('.calendar-summary [data-work-edit]').click();await expect(page.locator('#workForm [name=day]')).toHaveValue(past);await page.locator('[data-editor-close]').click();await expect(page.locator('[data-cal-day="'+past+'"]')).toHaveAttribute('aria-pressed','true');await page.locator('[data-exception-calendar]').check();expect(await page.evaluate(d=>exempt(d),past)).toBe(true);
});

test('Today quick sleep entry uses existing sleep records and leaves activity untouched',async({page})=>{
  await page.setViewportSize({width:320,height:568});
  await boot(page,'light',false,true);
  const before=await page.evaluate(()=>state.log.length);
  await expect(page.locator('.today-hero .progress-arc')).toBeVisible();
  await page.getByRole('button',{name:'Log sleep',exact:true}).click();
  const editor=page.getByRole('dialog',{name:'Log sleep'});
  await expect(editor).toBeVisible();
  await expect(page.locator('#sleepForm')).toHaveCount(1);
  const day=await editor.locator('[name=day]').inputValue();
  await editor.locator('[name=onset]').fill('23:15');
  await editor.locator('[name=wake]').fill('06:45');
  await assertLayout(page,'Quick sleep editor');
  await editor.getByRole('button',{name:'Save sleep entry'}).click();
  await expect(editor).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('button',{name:'Log sleep',exact:true})).toBeVisible();
  const saved=await page.evaluate(d=>({sleep:state.sleep.filter(x=>x.day===d),count:state.log.length}),day);
  expect(saved.sleep).toHaveLength(1);
  expect(saved.sleep[0]).toMatchObject({onset:'23:15',wake:'06:45'});
  expect(saved.count).toBe(before);
});

test('Balance direction bars report rated quantities without counting unknown intentions',async({page})=>{
  await boot(page,'dark');
  await page.evaluate(()=>commit(()=>{state.log=[
    {id:'left',name:'Demo one',cat:'Other',day:date(),intention:0},
    {id:'middle',name:'Demo two',cat:'Other',day:date(),intention:5},
    {id:'right',name:'Demo three',cat:'Other',day:date(),intention:10},
    {id:'unknown',name:'Demo four',cat:'Other',day:date()}
  ]}));
  await go(page,'Insights');
  await page.locator('[data-choice=insight-view]').fill('0');
  const meters=page.locator('.intention-distribution meter');
  await expect(meters).toHaveCount(3);
  expect(await meters.evaluateAll(nodes=>nodes.map(m=>[m.value,m.max]))).toEqual([[1,3],[1,3],[1,3]]);
  await expect(page.locator('.balance-direction')).toContainText('3/4 rated');
});

test('Prepare Report isolates fictional preview, exclusions and print document',async({page})=>{
  await page.setViewportSize({width:320,height:568});
  await boot(page,'light');
  await go(page,'Insights');
  await expect(page.getByRole('button',{name:'Prepare report'})).toHaveCount(0);
  await page.goto('/?report=demo');
  await go(page,'Insights');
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
  await page.goto('/?report=demo');
  const appBefore=await page.evaluate(()=>localStorage.getItem('balance-local-v01'));
  await page.getByRole('button',{name:'Check in',exact:true}).click();
  const wb=page.locator('#wellbeingDemoDialog');
  await wb.getByText('Rate energy',{exact:true}).click();
  await wb.getByRole('slider',{name:'Energy rating'}).fill('0');
  await wb.locator('#wb-note').fill('Fictional note that must stay out of exports');
  await wb.getByRole('button',{name:'Save check-in'}).click();
  await expect(wb.getByText('Fictional note that must stay out of exports')).toBeVisible();
  await wb.getByRole('button',{name:'Close wellbeing'}).click();
  await go(page,'Insights');
  await page.getByRole('button',{name:'Open agenda',exact:true}).click();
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
  await go(page,'Insights');
  await page.getByRole('button',{name:'Open agenda',exact:true}).click();
  await expect(page.locator('#sampleAppointmentsDialog')).not.toContainText('Practice topic for both clinicians');
});

test('Balance 2 visual system shares calm chrome and keeps the key action to the right',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await boot(page,'light');
  await expect(page.locator('link[href$="/visual-system.css"]')).toHaveCount(1);
  const nav=page.locator('#nav');
  const hero=page.locator('#view .calm-day .solar').first();
  await expect(page.locator('.journal-lead h2')).toHaveText(/^Good (morning|afternoon|evening), Demo\.$/);
  await expect(page.locator('.journal-shares dt')).toHaveCount(3);
  await expect(page.locator('#stickyBalance')).toHaveCSS('position','fixed');
  expect(await hero.evaluate(el=>getComputedStyle(el).backgroundImage)).toContain('radial-gradient');
  let main=await page.locator('.log-moment-button').boundingBox(), sleep=await page.locator('.daily-sleep-button').boundingBox();
  expect(main.x).toBeGreaterThan(sleep.x);
  for(const name of ['Today','Actions','Plans','Balance']){
    const button=nav.getByRole('button',{name,exact:true});
    await button.click();
    await expect(button).toHaveClass(/active/);
    const navStyle=await button.evaluate(el=>({radius:getComputedStyle(el).borderRadius,height:el.getBoundingClientRect().height}));
    expect(navStyle.radius).toBe('24px');
    expect(navStyle.height).toBeGreaterThanOrEqual(44);
    await assertLayout(page,name+' visual system');
  }
});

test('Sleep and mood are together only in the fictional preview',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await boot(page,'light');
  const balance=page.locator('#nav').getByRole('button',{name:'Balance',exact:true});
  await balance.click();
  await page.locator('[data-choice=insight-view]').fill('1');
  await expect(page.locator('.sleep-timeline')).toBeVisible();
  await expect(page.locator('.wb-inline-chart')).toHaveCount(0);
  await page.goto('/?report=demo');
  await balance.click();
  await page.locator('[data-choice=insight-view]').fill('1');
  const preview=page.locator('.wb-inline-chart');
  await expect(page.locator('.sleep-timeline')).toBeVisible();
  await expect(preview.getByRole('heading',{name:'Mood and activation'})).toBeVisible();
  await expect(preview.locator('.wb-score-row > div')).toHaveCount(3);
  await preview.getByRole('button',{name:'See trends'}).click();
  await expect(page.getByRole('dialog',{name:'Wellbeing trends'})).toBeVisible();
  await page.getByRole('button',{name:'Close wellbeing'}).click();
  await expect(preview.getByRole('button',{name:'See trends'})).toBeFocused();
  await assertLayout(page,'Sleep and mood');
});

test('journal editor sheets keep Cancel and Save in reach as fields scroll',async({page})=>{
  await page.setViewportSize({width:320,height:568});
  await boot(page,'light');
  const dialog=page.locator('#focusEditor');
  const footer=dialog.locator('.sheet-footer');
  const layouts=[
    {open:async()=>page.locator('[data-editor=moment]').click(),name:'#custom-name',save:'Save moment'},
    {open:async()=>{await go(page,'Care');await page.locator('[data-editor=action]:not([data-key])').click()},name:'#focused-action-name',save:'Save action'},
    {open:async()=>{await go(page,'Adventures');await page.locator('[data-editor=plan]').click()},name:'#plan-name',save:'Save plan'}
  ];
  for(const [i,layout] of layouts.entries()){
    await layout.open();
    await expect(dialog).toBeVisible();
    await expect(footer.getByRole('button',{name:layout.save,exact:true})).toBeVisible();
    const get=()=>footer.evaluate(el=>({top:el.getBoundingClientRect().top,bottom:el.getBoundingClientRect().bottom,viewport:innerHeight}));
    const before=await get();
    await dialog.locator('.sheet-fields').evaluate(el=>{el.scrollTop=el.scrollHeight});
    const after=await get();
    expect(Math.abs(before.top-after.top)).toBeLessThan(2);
    expect(after.bottom).toBeLessThanOrEqual(after.viewport);
    await page.locator(layout.name).fill('Fictional journal sheet '+i);
    await footer.getByRole('button',{name:layout.save,exact:true}).click();
    await expect(dialog).toHaveCount(0);
    await assertLayout(page,layout.save);
  }
  const saved=await page.evaluate(()=>({moment:state.log.some(r=>r.name==='Fictional journal sheet 0'),action:state.responsibilities.some(r=>r.name==='Fictional journal sheet 1'),plan:state.plans.some(r=>r.name==='Fictional journal sheet 2')}));
  expect(saved).toEqual({moment:true,action:true,plan:true});
});


test('Settings index keeps drafts and separates daylight from names and backups',async({page})=>{
  await page.setViewportSize({width:320,height:568});
  await boot(page,'light');
  const daylight=page.locator('[data-settings-target="daylight-settings"]').first();
  if(await daylight.isVisible())await daylight.click();else await page.locator('#settingsButton').click();
  const area=page.locator('#daylight-settings');
  await expect(area).toBeVisible();
  const mode=area.locator('[name=mode]');
  await mode.selectOption('night');
  await page.getByRole('navigation',{name:'Settings sections'}).getByRole('button',{name:'Your space'}).click();
  await expect(page.locator('#space-settings-title')).toBeFocused();
  await page.locator('#settingsForm [name=name]').fill('Fictional display name');
  await page.getByRole('button',{name:'Save names',exact:true}).click();
  expect(await page.evaluate(()=>({name:state.profile.name,mode:state.mode}))).toEqual({name:'Fictional display name',mode:'auto'});
  await page.getByRole('navigation',{name:'Settings sections'}).getByRole('button',{name:'Daylight'}).click();
  await expect(page.locator('#daylight-settings-title')).toBeFocused();
  await expect(mode).toHaveValue('night');
  await area.locator('[name=sunrise]').fill('07:15');
  await area.locator('[name=sunset]').fill('18:45');
  await page.getByRole('button',{name:'Save daylight',exact:true}).click();
  expect(await page.evaluate(()=>({name:state.profile.name,mode:state.mode,rise:state.sunrise,set:state.sunset}))).toEqual({name:'Fictional display name',mode:'night',rise:'07:15',set:'18:45'});
  await page.getByRole('navigation',{name:'Settings sections'}).getByRole('button',{name:'Data',exact:true}).click();
  await expect(page.locator('#data-settings-title')).toBeFocused();
  await expect(page.locator('#reset')).toBeHidden();
  await expect(page.locator('#export')).toBeVisible();
  await page.locator('[data-settings-dialog=sync]').click();
  await expect(page.locator('#cloudDialog')).toBeVisible();
  await page.locator('#cloudDialog .menu-close').click();
  await assertLayout(page,'Settings sections');
});


test('flat calendar keeps date selection and markers without heavy button chrome',async({page})=>{
  await page.setViewportSize({width:320,height:568});
  await page.clock.setFixedTime(new Date(2026,11,8,10,0));
  await boot(page,'light');
  await go(page,'Adventures');
  const calendar=page.locator('.calendar-grid');
  const today=calendar.locator('[aria-current=date]');
  await expect(today).toHaveCount(1);
  const next=calendar.locator('[data-cal-day="2026-12-09"]');
  const quiet=await next.evaluate(el=>({border:getComputedStyle(el).borderTopWidth,fill:getComputedStyle(el).backgroundColor,height:el.getBoundingClientRect().height}));
  expect(quiet.border).toBe('0px');
  expect(quiet.fill).toBe('rgba(0, 0, 0, 0)');
  expect(quiet.height).toBeGreaterThanOrEqual(44);
  await next.click();
  await expect(next).toHaveAttribute('aria-pressed','true');
  await page.locator('[data-exception-calendar="2026-12-09"]').check();
  await expect(next.locator('.exception-dot')).toHaveCount(1);
  await expect(next).toHaveAccessibleName(/exception day/);
  await assertLayout(page,'Quiet calendar');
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
  await studio.getByRole('link',{name:'Current app'}).click();
  await expect(page.locator('#balance-studio')).toHaveCount(0);
  await expect(page.locator('#nav')).toBeVisible();
});

test('clean studio refuses a paired browser and never replaces the default app',async({page})=>{
  await boot(page,'light',true,true,'/?design=studio');
  await expect(page.locator('#nav')).toBeVisible();
  await expect(page.locator('#balance-studio')).toHaveCount(0);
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
  await editor.getByLabel('Fell asleep').fill('23:30');
  await editor.getByLabel('Woke up').fill('07:00');
  await expect(editor.getByLabel('Got out of bed')).not.toBeVisible();
  await editor.getByText('Optional times',{exact:true}).click();
  await editor.getByLabel('Got out of bed').fill('07:20');
  await editor.getByRole('button',{name:'Save sleep'}).click();
  await expect(editor).toBeHidden();
  expect((await stored()).sleep.find(x=>x.day==='2026-12-09')).toMatchObject({onset:'23:30',wake:'07:00',rise:'07:20'});
  await nav.getByRole('button',{name:'Balance',exact:true}).click();
  await studio.getByRole('button',{name:'Sleep',exact:true}).click();
  await expect(studio.getByText('7h 30m average')).toBeVisible();
  await studio.getByRole('button',{name:/Edit sleep for Wednesday, December 9/}).click();
  await expect(editor.getByLabel('Fell asleep')).toHaveValue('23:30');
  await editor.getByLabel('Fell asleep').fill('22:00');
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
  await editor.getByLabel('Timing').selectOption('repeat');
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
  await editor.getByRole('slider').fill('5');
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

test('installed Balance opts in from Appearance and switches back with the same local records',async({page})=>{
  await page.setViewportSize({width:320,height:568});
  await boot(page,'light',false,true);
  await page.locator('#appearanceButton').click();
  await page.getByRole('button',{name:'Try the new Balance'}).click();
  const studio=page.locator('#balance-studio'), editor=studio.getByRole('dialog');
  await expect(studio.getByRole('navigation')).toBeVisible();
  await expect(studio.getByText('Local only',{exact:true})).toBeVisible();
  await studio.getByRole('button',{name:'Log moment',exact:true}).click();
  await editor.getByRole('textbox',{name:'Name',exact:true}).fill('Fictional opt-in save');
  expect(await page.evaluate(()=>[hasDrafts(),activeField(),releaseSafe()])).toEqual([true,true,false]);
  await editor.getByRole('button',{name:'Save moment',exact:true}).click();
  await expect(editor).toBeHidden();
  expect(await page.evaluate(()=>hasDrafts())).toBe(false);
  await page.goto('/');
  await expect(studio.getByText('Fictional opt-in save',{exact:true})).toBeVisible();
  await studio.getByRole('button',{name:'Settings',exact:true}).click();
  await studio.getByRole('button',{name:'Dark',exact:true}).click();
  await expect(studio).toHaveAttribute('data-theme','dark');
  await studio.getByRole('link',{name:'Daylight, sound, backup and more'}).click();
  await expect(page.locator('#settingsButton')).toHaveAttribute('aria-pressed','true');
  await expect(studio).toHaveCount(0);
  await page.reload();
  expect(await page.evaluate(()=>[localStorage.getItem('balance-interface-v1'),JSON.parse(localStorage.getItem('balance-local-v01')).log.some(x=>x.name==='Fictional opt-in save')])).toEqual([null,true]);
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
  await expect(studio).toHaveCount(0);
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
    await studio.getByRole('link',{name:'Current app'}).click();
    await expect(page.locator('#nav')).toBeVisible();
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
  await expect(studio.locator('[data-night="2026-12-09"] .sleep-joined')).toHaveCount(1);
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
  await editor.getByLabel('Who is this for?').selectOption('us');
  await editor.getByLabel('Timing').selectOption('repeat');
  await editor.getByRole('button',{name:'Every 2 weeks'}).click();
  await editor.getByRole('button',{name:'Save ritual'}).click();
  const card=studio.locator('.ritual-row').filter({hasText:'Fictional tea ritual'});
  await expect(card).toContainText('Every 14 days');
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
  await nav.getByRole('button',{name:'Actions',exact:true}).click();
  await studio.getByText('Routine & household tools',{exact:true}).click();
  await studio.getByRole('link',{name:'Daily routines'}).click();
  await expect(page.locator('.studio-return')).toBeVisible();
  await expect(page.locator('#view')).toContainText(/Today.s foundation/i);
  expect(await page.evaluate(()=>localStorage.getItem('balance-interface-v1'))).toBe('new');
  await page.getByRole('link',{name:'Return to new Balance'}).click();
  await expect(nav).toBeVisible();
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
