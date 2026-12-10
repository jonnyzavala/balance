/* Disposable fictional check-ins. No app-state imports, network or persistence. */
'use strict';
const BalanceDemoWellbeing=(()=>{
  const END='2026-12-09';
  const metrics=[['mood','Mood','#439f59'],['anxiety','Anxiety','#cf602b'],['energy','Energy','#a77a12']];
  const fixtureRows=[
    ['x1','2026-12-02','10:10',5,7,3],['x2','2026-12-04','09:35',4,6,2],
    ['x3','2026-12-04','17:15',6,4,4],['x4','2026-12-05','11:40',7,null,6],
    ['x5','2026-12-07','08:55',6,3,0],['x6','2026-12-08','16:05',8,2,6],['x7',END,'11:20',7,3,5]
  ];
  const original=fixtureRows.map(([id,day,time,mood,anxiety,energy])=>Object.freeze({id,day,time,mood,anxiety,energy,note:''}));
  let edits=new Map(), sequence=0;
  const enabled=()=>typeof BalanceSampleReport!=='undefined'&&BalanceSampleReport.enabled();
  const safe=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  const dateOf=d=>new Date(d+'T12:00:00Z');
  const shiftDay=(d,n)=>{const x=dateOf(d);x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};
  const elapsed=(from,to)=>Math.round((dateOf(to)-dateOf(from))/86400000);
  const label=d=>new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',timeZone:'UTC'}).format(dateOf(d));
  const lastN=n=>shiftDay(END,1-n);
  const order=(a,b)=>b.day.localeCompare(a.day)||b.time.localeCompare(a.time);
  const records=()=>[...new Map([...original.map(r=>[r.id,r]),...edits]).values()].sort(order);
  const described=r=>metrics.filter(([k])=>Number.isInteger(r[k])).map(([k,name])=>name+' '+r[k]).join(' · ');
  const rangeRows=(n,source=records())=>source.filter(x=>x.day>=lastN(n)&&x.day<=END);
  function aggregate(source,key){
    const buckets=new Map();
    for(const r of source){
      const v=r[key];
      if(!Number.isInteger(v)||v<0||v>10)continue;
      const row=buckets.get(r.day)||{day:r.day,total:0,count:0,mean:0};
      row.total+=v;row.count++;row.mean=row.total/row.count;buckets.set(r.day,row);
    }
    return [...buckets.values()].sort((a,b)=>a.day.localeCompare(b.day));
  }
  const contextByDay={
    '2026-12-02':{outdoors:15,sleep:430,bed:1360,work:true,recreation:35,functioning:6,intention:3},
    '2026-12-04':{outdoors:8,sleep:405,bed:1400,work:true,recreation:0,functioning:6,intention:5},
    '2026-12-05':{outdoors:25,sleep:480,bed:1350,work:false,recreation:20,functioning:8,intention:7},
    '2026-12-07':{outdoors:0,sleep:440,bed:1445,work:true,recreation:10,functioning:4,intention:5},
    '2026-12-08':{outdoors:18,sleep:null,bed:null,work:true,recreation:0,functioning:7,intention:2},
    '2026-12-09':{outdoors:15,sleep:485,bed:1370,work:false,recreation:25,functioning:null,intention:null}
  };
  const comparisons=[
    ['outdoors','Daylight & activity','15+ min outdoors','Under 15 min',v=>v>=15],
    ['sleep','Sleep duration','7+ hours','Under 7 hours',v=>v>=420],
    ['bed','Bedtime','Before 11 p.m.','11 p.m. or later',v=>v<1380],
    ['work','Work schedule','Workday','Day off',v=>v===true],
    ['recreation','Recreation','Any recreation','None',v=>v>0],
    ['functioning','Daily functioning','Rated 6–10','Rated 0–5',v=>v>=6],
    ['intention','Intention','Shared or partner-leaning','Me-leaning',v=>v>=5]
  ];
  function comparePatterns(source,key){
    const rated=aggregate(source,key);
    return comparisons.map(([context,title,yes,no,passes])=>{
      let missing=0;
      const groups=[{label:yes,n:0,total:0},{label:no,n:0,total:0}];
      for(const {day,mean} of rated){
        const value=contextByDay[day]?.[context];
        if(value===null||value===undefined){missing++;continue}
        const group=groups[passes(value)?0:1];group.n++;group.total+=mean;
      }
      return {title,missing,groups:groups.map(({label,n,total})=>({label,n,mean:n?total/n:null}))};
    });
  }
  function patternsMarkup(rows,key){
    const metric=metrics.find(([k])=>k===key)?.[1]||'Mood';
    const days=aggregate(rows,key).length;
    return '<details class="wb-patterns"><summary>Sample patterns</summary><p class="wb-muted">Daily averages from fictional paired days. Small samples describe what appeared together, not what caused a change.</p><div class="wb-pattern-picker"><label for="wb-pattern-metric">Compare rating</label><select id="wb-pattern-metric" data-wb-pattern-metric>'+metrics.map(([k,name])=>'<option value="'+k+'" '+(key===k?'selected':'')+'>'+name+'</option>').join('')+'</select></div><div class="wb-pattern-list">'+comparePatterns(rows,key).map(row=>'<article><h4>'+row.title+'</h4><dl>'+row.groups.map(g=>'<div><dt>'+g.label+'</dt><dd>'+ (g.mean===null?'—':g.mean.toFixed(1)+'/10') +'<small> · '+g.n+' '+(g.n===1?'day':'days')+'</small></dd></div>').join('')+'</dl><small>'+row.missing+' of '+days+' '+metric.toLowerCase()+'-rated days had no matching context</small></article>').join('')+'</div></details>';
  }
  function normalize(input){
    const chosen={};
    for(const [key] of metrics){
      const raw=input[key];
      chosen[key]=raw!==''&&raw!==null&&raw!==undefined&&/^(?:[0-9]|10)$/.test(String(raw))?Number(raw):null;
    }
    if(Object.values(chosen).every(value=>value===null))return null;
    return {...chosen,note:String(input.note||'').trim().slice(0,400)};
  }
  function save(input,existingId){
    const value=normalize(input);
    if(!value)return null;
    const existing=existingId?records().find(r=>r.id===existingId):null;
    if(existingId&&!existing)return null;
    const time=new Date().toISOString().slice(11,16);
    const row={id:existing?.id||'wbd-'+(++sequence),day:existing?.day||END,time:existing?.time||time,...value};
    edits.set(row.id,row);
    return {...row};
  }
  function reportItems(){
    return enabled()?[...edits.values()].map(({id,day,mood,anxiety,energy})=>({id,day,section:'trends',mood,anxiety,energy})):[];
  }
  function entry(action,title,subtitle,verb){
    return enabled()?'<section class="panel wb-entry"><div><h3>'+title+'</h3><small>'+subtitle+'</small></div><button type="button" data-wb-open="'+action+'">'+verb+'</button></section>':'';
  }
  const todayEntry=()=>entry('checkin','Wellbeing','Fictional sample','Check in');
  const balanceEntry=()=>entry('trends','Wellbeing','Sample ratings and history','See trends');
  function trendSVG(series,n){
    const first=lastN(n), x=d=>23+elapsed(first,d)/Math.max(1,n-1)*273, y=v=>144-v*12;
    const guides=[0,2.5,5,7.5,10].map(v=>'<path d="M23 '+y(v)+'H296" stroke="currentColor" opacity=".16" stroke-dasharray="2 4"/><text x="1" y="'+(y(v)+4)+'">'+v+'</text>').join('');
    const traces=series.map(row=>row.values.map((p,i)=>{
      const prev=row.values[i-1];
      const mid=prev?(x(prev.day)+x(p.day))/2:0;
      const line=prev&&elapsed(prev.day,p.day)===1?'<path d="M'+x(prev.day)+' '+y(prev.mean)+'C'+mid+' '+y(prev.mean)+' '+mid+' '+y(p.mean)+' '+x(p.day)+' '+y(p.mean)+'" stroke="'+row.color+'" fill="none" stroke-width="2"/>':'';
      return line+'<circle cx="'+x(p.day)+'" cy="'+y(p.mean)+'" r="2.8" fill="'+row.color+'"/>';
    }).join('')).join('');
    return '<svg class="wb-chart" viewBox="0 0 302 158" aria-hidden="true">'+guides+traces+'</svg><div class="wb-axis"><span>'+label(first)+'</span><span>'+label(END)+'</span></div>';
  }
  function trendCard(series,period,lastDay){
    return (series.some(s=>s.values.length)?'<section class="wb-visual" aria-label="Fictional wellbeing chart"><h3>Mood and activation</h3><small>Daily averages · 0 to 10'+(lastDay?' · '+label(lastDay):'')+'</small><div class="wb-score-row">'+[...series].sort((a,b)=>['mood','energy','anxiety'].indexOf(a.key)-['mood','energy','anxiety'].indexOf(b.key)).map(s=>{const last=s.values.find(x=>x.day===lastDay);return '<div style="--metric-ink:'+s.color+'"><span>'+s.name+'</span><strong>'+(last?Number(last.mean.toFixed(1)):'—')+'</strong></div>'}).join('')+'</div>'+trendSVG(series,period)+'</section>':'<p class="wb-muted">No ratings to chart for the selected metrics.</p>');
  }
  function inlineBody(){
    const period=7,rows=rangeRows(period);
    const series=metrics.map(([key,name,color])=>({key,name,color,values:aggregate(rows,key)}));
    return trendCard(series,period,rows[0]?.day);
  }
  function inlineChart(){
    if(!enabled())return '';
    return '<section class="panel wb-inline-chart" aria-label="Fictional wellbeing preview"><div class="wb-inline-heading"><small>FICTIONAL SAMPLE · LAST 7 DAYS</small><button type="button" data-wb-open="trends">See trends</button></div><div data-wb-inline-body>'+inlineBody()+'</div><p class="wb-muted">Unlogged days leave gaps. These ratings are shown separately from sleep, not as an explanation for it.</p></section>';
  }
  function open(opener,mode){
    if(!enabled()||document.getElementById('wellbeingDemoDialog'))return;
    const d=document.createElement('dialog');d.id='wellbeingDemoDialog';d.setAttribute('aria-labelledby','wb-title');
    d.innerHTML='<header><div><small>FICTIONAL SAMPLE</small><h2 id="wb-title" tabindex="-1"></h2></div><button type="button" data-wb-close aria-label="Close wellbeing">×</button></header><div class="wb-body"></div>';
    document.body.append(d);
    let period=14, current='', editing='', patternMetric='mood', patternOpen=false;
    const visible=new Set(metrics.map(([k])=>k));
    const body=d.querySelector('.wb-body'), title=d.querySelector('#wb-title');
    function focusTitle(){title.focus({preventScroll:true})}
    function view(next,id='',focus=true){
      current=next;editing=id;
      if(next==='form'){
        const r=records().find(item=>item.id===id);
        title.textContent=r?'Edit sample check-in':'Check in';
        body.innerHTML='<p class="wb-muted">Practice with fictional ratings. Skip anything you don’t want to rate. Changes reset when you reload.</p><form class="wb-form">'+metrics.map(([key,name,color])=>{
          const active=Number.isInteger(r?.[key]), value=active?r[key]:5;
          return '<fieldset style="--wb-tone:'+color+'"><label class="wb-toggle"><input type="checkbox" data-wb-metric="'+key+'" '+(active?'checked':'')+'> Rate '+name.toLowerCase()+'</label><div class="wb-slider"><input id="wb-'+key+'" name="'+key+'" type="range" min="0" max="10" step="1" value="'+value+'" aria-label="'+name+' rating" aria-describedby="wb-'+key+'-value" '+(active?'':'disabled')+'><output id="wb-'+key+'-value" for="wb-'+key+'">'+(active?value+'/10':'Skipped')+'</output></div></fieldset>';
        }).join('')+'<label class="wb-note" for="wb-note">Sample note <small>Optional · stays out of reports</small></label><textarea id="wb-note" name="note" maxlength="400" rows="2" placeholder="Fictional notes only">'+safe(r?.note||'')+'</textarea><p class="wb-status" role="status"></p><div class="wb-actions"><button type="button" data-wb-view="trends">History</button><button class="wb-primary" type="submit">Save check-in</button></div></form>';
      }else{
        const rows=rangeRows(period), lastDay=rows[0]?.day, selectedMetrics=metrics.filter(([k])=>visible.has(k)), series=selectedMetrics.map(([key,name,color])=>({key,name,color,values:aggregate(rows,key)})), days=[...new Set(rows.map(r=>r.day))].reverse();
        title.textContent='Wellbeing trends';
        body.innerHTML='<div class="wb-trend-heading"><span><strong>'+rows.length+'</strong> sample check-ins</span><label>Date range <select data-wb-period>'+[7,14,30,90].map(n=>'<option '+(n===period?'selected ':'')+'value="'+n+'">'+n+' days</option>').join('')+'</select></label></div><fieldset class="wb-legend"><legend>Show metrics</legend>'+metrics.map(([key,name,color])=>'<label style="--wb-tone:'+color+'"><input type="checkbox" data-wb-visible="'+key+'" '+(visible.has(key)?'checked':'')+'> '+name+'</label>').join('')+'</fieldset>'+
          trendCard(series,period,lastDay)+
          (series.length&&days.length?'<table class="wb-values"><caption>Daily averages · — means no rating</caption><thead><tr><th>Date</th>'+series.map(s=>'<th>'+s.name+'</th>').join('')+'</tr></thead><tbody>'+days.map(day=>'<tr><th scope="row">'+label(day)+'</th>'+series.map(s=>{const a=s.values.find(x=>x.day===day);return '<td>'+ (a?Number(a.mean.toFixed(1)):'—') +'</td>'}).join('')+'</tr>').join('')+'</tbody></table>':'')+
          patternsMarkup(rows,patternMetric)+'<section class="wb-history"><div class="wb-actions"><h3>Check-in history</h3><button type="button" class="wb-primary" data-wb-view="form">Check in</button></div>'+(rows.length?rows.map(r=>'<article class="wb-history-row"><div><strong>'+label(r.day)+' · '+safe(r.time)+' UTC</strong><small>'+safe(described(r))+'</small>'+(r.note?'<p>'+safe(r.note)+'</p>':'')+'</div><button type="button" data-wb-edit="'+r.id+'" aria-label="Edit check-in, '+label(r.day)+' at '+safe(r.time)+' UTC">Edit</button></article>').join(''):'<p class="wb-muted">No check-ins in this range.</p>')+'</section>';
      }
      const patterns=body.querySelector('.wb-patterns');
      if(patterns)patterns.open=patternOpen;
      if(focus){body.scrollTop=0;focusTitle()}
    }
    d.addEventListener('click',ev=>{
      ev.stopPropagation();
      const b=ev.target.closest?.('button');if(!b)return;
      if(b.hasAttribute('data-wb-close'))d.close();
      if(b.dataset.wbView)view(b.dataset.wbView);
      if(b.dataset.wbEdit)view('form',b.dataset.wbEdit);
    });
    d.addEventListener('change',ev=>{
      ev.stopPropagation();const t=ev.target;
      patternOpen=d.querySelector('.wb-patterns')?.open??patternOpen;
      if(t.dataset.wbPatternMetric!==undefined){patternMetric=t.value;view(current,editing,false);d.querySelector('[data-wb-pattern-metric]').focus({preventScroll:true})}
      if(t.dataset.wbPeriod!==undefined){period=Number(t.value);view(current,editing,false);d.querySelector('[data-wb-period]').focus({preventScroll:true})}
      if(t.dataset.wbVisible){const key=t.dataset.wbVisible;t.checked?visible.add(key):visible.delete(key);view(current,editing,false);d.querySelector('[data-wb-visible="'+key+'"]').focus({preventScroll:true})}
      if(t.dataset.wbMetric){const key=t.dataset.wbMetric,slider=d.querySelector('#wb-'+key);slider.disabled=!t.checked;d.querySelector('#wb-'+key+'-value').textContent=t.checked?slider.value+'/10':'Skipped'}
    });
    d.addEventListener('input',ev=>{
      ev.stopPropagation();const t=ev.target;
      if(t.type==='range'&&t.name)d.querySelector('#wb-'+t.name+'-value').textContent=t.value+'/10';
    });
    d.addEventListener('submit',ev=>{
      if(!ev.target.matches('.wb-form'))return;
      ev.preventDefault();ev.stopPropagation();
      const saved=save(Object.fromEntries(new FormData(ev.target)),editing);
      if(saved)view('trends');
      else d.querySelector('.wb-status').textContent='Choose at least one rating to save.';
    });
    d.addEventListener('close',()=>{d.remove();const inline=document.querySelector('[data-wb-inline-body]');if(inline&&enabled())inline.innerHTML=inlineBody();if(opener.isConnected)opener.focus()},{once:true});
    view(mode==='checkin'?'form':'trends','',false);d.showModal();focusTitle();
  }
  if(typeof document!=='undefined')document.addEventListener('click',ev=>{
    const b=ev.target.closest?.('[data-wb-open]');
    if(b)open(b,b.dataset.wbOpen);
  });
  return {sampleChart:()=>trendCard(metrics.map(([key,name,color])=>({key,name,color,values:aggregate(original,key).filter(p=>p.day>=lastN(7))})),7,END),todayEntry,balanceEntry,inlineChart,sampleAvailable:enabled,reportItems,aggregate,normalize,comparePatterns};
})();
if(typeof module!=='undefined')module.exports=BalanceDemoWellbeing;
