'use strict';
(async () => {
  const q=id=>document.getElementById(id);
  const status=message=>{q('status').textContent=message};
  const production='https://balance-one-key.wintry-orbit-6576.chatgpt.site';
  const ordinary=new URLSearchParams(location.search).get('mode')==='ordinary';
  const supported=location.origin===production||['127.0.0.1','localhost'].includes(location.hostname)||(ordinary&&location.origin==='https://jonnyzavala.github.io'&&location.pathname.startsWith('/balance/'));
  if(!supported){
    status('Open this private view from the Balance app.');return;
  }
  const sections=ordinary?['check-in','trends','report','clinical','lifestyle']:['check-in','trends','report'];
  const requested=sections.includes(location.hash.slice(1))?location.hash.slice(1):'check-in';
  if(window.parent===window){
    if(ordinary){status('Open check-ins inside Balance.');return;}
    location.replace('/?'+(location.origin===production?'':'owner=1&')+'private='+requested);return;
  }
  let bridge;
  try{if(window.parent.location.origin===location.origin)bridge=window.parent.BalanceOwnerBridge;}catch{}
  if(ordinary?(!bridge?.ordinaryEnabled||!bridge.ordinaryOpen()):(!bridge?.enabled||typeof bridge.rpc!=='function'||typeof bridge.getWorkspace!=='function')){
    status('Return to Balance to open your private space.');return;
  }
  const parentRoot=window.parent.document.documentElement;
  const inheritTheme=()=>{
    const selected=parentRoot.dataset.theme;
    document.documentElement.dataset.theme=['light','dark'].includes(selected)?selected:(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light');
  };
  inheritTheme();
  const themeObserver=new MutationObserver(inheritTheme);
  themeObserver.observe(parentRoot,{attributes:true,attributeFilter:['data-theme']});
  window.addEventListener('pagehide',()=>themeObserver.disconnect());
  window.addEventListener('pageshow',()=>{
    inheritTheme();themeObserver.observe(parentRoot,{attributes:true,attributeFilter:['data-theme']});
  });
  q('returnBalance').onclick=()=>{lock();bridge.close()};
  q('connectBalance').onclick=()=>{lock();bridge.openSync()};
  const metrics=['mood','energy','anxiety'],clinicians=['therapist','psychiatrist'];
  const label=key=>key[0].toUpperCase()+key.slice(1);
  const scope='balance/personal-checkins/v1';
  const pad=n=>String(n).padStart(2,'0');
  const localStamp=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())+'T'+pad(d.getHours())+':'+pad(d.getMinutes());
  const stampValid=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(s)&&Number.isFinite(Date.parse(s+'Z'))&&new Date(s+'Z').toISOString().slice(0,16)===s;
  const dateLabel=s=>s.replace('T',' ');
  const API=BalanceOwnerVaultCrypto,legacyAPI=BalancePrivateRecordEnvelope;
  let client=null,secret=false,records=[],generation=0,busy=false,idle,editingId=null,historyRows=[];
  let setupKey='',rotationKey='',pendingBackup=null,pendingImport=null,importToken=0,payloadExtras={};
  let contexts=[],pendingContext=null,contextFileToken=0;
  let topics=[],appointments=[],vaultVersion=1,clinician='therapist',topicEditing=null,visibleTopics=[],visibleVisits=[];
  const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  const sectionTargets={'check-in':'editor',trends:'ratings',report:'reportSetup',...(ordinary?{clinical:'clinical',lifestyle:'lifestyle'}:{})};
  const focusedWellbeing=ordinary&&['report','clinical','lifestyle'].includes(requested);
  if(focusedWellbeing)document.documentElement.dataset.focusedWellbeing='true';
  let activeSection=requested,reportFromAgenda=false;
  const personalReport=()=>ordinary;
  const topicDiscussed=t=>ordinary?t.recipients.some(c=>t.discussed[c]):!!t.discussed[clinician];
  function openRequestedSection(){
    const section=location.hash.slice(1);
    if(Object.hasOwn(sectionTargets,section))activeSection=section;
    document.querySelectorAll('[data-section]').forEach(link=>{
      if(link.dataset.section===activeSection)link.setAttribute('aria-current','location');else link.removeAttribute('aria-current');
    });
    q('reportGateHint').hidden=activeSection!=='report';
    if(!secret)return false;
    if(!q('sheet').hidden)closeReport(false);
    q('content').hidden=false;
    if(focusedWellbeing){
      bridge.setOrdinaryTitle?.(activeSection);
      q('returnAgenda').hidden=activeSection!=='report'||!reportFromAgenda;
      q('close').textContent=ordinary?'Change dates':'Edit selection';
      const targetId=sectionTargets[activeSection];
      for(const id of ['editor','ratings','lifestyle','clinical','reportSetup','recovery'])q(id).hidden=id!==targetId;
      const dateControls=q('reportDateControls');
      if(activeSection==='lifestyle')q('lifestyle').querySelector('h2').after(dateControls);
      else q('reportClinician').after(dateControls);
      dateControls.hidden=!['report','lifestyle'].includes(activeSection);
      q('reportSince').hidden=ordinary||activeSection!=='report'||!clinicians.includes(q('reportClinician').value);
      if(activeSection==='clinical')q('clinicalDetails').open=true;
    }
    const target=q(sectionTargets[activeSection]);
    if(focusedWellbeing&&activeSection==='report'&&bridge.presentOrdinarySetup?.(target,q('status')))return true;
    target.focus({preventScroll:true});target.scrollIntoView({block:'start'});
    return true;
  }
  window.addEventListener('hashchange',openRequestedSection);
  document.querySelectorAll('[data-section]').forEach(link=>link.addEventListener('click',event=>{
    if(!secret)return;
    event.preventDefault();history.replaceState(null,'','#'+link.dataset.section);openRequestedSection();
  }));
  const dayValid=s=>typeof s==='string'&&stampValid(s+'T12:00');
  const today=()=>localStamp(new Date()).slice(0,10);
  const stringLimit=(s,max)=>typeof s==='string'&&s.length<=max;
  const unique=items=>new Set(items.map(r=>r.id)).size===items.length;
  const validTopic=t=>t&&stringLimit(t.id,100)&&stringLimit(t.text,1000)&&!!t.text.trim()&&dayValid(t.created)&&
    Array.isArray(t.recipients)&&t.recipients.length>0&&new Set(t.recipients).size===t.recipients.length&&t.recipients.every(c=>clinicians.includes(c))&&
    t.discussed&&typeof t.discussed==='object'&&clinicians.every(c=>typeof t.discussed[c]==='boolean')&&
    clinicians.every(c=>t.recipients.includes(c)||!t.discussed[c]);
  const validVisit=v=>v&&stringLimit(v.id,100)&&clinicians.includes(v.clinician)&&dayValid(v.day)&&
    stringLimit(v.takeaways,2000)&&stringLimit(v.recommendations,2000);
  const contextGroups={sleep:['sleepMinutes','bedtime'],schedule:['workMarked','exception'],activity:['outdoor','morning','reading','art','gaming','connection','loggedMoments'],intention:['intention','ratedMoments']};
  const outdoorTimingKeys=['outdoorMinutes','outdoorTimedEntries','outdoorUntimedEntries'];
  const contextKeys=[...Object.values(contextGroups).flat(),...outdoorTimingKeys];
  function validContextValue(key,v){
    if(v===null)return true;
    if(['workMarked','exception','outdoor','morning','reading','art','gaming','connection'].includes(key))return typeof v==='boolean';
    if(key==='intention')return typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=10;
    if(key==='sleepMinutes')return Number.isInteger(v)&&v>0&&v<1440;
    if(key==='bedtime')return Number.isInteger(v)&&v>=0&&v<1440;
    if(key==='outdoorMinutes')return Number.isInteger(v)&&v>0&&v<=1440000000;
    if(key==='outdoorTimedEntries'||key==='outdoorUntimedEntries')return Number.isInteger(v)&&v>=0&&v<=1000000;
    return Number.isInteger(v)&&v>0&&v<=1000000;
  }
  function validOutdoorTiming(row){
    if(!outdoorTimingKeys.some(key=>Object.hasOwn(row,key)))return true;
    if(!outdoorTimingKeys.every(key=>Object.hasOwn(row,key)))return false;
    const minutes=row.outdoorMinutes,timed=row.outdoorTimedEntries,untimed=row.outdoorUntimedEntries;
    if(row.outdoor===null)return minutes===null&&timed===null&&untimed===null&&row.loggedMoments===null;
    if(!Number.isInteger(timed)||!Number.isInteger(untimed)||!Number.isInteger(row.loggedMoments)||timed+untimed>row.loggedMoments)return false;
    if(row.outdoor===false)return minutes===null&&timed===0&&untimed===0;
    return row.outdoor===true&&timed+untimed>0&&(timed>0?Number.isInteger(minutes)&&minutes>=timed&&minutes<=timed*1440:minutes===null);
  }
  function validContext(row,allowOutdoorTiming=true){
    if(!row||typeof row!=='object'||Array.isArray(row)||!dayValid(row.day)||row.day>today())return false;
    const fields=Object.keys(row).filter(k=>k!=='day');
    return fields.length>0&&fields.every(k=>contextKeys.includes(k)&&(allowOutdoorTiming||!outdoorTimingKeys.includes(k))&&validContextValue(k,row[k]))&&validOutdoorTiming(row);
  }
  function validContexts(rows,max=3660,allowOutdoorTiming=true){
    return Array.isArray(rows)&&rows.length<=max&&rows.every(row=>validContext(row,allowOutdoorTiming))&&new Set(rows.map(r=>r.day)).size===rows.length;
  }
  function parseTransfer(text){
    const x=JSON.parse(text),version=x?.format==='balance-lifestyle-summary-v1'?1:x?.format==='balance-lifestyle-summary-v2'?2:0;
    if(!x||!version||Object.keys(x).some(k=>!['format','groups','rows'].includes(k))||
      !Array.isArray(x.groups)||!x.groups.length||new Set(x.groups).size!==x.groups.length||!x.groups.every(g=>Object.hasOwn(contextGroups,g))||
      !validContexts(x.rows,90,version===2)||!x.rows.length)throw Error('Invalid lifestyle summary');
    const expected=x.groups.flatMap(g=>g==='activity'&&version===2?[...contextGroups[g],...outdoorTimingKeys]:contextGroups[g]);
    if(!x.rows.every(r=>Object.keys(r).length===expected.length+1&&expected.every(k=>Object.hasOwn(r,k))))throw Error('Invalid fields');
    return x;
  }
  function decode(text){
    const data=JSON.parse(text);
    if(!data||![1,2,3,4].includes(data.version)||!Array.isArray(data.records)||!data.records.every(r=>r&&stampValid(r.when)&&
        typeof r.id==='string'&&(r.note===undefined||typeof r.note==='string'&&r.note.length<=1000)&&metrics.every(k=>r[k]===null||(Number.isInteger(r[k])&&r[k]>=0&&r[k]<=10))&&
        metrics.some(k=>r[k]!==null))||!unique(data.records))throw Error('Invalid records');
    if(data.version===1)return {...data,version:1,records:data.records,topics:[],appointments:[],contexts:[]};
    if(!Array.isArray(data.topics)||!data.topics.every(validTopic)||!unique(data.topics)||
      !Array.isArray(data.appointments)||!data.appointments.every(validVisit)||!unique(data.appointments))throw Error('Invalid clinician records');
    if(data.version>=3&&!validContexts(data.contexts,3660,data.version>=4))throw Error('Invalid lifestyle records');
    return {...data,contexts:data.version>=3?data.contexts:[]};
  }
  async function gate(){
    if(ordinary)return;
    const epoch=generation,connected=bridge.connected();
    q('gateTitle').textContent='Your private space';
    q('connectBalance').hidden=connected;q('unlock').hidden=!connected;q('setupStart').hidden=true;
    q('gateRecovery').hidden=!connected||!bridge.getWorkspace();
    q('enter').disabled=!connected;
    q('help').textContent=connected?'Enter your Balance key to unlock private check-ins and reports.':'Connect this device to your Balance workspace to open your private space.';
    q('reportGateHint').hidden=location.hash!=='#report';
    if(!connected)return;
    try{
      const info=await bridge.rpc('info',{});if(epoch!==generation||secret)return;
      if(info.workspace!==bridge.getWorkspace()||typeof info.exists!=='boolean')throw Error();
      q('setupStart').hidden=info.exists;
      q('help').textContent=info.exists?'Enter your saved Balance key. Your private records are encrypted on your devices before they sync.':'Create and save one Balance key for private check-ins, reports, and your own devices. An earlier report vault can be imported after setup.';
      q('unlock').hidden=!info.exists;
    }catch{if(epoch===generation)q('help').textContent='Enter your Balance key to try the encrypted copy saved on this device. Cloud access is currently unavailable.';}
  }
  function clearSetup(){setupKey='';q('setupKey').value=q('verifySetupKey').value='';q('setupPanel').hidden=true;q('createVault').disabled=true;}
  function clearRotation(){rotationKey='';q('rotationKey').value=q('verifyRotationKey').value='';q('rotationPanel').hidden=true;q('rotateKey').disabled=true;}
  function clearImport(){pendingBackup=pendingImport=null;importToken++;q('importFile').value=q('importKey').value='';q('importReview').textContent='';q('reviewImport').disabled=true;q('confirmImport').hidden=true;}
  function adopt(data){
    records=data.records;topics=data.topics;appointments=data.appointments;contexts=data.contexts;vaultVersion=data.version;
    payloadExtras=Object.fromEntries(Object.entries(data).filter(([key])=>!['version','records','topics','appointments','contexts'].includes(key)));
  }
  async function showUnlocked(epoch){
    const decoded=decode(await client.read());if(epoch!==generation)return false;
    adopt(decoded);secret=true;clearSetup();q('unlock').reset();
    q('gate').hidden=true;q('content').hidden=q('lock').hidden=q('syncNow').hidden=q('ownerToolbar').hidden=false;
    q('period').value='7';q('customDates').hidden=true;resetReportSetup();setupScales();resetTopic();q('visitForm').reset();q('visitDate').value=today();
    if(ordinary){q('clinical').querySelector('h2').textContent='Discussion agenda';q('clinical').querySelector('.clinician-switch').hidden=true;q('topicEditor').querySelector('.recipient-options').hidden=true;q('visitKindLabel').hidden=false;q('bulkTopicText').placeholder='One discussion topic per line';q('bulkTopicHelp').textContent='Paste one topic per line. Existing exact matches are preserved.';q('visitFollowupHelp').textContent='Follow-up topics are added to your unified agenda.';q('lock').hidden=true;q('recovery').hidden=true;q('bulkTopics').hidden=false;q('sleepReportOption').hidden=false;q('reportMetric').querySelector('[value=all]').hidden=false;q('reportMetric').value='all';}
    if(focusedWellbeing){q('ownerToolbar').hidden=true;document.querySelector('.chapter').hidden=true;document.querySelector('.section-switch').hidden=true;for(const [id,title,detail] of [['includeSummary','Average ratings','Mean mood, energy and anxiety.'],['includeChart','Trend graph','How recorded ratings change over time.'],['includeTable','Individual readings','Dated numerical check-ins.'],['includeTopics','Discussion topics','Only the topics you explicitly select.'],['includeContext','Lifestyle comparisons','Selected sleep, schedule and activity factors.']]){const input=q(id),label=input.closest('label'),text=document.createElement('span'),small=document.createElement('small');text.textContent=title;small.textContent=detail;text.append(small);label.replaceChildren(input,text);}q('sinceVisit').textContent='Prepare report since last appointment';}
    if(ordinary&&requested==='report'){
      const range=bridge.takeReportRange?.();
      if(range&&datePresets.includes(range.range)&&dayValid(range.from)&&dayValid(range.through)&&range.from<=range.through&&range.through<=today()){
        q('period').value=range.range;
        q('customDates').hidden=range.range!=='custom';
        if(range.range==='custom'){q('from').value=range.from;q('through').value=range.through;}
      }
    }
    render();renderClinical();renderSync(client.getSnapshot());activity();
    if(!openRequestedSection())q('editor').focus({preventScroll:true});
    return true;
  }
  function renderSync(snapshot){
    const labels={locked:'Locked',local:'Saved copy · not synced',syncing:'Syncing',synced:'Private records synced',pending:'Saved on this device',offline:'Offline · saved here',conflict:'Two copies need review',error:'Sync needs attention'};
    q('syncStatus').textContent=ordinary?({local:'On this device',synced:'Balance synced',pending:'Saved · sync pending',offline:'Offline · saved here',conflict:'Review sync in Balance'}[snapshot.status]||'Sync needs attention'):(labels[snapshot.status]||'Locked');q('syncStatus').dataset.state=snapshot.status;
    q('syncNow').disabled=snapshot.busy||snapshot.locked;
    const conflict=!ordinary&&!!snapshot.conflict&&!snapshot.locked;
    q('conflictPanel').hidden=!conflict;
    const changed=conflict&&snapshot.conflict.keyEpoch!==snapshot.keyEpoch;
    q('conflictText').textContent=changed?'Your Balance key changed on another device. Save a backup of this copy before opening the cloud copy with the current key.':'This device and another device both changed private records. Neither copy has replaced the other.';
    q('conflictKeyLabel').hidden=!changed;q('keepLocal').disabled=snapshot.busy||changed;
    q('useCloud').disabled=snapshot.busy;q('generateRotation').disabled=snapshot.busy||snapshot.pending||conflict||snapshot.locked;
    q('rotateKey').disabled=snapshot.busy||snapshot.pending||conflict||!rotationKey||q('verifyRotationKey').value.trim()!==rotationKey;
    q('listRecovery').hidden=!snapshot.recoveryCount;
    q('cancelSetup').disabled=q('cancelRotation').disabled=busy||snapshot.busy;
  }
  function hasDrafts(){
    return !!editingId||!!q('note').value.trim()||!!q('scales').querySelector('input[type=checkbox]:checked')||
      !!q('topicText').value.trim()||!!q('visitTakeaways').value.trim()||!!q('visitRecommendations').value.trim()||!!q('visitFollowup').value.trim();
  }
  async function reloadRecords(epoch){
    const data=decode(await client.read());if(epoch!==generation)return false;
    adopt(data);setupScales();resetTopic();q('visitForm').reset();q('visitDate').value=today();render();renderClinical();return true;
  }
  function lock(){
    generation++;clearTimeout(idle);secret=false;client?.lock();records=[];topics=[];appointments=[];contexts=[];payloadExtras={};pendingContext=null;contextFileToken++;vaultVersion=1;clinician='therapist';topicEditing=null;visibleTopics=[];visibleVisits=[];clearSetup();clearRotation();clearImport();q('unlock').reset();q('conflictKey').value=q('currentMaster').value='';q('recoveryList').replaceChildren();q('lockedRecoveryList').replaceChildren();
    closeReport(false);for(const id of ['report','history','chart','topicList','appointmentList'])q(id).replaceChildren();
    excludedRatings.clear();includedTopics.clear();resetReportSetup();resetContextUI();
    q('topicForm').reset();q('visitForm').reset();q('topicEditor').open=q('visitEditor').open=q('clinicalDetails').open=false;q('openCount').textContent='';q('sinceHint').textContent='Appointment dates can be used to set the rating report range.';
    editingId=null;historyRows=[];q('rating').reset();q('noteDetails').open=false;q('scales').replaceChildren();q('from').value=q('through').value='';q('content').hidden=q('lock').hidden=q('syncNow').hidden=q('ownerToolbar').hidden=true;q('gate').hidden=false;q('recovery').open=q('importDetails').open=q('keySettings').open=q('gateRecovery').open=false;status('');
    if(client)gate().catch(()=>status('Private access is currently unavailable.'));
  }
  const activity=()=>{clearTimeout(idle);if(secret&&!ordinary)idle=setTimeout(lock,5*60*1000)};
  document.addEventListener('pointerdown',activity);document.addEventListener('keydown',activity);
  window.addEventListener('pagehide',lock);
  let printing=false, reportFile=null, images=null, exportRows=[], exportOptions=null;
  const excludedRatings=new Set(),includedTopics=new Set();
  const downloadUrls=[];
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&!printing&&!ordinary)lock()});
  q('lock').onclick=lock;
  function setupScales(row=null){
    editingId=row?.id??null;q('editorTitle').textContent=row?'Edit check-in':'New check-in';
    q('saveRating').textContent=row?'Save changes':'Save check-in';q('cancelEdit').hidden=!row;
    q('note').value=row?.note??'';q('noteDetails').open=!!row?.note;
    q('scales').replaceChildren();
    for(const key of metrics){
      const div=document.createElement('div');div.className='scale '+key;
      const ticks=Array.from({length:11},(_,value)=>'<span'+(value%5===0?' class="major"':'')+'>'+(value%5===0?'<b>'+value+'</b>':'')+'</span>').join('');
      div.innerHTML='<label><input type="checkbox"><span>'+label(key)+'</span><output>—</output></label><div class="scale-control"><input type="range" min="0" max="10" step="1" value="5" disabled aria-label="'+label(key)+' rating"><div class="scale-ticks" aria-hidden="true">'+ticks+'</div></div>';
      const [include,range]=div.querySelectorAll('input'),out=div.querySelector('output');
      range.name=key;include.checked=row?.[key]!=null;range.disabled=!include.checked;range.value=row?.[key]??5;out.value=include.checked?range.value:'—';include.onchange=()=>{range.disabled=!include.checked;out.value=include.checked?range.value:'—'};
      range.oninput=()=>{out.value=range.value};q('scales').append(div);
    }
    q('when').value=row?.when??localStamp(new Date());
  }
  function bounds(){
    const today=localStamp(new Date()).slice(0,10), period=q('period').value;
    if(period==='custom'){
      const start=q('from').value,end=q('through').value;
      return start&&end&&start<=end&&end<=today?{start,end}:null;
    }
    const first=new Date();first.setDate(first.getDate()-Number(period)+1);
    return {start:period==='all'?'':localStamp(first).slice(0,10),end:today};
  }
  function selected(){
    const b=bounds();if(!b)return [];
    return records.filter(r=>r.when.slice(0,10)>=b.start&&r.when.slice(0,10)<=b.end).sort((a,b)=>b.when.localeCompare(a.when));
  }
  function table(rows,editable=false){
    return '<table><thead><tr><th>Local date &amp; time</th>'+metrics.map(k=>'<th>'+label(k)+'</th>').join('')+(editable?'<th>Manage</th>':'')+'</tr></thead><tbody>'+
      rows.map((r,i)=>'<tr><td>'+dateLabel(r.when)+(editable&&r.note?'<small class="record-note">'+esc(r.note)+'</small>':'')+'</td>'+metrics.map(k=>'<td>'+(r[k]??'—')+'</td>').join('')+(editable?'<td><button class="record-edit" data-edit="'+i+'" aria-label="Edit check-in '+dateLabel(r.when)+'">Edit</button><button class="record-remove" data-remove="'+i+'" aria-label="Remove check-in '+dateLabel(r.when)+'">Remove</button></td>':'')+'</tr>').join('')+'</tbody></table>';
  }
  function chart(rows,keys=metrics,mode='daily',showSummary=true,range=null,personalAxis=false){
    if(!rows.length)return '<p>No check-ins in this period.</p>';
    if(!keys.length)return '<p>Select a metric to display.</p>';
    const buckets=new Map();
    for(const r of rows){
      const day=r.when.slice(0,10);
      if(!buckets.has(day))buckets.set(day,Object.fromEntries(metrics.map(k=>[k,[]])));
      for(const k of metrics)if(r[k]!==null)buckets.get(day)[k].push(r[k]);
    }
    const days=[...buckets.keys()].sort(),individual=mode==='individual';
    const timestamps=rows.map(r=>Date.parse(r.when+'Z'));
    const startDay=range?.start||days[0],endDay=range?.end||days.at(-1);
    const first=range?Date.parse(startDay):individual?Math.min(...timestamps):Date.parse(days[0]);
    const last=range?Date.parse(endDay)+(individual?86399999:0):individual?Math.max(...timestamps):Date.parse(days.at(-1));
    const x=value=>first===last?170:26+288*(value-first)/(last-first),y=value=>122-value*10;
    const guides=[0,5,10].map(v=>'<path class="guide" d="M24 '+y(v)+'H318"/><text x="4" y="'+(y(v)+3)+'">'+v+'</text>').join('');
    const traces=keys.map(k=>{
      if(individual)return rows.filter(r=>r[k]!==null).map(r=>'<circle class="'+k+'" cx="'+x(Date.parse(r.when+'Z'))+'" cy="'+y(r[k])+'" r="3"><title>'+dateLabel(r.when)+' '+label(k)+' '+r[k]+'</title></circle>').join('');
      let previous;return days.map(day=>{
        const values=buckets.get(day)[k];if(!values.length){previous=null;return '';}
        const value=values.reduce((a,b)=>a+b,0)/values.length,px=x(Date.parse(day)),py=y(value);
        const mid=previous?(previous.x+px)/2:0;
        const line=previous&&Date.parse(day)-Date.parse(previous.day)===86400000?'<path class="trace '+k+'" d="M'+previous.x+' '+previous.y+' C'+mid+' '+previous.y+' '+mid+' '+py+' '+px+' '+py+'"/>':'';
        previous={day,x:px,y:py};return line+'<circle class="'+k+'" cx="'+px+'" cy="'+py+'" r="3"><title>'+day+' '+label(k)+' '+value.toFixed(1)+'</title></circle>';
      }).join('');
    }).join('');
    const summary=keys.map(k=>{
      const values=rows.filter(r=>r[k]!==null);
      if(!showSummary)return '<span class="'+k+'"><strong>'+label(k)+'</strong></span>';
      const avg=values.length?(values.reduce((s,r)=>s+r[k],0)/values.length).toFixed(1):null;
      return '<span class="metric-card '+k+'"><strong>'+label(k)+'</strong><b>'+(avg===null?'—':avg+'<small> / 10</small>')+'</b><small>'+values.length+' rated</small></span>';
    }).join('');
    let ticks=startDay===endDay?'<text x="170" y="146" text-anchor="middle">'+startDay+'</text>':'<text x="22" y="146">'+startDay+'</text><text x="316" y="146" text-anchor="end">'+endDay+'</text>';
    if(personalAxis){
      const axis=BalanceReportLayout.personalDayAxis(startDay,endDay);
      ticks=axis.ticks.map(day=>'<path class="report-day-mark" d="M'+x(Date.parse(day))+' 122v4" stroke="currentColor" opacity=".45"/>').join('')+
        axis.labels.map(mark=>{const px=Math.max(20,Math.min(310,x(Date.parse(mark.day))));return '<g class="report-axis-label" data-chart-day="'+mark.day+'"><text x="'+px+'" y="141" text-anchor="middle" style="font-size:9px">'+mark.weekday+'</text><text class="chart-date" x="'+px+'" y="152" text-anchor="middle" style="font-size:9px">'+mark.date+'</text></g>';}).join('');
    }
    const description=individual?'Individual readings':'Daily averages';
    return (showSummary?'<p class="chart-caption">Average per recorded check-in</p><div class="metric-summary">'+summary+'</div><p class="chart-caption">'+description+' · 0–10</p>':'<p>'+description+' · 0–10</p><div class="legend">'+summary+'</div>')+
      '<svg viewBox="0 0 330 '+(personalAxis?160:150)+'" role="img" aria-label="'+(individual?'Individual':'Daily')+' mood, energy and anxiety ratings">'+guides+traces+ticks+'</svg>'+
      (showSummary?'<p class="chart-caption chart-missing">Blank dates and gaps mean no rating recorded. A recorded zero is a valid rating.</p>':'');
  }
  function render(){
    const b=bounds(),rows=selected();historyRows=rows;
    q('rangeError').hidden=!!b;q('rangeError').textContent=b?'':'Choose a start and end date in order, through today.';
    q('preview').disabled=busy||!b||!secret;
    const keys=[...q('series').querySelectorAll('input:checked')].map(i=>i.value).filter(k=>metrics.includes(k));
    q('chart').innerHTML=b?chart(rows,keys,q('chartMode').value,true,b):'';q('history').innerHTML=rows.length?table(rows,true):'';
    renderReportSetup();renderContext();
  }
  const datePresets=['7','14','30','90','all','custom'];
  function syncReportPreset(){if(!focusedWellbeing)return;const k=q('period').value,index=datePresets.indexOf(k);q('reportDatePreset').hidden=false;q('reportPeriod').value=String(Math.max(0,index));const label=k==='all'?'All dates':k==='custom'?'Custom dates':k+' days';q('reportPeriodValue').textContent=label;q('reportPeriod').setAttribute('aria-valuetext',label);q('reportCustomDates').hidden=k!=='custom';q('reportDatePreset').querySelectorAll('[data-report-range]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.reportRange===k)));}
  function chooseReportRange(k){if(!secret||!datePresets.includes(k))return;q('period').value=k;q('period').onchange();}
  q('reportPeriod').oninput=()=>{const k=datePresets[Number(q('reportPeriod').value)];q('reportPeriodValue').textContent=k==='all'?'All dates':k==='custom'?'Custom dates':k+' days';};
  q('reportPeriod').onchange=()=>chooseReportRange(datePresets[Number(q('reportPeriod').value)]);
  q('reportDatePreset').onclick=event=>{const button=event.target.closest('[data-report-range]');if(button)chooseReportRange(button.dataset.reportRange);};
  q('period').onchange=()=>{
    const custom=q('period').value==='custom';q('customDates').hidden=!custom;
    if(custom&&!q('from').value){const d=new Date();d.setDate(d.getDate()-13);q('from').value=localStamp(d).slice(0,10);q('through').value=localStamp(new Date()).slice(0,10);}
    render();
  };
  for(const id of ['from','through','series','chartMode'])q(id).onchange=render;
  for(const id of ['reportFrom','reportThrough'])q(id).onchange=()=>{
    if(!secret)return;
    q('period').value='custom';q('customDates').hidden=false;
    q('from').value=q('reportFrom').value;q('through').value=q('reportThrough').value;
    render();
  };
  q('cancelEdit').onclick=()=>setupScales();
  q('history').onclick=async event=>{
    const button=event.target.closest('button');if(!button||!secret||busy)return;
    const row=historyRows[Number(button.dataset.edit??button.dataset.remove)];if(!row)return;
    if(button.hasAttribute('data-edit')){
      setupScales(row);q('editor').scrollIntoView({block:'start'});q('editor').focus({preventScroll:true});return;
    }
    if(button.hasAttribute('data-remove')&&window.confirm('Remove this check-in? This cannot be undone.')){
      const saved=await saveRecords(records.filter(r=>r.id!==row.id),'Check-in removed.');
      if(saved&&editingId===row.id)setupScales();
    }
  };
  async function saveRecords(next,message){return saveVault(next,topics,appointments,message,vaultVersion);}
  async function saveVault(next,nextTopics,nextAppointments,message,version=Math.max(2,vaultVersion),nextContexts=contexts){
    if(!secret||busy)return false;
    version=Math.max(version,vaultVersion);
    busy=true;const epoch=generation;q('preview').disabled=true;q('saveRating').disabled=true;
    try{
      const payload=version===1?{...payloadExtras,version:1,records:next}:{...payloadExtras,version,records:next,topics:nextTopics,appointments:nextAppointments,...(version>=3?{contexts:nextContexts}:{})};
      decode(JSON.stringify(payload));
      const snapshot=await client.save(JSON.stringify(payload));if(epoch!==generation)return false;
      records=next;topics=nextTopics;appointments=nextAppointments;contexts=nextContexts;vaultVersion=version;render();renderClinical();
      status(message+(snapshot.pending?(ordinary?' Saved on this device; Balance sync is pending.':' Saved encrypted on this device; cloud sync is pending.'):snapshot.status==='synced'?' Synced privately.':''));return true;
    }catch{if(epoch===generation)status(ordinary?'Could not save this change. Your previous records are retained. Review sync in Balance or reopen wellbeing.':'Could not save this change. Your saved copies remain intact. Resolve any sync conflict or lock and reopen after another tab changes records.');return false;}
    finally{busy=false;q('saveRating').disabled=false;q('preview').disabled=!secret||!bounds();}
  }
  function resetContextUI(){
    q('contextFile').value='';q('contextReview').textContent='';q('contextImport').hidden=true;q('contextClear').hidden=true;
    q('contextCoverage').textContent='';q('contextComparison').replaceChildren();q('contextDetails').open=false;
    q('compareMetric').value='mood';q('compareFactor').value='sleep';
  }
  const contextLabels={sleep:'Sleep timing and duration',schedule:'Workday and exception flags',activity:'Activity indicators',intention:'Daily intention average'};
  q('contextFile').onchange=async event=>{
    if(!secret||busy)return;
    const token=++contextFileToken,epoch=generation,file=event.target.files[0];
    pendingContext=null;q('contextImport').hidden=true;q('contextReview').textContent='';
    if(!file)return;
    try{
      if(file.size>256*1024)throw Error('Too large');
      const candidate=parseTransfer(await file.text());
      if(!secret||epoch!==generation||token!==contextFileToken)return;
      pendingContext=candidate;
      const dates=candidate.rows.map(r=>r.day).sort();
      q('contextReview').textContent=candidate.rows.length+' dated summaries ('+dates[0]+' through '+dates.at(-1)+'). '+candidate.groups.map(g=>contextLabels[g]+(g==='activity'&&candidate.format==='balance-lifestyle-summary-v2'?' and recorded outdoor time':'')).join(', ')+'. Matching dates update only the selected categories.';
      q('contextImport').hidden=false;
    }catch{if(epoch===generation&&token===contextFileToken)q('contextReview').textContent='Invalid or unsupported summary. Existing records were not changed.';}
  };
  q('contextImport').onclick=async()=>{
    if(!secret||busy||!pendingContext)return;
    const candidate=pendingContext,merged=new Map(contexts.map(r=>[r.day,r]));
    for(const r of candidate.rows){
      const row={...merged.get(r.day),...r};
      // A legacy activity replacement has no duration information. Do not retain an old total for its new activity flags.
      if(candidate.format==='balance-lifestyle-summary-v1'&&candidate.groups.includes('activity'))outdoorTimingKeys.forEach(key=>delete row[key]);
      merged.set(r.day,row);
    }
    const next=[...merged.values()].sort((a,b)=>a.day.localeCompare(b.day));
    if(!validContexts(next)){q('contextReview').textContent='Too many or invalid summaries. Existing records were not changed.';return;}
    const version=candidate.format==='balance-lifestyle-summary-v2'&&candidate.groups.includes('activity')?4:3;
    if(await saveVault(records,topics,appointments,'Lifestyle summaries imported.',version,next)){
      pendingContext=null;q('contextFile').value='';q('contextReview').textContent=ordinary?'Imported into Balance. Remove the transfer file.':'Imported into the encrypted vault. Remove the unencrypted transfer file.';q('contextImport').hidden=true;
    }
  };
  q('contextClear').onclick=async()=>{
    if(!secret||busy||!contexts.length||!window.confirm('Remove all imported lifestyle summaries? Ratings and clinician records will stay intact.'))return;
    if(await saveVault(records,topics,appointments,'Lifestyle summaries removed.',3,[])){pendingContext=null;q('contextFile').value='';q('contextReview').textContent='';q('contextImport').hidden=true;}
  };
  q('compareMetric').onchange=q('compareFactor').onchange=()=>renderContext();
  const {factorLabels,factorKey,outdoorTimingStatus}=BalanceReportLayout;
  function currentContexts(){
    if(!ordinary)return contexts;
    const b=bounds();if(!b)return [];
    try{return bridge.getLiveLifestyle(b.start,b.end).filter(r=>validContext(r));}catch{return [];}
  }
  function compareRows(rows,metric,factor,source=currentContexts()){return BalanceReportLayout.compareRows(rows,metric,factor,source);}
  function comparisonCards(result){
    return result.groups.map(g=>'<div class="compare-row '+esc(result.metric)+'"><div><strong>'+esc(g.name)+'</strong><small>'+g.count+' paired '+(g.count===1?'day':'days')+'</small></div><strong>'+(g.mean===null?'—':g.mean.toFixed(1)+'/10')+'</strong><progress aria-label="'+esc(g.name)+' mean rating" max="10" '+(g.mean===null?'hidden':'value="'+g.mean+'"')+'></progress></div>').join('');
  }
  function reportComparisons(rows){
    if(!q('includeContext').checked)return [];
    const source=currentContexts(),selectedMetrics=q('reportMetric').value==='all'?metrics:[q('reportMetric').value];
    return [...q('reportFactors').querySelectorAll('input:checked')].flatMap(f=>selectedMetrics.map(metric=>compareRows(rows,metric,f.value,source))).filter(s=>s&&(!ordinary||s.pairedDays>0)).map(({pairs,...summary})=>({...summary,...(ordinary?{finding:BalanceReportLayout.finding(summary)}:{})}));
  }
  function personalModel(b,rows=selected(),source=currentContexts()){
    const byDay=new Map(source.map(r=>[r.day,r]));
    const excluded=source.filter(r=>r.workMarked||r.exception).map(r=>({day:r.day,reason:r.exception?'Exception day':'Workday'}));
    const regular=source.filter(r=>!r.workMarked&&!r.exception);
    const routineRows=rows.filter(r=>{const d=byDay.get(r.when.slice(0,10));return d&&!d.workMarked&&!d.exception;});
    const nonException=source.filter(r=>!r.exception),comparisonRows=rows.filter(r=>{const d=byDay.get(r.when.slice(0,10));return d&&!d.exception;});
    const comparisons=Object.keys(factorLabels).filter(f=>f!=='exception').flatMap(f=>{
      const crossWork=f==='workMarked',context=crossWork?nonException:regular,rated=crossWork?comparisonRows:routineRows;
      return metrics.map(m=>compareRows(rated,m,f,context)).filter(BalanceReportLayout.supportedComparison).map(result=>{const {pairs,...r}=BalanceReportLayout.supportedGroups(result);return {...r,finding:BalanceReportLayout.finding(r)};});
    });
    const sleep=regular.filter(r=>Number.isInteger(r.sleepMinutes)&&r.sleepMinutes>0).map(r=>({day:r.day,minutes:r.sleepMinutes}));
    const activityKeys=[['outdoor','Outdoor time'],['morning','Morning routine'],['reading','Reading'],['art','Art'],['gaming','Intentional gaming'],['connection','Connection']];
    const activity=activityKeys.map(([key,name])=>({name,logged:regular.filter(r=>r[key]===true).length,observed:regular.filter(r=>typeof r[key]==='boolean').length})).filter(r=>r.observed>0);
    const rated=regular.filter(r=>Number.isFinite(r.intention)&&Number.isInteger(r.ratedMoments)&&r.ratedMoments>0);
    const count=rated.reduce((s,r)=>s+r.ratedMoments,0);
    const intention=count?{mean:rated.reduce((s,r)=>s+r.intention*r.ratedMoments,0)/count,count}:null;
    const agenda=[...topics].sort((a,b)=>Number(topicDiscussed(a))-Number(topicDiscussed(b))||b.created.localeCompare(a.created)).map(t=>({text:t.text,discussed:topicDiscussed(t)}));
    const schedule={regular:regular.length,work:excluded.filter(r=>r.reason==='Workday').length,exception:excluded.filter(r=>r.reason==='Exception day').length,excluded,excludedRatings:rows.length-routineRows.length};
    return {rows:routineRows.map(({when,mood,energy,anxiety})=>({when,mood,energy,anxiety})),options:{personal:true,modular:true,from:b.start,through:b.end,summary:true,chart:true,table:true,topics:agenda,comparisons,sleep,activity,intention,schedule}};
  }
  function personalReportMarkup(rows,o){
    const s=o.schedule,identities={'Wellbeing':['heart','wellbeing'],'Sleep patterns':['moon','sleep'],'Day coverage':['calendar','coverage'],'Intention':['compass','intention'],'Daily trends':['chart','wellbeing'],'Activity patterns':['spark','activity'],'Days excluded from routine':['calendar','coverage'],'Recorded sleep':['moon','sleep'],'Individual readings':['chart','wellbeing'],'Discussion agenda · all saved topics':['book','intention'],'How to read this report':['book','coverage']};
    const symbols={heart:'<path d="M20 8c0-5-6-6-8-1-2-5-8-4-8 1 0 4 8 10 8 10s8-6 8-10Z"/>',moon:'<path d="M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11Z"/>',calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 2v6m10-6v6M3 11h18"/>',compass:'<circle cx="12" cy="12" r="9"/><path d="m16 8-2 6-6 2 2-6Z"/>',chart:'<path d="M3 3v18h18M6 15l5-6 4 3 6-8"/>',spark:'<path d="M12 2c0 6 4 10 10 10-6 0-10 4-10 10 0-6-4-10-10-10 6 0 10-4 10-10Z"/>',book:'<path d="M12 6v14M3 4h4a5 5 0 0 1 5 3 5 5 0 0 1 5-3h4v14h-4a6 6 0 0 0-5 2 6 6 0 0 0-5-2H3Z"/>'};
    const icon=name=>'<svg class="personal-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">'+symbols[name]+'</svg>';
    const card=(title,body,wide=false,identity=identities[title]||['chart','wellbeing'])=>'<section class="report-comparison personal-card'+(wide?' personal-wide':'')+'" data-tone="'+identity[1]+'"><h2>'+icon(identity[0])+title+'</h2>'+body+'</section>';
    const compact=(title,body)=>card(title,body),wide=(title,body)=>card(title,body,true);
    const duration=n=>Math.floor(n/60)+'h '+n%60+'m';
    const score=metrics.map(k=>{const values=rows.filter(r=>r[k]!==null);return '<div class="personal-score '+k+'"><span>'+label(k)+': </span><strong>'+(values.length?(values.reduce((a,r)=>a+r[k],0)/values.length).toFixed(1)+' / 10':'—')+'</strong><small>'+values.length+' rated</small></div>';}).join('');
    const nights=o.sleep,avg=nights.length?Math.round(nights.reduce((a,r)=>a+r.minutes,0)/nights.length):null;
    let cards=compact('Wellbeing',score)+compact('Sleep patterns','<strong class="personal-value">'+(avg===null?'—':duration(avg)+' average')+'</strong><p>'+nights.length+' recorded nights</p><p class="quiet">Regular days; estimated duration.</p>');
    cards+=compact('Day coverage','<strong class="personal-value">'+s.regular+' regular days</strong><p>'+s.work+' workdays · '+s.exception+' exception days</p><small>'+s.excludedRatings+' check-ins outside routine averages</small>');
    cards+=compact('Intention',o.intention?'<strong class="personal-value">'+o.intention.mean.toFixed(1)+' / 10</strong><p>'+o.intention.count+' rated moments</p><small>Me · Us · Partner</small>':'<p>No rated regular-day moments.</p>');
    if(new Set(rows.map(r=>r.when.slice(0,10))).size>=2)cards+=wide('Daily trends',chart(rows,metrics,'daily',false,null,true));
    cards+=wide('Activity patterns',o.activity.length?'<div class="personal-activity">'+o.activity.map(r=>'<div><span>'+esc(r.name)+'</span><strong>'+r.logged+' / '+r.observed+'</strong><progress max="'+r.observed+'" value="'+r.logged+'" aria-label="'+esc(r.name+' days logged')+'"></progress></div>').join('')+'</div>':'<p>No activity records for regular days.</p>');
    const grouped=BalanceReportLayout.groupedComparisons(o.comparisons);
    if(grouped.length){cards+='<h2 class="personal-wide">Lifestyle comparisons</h2>'+grouped.map(item=>card(esc(item.name),item.results.map(r=>'<div class="personal-factor-metric '+r.metric+'"><h3>'+esc(label(r.metric))+'</h3>'+comparisonCards(r)+'<p class="report-finding">'+esc(r.finding)+'</p>'+(r.note?'<p class="quiet">'+esc(r.note)+'</p>':'')+'</div>').join(''),true,['chart','wellbeing'])).join('');}
    if(s.excluded.length)cards+=wide('Days excluded from routine','<ul class="personal-excluded">'+s.excluded.map(r=>'<li>'+esc(r.day)+' · '+esc(r.reason)+'</li>').join('')+'</ul>');
    if(nights.length)cards+=wide('Recorded sleep','<table><thead><tr><th>Following day</th><th>Sleep</th></tr></thead><tbody>'+nights.map(r=>'<tr><td>'+esc(r.day)+'</td><td>'+duration(r.minutes)+'</td></tr>').join('')+'</tbody></table>');
    if(rows.length)cards+=wide('Individual readings',table(rows));
    cards+=wide('Discussion agenda · all saved topics',o.topics.length?'<ul class="report-topic-preview">'+o.topics.map(t=>'<li>'+esc(t.text)+' <small>('+ (t.discussed?'Discussed':'Open')+')</small></li>').join('')+'</ul>':'<p>No saved topics.</p>');
    cards+=wide('How to read this report','<p>Regular-day statistics exclude workdays and exceptions. Workday comparisons retain non-exception workdays. Missing values are excluded, not treated as zero. Descriptive averages are not evidence of cause.</p>');
    return '<div class="personal-report-grid">'+cards+'</div>';
  }
  function personalSummaryMarkup(o){
    const s=o.schedule;
    return '<section class="report-comparison"><h2>Day coverage</h2><p>'+s.regular+' recorded regular days · '+s.work+' workdays · '+s.exception+' exception days</p><p>'+s.excludedRatings+' check-ins outside the regular-day averages. Workday comparisons use non-exception days only.</p>'+(s.excluded.length?'<ul>'+s.excluded.map(r=>'<li>'+esc(r.day)+' · '+esc(r.reason)+' (excluded from routine)</li>').join('')+'</ul>':'')+'</section>'+
      (o.activity.length?'<section class="report-comparison"><h2>Activity patterns</h2>'+o.activity.map(r=>'<p>'+esc(r.name)+' · '+r.logged+' / '+r.observed+' recorded days</p>').join('')+'</section>':'')+
      (o.intention?'<section class="report-comparison"><h2>Intention</h2><p><strong>'+o.intention.mean.toFixed(1)+' / 10</strong> · '+o.intention.count+' rated moments</p></section>':'');
  }
  function sleepReport(){
    return currentContexts().filter(r=>Number.isInteger(r.sleepMinutes)&&r.sleepMinutes>0).map(r=>({day:r.day,minutes:r.sleepMinutes})).sort((a,b)=>a.day.localeCompare(b.day));
  }
  function sleepReportMarkup(nights){
    if(!nights.length)return '';
    const avg=Math.round(nights.reduce((s,r)=>s+r.minutes,0)/nights.length),duration=n=>Math.floor(n/60)+'h '+n%60+'m';
    return '<section class="report-comparison"><h2>Sleep patterns</h2><p><strong>'+duration(avg)+' average</strong> · '+nights.length+' recorded nights</p><p class="quiet">Prior-night sleep duration, paired to the following day. Missing nights excluded; duration is an estimate.</p><table><thead><tr><th>Following day</th><th>Sleep</th></tr></thead><tbody>'+nights.map(r=>'<tr><td>'+esc(r.day)+'</td><td>'+duration(r.minutes)+'</td></tr>').join('')+'</tbody></table></section>';
  }
  function comparisonReportMarkup(summaries){
    if(!summaries.length)return '';
    return '<h2>Lifestyle comparisons</h2><p class="quiet">One mean rating per local day, based on the included check-ins. Missing context is excluded.</p>'+
      summaries.map(s=>'<section class="report-comparison"><h3>'+esc(s.factor)+' · '+esc(label(s.metric))+'</h3><p>'+s.pairedDays+' of '+s.ratedDays+' rated days included · '+(s.ratedDays-s.pairedDays)+' without usable context.</p>'+comparisonCards(s)+(s.finding?'<p class="report-finding">'+esc(s.finding)+'</p>':'')+(s.note?'<p class="quiet">'+esc(s.note)+'</p>':'')+(s.pairedDays<5?'<p class="quiet">Very few paired days; differences may be unreliable.</p>':'')+'</section>').join('')+
      '<p class="quiet">Descriptive averages only, not evidence of causation. Unmarked workdays are not confirmed days off. No matching activity entry does not establish absence. Sleep duration is a bedtime-to-wake estimate.</p>';
  }
  function resetContextReport(){
    q('includeContext').checked=false;q('reportContext').hidden=true;q('reportContext').open=false;
    q('reportMetric').value=ordinary?'all':'mood';q('reportFactors').replaceChildren();
  }
  function renderContext(){
    if(!secret)return;
    q('contextClear').hidden=!contexts.length;
    const b=bounds(),metric=q('compareMetric').value,factor=q('compareFactor').value;
    const key=factor==='sleep'?'sleepMinutes':factor;
    const source=currentContexts();
    q('contextCoverage').textContent=ordinary?'Automatically using recorded Balance days.':contexts.length?contexts.length+' imported days. Reimport after changes to your main Balance records.':'No lifestyle summaries imported yet.';
    if(!source.length||!b){q('contextComparison').innerHTML='<p class="quiet">'+(ordinary?'No matching recorded days in this range.':'Import summaries and select valid rating dates to compare.')+'</p>';return;}
    if(!metrics.includes(metric)||!contextKeys.includes(key))return;
    const result=compareRows(selected(),metric,factor),pairs=result.pairs,compared=result.pairedDays;
    const cards=comparisonCards(result);
    const chart=factor==='sleep'&&pairs.length?'<svg viewBox="0 0 330 160" role="img" aria-label="Prior-night duration versus daily rating">'+[0,5,10].map(n=>'<path class="guide" d="M30 '+(130-n*11)+'H318"/><text x="5" y="'+(134-n*11)+'">'+n+'</text>').join('')+pairs.map(p=>'<circle class="'+metric+'" cx="'+(30+288*p.context.sleepMinutes/1440)+'" cy="'+(130-p.rating*11)+'" r="3.5"><title>'+p.day+' · '+(p.context.sleepMinutes/60).toFixed(1)+'h · '+p.rating.toFixed(1)+'</title></circle>').join('')+'<text x="30" y="151">0h</text><text x="174" y="151" text-anchor="middle">12h</text><text x="318" y="151" text-anchor="end">24h</text></svg>':'';
    q('contextComparison').innerHTML='<div class="comparison-coverage"><p class="quiet"><strong>'+compared+' of '+result.ratedDays+' rated days included.</strong> '+(result.ratedDays-compared)+' lack usable matching context for these groups.</p>'+(result.ratedDays?'<progress max="'+result.ratedDays+'" value="'+compared+'" aria-label="Rated days with usable matching context"></progress>':'')+'</div>'+cards+chart+
      (result.note?'<p class="quiet">'+esc(result.note)+'</p>':'')+
      (compared<5?'<p class="quiet">Very few paired days; avoid interpreting differences as a reliable pattern.</p>':'')+
      '<p class="quiet">These are descriptive averages, not evidence of cause. A day with no matching activity entry may still have included that activity.</p>';
  }
  function resetTopic(){
    topicEditing=null;q('topicForm').reset();q('topicTherapist').checked=clinician==='therapist';q('topicPsychiatrist').checked=clinician==='psychiatrist';
    q('saveTopic').textContent='Save topic';q('cancelTopic').hidden=true;q('topicEditor').querySelector('summary').textContent='Add a topic';
  }
  function renderClinical(){
    if(!secret)return;
    q('clinical').querySelectorAll('[data-clinician]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.clinician===clinician)));
    visibleTopics=topics.filter(t=>ordinary||t.recipients.includes(clinician)).sort((a,b)=>Number(topicDiscussed(a))-Number(topicDiscussed(b))||b.created.localeCompare(a.created));
    const open=visibleTopics.filter(t=>!topicDiscussed(t)).length;
    q('openCount').textContent=open+' open';
    q('topicList').innerHTML=visibleTopics.length?visibleTopics.map((t,i)=>'<article class="clinical-row"><label class="topic-toggle"><input type="checkbox" data-discuss="'+i+'" '+(topicDiscussed(t)?'checked':'')+' aria-label="'+esc('Discussed: '+t.text)+'"><span class="'+(topicDiscussed(t)?'discussed':'')+'">'+esc(t.text)+'</span></label><small>'+esc(t.created)+(!ordinary&&t.recipients.length===2?' · Both clinicians':'')+'</small><div class="clinical-row-actions"><button type="button" data-topic-edit="'+i+'" aria-label="'+esc('Edit topic: '+t.text)+'">Edit</button><button type="button" data-topic-remove="'+i+'" aria-label="'+esc('Remove topic: '+t.text)+'">Remove</button></div></article>').join(''):'<p class="quiet">No topics to discuss yet.</p>';
    visibleVisits=appointments.filter(v=>ordinary||v.clinician===clinician).sort((a,b)=>b.day.localeCompare(a.day));
    q('appointmentList').innerHTML=visibleVisits.length?visibleVisits.map((v,i)=>'<article class="clinical-row"><strong>'+esc(v.day)+'</strong>'+(v.takeaways?'<p class="private-text"><strong>Takeaways</strong> '+esc(v.takeaways)+'</p>':'')+(v.recommendations?'<p class="private-text"><strong>Recommendations</strong> '+esc(v.recommendations)+'</p>':'')+'<button type="button" data-visit-remove="'+i+'" aria-label="Remove appointment '+esc(v.day)+'">Remove</button></article>').join(''):'<p class="quiet">No appointments recorded.</p>';
  }
  q('clinical').querySelectorAll('[data-clinician]').forEach(b=>b.onclick=()=>{
    if(!secret||busy||b.dataset.clinician===clinician)return;
    if((q('topicText').value.trim()||q('visitTakeaways').value.trim()||q('visitRecommendations').value.trim()||q('visitFollowup').value.trim())&&!window.confirm('Switch clinician and discard unsaved form changes?'))return;
    clinician=b.dataset.clinician;resetTopic();q('visitForm').reset();q('visitDate').value=today();
    q('sinceHint').textContent='Appointment dates can be used to set the rating report range.';renderClinical();
  });
  q('cancelTopic').onclick=resetTopic;
  q('topicForm').onsubmit=async event=>{
    event.preventDefault();if(!secret||busy)return;
    const text=q('topicText').value.trim(),recipients=ordinary?(topics.find(t=>t.id===topicEditing)?.recipients||clinicians):clinicians.filter(c=>q(c==='therapist'?'topicTherapist':'topicPsychiatrist').checked);
    if(!text||text.length>1000||!recipients.length){status('Enter a topic and choose at least one clinician.');return;}
    const existing=topics.find(t=>t.id===topicEditing);
    if(topicEditing&&!existing)return;
    const topic={id:existing?.id??crypto.randomUUID(),text,created:existing?.created??today(),recipients,
      discussed:Object.fromEntries(clinicians.map(c=>[c,recipients.includes(c)&&!!existing?.discussed[c]]))};
    if(await saveVault(records,existing?topics.map(t=>t.id===topic.id?topic:t):[...topics,topic],appointments,'Topic saved.')){resetTopic();q('topicEditor').open=false;}
  };
  q('bulkTopicForm').onsubmit=async event=>{
    event.preventDefault();if(!ordinary||!secret||busy)return;
    const input=q('bulkTopicText'),feedback=q('bulkTopicStatus'),lines=input.value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean),next=topics.map(t=>({...t,recipients:[...t.recipients],discussed:{...t.discussed}}));
    if(!lines.length||lines.length>50){feedback.textContent='Paste 1–50 topics.';return;}
    let changed=0;
    for(const line of lines){
      const text=line.replace(/^(therapist|psychiatrist|both):\s*/i,'').trim();
      if(!text||text.length>1000){feedback.textContent='Each topic must be 1–1000 characters. Nothing saved.';return;}
      if(!next.some(t=>t.text===text)){next.push({id:crypto.randomUUID(),text,created:today(),recipients:[...clinicians],discussed:{therapist:false,psychiatrist:false}});changed++;}

    }
    if(!changed){feedback.textContent='These topics are already saved.';return;}
    if(await saveVault(records,next,appointments,'Discussion topics saved.')){input.value='';feedback.textContent=changed+' topic changes saved.';}
    else feedback.textContent='Could not save topics. Review sync and try again.';
  };
  q('topicList').onchange=async event=>{
    const field=event.target;if(!field.matches('[data-discuss]')||!secret||busy)return;
    const row=visibleTopics[Number(field.dataset.discuss)];if(!row)return;
    const next=topics.map(t=>t.id===row.id?{...t,discussed:ordinary?Object.fromEntries(clinicians.map(c=>[c,t.recipients.includes(c)&&field.checked])):{...t.discussed,[clinician]:field.checked}}:t);
    if(!await saveVault(records,next,appointments,'Topic updated.'))renderClinical();
  };
  q('topicList').onclick=async event=>{
    const b=event.target.closest('button');if(!b||!secret||busy)return;
    const row=visibleTopics[Number(b.dataset.topicEdit??b.dataset.topicRemove)];if(!row)return;
    if(b.hasAttribute('data-topic-edit')){
      topicEditing=row.id;q('topicText').value=row.text;q('topicTherapist').checked=row.recipients.includes('therapist');q('topicPsychiatrist').checked=row.recipients.includes('psychiatrist');
      q('saveTopic').textContent='Save topic changes';q('cancelTopic').hidden=false;q('topicEditor').querySelector('summary').textContent='Edit topic';q('topicEditor').open=true;q('topicEditor').querySelector('summary').focus({preventScroll:true});q('topicEditor').scrollIntoView({block:'start'});return;
    }
    if(b.hasAttribute('data-topic-remove')&&window.confirm('Remove this topic from all assigned clinicians?')){
      if(await saveVault(records,topics.filter(t=>t.id!==row.id),appointments,'Topic removed.')&&topicEditing===row.id)resetTopic();
    }
  };
  q('visitForm').onsubmit=async event=>{
    event.preventDefault();if(!secret||busy)return;
    const day=q('visitDate').value,takeaways=q('visitTakeaways').value.trim(),recommendations=q('visitRecommendations').value.trim(),followups=q('visitFollowup').value.split(/\r?\n/).map(t=>t.trim()).filter(Boolean);
    if(!dayValid(day)||day>today()||!stringLimit(takeaways,2000)||!stringLimit(recommendations,2000)||followups.some(t=>t.length>1000)){status('Check the appointment date and text lengths.');return;}
    const visit={id:crypto.randomUUID(),clinician:ordinary?q('visitKind').value:clinician,day,takeaways,recommendations};
    const added=followups.map(text=>({id:crypto.randomUUID(),text,created:today(),recipients:ordinary?[...clinicians]:[clinician],discussed:{therapist:false,psychiatrist:false}}));
    if(await saveVault(records,[...topics,...added],[...appointments,visit],'Appointment saved.')){q('visitForm').reset();q('visitDate').value=today();q('visitEditor').open=false;}
  };
  q('appointmentList').onclick=async event=>{
    const b=event.target.closest('[data-visit-remove]');if(!b||!secret||busy)return;
    const row=visibleVisits[Number(b.dataset.visitRemove)];if(!row)return;
    if(window.confirm('Remove this appointment? Follow-up topics will stay in the agenda.'))await saveVault(records,topics,appointments.filter(v=>v.id!==row.id),'Appointment removed.');
  };
  q('sinceVisit').onclick=()=>{
    if(!secret)return;
    if(focusedWellbeing&&activeSection==='clinical'){
      if(busy)return;
      reportFromAgenda=true;
      const last=appointments.filter(v=>v.day<=today()).map(v=>v.day).sort().at(-1);
      if(last){q('period').value='custom';q('customDates').hidden=false;q('from').value=last;q('through').value=today();}
      render();history.replaceState(null,'','#report');openRequestedSection();bridge.refreshOrdinarySetup?.();return;
    }
    const last=appointments.filter(v=>v.clinician===clinician&&v.day<=today()).map(v=>v.day).sort().at(-1);
    if(!last){q('sinceHint').textContent='No previous '+clinician+' appointment. Choose explicit report dates instead.';q('period').value='custom';q('period').onchange();return;}
    q('period').value='custom';q('period').onchange();q('from').value=last;q('through').value=today();render();
    q('sinceHint').textContent='Report range starts on '+last+' (appointment day included).';
  };
  q('returnAgenda').onclick=()=>{
    if(!secret||busy||!reportFromAgenda)return;
    history.replaceState(null,'','#clinical');openRequestedSection();
    q('sinceVisit').focus({preventScroll:true});
  };
  q('unlock').onsubmit=async event=>{
    event.preventDefault();if(busy)return;busy=true;
    const epoch=generation,pass=q('pass').value.trim();q('pass').value='';
    q('enter').disabled=true;status('Unlocking your private space…');
    try{
      await client.unlock(pass,{join:true,name:'Balance device'});if(epoch!==generation)return;
      await showUnlocked(epoch);status(client.getSnapshot().status==='offline'?'Opened this device’s encrypted copy. Cloud sync will resume when you choose Sync.':'Private space unlocked.');
    }catch{if(epoch===generation)status('Could not open the private vault. Check your Balance key and connection. You can export the encrypted copy saved on this device for recovery.');}
    finally{busy=false;q('enter').disabled=!bridge.connected();q('preview').disabled=!secret||!bounds();}
  };
  q('rating').onsubmit=async event=>{
    event.preventDefault();if(!secret||busy)return;
    const data=new FormData(event.target),row={id:editingId??crypto.randomUUID(),when:q('when').value};
    for(const key of metrics)row[key]=data.has(key)?Number(data.get(key)):null;
    const note=q('note').value.trim();if(note)row.note=note;
    if(!stampValid(row.when)||row.when>localStamp(new Date())||metrics.every(k=>row[k]===null)||!metrics.every(k=>row[k]===null||Number.isInteger(row[k])&&row[k]>=0&&row[k]<=10)||note.length>1000){status('Choose at least one rating and a time up to now.');return;}
    if(editingId&&!records.some(r=>r.id===editingId)){status('This check-in is no longer available.');return;}
    const next=editingId?records.map(r=>r.id===editingId?row:r):[...records,row];
    if(await saveRecords(next,editingId?'Check-in updated.':'Check-in saved on this device.'))setupScales();
  };
  function resetReportSetup(){
    excludedRatings.clear();includedTopics.clear();
    q('reportClinician').value='';q('includeSummary').checked=q('includeChart').checked=q('includeTable').checked=true;
    q('includeTopics').checked=false;q('includeTopics').disabled=true;resetContextReport();q('includeContext').disabled=true;q('includeSleep').checked=false;
    q('reportEntries').open=q('reportTopics').open=false;q('reportTopics').hidden=q('reportSince').hidden=q('reportSinceHint').hidden=true;
    q('reportFrom').value=q('reportThrough').value='';q('reportRangeError').hidden=true;q('reportRangeError').textContent='';
    for(const id of ['reportEntryList','reportTopicList','reportEntryCount','reportTopicCount','reportRange','reportSinceHint','reportSelectionSummary'])q(id).replaceChildren();
  }
  function reportTopicCandidates(){
    const c=q('reportClinician').value;
    return clinicians.includes(c)?topics.filter(t=>t.recipients.includes(c)).sort((a,b)=>Number(a.discussed[c])-Number(b.discussed[c])||b.created.localeCompare(a.created)):[];
  }
  function selectedReportTopics(){
    const c=q('reportClinician').value;
    return q('includeTopics').checked?reportTopicCandidates().filter(t=>includedTopics.has(t.id)).map(t=>({text:t.text,discussed:t.discussed[c]})):[];
  }
  function updateReportSelection(){
    if(!secret)return;
    const valid=!!bounds(),rows=valid?selected():[];
    const included=rows.filter(r=>!excludedRatings.has(r.id)).length;
    const useRatings=['includeSummary','includeChart','includeTable','includeContext'].some(id=>q(id).checked);
    const topicCount=selectedReportTopics().length;
    const factorCount=q('includeContext').checked?q('reportFactors').querySelectorAll('input:checked').length:0;
    const ratingCount=useRatings?included:0;
    q('reportEntryCount').textContent=included+' / '+rows.length;
    q('reportTopicCount').textContent=topicCount+' / '+reportTopicCandidates().length;
    q('reportSelectAll').disabled=!valid||!rows.length;
    q('reportSelectNone').disabled=!valid||!rows.length;
    q('reportSelectionSummary').textContent=valid?ratingCount+' check-ins selected · '+topicCount+' topics · '+factorCount+' lifestyle factors':'Choose valid report dates to review the selection.';
  }
  function renderReportSetup(){
    if(!secret)return;
    const b=bounds(),rows=selected(),c=q('reportClinician').value,validClinician=clinicians.includes(c),candidates=reportTopicCandidates(),automatic=personalReport();
    q('reportClinicianLabel').hidden=q('reportClinician').hidden=q('reportSections').hidden=automatic;
    q('reportIntro').textContent=automatic?'Choose dates. All available personal report modules are included automatically.':'Choose dates and what to share, then review your report before printing or exporting as PDF or PNG.';
    q('reportReviewTitle').textContent=automatic?'Report coverage':'Review selection';
    q('reportReviewTitle').closest('.report-review').hidden=automatic;
    q('reportIntro').hidden=automatic;
    q('reportTitle').textContent=automatic?'Personal Balance report':'Appointment report';
    q('reportRange').textContent=b?(b.start||'All recorded dates')+' through '+b.end:'';
    q('reportFrom').value=b?(b.start||records.map(r=>r.when.slice(0,10)).sort()[0]||today()):q('from').value;
    q('reportThrough').value=b?b.end:q('through').value;
    q('reportFrom').max=q('reportThrough').max=today();
    q('reportRangeError').hidden=!!b;q('reportRangeError').textContent=b?'':'Choose a start and end date in order, through today.';
    syncReportPreset();q('reportSince').hidden=!validClinician||(focusedWellbeing&&activeSection!=='report');q('includeTopics').disabled=!validClinician;
    if(!validClinician)q('includeTopics').checked=false;
    const source=currentContexts(),available=Object.entries(factorLabels).filter(([factor])=>source.some(row=>row[factorKey(factor)]!=null));
    q('includeSleep').disabled=!ordinary||!source.some(r=>Number.isInteger(r.sleepMinutes)&&r.sleepMinutes>0);
    if(q('includeSleep').disabled)q('includeSleep').checked=false;
    q('includeContext').disabled=!available.length;
    if(!available.length)resetContextReport();
    q('reportContext').hidden=!q('includeContext').checked;
    const selectedFactors=new Set([...q('reportFactors').querySelectorAll('input:checked')].map(f=>f.value));
    q('reportFactors').innerHTML='<legend>Choose factors</legend>'+available.map(([factor,name])=>'<label><input type="checkbox" value="'+factor+'" '+(selectedFactors.has(factor)?'checked':'')+'> '+esc(name)+'</label>').join('');
    const useRatings=['includeSummary','includeChart','includeTable','includeContext'].some(id=>q(id).checked);
    q('reportEntries').hidden=!useRatings;
    q('reportEntryCount').textContent=rows.filter(r=>!excludedRatings.has(r.id)).length+' / '+rows.length;
    q('reportEntryList').innerHTML=rows.length?rows.map((r,i)=>'<label class="report-pick"><input type="checkbox" data-report-row="'+i+'" '+(!excludedRatings.has(r.id)?'checked':'')+' aria-label="'+esc('Include check-in '+dateLabel(r.when)+' '+(i+1))+'"><span>'+dateLabel(r.when)+'<small>'+metrics.map(k=>label(k)+' '+(r[k]??'—')).join(' · ')+'</small></span></label>').join(''):'<p class="quiet">No check-ins in the selected dates.</p>';
    q('reportTopics').hidden=!validClinician||!q('includeTopics').checked;
    q('reportTopicCount').textContent=candidates.filter(t=>includedTopics.has(t.id)).length+' / '+candidates.length;
    q('reportTopicList').innerHTML=candidates.length?candidates.map((t,i)=>'<label class="report-pick"><input type="checkbox" data-report-topic="'+i+'" '+(includedTopics.has(t.id)?'checked':'')+' aria-label="'+esc('Include topic: '+t.text)+'"><span>'+esc(t.text)+'<small>'+(t.discussed[c]?'Discussed':'Open')+' · '+esc(t.created)+'</small></span></label>').join(''):'<p class="quiet">No topics for this clinician.</p>';
    updateReportSelection();
    if(automatic){
      q('reportEntries').hidden=q('reportTopics').hidden=q('reportContext').hidden=q('reportSince').hidden=true;
      if(b){const {rows:regular,options:o}=personalModel(b,rows,source);q('reportSelectionSummary').textContent=regular.length+' regular-day check-ins · '+o.sleep.length+' nights · '+o.topics.length+' topics · '+o.schedule.work+' workdays and '+o.schedule.exception+' exception days excluded from routine';}
    }
  }
  q('reportClinician').onchange=()=>{
    includedTopics.clear();q('includeTopics').checked=false;q('reportTopics').open=false;resetContextReport();q('reportSinceHint').hidden=true;renderReportSetup();
  };
  q('reportSections').onchange=event=>{
    if(event.target.id==='includeTopics'){
      includedTopics.clear();q('reportTopics').open=q('includeTopics').checked;
    }
    if(event.target.id==='includeContext'){
      if(!q('includeContext').checked)resetContextReport();else{q('reportContext').open=true;if(ordinary)q('reportFactors').querySelectorAll('input').forEach(f=>f.checked=true);}
    }
    renderReportSetup();
  };
  q('reportEntryList').onchange=event=>{
    const f=event.target;if(!f.matches('[data-report-row]'))return;
    const r=selected()[Number(f.dataset.reportRow)];if(!r)return;
    if(f.checked)excludedRatings.delete(r.id);else excludedRatings.add(r.id);
    updateReportSelection();
  };
  function selectReportEntries(include){
    if(!secret||busy||!bounds())return;
    for(const row of selected()){
      if(include)excludedRatings.delete(row.id);else excludedRatings.add(row.id);
    }
    // Only current date-range choices change. Keep all other selections.
    q('reportEntryList').querySelectorAll('[data-report-row]').forEach(input=>{input.checked=include;});
    updateReportSelection();
  }
  q('reportSelectAll').onclick=()=>selectReportEntries(true);
  q('reportSelectNone').onclick=()=>selectReportEntries(false);
  q('reportFactors').onchange=updateReportSelection;
  q('reportTopicList').onchange=event=>{
    const f=event.target;if(!f.matches('[data-report-topic]'))return;
    const t=reportTopicCandidates()[Number(f.dataset.reportTopic)];if(!t)return;
    if(f.checked)includedTopics.add(t.id);else includedTopics.delete(t.id);
    updateReportSelection();
  };
  q('reportSince').onclick=()=>{
    if(!secret||busy)return;
    const c=q('reportClinician').value;if(!clinicians.includes(c))return;
    const last=appointments.filter(v=>v.clinician===c&&v.day<=today()).map(v=>v.day).sort().at(-1);
    q('period').value='custom';q('customDates').hidden=false;
    if(!last&&focusedWellbeing){q('from').value='';q('through').value=today();}
    else if(last){q('from').value=last;q('through').value=today();}
    else{q('period').onchange();}
    render();q('reportSinceHint').hidden=false;
    if(last)q('reportSinceHint').textContent='Report starts on '+last+' (appointment day included).';
    else{q('reportSinceHint').textContent='No previous appointment. Choose explicit dates above.';if(focusedWellbeing)q('reportFrom').focus();}
  };
  q('preview').onclick=()=>{
    if(!secret||busy||!bounds())return;
    const b=bounds();
    let options={clinician:q('reportClinician').value,from:b.start,through:b.end,summary:q('includeSummary').checked,chart:q('includeChart').checked,table:q('includeTable').checked,topics:selectedReportTopics()};
    const included=selected().filter(r=>!excludedRatings.has(r.id));
    options.comparisons=reportComparisons(included);options.sleep=ordinary&&q('includeSleep').checked?sleepReport():[];options.modular=ordinary;
    if(!personalReport()&&q('includeContext').checked&&!options.comparisons.length){status(ordinary?'Select a factor with matching recorded ratings, or turn off lifestyle comparisons.':'Choose at least one lifestyle factor to include.');return;}
    let rows=(options.summary||options.chart||options.table)?included.map(({when,mood,energy,anxiety})=>({when,mood,energy,anxiety})):[];
    if(personalReport())({rows,options}=personalModel(b));
    clearExport();
    q('exports').hidden=!options.personal&&!rows.length&&!options.topics.length&&!options.comparisons.length&&!options.sleep.length;
    const heading='<h1>'+(options.personal?'Personal Balance report':'Appointment report')+'</h1><p>'+esc(options.clinician?label(options.clinician):'Self-reported ratings')+' · '+esc(q('period').selectedOptions[0].textContent)+'<br>'+esc(b.start||'All recorded dates')+' – '+esc(b.end)+'</p>';
    if(!options.personal&&!rows.length&&!options.topics.length&&!options.comparisons.length&&!options.sleep.length){
      q('report').innerHTML=heading+'<p>No entries selected for export. Close this preview to change your selection.</p>';showReport();return;
    }
    try{
      const blob=appointmentPdf(rows,options);exportRows=rows;exportOptions=options;
      reportFile=new File([blob],'Balance-appointment-report.pdf',{type:'application/pdf'});
    }catch{status('Could not prepare the selected report. No data was shared.');return;}
    const averages=metrics.map(k=>{const rated=rows.filter(r=>r[k]!==null);return '<li>'+label(k)+': '+(rated.length?(rated.reduce((a,r)=>a+r[k],0)/rated.length).toFixed(1)+' / 10 ('+rated.length+' rated)':'No ratings')+'</li>'}).join('');
    const ratingSection=rows.length?'<p>'+rows.length+' check-in'+(rows.length===1?'':'s')+'. A dash indicates an unrated item. Self-reported ratings, not a diagnostic screen.</p>'+
      (options.summary?'<h2>Average per check-in</h2><ul class="report-metric-cards">'+(ordinary?metrics.map(k=>{const rated=rows.filter(r=>r[k]!==null);return '<li class="'+k+'">'+label(k)+': <strong>'+(rated.length?(rated.reduce((a,r)=>a+r[k],0)/rated.length).toFixed(1)+' / 10':'No ratings')+'</strong> ('+rated.length+' rated)</li>';}).join(''):averages)+'</ul>':'')+(options.chart?'<h2>Daily trends</h2>'+chart(rows,metrics,'daily',false):'')+(options.table?'<h2>Individual readings</h2>'+table(rows):''):'';
    const topicSection=options.topics.length?'<h2>'+(options.personal?'Discussion agenda · all saved topics':'Selected discussion topics')+'</h2><ul class="report-topic-preview">'+options.topics.map(t=>'<li>'+esc(t.text)+' <small>('+ (t.discussed?'Discussed':'Open')+')</small></li>').join('')+'</ul>':'';
    q('report').innerHTML=heading+(options.personal?personalReportMarkup(rows,options):ratingSection+sleepReportMarkup(options.sleep)+comparisonReportMarkup(options.comparisons)+topicSection);showReport();
  };
  function showReport(){
    q('content').hidden=true;q('sheet').hidden=false;
    if(ordinary&&focusedWellbeing&&activeSection==='report'&&bridge.presentOrdinaryReport?.(q('report'),{pdf:reportFile,makeImages:()=>appointmentImages(exportRows,exportOptions),edit:()=>closeReport(true),editLabel:personalReport()?'Change dates':'Edit selection'}))return;
    q('sheet').focus();q('sheet').scrollIntoView({block:'start'});
  }
  q('print').onclick=()=>{printing=true;window.print()};
  window.addEventListener('afterprint',()=>{printing=false;if(document.hidden)lock();else activity()});
  function clearExport(){
    for(const url of downloadUrls.splice(0))URL.revokeObjectURL(url);
    images=null;reportFile=null;exportRows=[];exportOptions=null;q('downloads').replaceChildren();
    q('formats').hidden=true;q('shareReport').setAttribute('aria-expanded','false');q('formatStatus').textContent='';
  }
  q('shareReport').onclick=async()=>{
    if(!reportFile)return;
    q('formats').hidden=false;q('shareReport').setAttribute('aria-expanded','true');q('pdfChoice').focus();
    if(images)return;
    const current=reportFile;
    q('pngChoice').disabled=true;q('formatStatus').textContent='Preparing image…';
    try{
      const files=await appointmentImages(exportRows,exportOptions);
      if(current!==reportFile)return;
      images=files;q('pngChoice').disabled=false;
      q('formatStatus').textContent=files.length>1?files.length+' numbered PNG pages':'';
    }catch{if(current===reportFile)q('formatStatus').textContent='Image unavailable. PDF is ready.';}
  };
  async function shareFiles(files){
    if(!files?.length)return;
    const current=reportFile;
    try{
      if(navigator.canShare?.({files})){await navigator.share({files});return;}
    }catch(error){if(error.name==='AbortError'||reportFile!==current)return;}
    q('downloads').replaceChildren();
    for(const url of downloadUrls.splice(0))URL.revokeObjectURL(url);
    for(const file of files){
      const a=document.createElement('a');a.href=URL.createObjectURL(file);downloadUrls.push(a.href);
      a.download=file.name;a.textContent='Download '+file.name;q('downloads').append(a);
    }
    q('formatStatus').textContent='Choose a file to download.';
  }
  q('pdfChoice').onclick=()=>shareFiles(reportFile?[reportFile]:[]);
  q('pngChoice').onclick=()=>shareFiles(images);
  function closeReport(returnToRatings){
    clearExport();
    printing=false;q('sheet').hidden=true;q('report').replaceChildren();
    if(returnToRatings&&secret){q('content').hidden=false;if(focusedWellbeing&&activeSection==='report'&&bridge.presentOrdinarySetup?.(q('reportSetup'),q('status'),true))return;q('preview').focus();}
  }
  q('close').onclick=()=>closeReport(true);
  q('setupStart').onclick=()=>{
    if(busy||!bridge.connected())return;
    setupKey=API.generateMasterKey();q('setupKey').value=setupKey;q('verifySetupKey').value='';q('createVault').disabled=true;
    q('setupPanel').hidden=false;q('setupStart').hidden=true;q('setupTitle').focus({preventScroll:true});
  };
  q('cancelSetup').onclick=()=>{if(busy||client.getSnapshot().busy)return;clearSetup();gate().catch(()=>{})};
  q('verifySetupKey').oninput=()=>{q('createVault').disabled=busy||client.getSnapshot().busy||!setupKey||q('verifySetupKey').value.trim()!==setupKey;};
  async function copyKey(value){
    if(!value)return;
    try{await navigator.clipboard.writeText(value);status('Key copied. Save it in your password manager, then paste the saved copy to verify.');}
    catch{status('Copy is unavailable here. Select the displayed key and save the complete text in your password manager.');}
  }
  q('copySetupKey').onclick=()=>copyKey(setupKey);
  q('copyRotationKey').onclick=()=>copyKey(rotationKey);
  q('setupForm').onsubmit=async event=>{
    event.preventDefault();if(busy||!setupKey||q('verifySetupKey').value.trim()!==setupKey)return;
    busy=true;q('createVault').disabled=true;status('Creating your encrypted private space…');const epoch=generation;
    try{
      await client.setup(setupKey,JSON.stringify({version:4,records:[],topics:[],appointments:[],contexts:[]}));
      if(epoch!==generation)return;
      await showUnlocked(epoch);status('Private space created. Your saved Balance key opens it on your own devices.');
    }catch{if(epoch===generation){q('unlock').hidden=false;status('Setup could not finish. Keep the displayed key. If the cloud copy was created, use that key to unlock it.');}}
    finally{busy=false;q('preview').disabled=!secret||!bounds();q('createVault').disabled=!setupKey||q('verifySetupKey').value.trim()!==setupKey;renderSync(client.getSnapshot());if(epoch!==generation)gate().catch(()=>{});}
  };
  q('openLocal').onclick=async()=>{
    if(busy)return;
    const key=q('pass').value.trim();q('pass').value='';if(!key){q('unlock').hidden=false;status('Enter the key that protects this device’s saved copy, then choose Open saved copy.');return;}
    busy=true;const epoch=generation;
    try{await client.openLocal(key);if(epoch!==generation)return;await showUnlocked(epoch);status('Opened this device’s encrypted copy. Its cloud version has not been checked.');}
    catch{if(epoch===generation)status('Could not open this saved copy. Check its key, or export the encrypted backup for recovery.');}
    finally{busy=false;q('preview').disabled=!secret||!bounds();}
  };
  async function adoptCloud(key){
    if(busy||!key)return;
    if(!window.confirm('Open the cloud copy with this key? Any unsynced encrypted copy on this device will be preserved in saved recovery copies before replacement.'))return;
    busy=true;const epoch=generation;
    try{
      await client.adoptCloud(key,{name:'Balance device'});if(epoch!==generation)return;
      await showUnlocked(epoch);q('currentMaster').value=q('conflictKey').value='';status('Cloud copy opened. Previous unsynced copies remain available under Backup and recovery.');
    }catch{if(epoch===generation)status('Could not reconnect with that key. The existing encrypted copy was not discarded.');}
    finally{busy=false;q('preview').disabled=!secret||!bounds();}
  }
  q('adoptCloudGate').onclick=()=>{const key=q('pass').value.trim();q('pass').value='';if(!key){q('unlock').hidden=false;status('Enter your current Balance key first.');return;}return adoptCloud(key);};
  q('adoptCloudForm').onsubmit=event=>{event.preventDefault();const key=q('currentMaster').value.trim();q('currentMaster').value='';return adoptCloud(key);};
  q('syncNow').onclick=async()=>{
    if(!secret||busy)return;
    if(ordinary){if(hasDrafts()&&!window.confirm('Leave this view and discard unsaved edits to open Balance sync?'))return;bridge.openSync();return;}
    if(hasDrafts()&&!window.confirm('Sync and refresh private records? Unsaved edits in the open forms will be discarded.'))return;
    busy=true;const epoch=generation;
    try{
      const snapshot=await client.sync();if(epoch!==generation)return;
      if(snapshot.status==='synced'){await reloadRecords(epoch);status('Private records synced.');}
      else status(snapshot.error||(snapshot.conflict?'Review the two copies before changing private records.':'Your encrypted local copy is retained.'));
    }catch{if(epoch===generation)status('Synchronization could not finish. Your encrypted local copy is retained.');}
    finally{busy=false;q('preview').disabled=!secret||!bounds();}
  };
  q('useCloud').onclick=async()=>{
    if(!secret||busy)return;
    const snapshot=client.getSnapshot();if(!snapshot.conflict)return;
    if(snapshot.conflict.keyEpoch!==snapshot.keyEpoch){
      const key=q('conflictKey').value.trim();q('conflictKey').value='';
      if(!key){status('Enter the current Balance key to open the cloud copy.');return;}
      return adoptCloud(key);
    }
    if(!window.confirm('Use the cloud copy on this device? This device’s unsynced encrypted copy will be kept for recovery.'))return;
    busy=true;const epoch=generation;
    try{const next=await client.useRemote();if(epoch!==generation)return;if(!next.conflict){await reloadRecords(epoch);status('Cloud copy opened. The previous encrypted copy remains available for recovery.');}else status('The cloud copy changed again. Review the updated choice.');}
    catch{if(epoch===generation)status('Could not open the cloud copy. Both saved copies are retained.');}
    finally{busy=false;q('preview').disabled=!secret||!bounds();}
  };
  q('keepLocal').onclick=async()=>{
    if(!secret||busy||!client.getSnapshot().conflict||!window.confirm('Replace the cloud copy with this device’s saved private records? Export any copy you want to keep before continuing.'))return;
    busy=true;const epoch=generation;
    try{const next=await client.keepLocal();if(epoch!==generation)return;if(!next.conflict){await reloadRecords(epoch);status('This copy is now synced privately.');}else status('The cloud copy changed again. Review the updated choice.');}
    catch{if(epoch===generation)status('Could not replace the cloud copy. Your encrypted local copy is retained.');}
    finally{busy=false;q('preview').disabled=!secret||!bounds();}
  };
  function downloadBackup(backup,name='balance-private-encrypted.json'){
    const url=URL.createObjectURL(new Blob([JSON.stringify(backup)],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
  }
  async function exportBackup(){
    try{downloadBackup(await client.backup());status('Encrypted backup prepared. Keep it with the key used for this copy.');}
    catch{status('No readable encrypted backup is available on this device yet.');}
  }
  for(const id of ['backup','lockedBackup','conflictBackup'])q(id).onclick=exportBackup;
  async function listRecovery(target){
    const epoch=generation;
    try{
      const copies=await client.recoveryBackups();if(epoch!==generation)return;
      q(target).replaceChildren();
      if(!copies.length){q(target).textContent='No earlier encrypted copies are saved on this device.';return;}
      copies.forEach((copy,index)=>{
        const button=document.createElement('button');button.type='button';button.textContent='Export saved copy '+(index+1)+(index===0?' · newest':'');
        button.onclick=()=>downloadBackup(copy.backup,'balance-private-recovery-'+(index+1)+'.json');q(target).append(button);
      });
    }catch{if(epoch===generation)status('Saved recovery copies could not be read.');}
  }
  q('listRecovery').onclick=()=>listRecovery('recoveryList');q('lockedRecovery').onclick=()=>listRecovery('lockedRecoveryList');
  const emptyVault=()=>!records.length&&!topics.length&&!appointments.length&&!contexts.length;
  q('importFile').onchange=async event=>{
    const file=event.target.files[0],token=++importToken,epoch=generation;
    pendingBackup=pendingImport=null;q('importReview').textContent='';q('reviewImport').disabled=true;q('confirmImport').hidden=true;
    if(!secret||!file)return;
    try{
      if(file.size>2*1024*1024)throw Error();
      const value=JSON.parse(await file.text());if(epoch!==generation||token!==importToken)return;
      pendingBackup=value;q('reviewImport').disabled=false;
    }catch{if(epoch===generation&&token===importToken)q('importReview').textContent='This encrypted backup could not be read.';}
  };
  q('reviewImport').onclick=async()=>{
    if(!secret||busy||!pendingBackup)return;
    if(!emptyVault()){q('importReview').textContent='This private space already contains records. Import needs an empty vault; both existing copies remain intact.';return;}
    const epoch=generation,token=importToken,backup=pendingBackup,key=q('importKey').value; q('importKey').value='';
    busy=true;q('confirmImport').hidden=true;pendingImport=null;
    try{
      let text;
      if(backup?.format==='balance-owner-vault-backup-v1'){
        if(Object.keys(backup).sort().join(',')!=='envelope,format,key_epoch,workspace')throw Error();
        text=await API.open(backup.envelope,key.trim(),backup.workspace,backup.key_epoch);
      }else{
        if(backup?.format!==undefined)throw Error();
        text=await legacyAPI.open(backup,key,scope);
      }
      const data=decode(text);if(epoch!==generation||token!==importToken)return;
      const dates=[...data.records.map(r=>r.when.slice(0,10)),...data.appointments.map(v=>v.day),...data.topics.map(t=>t.created),...data.contexts.map(c=>c.day)].sort();
      const summary=data.records.length+' check-ins, '+data.topics.length+' topics, '+data.appointments.length+' appointments, and '+data.contexts.length+' lifestyle days'+(dates.length?' · '+dates[0]+' through '+dates.at(-1):'');
      pendingImport={text,summary};q('importReview').textContent=summary+'. Review these counts before importing. Your earlier vault and backup stay intact.';q('confirmImport').hidden=false;
    }catch{if(epoch===generation&&token===importToken)q('importReview').textContent='This backup could not be opened with that key or passphrase. Existing records were not changed.';}
    finally{busy=false;}
  };
  q('confirmImport').onclick=async()=>{
    if(!secret||busy||!pendingImport||!emptyVault())return;
    if(!window.confirm('Import '+pendingImport.summary+' into this empty private space? The earlier vault and backup will remain unchanged.'))return;
    const epoch=generation,token=importToken,candidate=pendingImport;busy=true;
    try{
      const before=await client.sync();if(epoch!==generation||token!==importToken)return;
      if(before.status!=='synced'||before.pending||before.conflict)throw Error();
      const cloudData=decode(await client.read());if(epoch!==generation||token!==importToken)return;
      adopt(cloudData);if(!emptyVault())throw Error();
      const snapshot=await client.save(candidate.text);if(epoch!==generation)return;
      adopt(decode(candidate.text));clearImport();setupScales();resetTopic();render();renderClinical();
      status(snapshot.pending?'Imported into this device’s encrypted copy. Cloud sync needs attention.':'Encrypted backup imported and synced. The original copy remains intact.');
    }catch{if(epoch===generation){render();renderClinical();q('importReview').textContent='Import stopped. Confirm the cloud copy is empty and synchronized before retrying. No existing cloud records were replaced.';}}
    finally{busy=false;q('preview').disabled=!secret||!bounds();}
  };
  q('generateRotation').onclick=()=>{
    if(!secret||busy||client.getSnapshot().pending||client.getSnapshot().conflict)return;
    rotationKey=API.generateMasterKey();q('rotationKey').value=rotationKey;q('verifyRotationKey').value='';q('rotateKey').disabled=true;q('rotationPanel').hidden=false;
  };
  q('cancelRotation').onclick=()=>{if(busy||client.getSnapshot().busy)return;clearRotation();};
  q('verifyRotationKey').oninput=()=>renderSync(client.getSnapshot());
  q('rotateForm').onsubmit=async event=>{
    event.preventDefault();if(!secret||busy||!rotationKey||q('verifyRotationKey').value.trim()!==rotationKey)return;
    if(!window.confirm('Replace your Balance key and disconnect other private devices? Keep the verified new key. Other devices will need it to reconnect.'))return;
    busy=true;const epoch=generation;
    try{
      const snapshot=await client.rotate(rotationKey);if(epoch!==generation)return;
      if(snapshot.conflict){status('Private records changed elsewhere. Resolve the two copies before changing your key.');return;}
      clearRotation();status('Balance key replaced. Use your saved new key to reconnect other private devices.');
    }catch{if(epoch===generation)status('The key change could not finish. Keep both saved keys. Reopen with the new key if the cloud change completed.');}
    finally{busy=false;renderSync(client.getSnapshot());if(epoch!==generation)gate().catch(()=>{});}
  };
  q('directContext').hidden=typeof bridge.getLifestyle!=='function';
  q('contextFromBalance').onclick=async()=>{
    if(!secret||busy||typeof bridge.getLifestyle!=='function')return;
    const groups=[...q('contextGroups').querySelectorAll('input:checked')].map(field=>field.value);
    if(!groups.length){q('contextReview').textContent='Choose at least one category to review.';return;}
    const epoch=generation,token=++contextFileToken;pendingContext=null;q('contextImport').hidden=true;
    try{
      const candidate=parseTransfer(JSON.stringify(await bridge.getLifestyle(Number(q('contextPeriod').value),groups)));
      if(epoch!==generation||token!==contextFileToken)return;
      pendingContext=candidate;q('contextFile').value='';
      const dates=candidate.rows.map(row=>row.day).sort();
      q('contextReview').textContent=candidate.rows.length+' dated summaries ('+dates[0]+' through '+dates.at(-1)+'). '+candidate.groups.map(group=>contextLabels[group]).join(', ')+'. Matching dates update only the selected categories.';
      q('contextImport').hidden=false;
    }catch{if(epoch===generation&&token===contextFileToken)q('contextReview').textContent='The selected Balance summaries could not be prepared. Existing private records were not changed.';}
  };
  try{
    if(ordinary){
      let observed='';
      client={read:async()=>{observed=bridge.ordinaryRead();return observed;},save:async text=>{const result=bridge.ordinarySave(observed,text);observed=text;return result;},getSnapshot:()=>bridge.ordinaryStatus(),lock:()=>{observed='';}};
      q('storageNotice').hidden=false;q('noteStorage').textContent='Saved with your regular Balance data and excluded from reports.';
      q('clinicalStorage').textContent='Saved with your regular Balance data. All agenda topics appear in your personal report; appointment narratives and private check-in notes stay out.';
      await showUnlocked(generation);
      return;
    }
    client=BalanceOwnerVaultClient.create({rpc:(action,payload)=>bridge.rpc(action,payload),workspace:()=>bridge.getWorkspace(),crypto:API,validateJson:decode});
    client.subscribe(renderSync);
    let handoffKey=bridge.takeKey?.()||'';
    if(handoffKey){
      busy=true;const epoch=generation;
      try{await client.unlock(handoffKey,{join:true,name:'Balance device'});await showUnlocked(epoch);}
      catch{if(epoch===generation){await gate();status('This device connected. Enter your Balance key to open private records or recover an earlier encrypted copy.');}}
      finally{handoffKey='';busy=false;q('preview').disabled=!secret||!bounds();}
    }else await gate();
    if(!secret)q('gateTitle').focus({preventScroll:true});
  }catch{status('Private browser storage or access is unavailable. Your existing vault has not been changed.');}
})();
