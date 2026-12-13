function privateHref(section='check-in'){return '#private-'+section;}
/* Presentation only: this module cannot read or write storage. */
const outline = {
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M19 5l-1.5 1.5m-11 11L5 19"/>',
  actions:'<path d="m3 6 2 2 4-4m-6 9 2 2 4-4M3 20h4M12 6h9m-9 7h9m-9 7h9"/>',
  plans:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  balance:'<path d="M11 3a9 9 0 1 0 10 10H11Z M14 2v8h8a9 9 0 0 0-8-8Z"/>',
  me:'<path d="M12 22v-9M12 15C3 15 3 7 3 7s9 0 9 8Zm0-2c0-9 9-10 9-10s1 10-9 10Z"/>',
  us:'<path d="m3 10 9-8 9 8v11H3Z M9 21v-8h6v8"/>',
  her:'<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/>',
  coffee:'<path d="M3 9h13v7a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5Zm13 1h2a3 3 0 0 1 0 6h-2M6 3v2m4-3v3m4-2v2"/>',
  compass:'<circle cx="12" cy="12" r="9"/><path d="m16 8-2 6-6 2 2-6Z"/>',
  history:'<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2M3 4v5h5"/>',
  check:'<path d="m5 12 4 4L19 6"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  moon:'<path d="M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11Z"/>',
  shift:'<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V4h8v3M3 12h18"/>',
  book:'<path d="M12 6v14M3 4h4a5 5 0 0 1 5 3 5 5 0 0 1 5-3h4v14h-4a6 6 0 0 0-5 2 6 6 0 0 0-5-2H3Z"/>',
  spark:'<path d="M12 2c0 6 4 10 10 10-6 0-10 4-10 10 0-6-4-10-10-10 6 0 10-4 10-10Z"/>',
  game:'<path d="M8 7h8c4 0 6 4 6 8 0 3-2 4-4 2l-2-2H8l-2 2c-2 2-4 1-4-2 0-4 2-8 6-8Z M6 11h4m-2-2v4m8-1h.01m3-2h.01"/>',
  settings:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/><circle cx="12" cy="12" r="7"/>',
  music:'<path d="M9 18V5l12-2v13M9 18a3 3 0 1 1-3-3h3m12 1a3 3 0 1 1-3-3h3"/>',
  lock:'<rect x="4" y="10" width="16" height="12" rx="3"/><path d="M8 10V6a4 4 0 0 1 8 0v4"/>',
  next:'<path d="m9 5 7 7-7 7"/>', prev:'<path d="m15 5-7 7 7 7"/>'
};
const chapterIcons = {Today:'sun', Actions:'actions', Plans:'plans', Balance:'balance'};
const html = x => String(x ?? '').replace(/[&<>"']/g,c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const svg = k => '<svg class="symbol" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+outline[k]+'</svg>';
const iso = dt => dt.toISOString().slice(0,10);
const formatDay = (day,options) => new Intl.DateTimeFormat(undefined,{...options,timeZone:'UTC'}).format(new Date(day+'T12:00:00Z'));
const dayLabel = day => formatDay(day,{weekday:'long',month:'long',day:'numeric'});
const shortDate=day=>day.slice(5).replace('-','/');
const dayParts=day=>[formatDay(day,{weekday:'short'}),shortDate(day)];
const chartDayLabel=(day,x,y)=>{const [weekday,date]=dayParts(day);return '<g class="chart-day-label" data-chart-day="'+day+'"><text x="'+x+'" y="'+y+'" text-anchor="middle">'+html(weekday)+'</text><text class="chart-date" x="'+x+'" y="'+(y+11)+'" text-anchor="middle">'+date+'</text></g>';};
const metricIcon=k=>({mood:'mood-face',energy:'energy-bolt',anxiety:'anxiety-wave'})[k];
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
  const channels=['Me','Us',partner],shares=channels.map((_,i)=>amount(set,i));
  const legend=channels.map((name,i)=>'<div class="tone-'+groups[i]+'"><dt>'+html(name)+'</dt><dd>'+(shares[i]===null?'—':shares[i]+'%')+'</dd></div>').join('');
  const description=set.total?channels.map((name,i)=>name+' '+shares[i]+'%').join(', '):'No rated moments';
  return '<section class="folio berry">'+panelHead('balance','Where your moments went','<small>Last 7 days</small>')+
    '<div class="moment-distribution"><dl class="moment-legend">'+legend+'</dl><div class="moment-stacked-bar" role="img" aria-label="'+html(description)+'" data-empty="'+!set.total+'">'+
    (set.total?channels.map((name,i)=>'<span class="tone-'+groups[i]+'" data-share="'+shares[i]+'" style="--share:'+(100*set.distribution[i]/set.total)+'%" title="'+html(name+' '+shares[i]+'%')+'"></span>').join(''):'')+
    '</div></div><p class="short-note">'+(set.rated?set.rated+' rated '+(set.rated===1?'moment':'moments'):'No rated moments yet')+(set.unknown?' · '+set.unknown+' unrated (not included)':'')+'</p></section>';
}
function skyDetails(mode,phase){
  if(mode==='shift')return '';
  if(mode==='rain'){
    const drops=Array.from({length:22},(_,i)=>{
      const x=7+(i*47)%303,y=7+(i*29)%86;
      return '<path d="M'+x+' '+y+'l-5 12"/>';
    }).join('');
    return '<g class="rain-lines" aria-hidden="true">'+drops+'</g>';
  }
  if(mode==='night'||phase==='night'){
    return '<g class="night-stars" aria-hidden="true">'+[[17,22,1],[46,12,1.2],[80,25,.9],[105,8,1.2],[132,20,.9],[181,11,1.1],[205,29,.9],[231,7,1.2],[267,24,1],[294,13,1.2]].map(([x,y,r])=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'"/>').join('')+'</g>';
  }
  return '<g class="sky-clouds" aria-hidden="true"><path d="M4 28h14q4-7 10 0h15"/><path d="M237 17h14q5-9 12 0h15"/></g>';
}
function rainWindow(){
  return '<g class="rain-retreat" aria-hidden="true"><path class="retreat-roof" d="M261 91l13-10 13 10Z"/><rect class="retreat-wall" x="264" y="91" width="20" height="13" rx="1"/><rect class="retreat-window" x="270" y="94" width="7" height="6" rx="1"/><path class="retreat-frame" d="M273.5 94v6m-3.5-3h7"/></g>';
}
function sky(s,environment=s) {
  const working=s.mode==='shift', weather=working?environment:s;
  const p=Math.min(1, Math.max(0, s.p||0));
  const markerX=24+264*p, markerY=100-280*p*(1-p);
  const mode=weather.mode==='rain'?'rain':weather.moon?'night':'sun';
  const daylight=!weather.moon;
  const atmosphere=mode==='rain'?'rain':weather.mode==='night'||mode==='night'?'night':weather.mode==='morning'?'morning':weather.mode==='sunset'?'sunset':'day';
  const atmosphereLabel={morning:'Morning',day:'Daylight',sunset:'Sunset',night:'Night',rain:'Cozy rain',shift:''}[atmosphere];
  const glowId='orb-glow-primary';
  const environmentalSummary=working?'<div class="shift-daylight"><span>'+html(weather.label)+' <strong>'+html(weather.duration)+'</strong></span><span>'+html((weather.moon?'Sunrise ':'Sunset ')+weather.end)+'</span></div>':'';
  const glow='<defs><radialGradient id="'+glowId+'"><stop offset="0%" stop-color="var(--orb-flare)" stop-opacity="1"/><stop offset="30%" stop-color="var(--orb-flare)" stop-opacity=".78"/><stop offset="65%" stop-color="var(--orb-flare)" stop-opacity=".24"/><stop offset="100%" stop-color="var(--orb-flare)" stop-opacity="0"/></radialGradient></defs><rect class="light-halo" x="'+(markerX-29)+'" y="'+(markerY-29)+'" width="58" height="58" fill="url(#'+glowId+')"/>';
  return '<section class="landscape" data-shift="'+working+'" data-scene="'+mode+'" data-daylight="'+daylight+'" data-phase="'+html(weather.mode)+'" data-atmosphere="'+atmosphere+'"><div class="scene-heading"><strong class="scene-title">'+(working?'Work shift':'Solar Powered')+'</strong>'+(atmosphereLabel?'<span class="scene-atmosphere">'+atmosphereLabel+'</span>':'')+'</div><div class="sky-reading"><p class="eyebrow">'+html(working?s.label:mode==='sun'?'Remaining daylight':s.label)+'</p><h2>'+html(s.duration)+'</h2><p>'+html(s.caption)+(s.lunchIncluded?' · 30 min lunch included':'')+'</p></div><div class="sky-symbol">'+svg(working?'shift':s.moon?'moon':'sun')+'</div>'+
    '<svg class="arc" viewBox="0 0 312 111" role="img" aria-label="'+(working?'Shift progress':s.moon?'Night progress':'Daylight progress')+'">'+skyDetails(mode,atmosphere)+'<path class="ridge far" d="M0 108 32 84 65 96 112 68 155 94 185 72 223 87 260 66 312 98V111H0Z"/><path class="ridge near" d="M0 105 44 98 79 102 125 90 170 102 201 91 257 101 281 89 312 97V111H0Z"/>'+(mode==='rain'?rainWindow():'')+'<path class="arc-guide" d="M24 100 Q156 -40 288 100"/><path class="arc-done" d="M24 100 Q156 -40 288 100" pathLength="1" stroke-dasharray="'+p+' 1"/>'+glow+
    (s.moon?'<path class="light-body" d="M2 -8 A9 9 0 1 0 8 5 A8 8 0 0 1 2 -8Z" transform="translate('+markerX+' '+markerY+')"/>':'<circle class="light-body" cx="'+markerX+'" cy="'+markerY+'" r="7"/>')+
    '</svg><div class="arc-notes"><span>'+html(s.start||'')+'</span><span>'+html(s.end||'')+'</span></div>'+environmentalSummary+'</section>';
}

function nextRatingDescription(n,partner) {
  if(n===null)return 'Choose who this is for';
  if(n===5)return 'For us';
  if(n===0)return 'For me';
  if(n===10)return 'For '+partner;
  return n<5?'More for me':'More for '+partner;
}
function nextRatingLabel(n){return n===null?'Choose':n===5?'Us':n<5?'Me':'Partner';}
function nextRating(row,partner) {
  if(row.type==='ritual')return '';
  const n=row.nextIntention, disabled=row.done||!row.canDo||!row.ready;
  const label=row.done?'Logged':disabled?'Next time':'This time';
  const value=disabled&&n===null?'Pending':nextRatingLabel(n), description=nextRatingDescription(n,partner);
  const contents='<small class="rating-context">'+label+'</small><strong data-next-value>'+value+'</strong>';
  if(disabled)return '<span class="next-rating-summary" data-unrated="'+(n===null)+'" aria-label="'+html(label+': '+description)+'">'+contents+'</span>';
  const id='next-rating-'+encodeURIComponent(row.key);
  const ticks='<span class="next-ticks" aria-hidden="true">'+Array.from({length:11},(_,i)=>'<i data-midpoint="'+(i===5)+'"></i>').join('')+'</span>';
  const stops=[[0,'Me'],[5,'Us'],[10,partner]].map(([value,label])=>'<button type="button" data-next-choice="'+html(row.key)+'" data-value="'+value+'" aria-pressed="'+(n===value)+'" aria-label="'+html('Set next intention for '+row.name+' to '+label)+'">'+html(label)+'</button>').join('');
  return '<button type="button" class="next-rating-summary" data-next-toggle="'+html(row.key)+'" data-unrated="'+(n===null)+'" aria-expanded="false" aria-controls="'+html(id)+'" aria-label="'+html('Adjust next intention for '+row.name)+'" title="'+html(description)+'">'+contents+svg('next')+'</button>'+
    '<div class="next-rating" id="'+html(id)+'" data-partner="'+html(partner)+'" data-unrated="'+(n===null)+'" hidden><div class="next-heading"><strong>This completion</strong><output data-next-description>'+html(description)+'</output></div>'+
    '<div class="next-range">'+ticks+'<input type="range" min="0" max="10" step="1" value="'+(n??5)+'" data-next-rating="'+html(row.key)+'" aria-label="'+html('Next log intention for '+row.name)+'" aria-valuetext="'+html(description)+'"></div>'+
    '<div class="next-labels">'+stops+'</div><p class="short-note next-note">Choose a point for this completion. Edit changes the saved intention.</p></div>';
}
function actionCards(rows, partner, empty, edit=false) {
  const labels=edit?{me:'For me',us:'For us',her:'For '+partner,unassigned:'Other actions'}:
    {me:'Personal foundation',us:'Shared responsibilities',her:'Intentional connection',unassigned:'Other actions'};
  const icons={me:'sun',us:'us',her:'her',unassigned:'actions'};
  const panels=groups.map(group=>{
    const list=rows.filter(x=>(edit?(x.savedGroup||x.group):x.group)===group);
    if(!list.length)return '';
    const count=list.filter(x=>x.done).length+'/'+list.length;
    return '<section class="folio action-card checklist tone-'+group+'" data-editable="'+edit+'">'+panelHead(icons[group],labels[group],'<span class="count">'+count+'</span>')+
      '<ul>'+list.map(x=>{
        const disabled=x.done||!x.canDo||!x.ready;
        const status=edit?'<small>'+html(x.done?'Logged today':x.status)+'</small>':'';
        return '<li data-action-key="'+html(x.key)+'"><button type="button" class="task-row" data-done="'+x.done+'" data-complete="'+html(x.id)+'" data-kind="'+html(x.type)+'" aria-label="'+html((x.done?'Completed ':'Complete ')+x.name)+'" '+(disabled?'disabled':'')+'>'+
          '<span class="task-check">'+(x.done?svg('check'):'')+'</span><span class="task-name">'+html(x.name)+status+'</span></button>'+
          (edit?nextRating(x,partner)+'<button type="button" class="bare row-edit" data-open="action" data-id="'+html(x.key)+'" aria-label="Edit '+html(x.name)+'">Edit</button>':'')+'</li>';
      }).join('')+'</ul></section>';
  }).join('');
  return panels || '<p class="empty">'+html(empty)+'</p>';
}
function today(d,ideaIndex,greetingSettled=false,undo=false) {
  const working=d.scene.mode==='shift';
  let available=working?d.actions.filter(x=>x.done):d.dayType==='Exception day'?[]:d.actions.filter(x=>x.done||x.ready);
  const limit=working?0:3;
  // Keep completed rows visible while bounding pending suggestions.
  const next=[...available.filter(x=>!x.done).slice(0,limit),...available.filter(x=>x.done)];
  const done=available.filter(x=>x.done).length, remaining=available.filter(x=>!x.done).slice(limit);
  const moreTasks=remaining.filter(x=>x.type!=='ritual').length,moreRituals=remaining.length-moreTasks;
  const checklist='<section class="opportunities today-intentions"><div class="section-heading"><h2>Today’s intentions</h2><button type="button" class="bare" data-tab="Actions" data-action-destination="all">All actions '+svg('next')+'</button></div>'+
    (available.length?'<div class="intention-tally"><strong>'+done+' of '+available.length+'</strong><progress aria-label="Today’s intentions" value="'+done+'" max="'+available.length+'"></progress></div>':'')+
    actionCards(next,d.partner,working?'Workday · suggestions paused.':d.dayType==='Exception day'?'Normal reminders are paused.':'Nothing pressing right now.')+
    (moreTasks?'<button type="button" class="bare more-intentions" data-tab="Actions" data-action-destination="ready">'+moreTasks+' more ready '+(moreTasks===1?'task':'tasks')+'</button>':'')+
    (moreRituals?'<button type="button" class="bare more-intentions" data-tab="Actions" data-action-destination="rituals">'+moreRituals+' more ready '+(moreRituals===1?'ritual':'rituals')+'</button>':'')+'</section>';
  const greeting=(d.hour<12?'Good morning':d.hour<18?'Good afternoon':'Good evening')+(d.name?', '+d.name:'')+'.';
  const heading='<header class="chapter today-chapter"><div><p class="eyebrow">'+svg('sun')+'Here &amp; now</p><h1 class="today-title" data-settled="'+greetingSettled+'" aria-label="'+html(greetingSettled?'Today':greeting)+'"><span class="welcome-greeting" aria-hidden="true">'+html(greeting)+'</span><span class="welcome-today" aria-hidden="true">Today</span></h1><p>A little care, one moment at a time.</p></div></header>';
  const context='<div class="day-context"><time datetime="'+d.day+'">'+html(d.dateLabel)+'</time><button type="button" class="bare day-type" data-work="'+working+'" data-open="day" data-id="'+d.day+'" aria-label="Day settings">'+svg('plans')+html(d.dayType)+svg('next')+'</button></div>';
  const outdoor=d.outdoorToday;
  const outdoorText=outdoor.timed?outdoor.minutes+' min logged':outdoor.count?'Logged · duration not recorded':'Not logged today';
  const sceneContext='<div class="scene-context"><div class="outdoor-quick">'+svg('sun')+'<span><strong>Outdoor time</strong><small>'+outdoorText+(outdoor.timed<outdoor.count&&outdoor.timed?' · some untimed':'')+'</small></span></div>'+
    (!working&&d.homeBy?'<span class="home-by">'+svg('us')+'<span>Home by <strong>'+html(d.homeBy)+'</strong><small>'+d.homeBuffer+' min before sunset</small></span></span>':'')+
    (d.canFlex?'<button type="button" class="bare" data-open="flex" data-id="'+d.day+'">'+svg('shift')+' Adjust clock-out</button>':'')+'</div>';
  return heading+context+'<div class="scenes">'+sky(d.scene,d.daylight)+'</div>'+sceneContext+
    (working?opportunities(d,true):'<div class="today-discover">'+adventureCard(d,ideaIndex,true)+opportunities(d)+'</div>')+checklist+weekly(d.week,d.partner)+
    '<section class="recent"><div class="section-heading"><h2>Logged today</h2><button type="button" class="bare" data-history-day="'+d.day+'">History '+svg('next')+'</button></div>'+
    (undo?momentUndo():'')+
    (d.last.length?'<ul>'+d.last.map(x=>'<li><button type="button" class="bare recent-moment" data-open="record" data-id="'+html(x.id)+'" aria-label="'+html('Edit '+x.name)+'"><span><strong>'+html(x.name)+'</strong>'+(x.duration?'<small>'+x.duration+' min</small>':'')+'</span>'+svg('next')+'</button></li>').join('')+'</ul>':'<p class="empty">No moments logged yet.</p>')+'</section>';
}
function chapter(tab,kicker,title,body,action='') {
  return '<header class="chapter"><div><p class="eyebrow">'+svg(chapterIcons[tab])+html(kicker)+'</p><h1>'+html(title)+'</h1><p>'+html(body)+'</p></div>'+action+'</header>';
}
function adventureFilters(filter){
  const groups=[
    ['budget','Budget',[['any','Any'],['0','Free'],['15','Up to $15'],['25','Up to $25']]],
    ['duration','Time available',[['any','Any'],['30','30 min'],['60','1 hour'],['120','2 hours']]],
    ['energy','Energy',[['any','Any'],['low','Low-key']]],
    ['setting','Setting',[['any','Either'],['inside','Indoors'],['outside','Outdoors']]]
  ];
  return '<details class="outing-filters"><summary>Adventure preferences</summary>'+groups.map(([key,title,options])=>
    '<fieldset><legend>'+title+'</legend>'+options.map(([value,label])=>'<button class="bare" data-outing-filter="'+key+'" data-value="'+value+'" aria-pressed="'+((filter[key]||'any')===value)+'">'+label+'</button>').join('')+'</fieldset>'
  ).join('')+'</details>';
}
function adventureCard(d,index,compact=false){
  const pick=d.adventures[index % d.adventures.length];
  const title=compact?'Today’s little adventure':'Don’t Overthink It';
  if(!pick)return '<section class="folio outing">'+panelHead('spark',title)+'<p>No matching outing right now.</p></section>';
  const [name,budget,minutes,energy,setting]=pick;
  const metrics=[['Budget',budget?'~$'+budget:'Free'],['Duration',minutes+' min'],['Preparation',energy==='low'?'Almost none':'A little planning']];
  return '<section class="folio outing">'+panelHead('spark',title)+'<div class="outing-idea"><span class="pastel-icon">'+svg(setting==='outside'?'sun':'her')+'</span><h3>'+html(name)+'</h3></div>'+
    (compact?'':'<dl class="outing-metrics">'+metrics.map(([label,value])=>'<div><dt>'+label+'</dt><dd>'+value+'</dd></div>').join('')+'</dl>')+
    '<div class="outing-controls"><button class="bare" data-next-idea '+(d.adventures.length<2?'disabled':'')+'>Another idea</button><button class="bare" data-plan-outing>Plan this</button></div></section>';
}
function relativeDay(day,today){
  const days=Math.round((Date.parse(day+'T12:00:00Z')-Date.parse(today+'T12:00:00Z'))/86400000);
  return days===0?'Today':days===1?'Tomorrow':days>1?'In '+days+' days':dayLabel(day);
}
function opportunities(d,workday=false){
  const plans=d.plans.filter(p=>p.day>=d.day).sort((a,b)=>a.day.localeCompare(b.day)||a.sortTime.localeCompare(b.sortTime)).slice(0,2);
  const rows=plans.map(p=>'<button class="opportunity-row" data-open="plan" data-id="'+html(p.id)+'"><span class="pastel-icon">'+svg('plans')+'</span><span><strong>'+html(p.name)+'</strong><small>'+html(relativeDay(p.day,d.day)+(p.time?' · '+p.time:'')+' · '+formatDay(p.day,{month:'short',day:'numeric'}))+'</small></span></button>');
  if(!workday&&d.openDay)rows.push('<button class="opportunity-row" data-open-day="'+html(d.openDay)+'"><span class="pastel-icon">'+svg('sun')+'</span><span><strong>Room for a little adventure</strong><small>'+html(relativeDay(d.openDay,d.day)+' · '+formatDay(d.openDay,{month:'short',day:'numeric'}))+' · No work or plans recorded</small></span></button>');
  if(workday&&!rows.length)return '';
  return '<section class="folio opportunities-list">'+panelHead('plans',workday?'Scheduled plans':'Upcoming opportunities')+(rows.join('')||'<p>No upcoming openings recorded.</p>')+'</section>';
}
function ritualsView(d){
  const icons=['her','coffee','compass','plans','me'];
  return '<div class="card-stack">'+(d.rituals.map(r=>{
    const tone=[/flower|rose/i,/coffee|tea|treat|snack/i,/adventure|walk|outing/i,/calendar|plan|date/i].findIndex(pattern=>pattern.test(r.name));
    const category=tone<0?4:tone;
    const delta=r.interval===null||r.elapsed===null?null:r.interval-r.elapsed;
    const last=r.elapsed===null?'Never logged':r.elapsed===0?'today':r.elapsed===1?'yesterday':r.elapsed+' days ago';
    const next=r.paused?'Paused':r.snooze>d.day?'Snoozed until '+dayLabel(r.snooze):delta===null?'Whenever it fits':delta<=0?'Suggested now':'Next suggested in '+delta+(delta===1?' day':' days');
    const meter=delta===null?'':'<div class="ritual-meter" role="progressbar" aria-label="'+html(r.name)+' · days since last logged" aria-valuemin="0" aria-valuemax="'+r.interval+'" aria-valuenow="'+Math.min(r.elapsed,r.interval)+'"><span style="--length:'+Math.min(100,100*r.elapsed/r.interval)+'%"></span></div>';
    return '<article class="folio ritual-item" data-tone="'+category+'"><header><span class="pastel-icon">'+svg(icons[category])+'</span><div><strong>'+html(r.name)+'</strong><small>Last done: '+last+'</small></div><button class="bare row-edit" data-open="ritual" data-id="'+html(r.id)+'" aria-label="Edit '+html(r.name)+'">Edit</button></header>'+meter+
      '<footer><small>'+html(next)+'</small><button class="bare ritual-do" data-remember="'+html(r.id)+'" aria-label="'+html((r.done?'Logged ':'Did this: ')+r.name)+'" '+(r.allowed?'':'disabled')+'>'+svg(r.done?'check':'plus')+(r.done?'Logged':'Did this')+'</button></footer></article>';
  }).join('')||'<p class="empty">No rituals saved yet.</p>')+'</div>';
}
function actionsView(d,filter,rituals,ideaIndex) {
  const tasks=d.actions.filter(x=>x.type!=='ritual');
  const ready=tasks.filter(x=>x.ready&&!x.done);
  const visible=filter==='All'?tasks:filter==='Later'?tasks.filter(x=>!x.ready&&!x.done):ready;
  const switcher='<div class="filters segmented action-switch" role="group" aria-label="Action views"><button type="button" data-actions-mode="saved" aria-pressed="'+!rituals+'">Tasks</button><button type="button" data-actions-mode="rituals" aria-pressed="'+(rituals===true)+'">Little Rituals</button><button type="button" data-actions-mode="adventure" aria-pressed="'+(rituals==='adventure')+'">Adventures</button></div>';
  if(rituals==='adventure')return chapter('Actions','Time together','Adventures','Find one small thing to do together.')+switcher+adventureCard(d,ideaIndex)+adventureFilters(d.adventureFilter);
  if(rituals)return chapter('Actions','Make time for what matters','Little Rituals','Recurring gestures with gentle reminders.','<button type="button" class="primary" data-open="ritual">'+svg('plus')+' Add ritual</button>')+switcher+ritualsView(d);
  return chapter('Actions','Make time for what matters','Tasks','Daily routines and things to get done.','<button type="button" class="primary" data-open="action">'+svg('plus')+' Add action</button>')+switcher+
    '<div class="filters segmented list-filter" role="group" aria-label="Action list">'+['Ready','Later','All'].map(x=>'<button type="button" data-filter="'+x+'" aria-pressed="'+(filter===x)+'">'+x+'</button>').join('')+'</div>'+
    '<p class="short-note action-help">Tap “This time” to adjust one completion. Edit changes the saved intention.</p><div class="card-stack action-stack">'+actionCards(visible,d.partner,'No actions in this view.',true)+'</div>';
}

const toolLink = (url,label) => '<a class="bare" href="'+html(url)+'">'+html(label)+' '+svg('next')+'</a>';
const plannerTabs = mode => '<div class="filters segmented plan-views" role="group" aria-label="Plan views">'+[['calendar','Calendar'],['ideas','Saved ideas']].map(([key,name])=>'<button type="button" data-planner="'+key+'" aria-pressed="'+(key===mode)+'">'+name+'</button>').join('')+'</div>';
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
    '<button class="bare" data-adventures>Find an outing</button>';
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
  return '<section class="folio patterns">'+panelHead('balance','Activity patterns','<small>Last 7 days</small>')+
    '<p class="short-note">Each colored segment is a day you logged that activity.</p><div class="pattern-grid"><div class="pattern-header"><span class="pattern-caption">Activity</span><div class="week-days" aria-hidden="true">'+(list[0]?.days||[]).map(({day})=>'<span title="'+html(dayLabel(day))+'"><b>'+html(formatDay(day,{weekday:'narrow'}))+'</b><small>'+shortDate(day)+'</small></span>').join('')+'</div></div>'+
    list.map(row=>'<div class="pattern-row tone-'+row.tone+'" data-activity="'+html(row.icon)+'"><div class="pattern-label">'+svg(row.icon)+'<span><strong>'+html(row.name)+'</strong><small>'+row.days.filter(x=>x.logged).length+' / 7 days</small></span></div>'+
      '<div class="segments" aria-label="'+html(row.name)+' by day">'+row.days.map(({day,context,logged})=>{
        const label=dayLabel(day)+': '+(logged?'Logged':'No entry')+(context==='work'?' · Workday':context==='exception'?' · Exception day':'');
        return '<span data-context="'+context+'" data-logged="'+logged+'" title="'+html(label)+'"><span class="sr">'+html(label)+'</span></span>';
      }).join('')+'</div></div>').join('')+'</div><p class="short-note">Red outline: workday. Striped: exception. Blank: no entry.</p></section>';
}
function lifestyleCards(d,period){
  const overview=d.lifestyle;
  if(!overview)return '';
  const factorIdentity={sleep:['Sleep & wellbeing','moon','us'],bedtime:['Bedtime & wellbeing','moon','us'],workMarked:['Work & wellbeing','shift','gold'],outdoor:['Outdoor time','me','me'],outdoorMinutes:['Outdoor duration','me','me'],morning:['Morning routine','sun','gold'],reading:['Reading','book','us'],art:['Art','spark','unassigned'],gaming:['Intentional gaming','game','unassigned'],connection:['Connection','her','her'],loggedMoments:['Activity frequency','actions','me'],intention:['Daily intention','balance','her']};
  const groupsText={ 'Marked workday':'Workday','Not marked workday':'Unmarked day','Activity logged':'Logged','No matching entry':'No entry','Under 7 hours':'Under 7h','7 hours or more':'7h or more'};
  const card=item=>{
    const [name,icon,tone]=factorIdentity[item.key]||[item.label,'balance','me'];
    return '<section class="lifestyle-factor-card tone-'+tone+'">'+panelHead(icon,name)+
      item.results.map(r=>'<section class="lifestyle-metric" data-series="'+r.metric+'"><h3>'+svg(metricIcon(r.metric))+html(moodLabel(r.metric))+'</h3>'+r.groups.map(g=>'<div class="lifestyle-group"><span>'+html(groupsText[g.name]||g.name)+' <small>('+g.count+' days)</small></span><strong>'+g.mean.toFixed(1)+'</strong><progress max="10" value="'+g.mean+'" aria-label="'+html(g.name+' mean '+r.metric+' rating out of 10')+'"></progress></div>').join('')+'</section>').join('')+
      '<p class="short-note lifestyle-finding">'+item.results.map(r=>html(r.finding)).join(' ')+'</p></section>';
  };
  return '<section class="folio lifestyle-native">'+panelHead('balance','Lifestyle comparisons','<small>Last '+period+' days</small>')+
    '<div class="chart-period"><div class="choice-heading"><label for="lifestyle-range">Date range</label><output>'+period+' days</output></div><div class="filters segmented lifestyle-period" role="group" aria-label="Comparison date range">'+[7,30,90].map(n=>'<button type="button" data-period="'+n+'" aria-pressed="'+(period===n)+'">'+n+' days</button>').join('')+'</div></div>'+
    (overview.items.length?overview.items.map(card).join('')+'<p class="short-note">Daily averages out of 10. At least 3 rated days per group; these are observations, not causes. Unmarked days are not confirmed days off. No entry does not mean an activity did not occur.</p>':'<p class="short-note">Comparisons appear once there are at least 3 rated days in each of two groups.</p>')+'</section>';
}
function contextExport(ordinary=false){
  return '<section class="folio context-transfer">'+panelHead('balance',ordinary?'Advanced encrypted transfer':'Compare with wellbeing')+(ordinary?'':'<p class="short-note">Link your lifestyle summaries to your private ratings without sharing your journal or connecting the two databases.</p>')+'<details><summary>Export selected lifestyle summaries</summary><form class="context-export"><label for="context-period">Date range</label><select id="context-period" name="period"><option value="7">Last 7 days</option><option value="14">Last 14 days</option><option value="30" selected>Last 30 days</option><option value="90">Last 90 days</option></select><fieldset><legend>Choose what to transfer</legend>'+[['sleep','Sleep timing and duration'],['schedule','Workday and exception flags'],['activity','Recorded activity indicators'],['intention','Daily intention average']].map(([k,label])=>'<label><input type="checkbox" name="'+k+'"> '+label+'</label>').join('')+'</fieldset><p class="short-note">The downloaded file is not encrypted. It includes dates and only the categories you select; no names, free text, clinical ratings or sync credentials. Save privately, import into your encrypted vault, then delete the transfer file.</p><div class="context-actions"><button class="primary" type="submit">Share or save summary</button><button class="bare" type="submit" name="download" value="yes">Download file</button></div><p class="context-feedback" role="status"></p></form></details>'+(ordinary?'':'<p><a class="bare" href="'+privateHref()+'" data-private-section="check-in" referrerpolicy="no-referrer">Open private check-ins '+svg('next')+'</a></p>')+'</section>';
}
function sleepChart(nights) {
  const records=[...nights].reverse(), start=18*60;
  const wrap=m=>m<start?m+1440:m;
  const points=records.flatMap(r=>[r.onset,r.wake].filter(m=>m!==null).map(wrap).concat(r.minutes===null?[]:[wrap(r.onset)+r.minutes]));
  const from=start,to=Math.max(36*60,Math.ceil(Math.max(...points,0)/180)*180);
  const y=m=>30+(m-from)/(to-from)*182;
  const clock=m=>{const h=Math.floor(m/60)%24;return (h%12||12)+(h<12?' AM':' PM');};
  const guides=Array.from({length:1+(to-from)/180},(_,i)=>from+i*180).map(m=>'<path class="schedule-guide" d="M42 '+y(m)+'H338"/><text x="36" y="'+(y(m)+3)+'" text-anchor="end">'+clock(m)+'</text>').join('');
  return '<svg class="schedule-chart" viewBox="0 0 342 250" role="img" aria-label="Sleep schedule: evening through the next day">'+guides+records.map((r,i)=>{
    const x=63+i*42;
    const region=r.context==='regular'?'':'<rect class="schedule-'+r.context+'" x="'+(x-18)+'" y="30" width="36" height="182" rx="6"/>';
    const band=r.minutes===null?'':'<rect class="sleep-band" data-shared="'+String(r.shared)+'" x="'+(x-13)+'" y="'+y(wrap(r.onset))+'" width="26" height="'+Math.max(2,y(wrap(r.onset)+r.minutes)-y(wrap(r.onset)))+'" rx="12"><title>'+html(dayLabel(r.day)+': '+r.summary+' · '+(r.shared===true?'Shared bedtime':r.shared===false?'Separate bedtime':'Bedtime sharing unspecified'))+'</title></rect>';
    const hours=r.minutes===null?'—':Math.floor(r.minutes/60)+'h'+String(r.minutes%60).padStart(2,'0');
    return '<g data-night="'+r.day+'"><text class="sleep-total" x="'+x+'" y="15" text-anchor="middle">'+hours+'</text>'+region+band+chartDayLabel(r.day,x,229)+'</g>';
  }).join('')+'</svg><div class="sleep-key"><span><i class="sleep-partner"></i>Shared bedtime</span><span><i class="sleep-separate"></i>Separate bedtime</span><span><i class="sleep-band"></i>Unspecified bedtime</span></div>';
}
function intentionTrack(mean,partner) {
  const position=mean===null?null:Math.max(0,Math.min(100,mean*10));
  const description=mean===null?'No rated moments':'Mean intention '+mean.toFixed(1)+' out of 10';
  return '<div class="intention-track" role="img" aria-label="'+html(description)+'"><div class="scale" data-unrated="'+(position===null)+'">'+(position===null?'':'<span style="--position:'+position+'%"></span>')+'</div><div class="intention-track-labels" aria-hidden="true"><span>Me</span><span>Us</span><span>'+html(partner)+'</span></div></div>';
}
function dailyDirection(mean) {
  const offset=mean===null?0:Math.min(50,Math.abs(mean-5)*10);
  return '<span class="daily-direction" data-mean="'+(mean===null?'missing':mean===5?'shared':mean<5?'me':'her')+'" aria-hidden="true"><i style="--offset:'+offset+'%"></i></span>';
}
const moodRanges=[['7','7d'],['14','14d'],['30','30d'],['90','90d'],['all','All'],['custom','Custom']];
const moodKeys=['mood','energy','anxiety'];
const moodLabel=k=>k[0].toUpperCase()+k.slice(1);
function moodBounds(day,settings,records){
  const end=settings.range==='custom'?settings.through:day;
  let start;
  if(settings.range==='custom')start=settings.from;
  else if(settings.range==='all')start=records.map(r=>r.when.slice(0,10)).sort()[0]||day;
  else{const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()-Number(settings.range)+1);start=iso(d);}
  return start&&end&&start<=end&&end<=day?{start,end}:null;
}
function moodTrend(d,settings){
  const all=d.wellbeing||[],bounds=moodBounds(d.day,settings,all);
  const rows=bounds?all.filter(r=>r.when.slice(0,10)>=bounds.start&&r.when.slice(0,10)<=bounds.end).sort((a,b)=>b.when.localeCompare(a.when)):[];
  const rangeIndex=moodRanges.findIndex(([k])=>k===settings.range),rangeLabel=settings.range==='all'?'All dates':settings.range==='custom'?'Custom dates':settings.range+' days';
  const controls='<div class="chart-period mood-range"><div class="choice-heading"><label for="mood-period">Date range</label><output>'+rangeLabel+'</output></div><div class="notched-range"><input id="mood-period" type="range" min="0" max="5" step="1" value="'+rangeIndex+'" data-mood-period aria-valuetext="'+rangeLabel+'">'+rangeTicks(moodRanges.length)+'</div><div class="choice-stops">'+moodRanges.map(([k,label])=>'<button type="button" class="bare" data-mood-range="'+k+'" aria-pressed="'+(settings.range===k)+'">'+label+'</button>').join('')+'</div></div>'+
    (settings.range==='custom'?'<div class="when mood-dates">'+input('mood-from','From','date',settings.from,'data-mood-date="from" max="'+d.day+'"')+input('mood-through','Through','date',settings.through,'data-mood-date="through" max="'+d.day+'"')+'</div>':'')+
    '<p class="short-note">'+(bounds?html(formatDay(bounds.start,{month:'short',day:'numeric'})+' – '+formatDay(bounds.end,{month:'short',day:'numeric',year:'numeric'})):'Choose an ordered date range through today.')+'</p>'+
    '<div class="filters segmented mood-mode" role="group" aria-label="Mood chart view">'+[['daily','Daily average'],['individual','Individual readings']].map(([k,label])=>'<button type="button" data-mood-mode="'+k+'" aria-pressed="'+(settings.mode===k)+'">'+label+'</button>').join('')+'</div>';
  const cards='<div class="mood-metrics" role="group" aria-label="Metrics shown on mood chart">'+moodKeys.map(k=>{
    const rated=rows.filter(r=>Number.isInteger(r[k])),avg=rated.length?(rated.reduce((sum,r)=>sum+r[k],0)/rated.length).toFixed(1):'—';
    return '<button type="button" class="mood-metric" data-mood-metric="'+k+'" aria-pressed="'+settings.keys.includes(k)+'"><span class="metric-title">'+svg(metricIcon(k))+moodLabel(k)+'</span><strong>'+avg+'<small>'+(rated.length?' / 10':'')+'</small></strong><small>'+rated.length+' rated</small></button>';
  }).join('')+'</div>';
  let chart='<p class="empty">'+(!bounds?'Select valid dates.':!rows.length?'No check-ins in this range.':'Select a metric to show it.')+'</p>';
  if(bounds&&rows.length&&settings.keys.length){
    const start=Date.parse(bounds.start),end=Date.parse(bounds.end),count=Math.round((end-start)/86400000)+1;
    const x=t=>26+288*((t-start)/86400000+(settings.mode==='individual'?0:.5))/count,y=n=>122-n*10;
    const guides=[0,5,10].map(n=>'<path class="mood-guide" d="M24 '+y(n)+'H318"/><text x="4" y="'+(y(n)+3)+'">'+n+'</text>').join('');
    const days=[...new Set(rows.map(r=>r.when.slice(0,10)))].sort();
    const traces=settings.keys.map(k=>{
      if(settings.mode==='individual')return rows.filter(r=>Number.isInteger(r[k])).map(r=>'<circle class="mood-point" data-series="'+k+'" cx="'+x(Date.parse(r.when+'Z'))+'" cy="'+y(r[k])+'" r="3"><title>'+html(r.when.replace('T',' ')+' '+moodLabel(k)+' '+r[k])+'</title></circle>').join('');
      let prev=null;
      return days.map(day=>{const values=rows.filter(r=>r.when.slice(0,10)===day&&Number.isInteger(r[k])).map(r=>r[k]);if(!values.length){prev=null;return '';}const avg=values.reduce((s,n)=>s+n,0)/values.length,px=x(Date.parse(day)),py=y(avg),line=prev&&Date.parse(day)-Date.parse(prev.day)===86400000?'<path class="mood-trace" data-series="'+k+'" d="M'+prev.x+' '+prev.y+'L'+px+' '+py+'"/>':'';prev={day,x:px,y:py};return line+'<circle class="mood-point" data-series="'+k+'" cx="'+px+'" cy="'+py+'" r="3"><title>'+html(day+' '+moodLabel(k)+' '+avg.toFixed(1))+'</title></circle>';}).join('');
    }).join('');
    // Reuse the ordinary personal report's calendar marks; retain the
    // selected Mood window and the centers of its day/time slots.
    const axis=BalanceReportLayout.personalDayAxis(bounds.start,bounds.end);
    const labeled=new Set(axis.labels.map(mark=>mark.day));
    const dayX=day=>26+288*((Date.parse(day)-start)/86400000+.5)/count;
    const marks=axis.ticks.map(day=>{
      const px=dayX(day),work=d.workDays.includes(day),exception=d.exceptionDays.includes(day);
      const marker=exception?'exception':work?'work':'regular';
      const description=dayLabel(day)+(exception?' · Exception day':work?' · Workday':'');
      return '<path class="mood-day-mark" data-chart-tick="'+day+'" data-day-type="'+marker+'" d="M'+px+' 122v4"><title>'+html(description)+'</title></path>'+(labeled.has(day)?chartDayLabel(day,Math.max(18,Math.min(312,px)),142):'');}).join('');
    chart='<svg class="mood-chart" viewBox="0 0 330 160" role="img" aria-label="'+(settings.mode==='individual'?'Individual wellbeing readings':'Daily wellbeing averages')+'">'+guides+traces+marks+'</svg>'+
      (axis.ticks.some(day=>d.workDays.includes(day)||d.exceptionDays.includes(day))?'<p class="short-note mood-day-key">Red marks workdays; purple marks exceptions.</p>':'');
  }
  const history='<section class="folio mood-history">'+panelHead('book','Check-in history','<small>'+rows.length+' recorded</small>')+
    (rows.length?'<ul>'+rows.slice(0,settings.limit).map(r=>'<li><div><strong>'+html(formatDay(r.when.slice(0,10),{weekday:'short',month:'short',day:'numeric'}))+' · '+html(r.when.slice(11))+'</strong><div class="mood-history-ratings">'+moodKeys.map(k=>'<span data-series="'+k+'">'+moodLabel(k)+' <b>'+(r[k]??'—')+'</b></span>').join('')+'</div>'+(r.note?'<small class="mood-note">'+html(r.note)+'</small>':'')+'</div><button type="button" class="bare row-edit" data-open="checkin" data-id="'+html(r.id)+'" aria-label="Edit check-in '+html(r.when.replace('T',' '))+'">Edit</button></li>').join('')+'</ul>':'<p class="empty">No ratings recorded in these dates.</p>')+
    (rows.length>settings.limit?'<button type="button" class="bare" data-mood-more>Show more check-ins</button>':'')+'</section>';
  return '<section class="folio mood-entry">'+panelHead('balance','Mood, energy & anxiety','<a class="bare" href="'+privateHref()+'" data-private-section="check-in">Check in '+svg('plus')+'</a>')+controls+'<p class="short-note">Average per recorded check-in · tap a metric to show or hide it.</p>'+cards+chart+'</section>'+history+
    '<section class="folio"><div class="section-heading"><h2>Appointment preparation</h2></div><a class="report-shortcut" href="'+privateHref('clinical')+'" data-private-section="clinical">'+svg('book')+'<span><strong>Discussion topics &amp; appointments</strong><small>Review your unified discussion agenda</small></span>'+svg('next')+'</a></section>';
}
function balance(d,period,topic,filters,history,undo,weight,moodSettings=null) {
  const chooser='<div class="filters segmented balance-views" role="group" aria-label="Balance views">'+['Intention','Sleep','Mood','Patterns','History'].map(x=>'<button type="button" data-topic="'+x+'" aria-pressed="'+(topic===x)+'">'+x+'</button>').join('')+'</div>';
  const reportBounds=topic==='Mood'&&moodSettings?moodBounds(d.day,moodSettings,d.wellbeing||[]):null;
  const reportDetail=reportBounds?'Use viewed dates · '+formatDay(reportBounds.start,{month:'short',day:'numeric'})+' – '+formatDay(reportBounds.end,{month:'short',day:'numeric'}):'Preview, PDF, PNG or print';
  const report='<a class="report-shortcut" href="'+privateHref('report')+'" data-private-section="report" referrerpolicy="no-referrer">'+svg('book')+'<span><strong>'+(moodSettings?'Personal report':'Appointment report')+'</strong><small>'+html(reportDetail)+'</small></span>'+svg('next')+'</a>';
  const pending=d.pendingIntentions?'<button type="button" class="pending-logs" data-pending-history>'+svg('actions')+'<span><strong>Finish logging</strong><small>'+d.pendingIntentions+' '+(d.pendingIntentions===1?'moment needs':'moments need')+' an intention</small></span>'+svg('next')+'</button>':'';
  const top=chapter('Balance','Step back and reflect','Your balance','See the patterns in your everyday moments.')+report+pending+chooser;
  if(topic==='Mood'&&moodSettings)return top+moodTrend(d,moodSettings);
  if(topic==='Mood')return top+'<section class="folio mood-entry">'+panelHead('balance','Mood and activation')+'<p>Record mood, energy and anxiety, review your trends, and prepare a report from your saved check-ins.</p><div class="mood-shortcuts"><a class="primary" href="'+privateHref()+'" data-private-section="check-in" referrerpolicy="no-referrer">Open my check-ins</a><a class="bare" href="'+privateHref('trends')+'" data-private-section="trends" referrerpolicy="no-referrer">View trends '+svg('next')+'</a></div></section>';
  if(topic==='History')return top+'<div class="section-heading history-heading"><h2>Activity history</h2><button type="button" class="bare" data-open="past">'+svg('plus')+' Log past</button></div>'+historyView(d.day,filters,history,undo);
  if(topic==='Patterns')return top+patternsView(d.patterns)+(moodSettings?lifestyleCards(d,period):'')+contextExport(!!moodSettings);
  if(topic==='Sleep'){
    const recorded=d.nights.filter(x=>x.minutes!==null);
    const avg=recorded.length?Math.round(recorded.reduce((sum,n)=>sum+n.minutes,0)/recorded.length):null;
    return top+
      '<section class="folio daily">'+panelHead('moon','Sleep','<small>Last 7 nights</small>')+
      '<div class="measure">'+(avg===null?'No complete nights yet':Math.floor(avg/60)+'h '+String(avg%60).padStart(2,'0')+'m average')+'</div>'+
      '<p class="short-note">Based on '+recorded.length+' complete '+(recorded.length===1?'night':'nights')+'. Missing times are not counted.</p>'+
      sleepChart(d.nights)+'<p class="short-note">Red marks workdays; purple marks exceptions.</p><ul class="sleep-list">'+d.nights.map(x=>'<li><span>'+html(formatDay(x.day,{weekday:'short',month:'short',day:'numeric'}))+'</span><strong>'+html(x.summary)+'</strong><button type="button" class="bare row-edit" data-open="sleep" data-id="'+x.day+'" aria-label="'+(x.recorded?'Edit':'Log')+' sleep for '+html(dayLabel(x.day))+'">'+(x.recorded?'Edit':'Log')+'</button></li>').join('')+'</ul></section>';
  }
  const stats=d.intention;
  const route=[['me','For me'],['us','For us'],['her','For '+d.partner]];
  const loc=stats.mean===null?null:Math.max(0,Math.min(1,stats.mean/10));
  const byTime=weight==='minutes';
  const nearDirection=loc===null||loc<.45||loc>.55?'':stats.mean===5?'Exactly centered':stats.mean<5?'Slightly toward me':'Slightly toward '+d.partner;
  const basis=byTime?'Average by recorded time':'Average by moments';
  const reading='<div class="intention-reading"><strong data-intention-average>'+(stats.mean===null?'—':stats.mean.toFixed(1)+' <small>/ 10</small>')+'</strong><span>'+basis+(nearDirection?' · '+html(nearDirection):'')+'</span></div>';
  return top+'<div class="analysis-controls"><div class="chart-period"><div class="choice-heading"><label for="balance-period">Date range</label><output for="balance-period">'+period+' days</output></div><div class="notched-range"><input id="balance-period" type="range" min="0" max="2" step="1" value="'+[7,30,90].indexOf(period)+'" data-balance-period aria-valuetext="'+period+' days">'+rangeTicks(3)+'</div><div class="choice-stops" aria-hidden="true"><span>7 days</span><span>30 days</span><span>90 days</span></div></div>'+
    '<div class="chart-weight"><span id="weight-label">Count by</span><div class="filters segmented weight-filter" role="group" aria-labelledby="weight-label">'+[['moments','Moments'],['minutes','Time']].map(([key,label])=>'<button type="button" data-weight="'+key+'" aria-pressed="'+(weight===key)+'">'+label+'</button>').join('')+'</div></div></div><section class="folio berry">'+panelHead('balance','Intention','<small>'+stats.rated+' rated · '+stats.unknown+' unrated</small>')+
      '<div class="measure">'+(loc===null?'Not enough data':loc<.45?'Leaning toward me':loc>.55?'Leaning toward '+html(d.partner):'Near shared intention')+'</div>'+
      reading+intentionTrack(stats.mean,d.partner)+
      '<ul class="directions">'+route.map(([id,label],i)=>'<li class="tone-'+id+'"><span>'+svg(id)+html(label)+'</span><span class="intention-share-value"><small>'+stats.counts[i]+' '+(stats.counts[i]===1?'moment':'moments')+(byTime?' · '+stats.distribution[i]+' min':'')+'</small><strong>'+(amount(stats,i)===null?'—':amount(stats,i)+'%')+'</strong></span><span class="share-meter" aria-hidden="true"><i style="--length:'+(amount(stats,i)??0)+'%"></i></span></li>').join('')+'</ul>'+
      '<p class="short-note">'+(byTime?'Percentages show shares of rated minutes. Missing time is excluded.':'Percentages show shares of rated moments; each counts equally.')+' The average uses the full 0–10 ratings (rounded for display). This is not a relationship score.</p><p class="presence-summary"><strong>Recorded presence</strong><span>'+d.presence.together+' together · '+d.presence.solo+' solo'+(d.presence.unknown?' · '+d.presence.unknown+' not recorded':'')+'</span></p></section>'+
    '<section class="folio daily">'+panelHead('plans','Daily direction','<small>Last '+Math.min(period,7)+' days</small>')+
    '<ul>'+d.dates.slice(-7).reverse().map(({day,stats:row})=>'<li class="direction-row"><button type="button" class="bare day-drilldown" data-history-day="'+day+'" aria-label="'+html('Activity on '+dayLabel(day))+'"><span>'+html(formatDay(day,{weekday:'short',month:'short',day:'numeric'}))+'</span>'+dailyDirection(row.mean)+'<small>'+row.rated+' rated</small></button></li>').join('')+'</ul></section>';
}

function momentUndo(){
  return '<div class="history-undo" role="group" aria-label="Moment removed"><span>Moment removed.</span><button class="bare" type="button" data-undo-moment>Undo removal</button></div>';
}
function historyView(today,filters,result,undo) {
  const list=new Map();
  for(const row of result.rows){
    if(!list.has(row.day))list.set(row.day,[]);
    list.get(row.day).push(row);
  }
  const count=result.total+' '+(result.total===1?'moment':'moments');
  const scope='<div class="filters segmented history-scope" role="group" aria-label="Logging status"><button type="button" data-history-scope="all" aria-pressed="'+!filters.pending+'">All moments</button><button type="button" data-history-scope="pending" aria-pressed="'+!!filters.pending+'">Needs intention'+(result.pending?' · '+result.pending:'')+'</button></div>';
  const filter='<form class="history-filter" aria-label="Filter activity history">'+
    input('text','Search moments','search',filters.text,'maxlength="150" placeholder="Name or category"')+
    '<details class="more-fields" '+(filters.day||filters.period!=='all'?'open':'')+'><summary>Filter by date</summary><div class="when">'+
      input('dayFilter','Specific day','date',filters.day,'max="'+today+'"')+select('period','Date range',filters.period,[['all','All time'],['7','Last 7 days'],['30','Last 30 days'],['90','Last 90 days']])+'</div></details>'+
    '<div class="history-controls"><small>'+count+'</small><button type="button" class="bare" data-clear-history>Clear</button><button class="primary">Apply filters</button></div></form>';
  const rows=[...list.entries()].map(([day,moments])=>'<section class="history-day" aria-label="'+html(dayLabel(day))+'"><h2>'+html(dayLabel(day))+'</h2><ul>'+
    moments.map(row=>'<li><div><strong>'+html(row.name)+'</strong><small>'+html(row.cat)+(row.duration?' · '+row.duration+' min':'')+'</small><small class="'+(row.needsIntention?'needs-intention':'')+'">'+(row.needsIntention?'Needs intention':html(row.direction))+'</small></div>'+
      '<button type="button" class="bare row-edit" data-open="record" data-id="'+html(row.id)+'" aria-label="Edit '+html(row.name)+'">Edit</button></li>').join('')+'</ul></section>').join('');
  return scope+(undo?momentUndo():'')+filter+(rows||'<p class="empty">No moments match these filters.</p>')+
    (result.pages>1?'<div class="history-pagination"><button type="button" class="bare" data-history-page="'+(result.page-1)+'" '+(result.page===1?'disabled':'')+'>Previous</button><small>Page '+result.page+' of '+result.pages+'</small><button type="button" class="bare" data-history-page="'+(result.page+1)+'" '+(result.page===result.pages?'disabled':'')+'>Next</button></div>':'');
}

const sleepFields=[['onset','Went to bed'],['wake','Woke up']];
const input=(key,label,type,value,extra='')=>'<div class="field"><label for="'+key+'">'+label+'</label><input id="'+key+'" name="'+key+'" type="'+type+'" value="'+html(value)+'" '+extra+'></div>';
const checkbox=(key,label,on)=>'<label class="opt-in"><input type="checkbox" name="'+key+'" id="'+key+'" '+(on?'checked':'')+'> '+label+'</label>';
const group=(label,content)=>'<section class="field-group"><h3>'+label+'</h3>'+content+'</section>';
const select=(key,label,value,options)=>'<div class="field"><label for="'+key+'">'+label+'</label><select id="'+key+'" name="'+key+'">'+options.map(([k,n])=>'<option value="'+html(k)+'" '+(k===value?'selected':'')+'>'+n+'</option>').join('')+'</select></div>';
function rangeTicks(count,cls='duration-ticks'){
  return '<div class="'+cls+'" aria-hidden="true">'+Array.from({length:count},(_,i)=>'<i style="--tick:'+(count===1?50:i*100/(count-1))+'%"></i>').join('')+'</div>';
}
function choice(key,label,value,options){
  const index=Math.max(0,options.findIndex(([k])=>k===value)),selected=options[index];
  return '<div class="field stepped-choice"><div class="choice-heading"><label for="'+key+'-choice">'+html(label)+'</label><output id="'+key+'-value">'+html(selected[1])+'</output></div><input type="hidden" id="'+key+'" name="'+key+'" value="'+html(selected[0])+'">'+(options.length===1?'':'<div class="notched-range"><input type="range" id="'+key+'-choice" min="0" max="'+(options.length-1)+'" step="1" value="'+index+'" data-choice="'+key+'" data-options="'+html(JSON.stringify(options))+'" aria-valuetext="'+html(selected[1])+'">'+rangeTicks(options.length)+'</div><div class="choice-stops" aria-hidden="true">'+options.map(([k,l])=>'<span>'+html(l)+'</span>').join('')+'</div>')+'</div>';
}
function durationField(value){
  const minutes=value==null?'':String(value),presets=['','15','30','60'],match=presets.indexOf(minutes),index=match<0?4:match;
  const text=minutes?minutes+' min'+(index===4?' · custom':''):'Not recorded';
  return '<div class="field duration-field"><div class="choice-heading"><label for="duration-range">Duration <small>optional</small></label><output id="duration-value">'+html(text)+'</output></div><div class="duration-row"><div class="duration-slider"><div class="notched-range"><input id="duration-range" type="range" min="0" max="4" step="1" value="'+index+'" data-duration-preset data-custom-value="'+(index===4?html(minutes):'')+'" aria-label="Duration presets" aria-valuetext="'+html(text)+'">'+rangeTicks(5)+'</div><div class="duration-stops" aria-hidden="true"><span>Not set</span><span>15m</span><span>30m</span><span>60m</span><span>Custom</span></div></div><div class="duration-custom"><label for="duration">Minutes</label><input id="duration" name="duration" type="number" inputmode="numeric" min="1" max="1440" value="'+html(minutes)+'" placeholder="Custom" aria-label="Minutes (optional)"></div></div></div>';
}
function intentionDirection(value,partner){
  return value===null?'Choose who this was for':value===0?'For me':value===5?'Equally for us':value===10?'For '+partner:value<5?'Leaning toward me':'Leaning toward '+partner;
}
function rating(value,partner) {
  const selected=Number.isInteger(value)&&value>=0&&value<=10,n=selected?value:null;
  return '<fieldset class="editor-intention" data-rated="'+selected+'"><legend>Intention</legend><output id="rating-description">'+html(intentionDirection(n,partner))+'</output><input id="intention" name="intention" type="hidden" value="'+(n??'')+'">'+
    '<div class="notched-range"><input id="rating" type="range" min="0" max="10" step="1" value="'+(n??5)+'" aria-label="'+html('Intention: Me to '+partner)+'" aria-valuetext="'+html(intentionDirection(n,partner))+'" aria-describedby="rating-description" aria-required="true"><div class="intention-ticks" aria-hidden="true">'+Array.from({length:11},(_,i)=>'<i style="--tick:'+i*10+'%"'+(i===5?' class="midpoint"':'')+'></i>').join('')+'</div></div>'+
    '<div class="intention-anchors">'+[[0,'Me'],[5,'Us'],[10,partner]].map(([v,label])=>'<button type="button" class="bare'+(v===5?' midpoint':'')+'" data-intention-pick="'+v+'" aria-pressed="'+(v===n)+'">'+html(label)+'</button>').join('')+'</div></fieldset>';
}
const removal = (label,detail) => '<details class="more-fields remove-entry"><summary>'+label+'</summary><p class="short-note">'+detail+'</p><button class="bare" type="button" data-confirm-removal>Confirm removal</button></details>';
function togetherness(value,defaultSolo=false,usual=false){
  const selected=typeof value==='boolean'?value:defaultSolo?false:null;
  return '<div class="together-field"><input id="together" name="together" type="hidden" value="'+(selected===null?'':selected?'yes':'no')+'"><span id="together-label">'+(usual?'Usually together':'Together')+'</span><details class="together-help"><summary aria-label="What does together mean?">?</summary><p>Physical presence, separate from who the moment was for.</p></details><button type="button" class="bare together-toggle" role="switch" aria-labelledby="together-label" aria-checked="'+(selected===true)+'" data-together-toggle><span data-together-value>'+(selected===null?'Not recorded':selected?'Together':'Solo')+'</span><span class="switch-track" aria-hidden="true"><i></i></span></button></div>';
}
function yesterdayOf(today){const d=new Date(today+'T12:00:00Z');d.setUTCDate(d.getUTCDate()-1);return iso(d);}
function logDate(day,today,withTime=false,time='',label='Activity date',showDate=false){
  const yesterday=yesterdayOf(today),value=day||today,preset=value===today?'today':value===yesterday?'yesterday':'custom';
  return '<div class="field log-date"><div class="choice-heading"><label>When</label><output data-log-date-label>'+html(dayLabel(value))+'</output></div><div class="date-presets" role="group" aria-label="Date presets">'+[['today','Today'],['yesterday','Yesterday'],['custom','Custom']].map(([key,label])=>'<button type="button" class="bare" data-log-date="'+key+'" aria-pressed="'+(key===preset)+'">'+label+'</button>').join('')+'</div><div class="log-date-fields'+(withTime?' with-time':'')+'"><div data-custom-day '+(preset==='custom'||showDate?'':'hidden')+'>'+input('day',label,'date',value,'required max="'+today+'"')+'</div>'+(withTime?input('time','Time','time',time,'required'):'')+'</div></div>';
}
const wellbeingMetrics=[['mood','Mood','Low','Positive','mood-face'],['energy','Energy','Drained','Energized','energy-bolt'],['anxiety','Anxiety','Calm','Intense','anxiety-wave']];
Object.assign(outline,{'mood-face':'<circle cx="12" cy="12" r="9"/><path d="M8 14q4 4 8 0M8.5 9h.01m7 0h.01"/>','energy-bolt':'<path d="m13 2-9 12h7l-1 8 10-13h-7z"/>','anxiety-wave':'<path d="M2 12h4l3-7 4 14 3-7h6"/>'});
function wellbeingFields(row,today){
  return logDate(row.day,today,true,row.time)+wellbeingMetrics.map(([key,label,low,high,icon])=>{
    const n=row[key],recorded=Number.isInteger(n);
    return '<div class="field wellbeing-scale" data-metric="'+key+'" data-recorded="'+recorded+'"><div class="choice-heading"><label class="metric-title" for="metric-'+key+'">'+svg(icon)+label+'</label><div class="metric-reading"><output data-metric-value aria-live="polite"><strong data-metric-number>'+(recorded?n:'—')+'</strong><small data-metric-caption>'+(recorded?'/ 10':'Not rated')+'</small></output><button type="button" class="bare metric-clear" data-clear-metric="'+key+'" '+(recorded?'':'hidden')+' aria-label="Clear '+label+' rating">×</button></div></div><input type="hidden" name="'+key+'" value="'+(recorded?n:'')+'"><div class="notched-range"><input type="range" id="metric-'+key+'" min="0" max="10" step="1" value="'+(recorded?n:5)+'" data-metric-slider="'+key+'" aria-label="'+label+' rating" aria-valuetext="'+(recorded?n+' of 10':'Not rated; adjust or tap to record')+'"><div class="metric-ticks" aria-hidden="true">'+Array.from({length:11},(_,i)=>'<i style="--tick:'+i*10+'%"'+(i%5===0?' class="major"':'')+'></i>').join('')+'</div></div><div class="metric-anchors">'+[[0,low],[5,''],[10,high]].map(([n,word])=>'<button type="button" class="bare" data-metric-pick="'+key+'" data-value="'+n+'" aria-label="'+label+' '+n+' of 10">'+n+(word?' · '+word:'')+'</button>').join('')+'</div></div>';
  }).join('')+'<div class="field wellbeing-note"><label for="note">Note <small>optional</small></label><textarea id="note" name="note" rows="2" maxlength="1000" placeholder="Anything worth remembering?">'+html(row.note||'')+'</textarea></div><p class="short-note wellbeing-storage">Saved with Balance sync, not separately encrypted. Notes stay out of reports.</p>';
}
function fields(kind, row, today,partner) {
  if(kind==='checkin')return wellbeingFields(row,today)+(row.id?removal('Remove check-in','This removes this reading only. Other Balance records are unchanged.'):'');
  if(kind==='actionRating')return '<p class="short-note">'+html(row.name)+'</p>'+logDate(row.day,today)+rating(row.intention,partner);
  if(kind==='ritual')return input('name','Ritual name','text',row.name,'required maxlength="150"')+
    rating(row.intention,partner)+
    group('Reminders',choice('timing','Timing',row.flexible?'flexible':'repeat',[['flexible','Whenever'],['repeat','Interval']])+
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
  if(kind==='sleep')return logDate(row.day,today,false,'','Night starting on',true)+
    group('Sleep and wake', '<div class="when">'+sleepFields.map(([k,n])=>input(k,n,'time',row[k],'required')).join('')+'</div>')+
    choice('shared','Bedtime together',row.shared===true?'yes':row.shared===false?'no':'',[['no','Separate'],['','Not set'],['yes','Together']]);
  if(kind==='day')return '<input type="hidden" name="day" value="'+html(row.day)+'">'+
    group('Day type',checkbox('work','Workday',row.work)+checkbox('exception','Pause normal reminders',row.exception)+'<p class="short-note">A workday can also be an exception day.</p>')+
    '<div id="hours" '+(!row.work?'hidden':'')+'>'+group('Shift hours','<div class="when">'+input('start','Starts','time',row.start)+input('end','Ends','time',row.end)+'</div>'+
      (row.flex?'<p class="short-note">A flex time is already set. Restore the original clock-out before changing hours that would conflict.</p>':'<p class="short-note">Leave both times blank if your hours aren’t set.</p>'))+'</div>';
  const name=input('name','Name','text',row.name,'required maxlength="'+(kind==='action'?(row.type==='routine'?100:120):kind==='record'||kind==='past'?150:160)+'"');
  if(kind==='action'){
    const timings=[['flexible','Whenever'],['once','One time'],['repeat','Recurring']].filter(([k])=>row.type==='routine'?k==='repeat':row.type==='ritual'?k!=='once':true);
    return name+rating(row.intention,partner)+togetherness(row.together,false,true)+group('Schedule',choice('timing','Timing',row.timing,timings)+
      (row.type==='routine'?choice('level','Availability',row.level,[['recovery','All days'],['reduced','Reduced / full'],['full','Full only']]):
      '<div id="repeat-block" '+(row.timing!=='repeat'?'hidden':'')+'>'+input('repeat','Repeat every (days)','number',row.repeat,'min="1" max="365"')+'</div>'+
      (row.type==='ritual'?checkbox('paused','Pause reminders',row.paused):input('planned','Start date (optional)','date',row.planned))))+(row.id?removal('Remove saved action','Past activity stays in History.'):'');
  }
  const duration=durationField(row.duration);
  if(kind==='record')return name+logDate(row.day,today,false,'','Activity date',true)+rating(row.intention,partner)+duration+
    togetherness(row.together,false)+removal('Remove moment','You can undo the most recent removal from Today or History until you close or reload the app.');
  if(kind==='plan'||kind==='planIdea')return name+group('When','<div class="when">'+input('day','Date','date',row.day,'required')+input('time','Time (optional)','time',row.time)+'</div>')+
    '<details class="more-fields" '+(row.duration||row.confirmed?'open':'')+'><summary>Plan details</summary>'+duration+checkbox('confirmed','Confirmed',row.confirmed)+'</details>'+
    (kind==='plan'&&row.id?'<button type="button" class="bare export-plan" data-export-plan>Export calendar file</button>'+(row.day<=today?'<button type="button" class="bare" data-complete-plan>Complete and log activity</button>':'')+removal('Cancel plan','Any linked idea returns to Saved ideas. Past activity is not changed.'):'');
  if(kind==='completion')return '<p class="short-note">'+html(row.name)+'</p>'+logDate(row.day,today)+rating(null,partner)+duration+togetherness(row.together,true);
  return name+logDate(row.day,today)+rating(row.intention??null,partner)+duration+togetherness(row.together,true)+checkbox('remember','Save as a reusable action',false)+'<div id="remember-repeat" hidden>'+input('repeat','Repeat every (days, optional)','number','','min="1" max="30"')+'</div>';
}

export function mount(host,{read,readHistory,inputs,actions,emblem,openSync,openPrivate,nativeCheckin=false,syncInfo,theme,releaseInfo,openHeaderDialog,feedback,readPreferences,preferenceUtilities}) {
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
  let ideaIndex=0,tab='Today', rituals=false, planner='calendar', filter='Ready', period=7, weight='moments', topic='Intention', selected=read().day, month=selected.slice(0,7), dialog=null, inSettings=false;
  const filters={text:'',day:'',period:'all',page:1,pending:false};
  const moodSettings={range:'7',mode:'daily',from:'',through:'',keys:[...moodKeys],limit:12};
  const scrollPositions=new Map();
  let expandedAction=null;
  const screenKey=()=>inSettings?'Settings':tab==='Actions'?'Actions:'+String(rituals):tab==='Plans'?'Plans:'+planner:tab==='Balance'?'Balance:'+topic:tab;
  function rememberScroll(){scrollPositions.set(screenKey(),host.scrollTop);}
  function restoreScroll(){host.scrollTop=scrollPositions.get(screenKey())||0;}
  function resetScroll(){scrollPositions.set(screenKey(),0);host.scrollTop=0;}
  function showExpandedAction(){
    for(const toggle of shell.querySelectorAll('[data-next-toggle]')){
      const panel=toggle.closest('li')?.querySelector('.next-rating');
      if(!panel)continue;
      const show=toggle.dataset.nextToggle===expandedAction&&!toggle.disabled;
      panel.hidden=!show;toggle.setAttribute('aria-expanded',String(show));
    }
  }
  let pressedControl=null,pendingRefresh=null,pendingStatus=false;
  // Waking a window can fire focus between pointerdown and click, before the
  // pressed control becomes activeElement. Keep that gesture's DOM intact.
  root.addEventListener('pointerdown',event=>{
    if(event.button!==0||event.isPrimary===false)return;
    const control=event.composedPath().find(node=>node instanceof Element&&node.matches('button,a[href],input,select,textarea,summary,label')&&!node.matches(':disabled'));
    if(control)pressedControl={node:control,id:event.pointerId};
  },true);
  function finishPointer(){
    const pressed=pressedControl;if(!pressed)return;
    queueMicrotask(()=>{
      if(pressedControl!==pressed)return;
      pressedControl=null;
      const force=pendingRefresh,statusOnly=pendingStatus;
      pendingRefresh=null;pendingStatus=false;
      if(force!==null)refresh(force);else if(statusOnly)updateStatus();
    });
  }
  // A release on the control still has its click to dispatch. Flush only after
  // that click reaches window; cancelled or outside releases have no action.
  window.addEventListener('click',finishPointer);
  window.addEventListener('pointerup',event=>{
    if(pressedControl?.id===event.pointerId&&!event.composedPath().includes(pressedControl.node))finishPointer();
  });
  window.addEventListener('pointercancel',event=>{if(pressedControl?.id===event.pointerId)finishPointer();});
  window.addEventListener('blur',finishPointer);
  let greetingDeadline=Infinity;
  let greetingSettled=false;
  function settleGreeting(){
    greetingSettled=true;
    const title=shell.querySelector('.today-title');
    if(title){title.dataset.settled='true';title.setAttribute('aria-label','Today');}
  }
  ready.then(()=>{greetingDeadline=Date.now()+10000;setTimeout(settleGreeting,10000);});
  const iconTabs=Object.entries(chapterIcons);
  const status=t=>{message.textContent=t;};
  const focusHistory=()=>{const heading=shell.querySelector('.history-heading h2');heading?.setAttribute('tabindex','-1');heading?.focus({preventScroll:true});};
  const statusBadge = () => {
    const current=syncInfo();
    return '<a class="studio-sync" data-sync-state="'+html(current.kind)+'" href="#devices" data-sync aria-label="Sync and devices: '+html(current.label)+'" title="'+html(current.label)+'"><i aria-hidden="true"></i><span>'+html(current.label)+'</span></a>';
  };
  const versionButton=()=>{
    const r=releaseInfo?.()||{version:'',pending:''};
    return '<button type="button" class="bare version-trigger" data-version aria-label="Version history and updates" title="'+html(r.pending?'Update available: v'+r.pending:'Version history and updates')+'">v'+html(r.version)+(r.pending?' ↑':'')+'</button>';
  };
  function preferences(d){
    const appearance=['light','dark','auto'].map(x=>'<button type="button" data-theme-choice="'+x+'" aria-pressed="'+(d.appearance===x)+'">'+
      ({light:'Light',dark:'Dark',auto:'Day / night'})[x]+'</button>').join('');
    return chapter('Today','Make it yours','Settings','These choices apply on this device.')+
      '<section class="folio settings-card">'+panelHead('sun','Appearance')+'<div class="filters" role="group" aria-label="Choose appearance">'+appearance+'</div></section>'+
      '<section class="folio settings-card">'+panelHead('settings','Data and devices')+
      '<div class="settings-links settings-index-native">'+[['daylight-settings','sun','Daylight & weather','City, atmosphere, sunrise and sunset'],['sound-settings','music','Sound & touch','Volume, interaction sounds and feedback'],['space-settings','her','Your space','Names and opening animation'],['data-settings','lock','Data & privacy','Local backups, recovery and reset']].map(([id,icon,title,detail])=>'<a class="bare settings-row" href="#'+id+'" data-preferences="'+id+'">'+svg(icon)+'<span><strong>'+html(title)+'</strong><small>'+html(detail)+'</small></span>'+svg('next')+'</a>').join('')+
      '<a class="bare settings-row" href="#devices" data-sync>'+svg('shift')+'<span><strong>Sync and devices</strong><small>Pair or manage your devices</small></span>'+svg('next')+'</a></div></section>';
  }
  function updateStatus(){
    if(pressedControl){pendingStatus=true;return;}
    const badge=shell.querySelector('.studio-sync');
    if(!badge)return;
    const st=syncInfo();
    if(badge.dataset.syncState!==st.kind||badge.textContent!==st.label)badge.outerHTML=statusBadge();
    const version=shell.querySelector('[data-version]'),r=releaseInfo?.();
    if(version&&r&&version.textContent!=='v'+r.version+(r.pending?' ↑':''))version.outerHTML=versionButton();
  }
  function paint() {
    if(dialog?.open)return;
    const d=read(period,weight,nativeCheckin&&tab==='Balance'&&topic==='Patterns'&&!inSettings);
    host.dataset.theme=d.dark?'dark':'light';
    shell.dataset.chapter=inSettings?'Settings':tab;
    host.dataset.chapter=shell.dataset.chapter;
    shell.innerHTML='<header class="masthead"><button type="button" class="bare emblem-trigger" data-emblem aria-label="View the Balance emblem"><img src="'+html(emblem)+'" width="28" height="28" alt=""><strong>'+html(d.brand||'Balance')+'</strong></button>'+statusBadge()+'<div class="mast-tools">'+versionButton()+'<button type="button" class="bare settings-trigger" data-settings aria-label="Settings" aria-pressed="'+inSettings+'">'+svg('settings')+'</button></div></header>'+
      '<main id="chapter">'+(inSettings?preferences(d):({Today:()=>today(d,ideaIndex,greetingSettled||Date.now()>=greetingDeadline,actions.canRestoreMoment()),Actions:()=>actionsView(d,filter,rituals,ideaIndex),Plans:()=>planner==='ideas'?savedIdeasView(d):planView(d,selected,month),Balance:()=>balance(d,period,topic,filters,topic==='History'?readHistory(filters):null,actions.canRestoreMoment(),weight,nativeCheckin?moodSettings:null)}[tab]()))+'</main>'+
      (tab==='Today'&&!inSettings?'<div class="quick" role="group" aria-label="Quick logging"><a class="bare quick-action" href="'+privateHref()+'" data-private-section="check-in" referrerpolicy="no-referrer">'+svg('her')+'<span>Check in</span></a><button type="button" class="bare quick-action" data-open="sleep" aria-label="Log sleep">'+svg('moon')+'<span>Sleep</span></button><button type="button" class="bare quick-action" data-outdoor-log aria-label="Log outdoor time">'+svg('sun')+'<span>Outside</span></button><button type="button" class="bare quick-action" data-open="moment" aria-label="Log moment">'+svg('plus')+'<span>Moment</span></button></div>':'')+
      '<nav aria-label="Balance screens">'+iconTabs.map(([label,mark])=>'<button type="button" data-tab="'+label+'" '+(tab===label?'aria-current="page"':'')+'>'+svg(mark)+'<span>'+label+'</span></button>').join('')+'</nav>';
    showExpandedAction();
  }
  const settingsTitles={'daylight-settings':'Daylight & weather','sound-settings':'Sound & touch','space-settings':'Your space','data-settings':'Data & privacy'};
  function settingsRange(key,label,value,max,step,unit){
    const count=max/step+1,major=count>15?6:count;
    return '<div class="field preference-range"><div class="choice-heading"><label for="'+key+'">'+html(label)+'</label><output id="'+key+'-out">'+html(value)+unit+'</output></div><div class="notched-range"><input id="'+key+'" name="'+key+'" type="range" min="0" max="'+max+'" step="'+step+'" value="'+html(value)+'" data-preference-unit="'+html(unit)+'" aria-valuetext="'+html(value+unit)+'">'+rangeTicks(major)+'</div><div class="choice-stops" aria-hidden="true"><span>0'+html(unit)+'</span><span>'+html(max+unit)+'</span></div></div>';
  }
  function preferenceFields(target,r){
    if(target==='daylight-settings')return '<section class="field-group"><h3>Daylight preferences</h3>'+
      choice('mode','Atmosphere',r.mode,[['auto','Auto'],['morning','Morning'],['afternoon','Day'],['rain','Rain'],['night','Night']])+
      '<div class="when">'+input('sunrise','Manual sunrise','time',r.sunrise,'required')+input('sunset','Manual sunset','time',r.sunset,'required')+'</div>'+
      settingsRange('buffer','Home-before-dark buffer',r.buffer,180,5,' min')+'<p class="short-note">Manual times are used when a city forecast is unavailable. City changes save separately when selected.</p></section>'+
      '<details class="more-fields"><summary>City forecast</summary><div class="weather-native"><div data-weather-summary></div><label for="city-query">Find a city</label><div class="weather-search-row"><input id="city-query" type="search" maxlength="100" placeholder="City or postal code" value="'+html(r.weather.query)+'"><button class="bare" type="button" data-pref-command="searchCity">Search</button></div><div data-weather-results></div><p class="short-note">City search and forecast request the city from Open-Meteo. Manual times work without a city.</p></div></details>';
    if(target==='sound-settings')return '<section class="field-group"><h3>Interaction feedback</h3><p class="short-note">The sound on/off switch saves immediately. Volume and touch settings save with the form.</p><button type="button" class="bare preference-toggle" data-pref-command="toggleSound" aria-pressed="'+r.sound+'">'+(r.sound?'Interaction sounds on':'Interaction sounds off')+'</button>'+settingsRange('volume','Sound volume',r.volume,100,5,'%')+
      checkbox('haptic','Touch feedback where supported',r.haptic)+'<p class="short-note">'+(r.touchSupported?'This browser exposes vibration feedback.':'This browser does not expose vibration feedback; native iPhone haptics are not guaranteed.')+'</p>'+checkbox('intro','Play theme with intro preview',r.intro)+'</section>'+
      '<details class="more-fields"><summary>Preview sounds</summary><div class="sound-preview-native">'+[['nav','Navigate'],['toggle','Select'],['slider','Adjust'],['save','Save'],['moment','Remember'],['complete','Complete'],['undo','Undo'],['flex','Flex home'],['winddown','Wind-down'],['intro','Opening theme']].map(([id,label])=>'<button type="button" class="bare" data-preview-sound="'+id+'">'+svg('music')+html(label)+'</button>').join('')+'</div><button type="button" class="bare" data-pref-command="toggleRain">'+(r.ambience?'Stop rain ambience':'Play rain ambience')+'</button><button type="button" class="bare" data-pref-command="stopSound">Stop sound</button><p class="short-note">Previews play only when tapped and use the saved device volume.</p></details>';
    if(target==='space-settings')return input('brand','App name','text',r.brand,'required maxlength="150"')+input('name','Your name','text',r.name,'required maxlength="150"')+input('partner','Partner’s name (optional)','text',r.partner,'maxlength="150"')+
      '<section class="field-group"><h3>Opening animation</h3><p class="short-note">The opening animation switch saves immediately.</p><button type="button" class="bare preference-toggle" data-pref-command="toggleLaunch" aria-pressed="'+r.launch+'">'+(r.launch?'Opening animation on':'Opening animation off')+'</button><button type="button" class="bare" data-pref-command="previewLaunch" '+(r.reduceMotion?'disabled':'')+'>Preview intro</button><p class="short-note">Reduced-motion settings take precedence.</p></section>';
    return '<p class="short-note">Ordinary Balance storage and local backup files are not encrypted by the app. Keep backups secure. Use the separate private check-ins vault for clinical records.</p><section class="field-group"><h3>Local backups</h3><button class="bare" type="button" data-pref-command="exportLocal">Export local data</button><label for="restore-local">Restore backup</label><input id="restore-local" type="file" accept=".json,application/json" '+(r.paired?'disabled':'')+'><p class="short-note">'+(r.paired?'Disconnect sync before restoring or resetting.':'Restoring replaces local records after validation and confirmation.')+'</p></section><details class="more-fields"><summary>Reset options</summary><p class="short-note">Reset erases this browser’s ordinary Balance records. Export a backup first. It does not clear the separate private vault.</p><button type="button" class="bare reset-local" data-pref-command="resetLocal" '+(r.paired?'disabled':'')+'>Reset local data</button></details>';
  }
  function openSettingsSection(target){
    if(!Object.hasOwn(settingsTitles,target)||dialog?.open)return;
    const r=readPreferences(),d=document.createElement('dialog');dialog=d;d.dataset.editor='preferences';d.dataset.preferencesSection=target;
    d.setAttribute('aria-labelledby','preferences-title');
    const dataOnly=target==='data-settings';
    d.innerHTML='<form><header><p class="eyebrow">Settings</p><h2 id="preferences-title" tabindex="-1" autofocus>'+html(settingsTitles[target])+'</h2></header><div class="sheet-fields">'+preferenceFields(target,r)+'<p class="preference-message" role="status" hidden></p></div><footer><button type="button" class="bare" data-dismiss>'+(dataOnly?'Close':'Cancel')+'</button>'+(dataOnly?'':'<button class="primary">Save changes</button>')+'</footer></form>';
    root.append(d);const form=d.querySelector('form'),message=d.querySelector('.preference-message');
    let busy=false,changed=false,reload=false;
    const inform=value=>{message.textContent=value;message.hidden=!value;};
    const refreshWeather=()=>{
      const w=readPreferences().weather,summary=d.querySelector('[data-weather-summary]'),results=d.querySelector('[data-weather-results]');
      if(!summary||!results)return;
      summary.innerHTML=w.city?'<strong>'+html(w.city)+'</strong><p class="short-note">'+html(w.zone)+' · '+(w.source==='city'?'City daylight':'Manual fallback')+'</p><button type="button" class="bare" data-pref-command="refreshWeather">Refresh forecast</button><button type="button" class="bare" data-pref-command="clearCity">Disable city</button>':'<p class="short-note">Manual daylight times are in use.</p>';
      results.innerHTML='<p class="short-note" role="status">'+html(w.message)+'</p>'+w.results.map((city,i)=>'<button type="button" class="bare weather-result" data-city-index="'+i+'"><span><strong>'+html(city.name)+'</strong><small>'+html(city.zone)+'</small></span>'+svg('next')+'</button>').join('');
    };
    refreshWeather();
    d.querySelector('[data-dismiss]').onclick=()=>{if(!busy)d.close();};
    d.addEventListener('cancel',event=>{if(busy)event.preventDefault();});
    d.addEventListener('input',event=>{
      const field=event.target;if(field.type==='range')feedback?.('slider',field);
      if(field.matches('[data-choice]')){
        const key=field.dataset.choice,option=JSON.parse(field.dataset.options)[Number(field.value)];if(!option)return;
        form.elements[key].value=option[0];d.querySelector('#'+key+'-value').textContent=option[1];field.setAttribute('aria-valuetext',option[1]);
      }
      if(field.dataset.preferenceUnit)d.querySelector('#'+field.id+'-out').textContent=field.value+field.dataset.preferenceUnit;
    });
    d.addEventListener('change',async event=>{
      const field=event.target;
      if(field.id!=='restore-local'||!field.files?.[0]||busy)return;
      const file=field.files[0];field.value='';busy=true;
      try{const result=await preferenceUtilities.restoreLocal(file);inform(result.message);changed=changed||result.changed;if(result.reload){reload=true;d.close();}}catch{inform('Backup could not be restored.');}finally{busy=false;}
    });
    d.addEventListener('click',async event=>{
      const b=event.target.closest('button');if(!b||busy)return;
      if(b.dataset.previewSound){preferenceUtilities.previewSound(b.dataset.previewSound);return;}
      const cmd=b.dataset.prefCommand;
      if(cmd==='toggleSound'){if(actions.toggleSound()){changed=true;const on=readPreferences().sound;b.setAttribute('aria-pressed',String(on));b.textContent=on?'Interaction sounds on':'Interaction sounds off';inform('Sound preference saved.');}else inform('Preference could not be saved.');return;}
      if(cmd==='toggleLaunch'){if(actions.saveLaunch(readPreferences().launch?'off':'on')){changed=true;const on=readPreferences().launch;b.setAttribute('aria-pressed',String(on));b.textContent=on?'Opening animation on':'Opening animation off';inform('Opening preference saved.');}else inform('Preference could not be saved.');return;}
      if(cmd==='previewLaunch'){
        const values=Object.fromEntries(new FormData(form));
        const original=readPreferences();
        if(['brand','name','partner'].some(key=>String(values[key]||'')!==String(original[key]||''))&&!confirm('Preview the intro and discard unsaved name changes?'))return;
        d.addEventListener('close',()=>{preferenceUtilities.previewLaunch();},{once:true});d.close();return;
      }
      if(cmd==='exportLocal'){inform(preferenceUtilities.exportLocal()?'Backup download requested. Keep the unencrypted file private.':'Backup could not be exported.');return;}
      if(cmd==='resetLocal'){if(actions.resetLocal()){reload=true;d.close();}return;}
      if(cmd==='toggleRain'||cmd==='stopSound'){preferenceUtilities[cmd]();const rain=d.querySelector('[data-pref-command="toggleRain"]');if(rain)rain.textContent=readPreferences().ambience?'Stop rain ambience':'Play rain ambience';return;}
      if(cmd==='searchCity'||cmd==='clearCity'||cmd==='refreshWeather'||b.hasAttribute('data-city-index')){
        busy=true;b.disabled=true;
        try{
          if(cmd==='searchCity'){const query=d.querySelector('#city-query').value.trim();if(query.length<2){inform('Enter at least two characters.');return;}inform('Searching cities…');await preferenceUtilities.searchCity(query);}
          else if(b.hasAttribute('data-city-index'))await preferenceUtilities.chooseCity(Number(b.dataset.cityIndex));
          else await preferenceUtilities[cmd]();
          changed=true;refreshWeather();inform('');
        }catch{inform('City forecast unavailable. Manual daylight remains available.');}
        finally{busy=false;b.disabled=false;}
      }
    });
    form.addEventListener('submit',event=>{
      event.preventDefault();if(busy||dataOnly)return;
      const command={'daylight-settings':'saveDaylight','sound-settings':'saveSound','space-settings':'saveIdentity'}[target];
      if(!actions[command](Object.fromEntries(new FormData(form)))){inform(target==='daylight-settings'?'Check that sunrise is before sunset and values are valid.':'Could not save preferences. Check for a storage or sync conflict.');return;}
      changed=true;d.close();
    });
    d.addEventListener('close',()=>{
      d.remove();dialog=null;
      if(reload){location.reload();return;}
      if(changed)paint();
      shell.querySelector('[data-preferences="'+target+'"]')?.focus({preventScroll:true});
      if(changed)status('Preferences updated.');
    });
    d.showModal();
    d.querySelector('#preferences-title').focus({preventScroll:true});
  }
  function open(kind, id, draft, originControl=null) {
    const historyShortcut=kind==='past';if(historyShortcut){kind='moment';draft={day:filters.day||read().day,...draft};}
    const opener=originControl||root.activeElement;
    const outdoorOpener=opener?.hasAttribute?.('data-outdoor-log');
    const planOrigin=['plan','planIdea','completion'].includes(kind)&&opener?.matches?.('button[data-open],button[data-plan-outing],button[data-open-day]')?opener:null;
    const findPlanOrigin=()=>planOrigin&&(planOrigin.isConnected?planOrigin:[...shell.querySelectorAll('button[data-open],button[data-plan-outing],button[data-open-day]')].find(el=>['open','id','planOuting','openDay'].every(key=>el.dataset[key]===planOrigin.dataset[key])));
    const current=read(),now=current.day,partner=current.partner||'Partner';
    const previous=new Date(now+'T12:00:00Z');previous.setUTCDate(previous.getUTCDate()-1);
    const row=kind==='moment'?{day:now}:kind==='exceptions'?inputs.exceptions(id||selected):kind==='sleep'?inputs.sleep(id||iso(previous)):kind==='day'?inputs.day(id||selected):inputs[kind](id);
    if(!row){status('This entry is no longer available.');return;}
    if(draft)Object.assign(row,draft);
    if(id)row.id=id;
    if(kind==='plan'&&!row.day)row.day=selected;
    const title={checkin:id?'Edit check-in':'Check in',ritual:id?'Edit ritual':'Add a ritual',idea:id?'Edit idea':'Save an idea',planIdea:'Plan this idea',completion:'Complete plan',actionRating:'Log action',moment:'Log a moment',plan:id?'Edit plan':'Add a plan',sleep:'Log sleep',day:'Day settings',past:'Log a past moment',record:'Edit moment',flex:'Adjust clock-out',exceptions:'Pause reminders',action:id?'Edit action':'Add an action'}[kind];
    const save={checkin:id?'Save changes':'Save check-in',ritual:id?'Save changes':'Save ritual',idea:id?'Save changes':'Save idea',planIdea:'Save plan',completion:'Log completed plan',actionRating:'Log action',moment:'Save moment',plan:id?'Save changes':'Save plan',sleep:'Save sleep',day:'Save day',past:'Save moment',record:'Save changes',flex:'Save flex time',exceptions:'Pause reminders',action:id?'Save changes':'Save action'}[kind];
    const d=document.createElement('dialog');dialog=d;
    d.dataset.editor=kind;d.dataset.originTab=tab;
    d.setAttribute('aria-labelledby','editor-title');
    d.innerHTML='<form><header><p class="eyebrow">'+html(kind==='day'?dayLabel(row.day):tab)+'</p><h2 id="editor-title" tabindex="-1" autofocus>'+title+'</h2></header><div class="sheet-fields">'+
      fields(kind,row,now,partner)+'<p role="alert" class="form-error" hidden></p></div><footer><button type="button" class="bare" data-dismiss>Cancel</button><button class="primary">'+save+'</button></footer></form>';
    root.append(d);
    const form=d.querySelector('form');
    const chooseDate=key=>{const day=form.elements.day;if(!day)return;const custom=d.querySelector('[data-custom-day]');if(!custom)return;if(key==='today')day.value=now;else if(key==='yesterday')day.value=yesterdayOf(now);custom.hidden=key!=='custom'&&!['record','sleep'].includes(kind);d.querySelectorAll('[data-log-date]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.logDate===key)));if(day.value)d.querySelector('[data-log-date-label]').textContent=dayLabel(day.value);if(key==='custom')day.focus({preventScroll:true});else if(kind==='sleep')day.dispatchEvent(new Event('change',{bubbles:true}));};
    const chooseMetric=(key,value)=>{const panel=d.querySelector('[data-metric="'+key+'"]');if(!panel||value!==null&&(!Number.isInteger(value)||value<0||value>10))return;const range=panel.querySelector('[data-metric-slider]');panel.dataset.recorded=String(value!==null);form.elements[key].value=value??'';range.value=value??5;range.setAttribute('aria-valuetext',value===null?'Not rated; adjust or tap to record':value+' of 10');panel.querySelector('[data-metric-number]').textContent=value===null?'—':String(value);panel.querySelector('[data-metric-caption]').textContent=value===null?'Not rated':'/ 10';panel.querySelector('[data-clear-metric]').hidden=value===null;};
    const chooseIntention=value=>{
      const slider=d.querySelector('#rating'),hidden=form.elements.intention;
      if(!slider||!hidden||!Number.isInteger(value)||value<0||value>10)return;
      hidden.value=String(value);slider.value=String(value);slider.removeAttribute('aria-invalid');
      const direction=intentionDirection(value,partner);slider.setAttribute('aria-valuetext',direction);
      d.querySelector('#rating-description').textContent=direction;slider.closest('.editor-intention').dataset.rated='true';
      d.querySelectorAll('[data-intention-pick]').forEach(button=>button.setAttribute('aria-pressed',String(Number(button.dataset.intentionPick)===value)));
      const error=d.querySelector('.form-error');if(error.textContent==='Choose who this was for before saving.')error.hidden=true;
    };
    const updateDuration=fromPreset=>{
      const slider=d.querySelector('#duration-range'),number=form.elements.duration;if(!slider||!number)return;
      const values=['','15','30','60'];let index=Number(slider.value);
      if(fromPreset)number.value=index===4?slider.dataset.customValue||'':values[index];
      else{index=values.indexOf(number.value);if(index<0){index=4;slider.dataset.customValue=number.value;}slider.value=String(index);}
      const description=index===4?(number.value?number.value+' min · custom':'Custom · enter minutes'):number.value?number.value+' min':'Not recorded';
      d.querySelector('#duration-value').textContent=description;slider.setAttribute('aria-valuetext',description);
    };
    d.querySelector('[data-dismiss]').addEventListener('click',()=>d.close());
    d.addEventListener('input',ev=>{
      const field=ev.target;if(field.type==='range')feedback?.('slider',field);
      if(field.id==='rating')chooseIntention(Number(field.value));
      if(field.dataset.metricSlider)chooseMetric(field.dataset.metricSlider,Number(field.value));
      if(field.matches('[data-choice]')){
        const key=field.dataset.choice,options=JSON.parse(field.dataset.options),selected=options[Number(field.value)];
        if(!selected)return;
        const hidden=form.elements[key];hidden.value=selected[0];
        d.querySelector('#'+key+'-value').textContent=selected[1];
        field.setAttribute('aria-valuetext',selected[1]);
        hidden.dispatchEvent(new Event('change',{bubbles:true}));
      }
      if(field.id==='duration')updateDuration(false);
      if(field.id==='duration-range')updateDuration(true);
    });
    d.addEventListener('click',ev=>{
      const datePick=ev.target.closest('[data-log-date]');if(datePick)chooseDate(datePick.dataset.logDate);
      const metricPick=ev.target.closest('[data-metric-pick]');if(metricPick){chooseMetric(metricPick.dataset.metricPick,Number(metricPick.dataset.value));feedback?.('slider',d.querySelector('#metric-'+metricPick.dataset.metricPick));}
      const clear=ev.target.closest('[data-clear-metric]');if(clear){chooseMetric(clear.dataset.clearMetric,null);d.querySelector('#metric-'+clear.dataset.clearMetric)?.focus({preventScroll:true});}
      if(ev.target.dataset.metricSlider)chooseMetric(ev.target.dataset.metricSlider,Number(ev.target.value));
      const pick=ev.target.closest('[data-intention-pick]');if(pick){chooseIntention(Number(pick.dataset.intentionPick));feedback?.('slider',d.querySelector('#rating'));}
      if(ev.target.id==='rating')chooseIntention(Number(ev.target.value));
      if(ev.target.id==='duration-range')updateDuration(true);
      const toggle=ev.target.closest('[data-together-toggle]');if(toggle){
        const together=form.elements.together.value!=='yes';form.elements.together.value=together?'yes':'no';
        toggle.setAttribute('aria-checked',String(together));toggle.querySelector('[data-together-value]').textContent=together?'Together':'Solo';feedback?.('toggle');
      }
    });
    d.querySelectorAll('[data-metric-slider]').forEach(range=>range.addEventListener('keydown',ev=>{if(ev.key===' '||ev.key==='Enter'){ev.preventDefault();chooseMetric(range.dataset.metricSlider,Number(range.value));}}));
    d.querySelector('#rating')?.addEventListener('keydown',ev=>{if(ev.key===' '||ev.key==='Enter'){ev.preventDefault();chooseIntention(Number(ev.target.value));}});
    d.addEventListener('change',ev=>{
      const target=ev.target;
      if(target.id==='day'&&d.querySelector('[data-log-date-label]')&&target.value){d.querySelector('[data-log-date-label]').textContent=dayLabel(target.value);const preset=target.value===now?'today':target.value===yesterdayOf(now)?'yesterday':'custom';d.querySelectorAll('[data-log-date]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.logDate===preset)));}
      if(target.id==='remember')d.querySelector('#remember-repeat').hidden=!target.checked;
      if(target.id==='work')d.querySelector('#hours').hidden=!target.checked;
      if(target.id==='timing'&&d.querySelector('#repeat-block'))d.querySelector('#repeat-block').hidden=target.value!=='repeat';
      if(kind==='sleep'&&target.id==='day'&&target.value){
        const saved=inputs.sleep(target.value);
        for(const [key] of sleepFields)form.elements[key].value=saved[key];
        const shared=d.querySelector('#shared-choice');
        shared.value=saved.shared===true?'2':saved.shared===false?'0':'1';
        shared.dispatchEvent(new Event('input',{bubbles:true}));
      }
    });
    let saved=false, undoFocus=false, saveMessage='Changes saved.';
    const fail=t=>{const error=d.querySelector('.form-error');error.hidden=false;error.textContent=t;};
    d.querySelector('[data-restore-clock]')?.addEventListener('click',()=>{
      if(!actions.restoreClockOut(row.day)){fail('The original clock-out could not be restored.');return;}
      saved=true;d.close();
    });
    d.querySelector('[data-confirm-removal]')?.addEventListener('click',()=>{
      const command={checkin:'removeCheckin',record:'removeMoment',ritual:'removeRitual',idea:'removeIdea',plan:'removePlan',action:'removeAction'}[kind];
      if(!actions[command](id)){fail('This entry could not be removed.');return;}
      undoFocus=kind==='record'; saveMessage='Entry removed.';saved=true;d.close();
    });
    d.querySelector('.ritual-presets')?.addEventListener('click',ev=>{
      const n=ev.target.closest('[data-interval]')?.dataset.interval;if(n)form.elements.interval.value=n;
    });
    d.querySelectorAll('[data-snooze]').forEach(btn=>btn.addEventListener('click',()=>{
      if(!actions.snoozeRitual(id,Number(btn.dataset.snooze))){fail('The reminder could not be changed.');return;}
      const line=btn.closest('details').querySelector('.short-note'), r=inputs.ritual(id);
      line.textContent=r.snooze?'Snoozed until '+dayLabel(r.snooze):'Snooze cleared.';
      saved=true;saveMessage='Reminder updated.';
    }));
    d.querySelector('[data-complete-plan]')?.addEventListener('click',()=>{
      d.addEventListener('close',()=>open('completion',id,undefined,planOrigin),{once:true});d.close();
    });
    d.querySelector('[data-export-plan]')?.addEventListener('click',()=>{
      if(!actions.exportPlan(id))fail('The saved plan could not be exported.');
      else status('Calendar file exported.');
    });
    d.addEventListener('close',()=>{
      d.remove();dialog=null;
      if(saved)paint();
      const actionTrigger=kind==='actionRating'?([...shell.querySelectorAll('[data-action-key]')].find(el=>el.dataset.actionKey===id)?.querySelector('button.task-row:not(:disabled),button[data-open=action]')||[...shell.querySelectorAll('[data-open=ritual]')].find(el=>'ritual:'+el.dataset.id===id)):null;
      const trigger=actionTrigger||findPlanOrigin()||(historyShortcut?shell.querySelector('[data-open=past]'):kind==='checkin'?(id?[...shell.querySelectorAll('[data-open=checkin]')].find(b=>b.dataset.id===id):shell.querySelector('[data-private-section="check-in"]')):outdoorOpener?shell.querySelector('[data-outdoor-log]'):[...shell.querySelectorAll('[data-open]')].find(x=>x.dataset.open===kind&&(x.dataset.id||'')===(id||'')));
      const fallback=shell.querySelector('h1');
      if(!trigger)fallback?.setAttribute('tabindex','-1');
      (trigger||fallback)?.focus({preventScroll:true});
      if(undoFocus){
        const undo=shell.querySelector('[data-undo-moment]');
        undo?.scrollIntoView({block:'nearest'});undo?.focus({preventScroll:true});
      }
      if(saved)status(saveMessage);
    });
    form.addEventListener('submit',ev=>{
      ev.preventDefault();
      const values=Object.fromEntries(new FormData(form));
      if(['moment','action','ritual','record','past','completion','actionRating'].includes(kind)&&!/^(?:[0-9]|10)$/.test(values.intention||'')){
        fail('Choose who this was for before saving.');const slider=d.querySelector('#rating');slider.setAttribute('aria-invalid','true');slider.focus({preventScroll:true});return;
      }
      if(kind==='checkin'&&!wellbeingMetrics.some(([key])=>values[key]!=='')){fail('Set at least one rating. Untouched sliders are not recorded.');d.querySelector('[data-metric-slider]').focus({preventScroll:true});return;}
      const moodSave=kind==='checkin'&&tab==='Balance'&&topic==='Mood'&&nativeCheckin;
      const priorIds=moodSave&&!id?new Set((read().wellbeing||[]).map(r=>r.id)):null;
      if (!actions[kind](values,id)) {
        const hints={day:'Check that the shift ends after it starts and doesn’t conflict with a saved flex time.',
          flex:'Choose a time after shift start and before the original clock-out.',
          exceptions:'Choose a valid range of up to 366 days.'};
        fail(hints[kind]||'The entry was not saved. Check the fields and try again.');
        return;
      }
      if(kind==='plan'||kind==='planIdea'){
        selected=values.day;month=selected.slice(0,7);planner='calendar';
        scrollPositions.set('Plans:calendar',0);
        if(tab==='Plans')host.scrollTop=0;
        saveMessage='Plan saved for '+dayLabel(selected)+'.';
      }
      if(moodSave){
        const current=read(),records=current.wellbeing||[];
        const savedReading=records.find(r=>id?r.id===id:!priorIds.has(r.id));
        const day=values.day,bounds=moodBounds(current.day,moodSettings,records);
        if(!bounds||day<bounds.start||day>bounds.end){
          Object.assign(moodSettings,{range:'custom',from:day,through:day,limit:12});
          saveMessage='Check-in saved for '+dayLabel(day)+'. Showing that date.';
        }
        const visible=moodBounds(current.day,moodSettings,records);
        if(savedReading&&visible){
          const rank=records.filter(r=>r.when.slice(0,10)>=visible.start&&r.when.slice(0,10)<=visible.end).sort((a,b)=>b.when.localeCompare(a.when)).findIndex(r=>r.id===savedReading.id);
          moodSettings.limit=Math.max(moodSettings.limit,rank+1);
        }
      }
      if(kind==='action'&&!id)filter='All';
      if(historyShortcut)Object.assign(filters,{text:'',day:values.day,period:'all',page:1,pending:false});
      saved=true;d.close();
    });
    d.showModal();
    d.querySelector('#editor-title').focus({preventScroll:true});
  }
  shell.addEventListener('submit',async ev=>{
    if(ev.target.matches('.context-export')){
      ev.preventDefault();const form=ev.target,feedback=form.querySelector('.context-feedback'),buttons=[...form.querySelectorAll('button')];
      const values=Object.fromEntries(new FormData(form)),force=ev.submitter?.name==='download';
      buttons.forEach(b=>b.disabled=true);
      try{feedback.textContent=await actions.exportContext(values,force)||'Resolve the current sync or storage issue before exporting.';}catch{feedback.textContent='Could not export summary.';}finally{buttons.forEach(b=>b.disabled=false);}
      return;
    }
    if(!ev.target.matches('.history-filter'))return;
    ev.preventDefault();
    const values=Object.fromEntries(new FormData(ev.target));
    Object.assign(filters,{text:values.text,day:values.dayFilter,period:values.period,page:1});
    paint();focusHistory();
  });
  function chooseMoodRange(range){if(!moodRanges.some(([k])=>k===range))return;moodSettings.range=range;moodSettings.limit=12;if(range==='custom'&&!moodSettings.from){const day=read().day;const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()-13);moodSettings.from=iso(d);moodSettings.through=day;}paint();}
  shell.addEventListener('change',ev=>{
    const field=ev.target;if(field.matches('[data-mood-period]')){chooseMoodRange(moodRanges[Number(field.value)]?.[0]);shell.querySelector('[data-mood-period]')?.focus({preventScroll:true});return;}
    if(field.dataset.moodDate){
      const key=field.dataset.moodDate,hadFocus=root.activeElement===field;
      moodSettings[key]=field.value;moodSettings.limit=12;paint();
      if(hadFocus)shell.querySelector('[data-mood-date="'+key+'"]')?.focus({preventScroll:true});
      return;
    }
    if(!ev.target.matches('[data-balance-period]'))return;
    period=[7,30,90][Number(ev.target.value)]||7;paint();
    shell.querySelector('[data-balance-period]')?.focus({preventScroll:true});
  });
  function updateNextRating(panel,n){
    const field=panel.querySelector('[data-next-rating]'),toggle=panel.closest('li').querySelector('[data-next-toggle]');
    const description=nextRatingDescription(n,panel.dataset.partner);
    panel.dataset.unrated=String(n===null);
    field.value=n??5;field.setAttribute('aria-valuetext',description);
    panel.querySelector('[data-next-description]').textContent=description;
    toggle.dataset.unrated=String(n===null);toggle.title=description;
    toggle.querySelector('[data-next-value]').textContent=nextRatingLabel(n);
    panel.querySelectorAll('[data-next-choice]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.value)===n)));
  }
  shell.addEventListener('input',ev=>{
    const field=ev.target;
    if(field.matches('[data-mood-period]')){const k=moodRanges[Number(field.value)]?.[0],label=k==='all'?'All dates':k==='custom'?'Custom dates':k+' days';field.setAttribute('aria-valuetext',label);field.closest('.mood-range').querySelector('output').textContent=label;feedback?.('slider',field);return;}
    if(field.matches('[data-balance-period]')){
      const days=[7,30,90][Number(field.value)]||7;
      field.setAttribute('aria-valuetext',days+' days');
      field.closest('.chart-period').querySelector('output').textContent=days+' days';
      feedback?.('slider',field);return;
    }
    if(!field.matches('[data-next-rating]'))return;
    feedback?.('slider',field);
    if(actions.setNextIntention(field.dataset.nextRating,Number(field.value))){
      updateNextRating(field.closest('.next-rating'),Number(field.value));
    }else paint();
  });
  shell.addEventListener('click',ev=>{
    const rating=ev.target.closest('[data-next-rating]');
    if(rating){
      const panel=rating.closest('.next-rating');
      if(panel.dataset.unrated==='true'&&actions.setNextIntention(rating.dataset.nextRating,Number(rating.value)))updateNextRating(panel,Number(rating.value));
      return;
    }
    const b=ev.target.closest('button,a');if(!b)return;
    if(b.dataset.moodRange){chooseMoodRange(b.dataset.moodRange);shell.querySelector('[data-mood-range="'+b.dataset.moodRange+'"]')?.focus({preventScroll:true});return;}
    if(b.dataset.moodMode){moodSettings.mode=b.dataset.moodMode;paint();shell.querySelector('[data-mood-mode="'+b.dataset.moodMode+'"]')?.focus({preventScroll:true});return;}
    if(b.dataset.moodMetric){const k=b.dataset.moodMetric;moodSettings.keys=moodSettings.keys.includes(k)?moodSettings.keys.filter(x=>x!==k):moodKeys.filter(x=>x===k||moodSettings.keys.includes(x));paint();shell.querySelector('[data-mood-metric="'+k+'"]')?.focus({preventScroll:true});return;}
    if(b.hasAttribute('data-mood-more')){moodSettings.limit+=12;paint();shell.querySelector('[data-mood-more]')?.focus({preventScroll:true});return;}
    if(b.dataset.privateSection){
      ev.preventDefault();
      if(nativeCheckin&&b.dataset.privateSection==='check-in')open('checkin');
      else if(openPrivate){
        const current=read(),bounds=nativeCheckin&&tab==='Balance'&&topic==='Mood'&&b.dataset.privateSection==='report'?moodBounds(current.day,moodSettings,current.wellbeing||[]):null;
        if(bounds)openPrivate('report',{range:moodSettings.range,from:bounds.start,through:bounds.end});
        else openPrivate(b.dataset.privateSection);
      }
      else status('Wellbeing is unavailable on this installation. Open Balance on its trusted app address.');
      return;
    }
    if(b.hasAttribute('data-sync')){ev.preventDefault();openSync();return;}
    if(b.hasAttribute('data-preferences')){ev.preventDefault();openSettingsSection(b.dataset.preferences);return;}
    if(b.hasAttribute('data-version')){openHeaderDialog?.('version');return;}
    if(b.hasAttribute('data-emblem')){openHeaderDialog?.('emblem');return;}
    if(b.dataset.outingFilter){
      const {outingFilter:key,value}=b.dataset;
      if(actions.adventureFilter(key,value)){
        ideaIndex=0;paint();
        shell.querySelector('.outing-filters').open=true;
        shell.querySelector('[data-outing-filter="'+key+'"][aria-pressed="true"]')?.focus({preventScroll:true});
      }
      return;
    }
    if(b.hasAttribute('data-next-idea')){ideaIndex++;paint();shell.querySelector('[data-next-idea]')?.focus();return;}
    if(b.hasAttribute('data-plan-outing')||b.dataset.openDay){
      const d=read(period),pick=d.adventures[ideaIndex % d.adventures.length];
      open('plan',null,{name:pick?.[0]||'',day:b.dataset.openDay||d.day},b);return;
    }
    if(b.hasAttribute('data-adventures')){rememberScroll();tab='Actions';rituals='adventure';paint();resetScroll();shell.querySelector('[data-actions-mode="adventure"]')?.focus({preventScroll:true});return;}
    const data=b.dataset;
    if('settings' in data){rememberScroll();inSettings=!inSettings;paint();restoreScroll();shell.querySelector('[data-settings]')?.focus({preventScroll:true});return;}
    if(data.themeChoice){theme(data.themeChoice);paint();shell.querySelector('[aria-pressed=true][data-theme-choice]')?.focus({preventScroll:true});return;}
    if(data.planner){const same=planner===data.planner;rememberScroll();planner=data.planner;paint();if(same)resetScroll();else restoreScroll();shell.querySelector('[data-planner][aria-pressed=true]')?.focus({preventScroll:true});return;}
    if('undoMoment' in data){
      const restored=actions.restoreMoment();paint();
      status(restored?'Moment restored.':'The moment could not be restored.');
      if(tab==='Today'){
        const target=shell.querySelector('.recent .recent-moment')||shell.querySelector('.recent h2');
        if(target?.tagName==='H2')target.setAttribute('tabindex','-1');
        target?.focus({preventScroll:true});
      }else focusHistory();
      return;
    }
    if(data.actionsMode){const next=data.actionsMode==='adventure'?'adventure':data.actionsMode==='rituals',same=rituals===next;rememberScroll();rituals=next;paint();if(same)resetScroll();else restoreScroll();shell.querySelector('[data-actions-mode][aria-pressed=true]')?.focus({preventScroll:true});return;}
    if(data.remember){open('actionRating','ritual:'+data.remember);return;}
    if(data.nextToggle){
      expandedAction=expandedAction===data.nextToggle?null:data.nextToggle;
      showExpandedAction();feedback?.('toggle');return;
    }
    if(data.nextChoice){
      const panel=b.closest('.next-rating'),n=Number(data.value);
      if(actions.setNextIntention(data.nextChoice,n)){updateNextRating(panel,n);feedback?.('slider',panel.querySelector('[data-next-rating]'));}
      else paint();
      return;
    }
    if(data.weight){weight=data.weight==='minutes'?'minutes':'moments';paint();shell.querySelector('[data-weight="'+weight+'"]')?.focus({preventScroll:true});return;}
    if(b.hasAttribute('data-outdoor-log')){open('moment',null,{name:'Outdoor time'});return;}
    if(data.open){open(data.open,data.id,undefined,b);return;}
    if('pendingHistory' in data||data.historyScope){
      filters.pending='pendingHistory' in data||data.historyScope==='pending';
      if('pendingHistory' in data)Object.assign(filters,{text:'',day:'',period:'all'});
      rememberScroll();filters.page=1;tab='Balance';topic='History';paint();resetScroll();focusHistory();return;
    }
    if('historyDay' in data){
      Object.assign(filters,{text:'',day:data.historyDay,period:'all',page:1,pending:false});
      rememberScroll();tab='Balance';topic='History';paint();resetScroll();
      focusHistory();return;
    }
    if('clearHistory' in data||data.historyPage){
      if('clearHistory' in data)Object.assign(filters,{text:'',day:'',period:'all',page:1});
      else filters.page=Number(data.historyPage);
      paint();focusHistory();return;
    }
    if(data.tab){
      const fromNav=b.closest('nav');
      if(tab!==data.tab||inSettings)feedback?.('nav');
      const same=tab===data.tab&&!inSettings;
      rememberScroll();tab=data.tab;inSettings=false;
      if(data.actionDestination){rituals=data.actionDestination==='rituals';filter=data.actionDestination==='all'?'All':'Ready';}
      paint();
      if(!fromNav||same)resetScroll();else restoreScroll();
      (fromNav?shell.querySelector('nav [aria-current]'):shell.querySelector('h1'))?.setAttribute('tabindex','0');
      (fromNav?shell.querySelector('nav [aria-current]'):shell.querySelector('h1'))?.focus({preventScroll:true});
    } else if(data.filter||data.period||data.date||data.month||data.topic) {
      if(data.filter)filter=data.filter;
      const topicChanged=!!data.topic&&topic!==data.topic;
      if(data.topic){rememberScroll();topic=data.topic;}
      if(data.period)period=Number(data.period);
      if(data.date)selected=data.date;
      if(data.month==='now'){selected=read().day;month=selected.slice(0,7);}
      else if(data.month){const m=new Date(month+'-01T12:00:00Z');m.setUTCMonth(m.getUTCMonth()+Number(data.month));month=iso(m).slice(0,7);selected=month+'-01';}
      const key=Object.keys(data)[0];paint();
      if(data.topic){if(topicChanged)restoreScroll();else resetScroll();}
      [...shell.querySelectorAll('button')].find(x=>x.dataset[key]===data[key])?.focus({preventScroll:true});
    } else if(data.complete) {open('actionRating',data.kind+':'+data.complete);}
  });
  paint();
  function refresh(force=false){
    if(pressedControl){pendingRefresh=!!force||pendingRefresh===true;return;}
    updateStatus();
    if(dialog?.open||document.querySelector('dialog[open]'))return;
    if(root.activeElement&&!force){const scenes=shell.querySelector('.scenes');if(scenes){const d=read(period);scenes.innerHTML=sky(d.scene,d.daylight);}return;}
    // A storage-status refresh can follow a local repaint. Keep its focused
    // control rather than dropping keyboard focus or opening a text keyboard.
    const focused=root.activeElement;
    const keep=focused?.matches('button,a[href],input[type="range"],input[type="checkbox"],input[type="radio"],h1,h2,h3,[role="heading"]');
    const heading=keep&&focused.matches('h1,h2,h3,[role="heading"]');
    const identity=keep?[...focused.attributes].filter(({name})=>name==='id'||name==='href'||name.startsWith('data-')&&name!=='data-unrated'):[];
    const tag=focused?.localName,text=heading?focused.textContent:null,tabIndex=focused?.getAttribute('tabindex');
    const scrollBefore=host.scrollTop;
    paint();host.scrollTop=scrollBefore;
    if(keep&&(identity.length||heading)){
      const replacement=[...shell.querySelectorAll(tag)].find(node=>identity.every(({name,value})=>node.getAttribute(name)===value)&&(!heading||node.textContent===text));
      if(replacement&&!replacement.matches(':disabled')&&replacement.getClientRects().length){
        if(tabIndex!==null)replacement.setAttribute('tabindex',tabIndex);
        replacement.focus({preventScroll:true});
      }
    }
  }
  return {ready,updateStatus,hasEditor:()=>!!dialog?.open,refresh};
}
