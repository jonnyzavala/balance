/* Presentation only: this module cannot read or write storage. */
const outline = {
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M19 5l-1.5 1.5m-11 11L5 19"/>',
  actions:'<path d="m3 6 2 2 4-4m-6 9 2 2 4-4M3 20h4M12 6h9m-9 7h9m-9 7h9"/>',
  plans:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  balance:'<path d="M11 3a9 9 0 1 0 10 10H11Z M14 2v8h8a9 9 0 0 0-8-8Z"/>',
  me:'<path d="M12 22v-9M12 15C3 15 3 7 3 7s9 0 9 8Zm0-2c0-9 9-10 9-10s1 10-9 10Z"/>',
  us:'<path d="m3 10 9-8 9 8v11H3Z M9 21v-8h6v8"/>',
  her:'<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/>',
  history:'<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2M3 4v5h5"/>',
  check:'<path d="m5 12 4 4L19 6"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  moon:'<path d="M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11Z"/>',
  shift:'<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V4h8v3M3 12h18"/>',
  book:'<path d="M12 6v14M3 4h4a5 5 0 0 1 5 3 5 5 0 0 1 5-3h4v14h-4a6 6 0 0 0-5 2 6 6 0 0 0-5-2H3Z"/>',
  spark:'<path d="M12 2c0 6 4 10 10 10-6 0-10 4-10 10 0-6-4-10-10-10 6 0 10-4 10-10Z"/>',
  game:'<path d="M8 7h8c4 0 6 4 6 8 0 3-2 4-4 2l-2-2H8l-2 2c-2 2-4 1-4-2 0-4 2-8 6-8Z M6 11h4m-2-2v4m8-1h.01m3-2h.01"/>',
  next:'<path d="m9 5 7 7-7 7"/>', prev:'<path d="m15 5-7 7 7 7"/>'
};
const chapterIcons = {Today:'sun', Actions:'actions', Plans:'plans', Balance:'balance'};
const html = x => String(x ?? '').replace(/[&<>"']/g,c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const svg = k => '<svg class="symbol" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+outline[k]+'</svg>';
const iso = dt => dt.toISOString().slice(0,10);
const formatDay = (day,options) => new Intl.DateTimeFormat(undefined,{...options,timeZone:'UTC'}).format(new Date(day+'T12:00:00Z'));
const dayLabel = day => formatDay(day,{weekday:'long',month:'long',day:'numeric'});
const groups = ['me','us','her','unassigned'];
const panelHead = (icon,title,detail='') => '<div class="card-heading">'+svg(icon)+'<h2>'+html(title)+'</h2>'+detail+'</div>';
function amount(set,n) {
  if(!set.total)return null;
  const exact=set.distribution.map(v=>100*v/set.total), whole=exact.map(Math.floor);
  const order=[0,1,2].sort((a,b)=>(exact[b]-whole[b])-(exact[a]-whole[a]));
  for(let i=0,missing=100-whole.reduce((a,b)=>a+b,0);i<missing;i++)whole[order[i]]++;
  return whole[n];
}

function weekly(set,partner) {
  const channels=['Me','Us',partner];
  return '<section class="folio berry">'+panelHead('balance','Where your moments went','<small>Last 7 days</small>')+
    '<dl class="triplet">'+channels.map((name,i)=>{
      const share=amount(set,i);return '<div class="tone-'+groups[i]+'"><dt>'+html(name)+'</dt><dd>'+(share===null?'—':share+'%')+'</dd><span aria-hidden="true"><i style="--length:'+ (share ?? 0) +'%"></i></span></div>';
    }).join('')+'</dl><p class="short-note">'+(set.rated?set.rated+' rated '+(set.rated===1?'moment':'moments'):'No rated moments yet')+'</p></section>';
}
function sky(s,secondary=false) {
  const p=Math.min(1, Math.max(0, s.p||0));
  const markerX=24+264*p, markerY=100-280*p*(1-p);
  const mode=s.mode === 'shift' ? 'shift' : s.mode === 'rain' ? 'rain' : s.moon ? 'night' : 'sun';
  return '<section class="landscape'+(secondary?' companion-scene':'')+'" data-scene="'+mode+'"><div class="sky-reading"><p class="eyebrow">'+html(s.label)+'</p><h2>'+html(s.duration)+'</h2><p>'+html(s.caption)+'</p></div><div class="sky-symbol">'+svg(mode==='shift'?'shift':s.moon?'moon':'sun')+'</div>'+
    '<svg class="arc" viewBox="0 0 312 111" role="img" aria-label="'+(mode==='shift'?'Shift progress':s.moon?'Night progress':'Daylight progress')+'"><path class="ridge far" d="M0 108 32 84 65 96 112 68 155 94 185 72 223 87 260 66 312 98V111H0Z"/><path class="ridge near" d="M0 105 44 98 79 102 125 90 170 102 201 91 257 101 281 89 312 97V111H0Z"/><path class="arc-guide" d="M24 100 Q156 -40 288 100"/><path class="arc-done" d="M24 100 Q156 -40 288 100" pathLength="1" stroke-dasharray="'+p+' 1"/><circle class="light-halo" cx="'+markerX+'" cy="'+markerY+'" r="14"/>'+
    (s.moon?'<path class="light-body" d="M2 -8 A9 9 0 1 0 8 5 A8 8 0 0 1 2 -8Z" transform="translate('+markerX+' '+markerY+')"/>':'<circle class="light-body" cx="'+markerX+'" cy="'+markerY+'" r="7"/>')+
    '</svg><div class="arc-notes"><span>'+html(s.start||'')+'</span><span>'+html(s.end||'')+'</span></div></section>';
}

function actionCards(rows, partner, empty, edit=false) {
  const labels=edit?{me:'For me',us:'For us',her:'For '+partner,unassigned:'Other actions'}:
    {me:'Personal foundation',us:'Shared responsibilities',her:'Intentional connection',unassigned:'Other actions'};
  const icons={me:'sun',us:'us',her:'her',unassigned:'actions'};
  const panels=groups.map(group=>{
    const list=rows.filter(x=>x.group===group);
    if(!list.length)return '';
    const count=list.filter(x=>x.done).length+'/'+list.length;
    return '<section class="folio action-card checklist tone-'+group+'">'+panelHead(icons[group],labels[group],'<span class="count">'+count+'</span>')+
      '<ul>'+list.map(x=>{
        const disabled=x.done||!x.canDo||!x.ready;
        const status=edit&&!x.done?'<small>'+html(x.status)+'</small>':'';
        return '<li><button type="button" class="task-row" data-done="'+x.done+'" data-complete="'+html(x.id)+'" data-kind="'+html(x.type)+'" aria-label="'+html((x.done?'Completed ':'Complete ')+x.name)+'" '+(disabled?'disabled':'')+'>'+
          '<span class="task-check">'+(x.done?svg('check'):'')+'</span><span class="task-name">'+html(x.name)+status+'</span></button>'+
          (edit?'<button type="button" class="bare row-edit" data-open="action" data-id="'+html(x.key)+'" aria-label="Edit '+html(x.name)+'">Edit</button>':'')+'</li>';
      }).join('')+'</ul></section>';
  }).join('');
  return panels || '<p class="empty">'+html(empty)+'</p>';
}
function today(d) {
  let next=d.dayType==='Exception day'?[]:d.actions.filter(x=>x.done||x.ready);
  if(d.dayType==='Workday')next=next.filter(x=>x.type==='routine').slice(0,1);
  const done=next.filter(x=>x.done).length;
  const checklist='<section class="opportunities"><div class="section-heading"><h2>Today’s intentions</h2><button type="button" class="bare" data-tab="Actions">All actions '+svg('next')+'</button></div>'+
    (next.length?'<div class="intention-tally"><strong>'+done+' of '+next.length+'</strong><progress aria-label="Today’s intentions" value="'+done+'" max="'+next.length+'"></progress></div>':'')+
    actionCards(next,d.partner,d.dayType==='Exception day'?'Normal reminders are paused.':'Nothing pressing right now.')+'</section>';
  const greeting=d.hour<12?'Good morning':d.hour<18?'Good afternoon':'Good evening';
  return '<div class="welcome"><div><p class="eyebrow">'+html(d.dateLabel)+'</p><h1>'+greeting+(d.name?', '+html(d.name):'')+'.</h1></div><button type="button" class="day-type" data-open="day" data-id="'+d.day+'" aria-label="Day settings">'+svg('plans')+html(d.dayType)+svg('next')+'</button></div><div class="scenes">'+sky(d.scene)+(d.scene.mode==='shift'?sky(d.daylight,true):'')+'</div>'+(d.canFlex?'<div class="under-scene"><button type="button" class="bare" data-open="flex" data-id="'+d.day+'">'+svg('shift')+' Adjust clock-out</button></div>':'')+
    checklist+'<div class="grid-today">'+weekly(d.week,d.partner)+'<section class="recent"><div class="section-heading"><h2>Logged today</h2><button type="button" class="bare" data-history-day="'+d.day+'">History '+svg('next')+'</button></div>'+
      (d.last.length?'<ul>'+d.last.map(x=>'<li><strong>'+html(x.name)+'</strong><small>'+(x.duration?x.duration+' min':'')+'</small></li>').join('')+'</ul>':'<p class="empty">No moments logged yet.</p>')+'</section></div>';
}
function chapter(tab,kicker,title,body,action='') {
  return '<header class="chapter"><div><p class="eyebrow">'+svg(chapterIcons[tab])+html(kicker)+'</p><h1>'+html(title)+'</h1><p>'+html(body)+'</p></div>'+action+'</header>';
}
function ritualsView(d) {
  const labels={me:'For me',us:'For us',her:'For '+d.partner,unassigned:'Other rituals'};
  const blocks=groups.map(group=>{
    const rows=d.rituals.filter(r=>r.group===group);
    if(!rows.length)return '';
    return '<section class="folio action-card ritual-group tone-'+group+'">'+panelHead(group==='unassigned'?'spark':group,labels[group],'<span class="count">'+rows.length+'</span>')+
      '<ul>'+rows.map(r=>{
        const track=r.interval!==null&&r.elapsed!==null?'<div class="ritual-meter" role="progressbar" aria-label="'+html(r.name)+' · days since last logged" aria-valuemin="0" aria-valuemax="'+r.interval+'" aria-valuenow="'+Math.min(r.interval,r.elapsed)+'" aria-valuetext="'+r.elapsed+' days since last logged · '+r.interval+'-day reminder"><span style="--length:'+Math.min(100,100*r.elapsed/r.interval)+'%"></span></div>':'';
        return '<li class="ritual-row"><div class="ritual-title"><strong>'+html(r.name)+'</strong><small>'+html(r.status)+'</small></div><button type="button" class="bare ritual-do" data-remember="'+html(r.id)+'" aria-label="'+html((r.done?'Logged ':'Did this: ')+r.name)+'" '+(!r.allowed?'disabled':'')+'>'+svg(r.done?'check':'plus')+(r.done?'Logged':'Did this')+'</button>'+track+
          '<div class="ritual-foot"><small>'+(!r.interval?'':r.elapsed===null?'Every '+r.interval+' days · not logged yet':'Every '+r.interval+' days')+'</small><button type="button" class="bare row-edit" data-open="ritual" data-id="'+html(r.id)+'" aria-label="Edit '+html(r.name)+'">Edit</button></div></li>';
      }).join('')+'</ul></section>';
  }).join('');
  return '<div class="card-stack">'+(blocks||'<p class="empty">No rituals saved yet.</p>')+'</div>';
}
function actionsView(d,filter,rituals,toolsLinks) {
  const ready=d.actions.filter(x=>x.ready&&!x.done);
  const visible=filter==='All'?d.actions:filter==='Later'?d.actions.filter(x=>!x.ready&&!x.done):ready;
  const switcher='<div class="filters action-switch" role="group" aria-label="Action views"><button type="button" data-actions-mode="saved" aria-pressed="'+!rituals+'">Saved actions</button><button type="button" data-actions-mode="rituals" aria-pressed="'+rituals+'">'+svg('spark')+' Little Rituals</button></div>';
  if(rituals)return chapter('Actions','Make time for what matters','Little Rituals','Small things worth making time for.','<button type="button" class="primary" data-open="ritual">'+svg('plus')+' Add ritual</button>')+switcher+ritualsView(d);
  return chapter('Actions','Make time for what matters','Saved actions',ready.length+' ready · '+d.actions.filter(x=>x.done).length+' done today','<button type="button" class="primary" data-open="action">'+svg('plus')+' Add action</button>')+switcher+
    '<div class="filters" role="group" aria-label="Action list">'+['Ready','Later','All'].map(x=>'<button type="button" data-filter="'+x+'" aria-pressed="'+(filter===x)+'">'+x+'</button>').join('')+'</div>'+
    '<details class="more-fields legacy-tools"><summary>Routine &amp; household tools</summary><div class="settings-links">'+toolLink(toolsLinks.foundation,'Daily routines')+toolLink(toolsLinks.home,'Household')+'</div></details>'+
    '<div class="card-stack">'+actionCards(visible,d.partner,'No actions in this view.',true)+'</div>';
}

const toolLink = (url,label) => '<a class="bare" href="'+html(url)+'">'+html(label)+' '+svg('next')+'</a>';
const plannerTabs = mode => '<div class="filters plan-views" role="group" aria-label="Plan views">'+[['calendar','Calendar'],['ideas','Saved ideas']].map(([key,name])=>'<button type="button" data-planner="'+key+'" aria-pressed="'+(key===mode)+'">'+name+'</button>').join('')+'</div>';
function savedIdeasView(d, toolsLinks) {
  const list=[['inbox','Saved for later'],['planned','On the calendar'],['completed','Remembered']].map(([stage,label])=>{
    const rows=d.ideas.filter(i=>i.stage===stage);
    if(!rows.length)return '';
    return '<section class="folio daily ideas-card">'+panelHead(stage==='planned'?'plans':stage==='completed'?'check':'spark',label,'<span class="count">'+rows.length+'</span>')+
      '<ul>'+rows.map(x=>'<li><strong>'+html(x.title)+'</strong>'+(x.planDay?'<small>'+html(dayLabel(x.planDay))+'</small>':'')+
        '<div class="idea-buttons">'+(x.url?'<a class="bare" href="'+html(x.url)+'" target="_blank" rel="noopener noreferrer">Open link '+svg('next')+'</a>':'')+
        '<button type="button" class="bare row-edit" data-open="idea" data-id="'+html(x.id)+'" aria-label="'+html('Edit idea: '+x.title)+'">Edit</button>'+
        '<button type="button" class="bare idea-plan" data-open="'+(x.planId?'plan':'planIdea')+'" data-id="'+html(x.planId||x.id)+'" aria-label="'+html((x.planId?'Edit plan: ':'Make a plan: ')+x.title)+'">'+(x.planId?'Edit plan':stage==='completed'?'Plan again':'Make a plan')+'</button></div></li>').join('')+'</ul></section>';
  }).join('');
  return chapter('Plans','Look ahead','Saved ideas','Keep a link or a note for later.','<button class="primary" type="button" data-open="idea">'+svg('plus')+' Save idea</button>')+plannerTabs('ideas')+
    '<div class="card-stack">'+(list||'<p class="empty">No saved ideas yet.</p>')+'</div>'+
    '<div class="agenda-links">'+toolLink(toolsLinks.outings,'Find an outing')+'</div>';
}
function planView(d,selected,month) {
  const start=new Date(month+'-01T12:00:00Z'), count=new Date(Date.UTC(start.getUTCFullYear(),start.getUTCMonth()+1,0)).getUTCDate();
  const monthLabel=formatDay(month+'-01',{month:'long',year:'numeric'});
  const dates=Array.from({length:count},(_,i)=>month+'-'+String(i+1).padStart(2,'0'));
  const markers=day=>[d.plans.some(p=>p.day===day)?'Plan':'',d.workDays.includes(day)?'Workday':'',d.exceptionDays.includes(day)?'Exception':''].filter(Boolean);
  const entries=d.plans.filter(p=>p.day===selected).sort((a,b)=>a.sortTime.localeCompare(b.sortTime));
  const dayMarkup=day=>{
    const dots=markers(day), label=[dayLabel(day),...dots].join(' · ');
    return '<button type="button" class="date" data-date="'+day+'" aria-label="'+html(label)+'" aria-pressed="'+(day===selected)+'" '+(day===d.day?'aria-current="date"':'')+'><span>'+Number(day.slice(-2))+'</span><span class="markers" aria-hidden="true">'+dots.map(x=>'<i data-marker="'+x+'"></i>').join('')+'</span></button>';
  };
  return chapter('Plans','Look ahead','Plans','A clear view of the days ahead.','<button type="button" class="primary" data-open="plan">'+svg('plus')+' Add plan</button>')+plannerTabs('calendar')+
    '<section class="folio agenda"><div class="calendar-head"><h2>'+html(monthLabel)+'</h2><div><button type="button" class="bare" data-month="now">Today</button><button type="button" class="bare" data-month="-1" aria-label="Previous month">'+svg('prev')+'</button><button type="button" class="bare" data-month="1" aria-label="Next month">'+svg('next')+'</button></div></div>'+
    '<div class="date-grid">'+['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(x=>'<div class="weekday">'+x+'</div>').join('')+'<span></span>'.repeat(start.getUTCDay())+dates.map(dayMarkup).join('')+'</div>'+
    '<div class="legend">'+['Plan','Workday','Exception'].map(x=>'<span><i data-marker="'+x+'"></i>'+x+'</span>').join('')+'</div>'+
    '<div class="agenda-list"><div class="section-heading"><h2>'+html(dayLabel(selected))+'</h2><button type="button" class="bare" data-open="day" data-id="'+selected+'">Day settings</button></div>'+
    (entries.length?'<ul>'+entries.map(x=>'<li><strong>'+html(x.name)+'</strong><small>'+html(x.time)+'</small><button type="button" class="bare row-edit" data-open="plan" data-id="'+html(x.id)+'" aria-label="Edit '+html(x.name)+'">Edit</button></li>').join('')+'</ul>':'<p class="empty">No plans on this day.</p>')+'</div><div class="agenda-links"><button type="button" class="bare" data-history-day="'+selected+'">Activity on this date</button><button type="button" class="bare" data-open="exceptions" data-id="'+selected+'">Pause reminders for dates</button></div></section>';
}
function patternsView(list) {
  const dateOptions={weekday:'short'};
  return '<section class="folio patterns">'+panelHead('balance','Activity patterns','<small>Last 7 days</small>')+
    '<p class="short-note">Each colored segment is a day you logged that activity.</p><div class="pattern-grid"><div class="week-days" aria-hidden="true">'+list[0].days.map(({day})=>'<span>'+html(formatDay(day,dateOptions))+'</span>').join('')+'</div>'+
    list.map(row=>'<div class="pattern-row tone-'+row.tone+'"><div>'+svg(row.icon)+'<strong>'+html(row.name)+'</strong><small>'+row.days.filter(x=>x.logged).length+' / 7 days</small></div>'+
      '<div class="segments" aria-label="'+html(row.name)+' by day">'+row.days.map(({day,context,logged})=>{
        const label=dayLabel(day)+': '+(logged?'Logged':'No entry')+(context==='work'?' · Workday':context==='exception'?' · Exception day':'');
        return '<span data-context="'+context+'" data-logged="'+logged+'" title="'+html(label)+'"><span class="sr">'+html(label)+'</span></span>';
      }).join('')+'</div></div>').join('')+'</div><p class="short-note">Gold outline: workday. Striped: exception. Blank: no entry.</p></section>';
}
function sleepChart(nights) {
  const records=[...nights].reverse(), start=18*60;
  const wrap=m=>m<start?m+1440:m;
  const points=records.flatMap(r=>[r.partnerBed,r.join,r.onset,r.wake].filter(m=>m!==null).map(wrap).concat(r.minutes===null?[]:[wrap(r.onset)+r.minutes]));
  const from=start,to=Math.max(36*60,Math.ceil(Math.max(...points,0)/180)*180);
  const y=m=>18+(m-from)/(to-from)*182;
  const clock=m=>{const h=Math.floor(m/60)%24;return (h%12||12)+(h<12?' AM':' PM');};
  const guides=Array.from({length:1+(to-from)/180},(_,i)=>from+i*180).map(m=>'<path class="schedule-guide" d="M42 '+y(m)+'H338"/><text x="36" y="'+(y(m)+3)+'" text-anchor="end">'+clock(m)+'</text>').join('');
  return '<svg class="schedule-chart" viewBox="0 0 342 224" role="img" aria-label="Sleep schedule: evening through the next day">'+guides+records.map((r,i)=>{
    const x=63+i*42;
    const region=r.context==='regular'?'':'<rect class="schedule-'+r.context+'" x="'+(x-18)+'" y="18" width="36" height="182" rx="6"/>';
    const band=r.minutes===null?'':'<rect class="sleep-band" x="'+(x-9)+'" y="'+y(wrap(r.onset))+'" width="18" height="'+Math.max(2,y(wrap(r.onset)+r.minutes)-y(wrap(r.onset)))+'" rx="7"><title>'+html(dayLabel(r.day)+': '+r.summary)+'</title></rect>';
    const dot=(m,dx,key)=>m===null?'':'<circle class="sleep-'+key+'" cx="'+(x+dx)+'" cy="'+y(wrap(m))+'" r="3.5"/>';
    const marks=dot(r.partnerBed,-14,'partner')+dot(r.join,14,'joined');
    return '<g data-night="'+r.day+'">'+region+band+marks+'<text x="'+x+'" y="216" text-anchor="middle">'+html(formatDay(r.day,{weekday:'short'}))+'</text></g>';
  }).join('')+'</svg><div class="sleep-key"><span><i class="sleep-band"></i>Onset to wake</span><span><i class="sleep-partner"></i>Partner bedtime</span><span><i class="sleep-joined"></i>Joined bed</span></div>';
}
function balance(d,period,topic,filters,history,undo,toolsLinks) {
  const chooser='<div class="filters balance-views" role="group" aria-label="Balance views">'+['Intention','Sleep','Patterns','History'].map(x=>'<button type="button" data-topic="'+x+'" aria-pressed="'+(topic===x)+'">'+x+'</button>').join('')+'</div><p class="agenda-links"><a class="bare" href="./assets/v0.13.17/wellbeing.html">Wellbeing &amp; reports · Sample '+svg('next')+'</a></p>';
  if(topic==='History')return chapter('Balance','Look back','Activity history','Find a moment by date or name.','<button type="button" class="primary" data-open="past">'+svg('plus')+' Log past</button>')+chooser+historyView(d.day,filters,history,undo);
  if(topic==='Patterns')return chapter('Balance','Step back and reflect','Your balance','A week of recorded activities, day by day.')+chooser+patternsView(d.patterns);
  if(topic==='Sleep'){
    const recorded=d.nights.filter(x=>x.minutes!==null);
    const avg=recorded.length?Math.round(recorded.reduce((sum,n)=>sum+n.minutes,0)/recorded.length):null;
    return chapter('Balance','Step back and reflect','Your balance','Sleep timing from your saved entries.')+chooser+
      '<section class="folio daily">'+panelHead('moon','Sleep','<small>Last 7 nights</small>')+
      '<div class="measure">'+(avg===null?'No complete nights yet':Math.floor(avg/60)+'h '+String(avg%60).padStart(2,'0')+'m average')+'</div>'+
      '<p class="short-note">Based on '+recorded.length+' complete '+(recorded.length===1?'night':'nights')+'. Missing times are not counted.</p>'+
      sleepChart(d.nights)+'<p class="short-note">Gold marks workdays; purple marks exceptions.</p><ul class="sleep-list">'+d.nights.map(x=>'<li><span>'+html(formatDay(x.day,{weekday:'short',month:'short',day:'numeric'}))+'</span><strong>'+html(x.summary)+'</strong><button type="button" class="bare row-edit" data-open="sleep" data-id="'+x.day+'" aria-label="'+(x.recorded?'Edit':'Log')+' sleep for '+html(dayLabel(x.day))+'">'+(x.recorded?'Edit':'Log')+'</button></li>').join('')+'</ul></section>';
  }
  const stats=d.intention;
  const route=[['me','For me'],['us','For us'],['her','For '+d.partner]];
  const loc=stats.mean===null?null:Math.max(0,Math.min(1,stats.mean/10));
  return chapter('Balance','Step back and reflect','Your balance','See where your recorded moments were directed.')+chooser+
    '<div class="filters" role="group" aria-label="Date range">'+[7,30,90].map(x=>'<button type="button" data-period="'+x+'" aria-pressed="'+(x===period)+'">'+x+' days</button>').join('')+'</div>'+
    '<section class="folio berry">'+panelHead('balance','Intention','<small>'+stats.rated+' rated · '+stats.unknown+' unrated</small>')+
      '<div class="measure">'+(loc===null?'Not enough data':loc<.45?'Leaning toward me':loc>.55?'Leaning toward '+html(d.partner):'Near shared intention')+'</div>'+
      '<div class="scale" aria-hidden="true">'+(loc===null?'':'<span style="--position:'+loc*100+'%"></span>')+'</div>'+
      '<ul class="directions">'+route.map(([id,label],i)=>'<li class="tone-'+id+'"><span>'+svg(id)+html(label)+'</span><strong>'+(amount(stats,i)===null?'—':amount(stats,i)+'%')+'</strong><span class="share-meter" aria-hidden="true"><i style="--length:'+(amount(stats,i)??0)+'%"></i></span></li>').join('')+'</ul>'+
      '<p class="short-note">Only rated moments count. This is not a relationship score.</p></section>'+
    '<section class="folio daily">'+panelHead('plans','Daily direction','<small>Last '+Math.min(period,7)+' days</small>')+
    '<ul>'+d.dates.slice(-7).reverse().map(({day,stats:row})=>'<li><span>'+html(formatDay(day,{weekday:'short',month:'short',day:'numeric'}))+'</span><span class="scale" aria-hidden="true">'+(row.mean===null?'':'<span style="--position:'+row.mean*10+'%"></span>')+'</span><small>'+row.rated+' rated</small></li>').join('')+'</ul></section><div class="agenda-links">'+toolLink(toolsLinks.world,'Our world & achievements')+'</div>';
}

function historyView(today,filters,result,undo) {
  const list=new Map();
  for(const row of result.rows){
    if(!list.has(row.day))list.set(row.day,[]);
    list.get(row.day).push(row);
  }
  const count=result.total+' '+(result.total===1?'moment':'moments');
  const filter='<form class="history-filter" aria-label="Filter activity history">'+
    input('text','Search moments','search',filters.text,'maxlength="150" placeholder="Name or category"')+
    '<details class="more-fields" '+(filters.day||filters.period!=='all'?'open':'')+'><summary>Filter by date</summary><div class="when">'+
      input('dayFilter','Specific day','date',filters.day,'max="'+today+'"')+select('period','Date range',filters.period,[['all','All time'],['7','Last 7 days'],['30','Last 30 days'],['90','Last 90 days']])+'</div></details>'+
    '<div class="history-controls"><small>'+count+'</small><button type="button" class="bare" data-clear-history>Clear</button><button class="primary">Apply filters</button></div></form>';
  const rows=[...list.entries()].map(([day,moments])=>'<section class="history-day" aria-label="'+html(dayLabel(day))+'"><h2>'+html(dayLabel(day))+'</h2><ul>'+
    moments.map(row=>'<li><div><strong>'+html(row.name)+'</strong><small>'+html(row.cat)+(row.duration?' · '+row.duration+' min':'')+'</small><small>'+html(row.direction)+'</small></div>'+
      '<button type="button" class="bare row-edit" data-open="record" data-id="'+html(row.id)+'" aria-label="Edit '+html(row.name)+'">Edit</button></li>').join('')+'</ul></section>').join('');
  return (undo?'<div class="history-undo" role="group" aria-label="Moment removed"><span>Moment removed.</span><button class="bare" type="button" data-undo-moment>Undo removal</button></div>':'')+filter+(rows||'<p class="empty">No moments match these filters.</p>')+
    (result.pages>1?'<div class="history-pagination"><button type="button" class="bare" data-history-page="'+(result.page-1)+'" '+(result.page===1?'disabled':'')+'>Previous</button><small>Page '+result.page+' of '+result.pages+'</small><button type="button" class="bare" data-history-page="'+(result.page+1)+'" '+(result.page===result.pages?'disabled':'')+'>Next</button></div>':'');
}

const sleepFields=[['onset','Fell asleep'],['wake','Woke up'],['partnerBed','Partner went to bed'],['join','Joined partner'],['rise','Got out of bed']];
const input=(key,label,type,value,extra='')=>'<div class="field"><label for="'+key+'">'+label+'</label><input id="'+key+'" name="'+key+'" type="'+type+'" value="'+html(value)+'" '+extra+'></div>';
const checkbox=(key,label,on)=>'<label class="opt-in"><input type="checkbox" name="'+key+'" id="'+key+'" '+(on?'checked':'')+'> '+label+'</label>';
const group=(label,content)=>'<section class="field-group"><h3>'+label+'</h3>'+content+'</section>';
const select=(key,label,value,options)=>'<div class="field"><label for="'+key+'">'+label+'</label><select id="'+key+'" name="'+key+'">'+options.map(([k,n])=>'<option value="'+html(k)+'" '+(k===value?'selected':'')+'>'+n+'</option>').join('')+'</select></div>';
function rating(value) {
  return '<fieldset><legend>Intention <small>optional</small></legend>'+checkbox('rate','Include a rating',value!=null)+
  '<label class="sr" for="rating">Intention: Me to Partner</label><input id="rating" name="intention" type="range" min="0" max="10" value="'+(value??5)+'" '+(value==null?'disabled':'')+'>'+
  '<div class="range-labels"><span>Me</span><span>Us</span><span>Partner</span></div></fieldset>';
}
const removal = (label,detail) => '<details class="more-fields remove-entry"><summary>'+label+'</summary><p class="short-note">'+detail+'</p><button class="bare" type="button" data-confirm-removal>Confirm removal</button></details>';
function fields(kind, row, today) {
  if(kind==='ritual')return input('name','Ritual name','text',row.name,'required maxlength="150"')+
    select('audience','Who is this for?',row.audience,[['unassigned','Not set'],['me','Me'],['us','Us'],['her','Partner']])+
    group('Reminders',select('timing','Timing',row.flexible?'flexible':'repeat',[['flexible','Whenever it fits'],['repeat','On an interval']])+
      '<div id="repeat-block" '+(row.flexible?'hidden':'')+'>'+input('interval','Suggested interval (days)','number',row.interval,'min="1" max="365" required')+
      '<div class="ritual-presets">'+[[7,'Weekly'],[14,'Every 2 weeks'],[30,'Monthly']].map(([n,label])=>'<button class="bare" type="button" data-interval="'+n+'">'+label+'</button>').join('')+'</div></div>'+
      checkbox('paused','Pause reminders',row.paused))+
    '<details class="more-fields"><summary>Linked activity &amp; snooze</summary>'+
      input('linked','Linked activity (optional)','text',row.linked,'maxlength="150"')+
      (row.id?'<p class="short-note">'+(row.snooze&&row.snooze>today?'Snoozed until '+html(dayLabel(row.snooze)):'Snooze this ritual')+'</p><div class="ritual-presets">'+[[1,'1 day'],[3,'3 days'],[7,'7 days'],[0,'Clear snooze']].map(([n,label])=>'<button class="bare" type="button" data-snooze="'+n+'">'+label+'</button>').join('')+'</div>':'')+'</details>'+
    (row.id?removal('Remove ritual','Past activity stays in History.'):'');
  if(kind==='idea'){
    return input('link','Link or note','text',row.link,'required maxlength="1000"')+
      '<div class="field"><label for="note">Caption (optional)</label><textarea id="note" name="note" rows="3" maxlength="1000">'+html(row.note)+'</textarea></div>'+
      (row.id?removal('Remove idea','Any linked calendar plans will stay on the calendar.'):'');
  }

  if(kind==='exceptions')return group('Date range','<div class="when">'+input('start','First day','date',row.start,'required')+input('end','Last day','date',row.end,'required')+'</div>'+
    '<p class="short-note">Normal reminders pause on these days. Work schedules stay as they are.</p>');
  if(kind==='flex')return '<input type="hidden" name="day" value="'+html(row.day)+'">'+
    group('Today’s shift', '<p class="short-note">Original clock-out: '+html(row.original)+'</p>'+input('flex','Flex clock-out','time',row.flex,'required')+
      (row.flex?'<button type="button" class="bare" data-restore-clock>Restore original clock-out</button>':''));
  if(kind==='sleep')return input('day','Night starting on','date',row.day,'required max="'+today+'"')+
    group('Sleep and wake', '<div class="when">'+sleepFields.slice(0,2).map(([k,n])=>input(k,n,'time',row[k])).join('')+'</div>')+
    '<details class="more-fields"><summary>Optional times</summary><div class="when">'+sleepFields.slice(2).map(([k,n])=>input(k,n,'time',row[k])).join('')+'</div></details>';
  if(kind==='day')return '<input type="hidden" name="day" value="'+html(row.day)+'">'+
    group('Day type',checkbox('work','Workday',row.work)+checkbox('exception','Pause normal reminders',row.exception)+'<p class="short-note">A workday can also be an exception day.</p>')+
    '<div id="hours" '+(!row.work?'hidden':'')+'>'+group('Shift hours','<div class="when">'+input('start','Starts','time',row.start)+input('end','Ends','time',row.end)+'</div>'+
      (row.flex?'<p class="short-note">A flex time is already set. Restore the original clock-out before changing hours that would conflict.</p>':'<p class="short-note">Leave both times blank if your hours aren’t set.</p>'))+'</div>';
  const name=input('name','Name','text',row.name,'required maxlength="'+(kind==='action'?(row.type==='routine'?100:120):kind==='record'||kind==='past'?150:160)+'"');
  if(kind==='action'){
    const timings=[['flexible','Whenever'],['once','One time'],['repeat','Recurring']].filter(([k])=>row.type==='routine'?k==='repeat':row.type==='ritual'?k!=='once':true);
    return name+rating(row.intention)+group('Schedule',select('timing','Timing',row.timing,timings)+
      (row.type==='routine'?select('level','Availability',row.level,[['recovery','All days'],['reduced','Reduced and full'],['full','Full only']]):
      '<div id="repeat-block" '+(row.timing!=='repeat'?'hidden':'')+'>'+input('repeat','Repeat every (days)','number',row.repeat,'min="1" max="365"')+'</div>'+
      (row.type==='ritual'?checkbox('paused','Pause reminders',row.paused):input('planned','Start date (optional)','date',row.planned))));
  }
  const duration=input('duration','Minutes (optional)','number',row.duration,'inputmode="numeric" min="1" max="1440"');
  if(kind==='record'||kind==='past')return name+input('day','Activity date','date',row.day,'required max="'+today+'"')+rating(row.intention)+duration+
    '<details class="more-fields" '+(typeof row.together==='boolean'?'open':'')+'><summary>Optional details</summary>'+
    select('together','Togetherness',row.together===true?'yes':row.together===false?'no':'',[['','Not set'],['yes','Together'],['no','Solo']])+'</details>'+(kind==='record'?removal('Remove moment','You can undo this from History until you close or reload the app.'):'');
  if(kind==='plan'||kind==='planIdea')return name+group('When','<div class="when">'+input('day','Date','date',row.day,'required')+input('time','Time (optional)','time',row.time)+'</div>')+
    '<details class="more-fields" '+(row.duration||row.confirmed?'open':'')+'><summary>Plan details</summary>'+duration+checkbox('confirmed','Confirmed',row.confirmed)+'</details>'+
    (kind==='plan'&&row.id?'<button type="button" class="bare export-plan" data-export-plan>Export calendar file</button>':'');
  return name+rating(null)+duration;
}

export function mount(host,{read,readHistory,inputs,actions,exit,emblem,toolsLinks,settings,sync,syncInfo,preview,theme}) {
  const root=host.attachShadow({mode:'open'});
  const stylesheet=document.createElement('link');
  stylesheet.rel='stylesheet';stylesheet.href=new URL('./design.css',import.meta.url).href;
  const ready=new Promise((resolve,reject)=>{
    stylesheet.addEventListener('load',resolve,{once:true});
    stylesheet.addEventListener('error',()=>reject(new Error('New design stylesheet failed to load.')),{once:true});
  });
  root.append(stylesheet);
  const shell=document.createElement('div');shell.className='surface';root.append(shell);
  const message=document.createElement('div');message.className='sr';message.setAttribute('role','status');root.append(message);
  let tab='Today', rituals=false, planner='calendar', filter='Ready', period=7, topic='Intention', selected=read().day, month=selected.slice(0,7), dialog=null, inSettings=false;
  const filters={text:'',day:'',period:'all',page:1};
  const iconTabs=Object.entries(chapterIcons);
  const status=t=>{message.textContent=t;};
  const statusBadge = () => {
    const current=syncInfo();
    return '<a class="studio-sync" data-sync-state="'+html(current.kind)+'" href="'+html(sync)+'" aria-label="Sync and devices: '+html(current.label)+'"><i aria-hidden="true"></i>'+html(current.label)+'</a>';
  };
  function preferences(d){
    const appearance=['light','dark','auto'].map(x=>'<button type="button" data-theme-choice="'+x+'" aria-pressed="'+(d.appearance===x)+'">'+
      ({light:'Light',dark:'Dark',auto:'Day / night'})[x]+'</button>').join('');
    return chapter('Today','Make it yours','Settings','These choices apply on this device.')+
      '<section class="folio settings-card">'+panelHead('sun','Appearance')+'<div class="filters" role="group" aria-label="Choose appearance">'+appearance+'</div></section>'+
      '<section class="folio settings-card">'+panelHead('shift','Data and devices')+
      '<p class="short-note">The new and current layouts use the same saved records on this device.</p><div class="settings-links"><a class="bare" href="'+html(sync)+'">Sync and devices '+svg('next')+'</a>'+
      '<a class="bare" href="'+html(settings)+'">Daylight, sound, backup and more '+svg('next')+'</a></div></section>';
  }
  function updateStatus(){
    const badge=shell.querySelector('.studio-sync');
    if(!badge)return;
    const st=syncInfo();
    if(badge.dataset.syncState!==st.kind||badge.textContent!==st.label)badge.outerHTML=statusBadge();
  }
  function paint() {
    if(dialog?.open)return;
    const d=read(period);
    host.dataset.theme=d.dark?'dark':'light';
    shell.dataset.chapter=inSettings?'Settings':tab;
    shell.innerHTML='<header class="masthead"><div><img src="'+html(emblem)+'" width="28" height="28" alt=""><strong>Balance</strong>'+(preview?'<small>Design preview</small>':'')+'</div><div class="mast-tools"><button type="button" class="bare settings-trigger" data-settings aria-pressed="'+inSettings+'">Settings</button><a href="'+html(exit)+'">Current app '+svg('next')+'</a></div></header>'+
      '<main id="chapter"><div class="sync-strip">'+statusBadge()+'</div>'+(inSettings?preferences(d):({Today:()=>today(d),Actions:()=>actionsView(d,filter,rituals,toolsLinks),Plans:()=>planner==='ideas'?savedIdeasView(d,toolsLinks):planView(d,selected,month),Balance:()=>balance(d,period,topic,filters,topic==='History'?readHistory(filters):null,actions.canRestoreMoment(),toolsLinks)}[tab]()))+'</main>'+
      (tab==='Today'&&!inSettings?'<div class="quick"><button type="button" class="bare quick-sleep" data-open="sleep">'+svg('moon')+' Log sleep</button><button type="button" class="primary" data-open="moment">'+svg('plus')+' Log moment</button></div>':'')+
      '<nav aria-label="Balance screens">'+iconTabs.map(([label,mark])=>'<button type="button" data-tab="'+label+'" '+(tab===label?'aria-current="page"':'')+'>'+svg(mark)+'<span>'+label+'</span></button>').join('')+'</nav>';
  }
  function open(kind, id) {
    const now=read().day;
    const previous=new Date(now+'T12:00:00Z');previous.setUTCDate(previous.getUTCDate()-1);
    const row=kind==='moment'?{}:kind==='past'?{day:filters.day||now}:kind==='exceptions'?inputs.exceptions(id||selected):kind==='sleep'?inputs.sleep(id||iso(previous)):kind==='day'?inputs.day(id||selected):inputs[kind](id);
    if(!row){status('This entry is no longer available.');return;}
    if(id)row.id=id;
    if(kind==='plan'&&!row.day)row.day=selected;
    const title={ritual:id?'Edit ritual':'Add a ritual',idea:id?'Edit idea':'Save an idea',planIdea:'Plan this idea',moment:'Log a moment',plan:id?'Edit plan':'Add a plan',sleep:'Log sleep',day:'Day settings',past:'Log a past moment',record:'Edit moment',flex:'Adjust clock-out',exceptions:'Pause reminders',action:id?'Edit action':'Add an action'}[kind];
    const save={ritual:id?'Save changes':'Save ritual',idea:id?'Save changes':'Save idea',planIdea:'Save plan',moment:'Save moment',plan:id?'Save changes':'Save plan',sleep:'Save sleep',day:'Save day',past:'Save moment',record:'Save changes',flex:'Save flex time',exceptions:'Pause reminders',action:id?'Save changes':'Save action'}[kind];
    const d=document.createElement('dialog');dialog=d;
    d.dataset.editor=kind;
    d.setAttribute('aria-labelledby','editor-title');
    d.innerHTML='<form><header><p class="eyebrow">'+html(kind==='day'?dayLabel(row.day):tab)+'</p><h2 id="editor-title">'+title+'</h2></header><div class="sheet-fields">'+
      fields(kind,row,now)+'<p role="alert" class="form-error" hidden></p></div><footer><button type="button" class="bare" data-dismiss>Cancel</button><button class="primary">'+save+'</button></footer></form>';
    root.append(d);
    const form=d.querySelector('form');
    d.querySelector('[data-dismiss]').addEventListener('click',()=>d.close());
    d.addEventListener('change',ev=>{
      const target=ev.target;
      if(target.id==='rate')form.elements.intention.disabled=!target.checked;
      if(target.id==='work')d.querySelector('#hours').hidden=!target.checked;
      if(target.id==='timing'&&d.querySelector('#repeat-block'))d.querySelector('#repeat-block').hidden=target.value!=='repeat';
      if(kind==='sleep'&&target.id==='day'&&target.value){
        const saved=inputs.sleep(target.value);
        for(const [key] of sleepFields)form.elements[key].value=saved[key];
      }
    });
    let saved=false, undoFocus=false, feedback='Changes saved.';
    const fail=t=>{const error=d.querySelector('.form-error');error.hidden=false;error.textContent=t;};
    d.querySelector('[data-restore-clock]')?.addEventListener('click',()=>{
      if(!actions.restoreClockOut(row.day)){fail('The original clock-out could not be restored.');return;}
      saved=true;d.close();
    });
    d.querySelector('[data-confirm-removal]')?.addEventListener('click',()=>{
      const command={record:'removeMoment',ritual:'removeRitual',idea:'removeIdea'}[kind];
      if(!actions[command](id)){fail('This entry could not be removed.');return;}
      undoFocus=kind==='record'; feedback='Entry removed.';saved=true;d.close();
    });
    d.querySelector('.ritual-presets')?.addEventListener('click',ev=>{
      const n=ev.target.closest('[data-interval]')?.dataset.interval;if(n)form.elements.interval.value=n;
    });
    d.querySelectorAll('[data-snooze]').forEach(btn=>btn.addEventListener('click',()=>{
      if(!actions.snoozeRitual(id,Number(btn.dataset.snooze))){fail('The reminder could not be changed.');return;}
      const line=btn.closest('details').querySelector('.short-note'), r=inputs.ritual(id);
      line.textContent=r.snooze?'Snoozed until '+dayLabel(r.snooze):'Snooze cleared.';
      saved=true;feedback='Reminder updated.';
    }));
    d.querySelector('[data-export-plan]')?.addEventListener('click',()=>{
      if(!actions.exportPlan(id))fail('The saved plan could not be exported.');
      else status('Calendar file exported.');
    });
    d.addEventListener('close',()=>{
      d.remove();dialog=null;
      if(saved)paint();
      const trigger=[...shell.querySelectorAll('[data-open]')].find(x=>x.dataset.open===kind&&(x.dataset.id||'')===(id||''));
      const fallback=shell.querySelector('h1');
      if(!trigger)fallback?.setAttribute('tabindex','-1');
      (trigger||fallback)?.focus({preventScroll:true});
      if(undoFocus){
        const undo=shell.querySelector('[data-undo-moment]');
        undo?.scrollIntoView({block:'nearest'});undo?.focus({preventScroll:true});
      }
      if(saved)status(feedback);
    });
    form.addEventListener('submit',ev=>{
      ev.preventDefault();
      const values=Object.fromEntries(new FormData(form));
      if(['moment','action','record','past'].includes(kind)&&!Object.hasOwn(values,'intention'))values.intention='';
      if (!actions[kind](values,id)) {
        const hints={day:'Check that the shift ends after it starts and doesn’t conflict with a saved flex time.',
          flex:'Choose a time after shift start and before the original clock-out.',
          exceptions:'Choose a valid range of up to 366 days.'};
        fail(hints[kind]||'The entry was not saved. Check the fields and try again.');
        return;
      }
      if(kind==='plan'||kind==='planIdea'){selected=values.day;month=selected.slice(0,7);planner='calendar';host.scrollTop=0;}
      if(kind==='action'&&!id)filter='All';
      saved=true;d.close();
    });
    d.showModal();
    d.querySelector('.sheet-fields input:not([type=hidden]):not(:disabled)')?.focus();
  }
  shell.addEventListener('submit',ev=>{
    if(!ev.target.matches('.history-filter'))return;
    ev.preventDefault();
    const values=Object.fromEntries(new FormData(ev.target));
    Object.assign(filters,{text:values.text,day:values.dayFilter,period:values.period,page:1});
    paint();shell.querySelector('.history-filter [type=search]')?.focus({preventScroll:true});
  });
  shell.addEventListener('click',ev=>{
    const b=ev.target.closest('button');if(!b)return;
    const data=b.dataset;
    if('settings' in data){inSettings=!inSettings;paint();host.scrollTop=0;shell.querySelector('[data-settings]')?.focus({preventScroll:true});return;}
    if(data.themeChoice){theme(data.themeChoice);paint();shell.querySelector('[aria-pressed=true][data-theme-choice]')?.focus({preventScroll:true});return;}
    if(data.planner){planner=data.planner;paint();shell.querySelector('[data-planner][aria-pressed=true]')?.focus({preventScroll:true});return;}
    if('undoMoment' in data){
      const restored=actions.restoreMoment();paint();
      status(restored?'Moment restored.':'The moment could not be restored.');
      shell.querySelector('.history-filter [type=search]')?.focus({preventScroll:true});return;
    }
    if(data.actionsMode){rituals=data.actionsMode==='rituals';paint();shell.querySelector('[data-actions-mode][aria-pressed=true]')?.focus({preventScroll:true});return;}
    if(data.remember){
      const result=actions.remember(data.remember);paint();
      status(result?'Ritual logged.':'Ritual could not be logged.');
      [...shell.querySelectorAll('.ritual-row [data-open]')].find(el=>el.dataset.id===data.remember)?.focus({preventScroll:true});
      return;
    }
    if(data.open){open(data.open,data.id);return;}
    if('historyDay' in data){
      Object.assign(filters,{text:'',day:data.historyDay,period:'all',page:1});
      tab='Balance';topic='History';paint();host.scrollTop=0;
      shell.querySelector('.history-filter [type=search]')?.focus({preventScroll:true});return;
    }
    if('clearHistory' in data||data.historyPage){
      if('clearHistory' in data)Object.assign(filters,{text:'',day:'',period:'all',page:1});
      else filters.page=Number(data.historyPage);
      paint();shell.querySelector('.history-filter [type=search]')?.focus({preventScroll:true});return;
    }
    if(data.tab){
      const fromNav=b.closest('nav');
      tab=data.tab;inSettings=false;paint(); host.scrollTop=0;
      (fromNav?shell.querySelector('nav [aria-current]'):shell.querySelector('h1'))?.setAttribute('tabindex','0');
      (fromNav?shell.querySelector('nav [aria-current]'):shell.querySelector('h1'))?.focus({preventScroll:true});
    } else if(data.filter||data.period||data.date||data.month||data.topic) {
      if(data.filter)filter=data.filter;
      if(data.topic)topic=data.topic;
      if(data.period)period=Number(data.period);
      if(data.date)selected=data.date;
      if(data.month==='now'){selected=read().day;month=selected.slice(0,7);}
      else if(data.month){const m=new Date(month+'-01T12:00:00Z');m.setUTCMonth(m.getUTCMonth()+Number(data.month));month=iso(m).slice(0,7);selected=month+'-01';}
      const key=Object.keys(data)[0];paint();
      [...shell.querySelectorAll('button')].find(x=>x.dataset[key]===data[key])?.focus({preventScroll:true});
    } else if(data.complete) {
      const result=actions.complete(data.kind,data.complete);paint();
      status(result?'Action logged.':'Action could not be logged.');
      shell.querySelector('main h1')?.setAttribute('tabindex','-1');shell.querySelector('main h1')?.focus({preventScroll:true});
    }
  });
  paint();
  return {ready,updateStatus,hasEditor:()=>!!dialog?.open,refresh(force=false){
    updateStatus();
    if(dialog?.open)return;
    if(root.activeElement&&!force){const scenes=shell.querySelector('.scenes');if(scenes){const d=read(period);scenes.innerHTML=sky(d.scene)+(d.scene.mode==='shift'?sky(d.daylight,true):'');}return;}
    paint();
  }};
}
