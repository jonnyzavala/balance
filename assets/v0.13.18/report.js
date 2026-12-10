/* Development-only sample report. No imports from app state or storage. */
'use strict';
const BalanceSampleReport = (() => {
  const END='2026-12-09', MIN='2026-11-01';
  const clinicians={therapist:'Therapist',psychiatrist:'Psychiatrist'};
  const visits={therapist:'2026-12-03',psychiatrist:null};
  const sections=[
    ['trends','Wellbeing'],['sleep','Sleep'],['daylight','Daylight & activity'],
    ['work','Work & functioning'],['recreation','Recreation'],
    ['connection','Connection'],['observations','Observations'],['topics','Discussion topics']
  ];
  const metrics=[['mood','Mood','#218065'],['anxiety','Anxiety','#b45128'],['energy','Energy','#8c640b']];
  const items=[
    {id:'x1',day:'2026-12-02',section:'trends',mood:5,anxiety:7,energy:3},
    {id:'x2',day:'2026-12-04',section:'trends',mood:4,anxiety:6,energy:2},
    {id:'x3',day:'2026-12-04',section:'trends',mood:6,anxiety:4,energy:4},
    {id:'x4',day:'2026-12-05',section:'trends',mood:7,anxiety:null,energy:6},
    {id:'x5',day:'2026-12-07',section:'trends',mood:6,anxiety:3,energy:0},
    {id:'x6',day:'2026-12-08',section:'trends',mood:8,anxiety:2,energy:6},
    {id:'x7',day:'2026-12-09',section:'trends',mood:7,anxiety:3,energy:5},
    {id:'s1',day:'2026-12-04',section:'sleep',text:'6h 45m, estimated'},
    {id:'s2',day:'2026-12-07',section:'sleep',text:'7h 20m, estimated'},
    {id:'d1',day:'2026-12-05',section:'daylight',text:'25 minutes outdoors'},
    {id:'d2',day:'2026-12-09',section:'daylight',text:'15 minutes outdoors'},
    {id:'w1',day:'2026-12-08',section:'work',text:'Workday. Finished the main tasks; needed an afternoon break.'},
    {id:'r1',day:'2026-12-06',section:'recreation',text:'Read for 30 minutes.'},
    {id:'c1',day:'2026-12-07',section:'connection',text:'Shared a meal without phones.'},
    {id:'o1',day:'2026-12-05',section:'observations',text:'Sample observation: starting with one small task made the afternoon feel easier.'},
    {id:'o2',day:'2026-12-08',section:'observations',text:'Sample observation: took a quiet break between errands.'},
    {id:'t1',day:'2026-12-04',section:'topics',audiences:['therapist','psychiatrist'],discussed:{therapist:true,psychiatrist:false},text:'Sample shared topic: making a routine easier to restart.'},
    {id:'t2',day:'2026-12-07',section:'topics',audiences:['therapist'],discussed:{therapist:false},text:'Sample therapist topic: making plans less overwhelming.'},
    {id:'t3',day:'2026-12-08',section:'topics',audiences:['psychiatrist'],discussed:{psychiatrist:false},text:'Sample psychiatrist topic: reviewing the sleep pattern.'}
  ];
  const presets=[['7','7 days'],['14','14 days'],['30','30 days'],['90','90 days'],['since','Since last visit'],['custom','Custom']];
  const attr=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  const dayDate=day=>new Date(day+'T12:00:00Z');
  const shiftDay=(day,n)=>{const d=dayDate(day);d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
  const validDay=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(+dayDate(d))&&shiftDay(d,0)===d;
  const dayLabel=d=>new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',timeZone:'UTC'}).format(dayDate(d));
  function enabled(loc=globalThis.location){
    if(loc && loc.pathname==='/balance/assets/v0.13.18/wellbeing.html' && loc.origin==='https://jonnyzavala.github.io')return true;
    if(loc && loc.pathname==='/assets/v0.13.18/wellbeing.html' && ['localhost','127.0.0.1','[::1]'].includes(loc.hostname))return true;
    return !!loc&&['localhost','127.0.0.1','[::1]'].includes(loc.hostname)&&new URLSearchParams(loc.search).get('report')==='demo';
  }
  function defaults(){return {clinician:'therapist',period:'14',start:shiftDay(END,-13),end:END,chosen:new Set(['trends','topics']),omitted:new Set()}}
  function range(s){
    if(!Object.hasOwn(clinicians,s.clinician))return {error:'Choose a clinician.'};
    if(s.period==='custom'){
      if(!validDay(s.start)||!validDay(s.end)||s.start<MIN||s.end>END||s.start>s.end)return {error:'Enter a start and end date within the sample dates, in order.'};
      return {start:s.start,end:s.end};
    }
    if(s.period==='since'){
      const previous=enabled()&&typeof BalanceDemoAppointments!=='undefined'?BalanceDemoAppointments.lastVisit(s.clinician):visits[s.clinician];
      if(previous&&previous>=END)return {error:'There are no sample days after the last visit. Choose a different date range.'};
      return previous?{start:shiftDay(previous,1),end:END,note:'The day after the sample appointment through the latest sample date.'}
        :{start:shiftDay(END,-13),end:END,note:'No sample appointment is recorded. Showing the last 14 days instead.'};
    }
    if(!['7','14','30','90'].includes(s.period))return {error:'Choose a date range.'};
    return {start:shiftDay(END,1-Number(s.period)),end:END};
  }
  function collect(s){
    const r=range(s);
    if(r.error)return {r,available:[],included:[]};
    const current=enabled()?demoItems():items;
    const available=current.filter(x=>s.chosen.has(x.section)&&x.day>=r.start&&x.day<=r.end&&(!x.audiences||x.audiences.includes(s.clinician)));
    return {r,available,included:available.filter(x=>!s.omitted.has(x.id))};
  }
  // Read only the isolated in-memory sample modules, never the real app state.
  function demoItems(){
    const source=typeof BalanceDemoAppointments==='undefined'?items:items.filter(x=>x.section!=='topics').concat(BalanceDemoAppointments.reportItems());
    const byId=new Map(source.map(x=>[x.id,x]));
    if(typeof BalanceDemoWellbeing!=='undefined')for(const row of BalanceDemoWellbeing.reportItems())byId.set(row.id,row);
    return [...byId.values()].sort((a,b)=>a.day.localeCompare(b.day));
  }
  function daily(trends,key){
    const groups=new Map();
    for(const {day,[key]:value} of trends)if(Number.isFinite(value)){
      const row=groups.get(day)||{total:0,n:0};
      row.total+=value;row.n++;groups.set(day,row);
    }
    return [...groups.entries()].sort((a,b)=>a[0].localeCompare(b[0])).map(([day,row])=>({day,average:row.total/row.n,n:row.n}));
  }
  function dayCount(a,b){return Math.round((dayDate(b)-dayDate(a))/86400000)}
  function trendChart(trends,r){
    const rows=metrics.map(([key,label,color])=>({label,color,values:daily(trends,key)}));
    if(!rows.some(row=>row.values.length))return '<p class="rp-empty">No included check-ins in this range.</p>';
    const span=Math.max(1,dayCount(r.start,r.end));
    const x=day=>24+dayCount(r.start,day)/span*288;
    const y=n=>103-8*n;
    const ticks=[0,5,10].map(n=>'<path d="M24 '+y(n)+'H312" stroke="#a4a7b0" opacity=".45"/><text x="2" y="'+(y(n)+4)+'" fill="currentColor">'+n+'</text>').join('');
    const points=rows.map(({color,values})=>values.map((p,i)=>{
      const prev=values[i-1], path=prev&&dayCount(prev.day,p.day)===1
        ?'<path d="M'+x(prev.day)+' '+y(prev.average)+'L'+x(p.day)+' '+y(p.average)+'" fill="none" stroke="'+color+'" stroke-width="2"/>':'';
      return path+'<circle cx="'+x(p.day)+'" cy="'+y(p.average)+'" r="3" fill="'+color+'"/>';
    }).join('')).join('');
    const table='<table class="rp-values"><caption>Daily averages · only included ratings</caption><thead><tr><th scope="col">Date</th>'+rows.map(m=>'<th scope="col">'+m.label+'</th>').join('')+'</tr></thead><tbody>'+[...new Set(trends.map(p=>p.day))].sort().map(day=>'<tr><th scope="row">'+dayLabel(day)+'</th>'+rows.map(m=>{const v=m.values.find(p=>p.day===day);return '<td>'+ (v?Number(v.average.toFixed(1))+(v.n>1?' ('+v.n+')':''):'—')+'</td>'}).join('')+'</tr>').join('')+'</tbody></table>';
    return '<p>'+trends.length+' included check-in'+(trends.length===1?'':'s')+' · 0–10 self-ratings</p><div class="rp-legend">'+rows.map(m=>'<span><i style="--rp-tone:'+m.color+'"></i>'+m.label+'</span>').join('')+'</div><svg class="rp-chart" viewBox="0 0 320 125" aria-hidden="true">'+ticks+points+'</svg><div class="rp-axis"><span>'+dayLabel(r.start)+'</span><span>'+dayLabel(r.end)+'</span></div>'+table;
  }
  function summary(x){
    if(x.section!=='trends')return x.text;
    return metrics.filter(([k])=>Number.isFinite(x[k])).map(([k,label])=>label+' '+x[k]+'/10').join(' · ');
  }
  function reportMarkup(s){
    const {r,included}=collect(s);
    if(r.error||!s.chosen.size)return '';
    const content=sections.filter(([key])=>s.chosen.has(key)).map(([key,title])=>{
      const rows=included.filter(x=>x.section===key);
      return '<section class="rp-report-section"><h3>'+title+'</h3>'+(
        key==='trends'?trendChart(rows,r):
        rows.length?'<ul>'+rows.map(x=>'<li><strong>'+dayLabel(x.day)+'</strong> '+attr(x.text)+(key==='topics'?' <small>· '+(x.discussed[s.clinician]?'Discussed':'Open')+'</small>':'')+'</li>').join('')+'</ul>'
          :'<p class="rp-empty">No included entries in this range.</p>'
      )+'</section>';
    }).join('');
    return '<article class="rp-sheet"><div class="rp-kicker">BALANCE · FICTIONAL SAMPLE</div><h2>Appointment report</h2><p class="rp-period">'+clinicians[s.clinician]+' · '+r.start+' to '+r.end+'</p>'+content+'</article>';
  }
  function printDocument(markup){
    const css='@page{size:auto;margin:15mm}*{box-sizing:border-box}body{margin:0;color:#20232a;font:11pt/1.4 system-ui,sans-serif}h2{font-size:24pt;line-height:1.1;margin:4pt 0}h3{font-size:14pt;margin:0 0 5pt;break-after:avoid}.rp-kicker,.rp-period,.rp-empty,small{color:#545962}.rp-kicker{font-weight:750;letter-spacing:.11em;font-size:8pt}.rp-period{margin:5pt 0 12pt}.rp-report-section{border-top:1px solid #d7dbe2;padding:7pt 0}p{margin:3pt 0 6pt}ul{padding-left:15pt;margin:5pt 0}li{margin:3pt 0;break-inside:avoid}.rp-chart{width:100%;max-width:335px;display:block;color:#474c55;print-color-adjust:exact}.rp-axis,.rp-legend{display:flex;gap:10pt;max-width:335px;font-size:9pt}.rp-axis{justify-content:space-between}.rp-legend i{display:inline-block;width:7pt;height:7pt;border-radius:50%;margin-right:4pt;background:var(--rp-tone);print-color-adjust:exact}.rp-values{width:100%;border-collapse:collapse;margin-top:8pt;font-size:9pt}caption{text-align:left;margin-bottom:4pt}.rp-values th,.rp-values td{text-align:left;padding:3pt 4pt;border-top:1px solid #ddd}tr{break-inside:avoid}thead{display:table-header-group}';
    return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'"><title>Balance fictional appointment report</title><style>'+css+'</style><body>'+markup+'</body></html>';
  }
  function printOnly(markup){
    const frame=document.createElement('iframe');
    frame.className='rp-print-frame';
    frame.title='Print-only fictional report';
    frame.setAttribute('sandbox','allow-same-origin allow-modals');
    frame.setAttribute('aria-hidden','true');
    const finish=()=>frame.remove();
    frame.addEventListener('load',()=>{
      try{
        const w=frame.contentWindow;
        w.addEventListener('afterprint',finish,{once:true});
        w.focus(); w.print();
      }catch{finish()}
    },{once:true});
    frame.srcdoc=printDocument(markup);
    document.body.append(frame);
  }
  function open(opener){
    if(!enabled()||document.getElementById('sampleReportDialog'))return;
    const model=defaults();
    const d=document.createElement('dialog');
    d.id='sampleReportDialog';
    d.setAttribute('aria-labelledby','sampleReportTitle');
    d.innerHTML='<header class="rp-header"><div><small>FICTIONAL SAMPLE</small><h2 id="sampleReportTitle" tabindex="-1">Prepare report</h2></div><button type="button" class="rp-close" aria-label="Close report">×</button></header>'+
      '<div class="rp-progress" aria-label="Report steps"><span data-rp-step-label="setup"><b>1</b> Set up</span><span data-rp-step-label="review"><b>2</b> Review</span></div>'+
      '<div class="rp-body"><section id="rpSetup"><div class="rp-pane-heading"><h3 tabindex="-1">Build your report</h3><p>Choose who it’s for and what you want to include. This demo uses sample entries only.</p></div>'+
      '<fieldset class="rp-setup"><legend>Clinician</legend><div class="rp-options">'+Object.entries(clinicians).map(([k,t])=>'<label><input type="radio" name="rp-clinician" value="'+k+'" '+(k===model.clinician?'checked':'')+'> <span>'+t+'</span></label>').join('')+'</div><label class="rp-date-select">Date range <select id="rpPeriod">'+presets.map(([k,t])=>'<option value="'+k+'" '+(k===model.period?'selected':'')+'>'+t+'</option>').join('')+'</select></label><div class="rp-date-fields" hidden><label>From <input type="date" id="rpStart" min="'+MIN+'" max="'+END+'" value="'+model.start+'"></label><label>Through <input type="date" id="rpEnd" min="'+MIN+'" max="'+END+'" value="'+model.end+'"></label></div><p id="rpRangeStatus" aria-live="polite"></p></fieldset>'+
      '<fieldset class="rp-setup"><legend>Include in the report</legend><div class="rp-choices">'+sections.map(([k,title])=>'<label><input type="checkbox" data-rp-section="'+k+'" '+(model.chosen.has(k)?'checked':'')+'> <span>'+title+'</span></label>').join('')+'</div></fieldset></section>'+
      '<section id="rpReview" hidden><div class="rp-pane-heading"><h3 tabindex="-1">Review before sharing</h3><p>Only included entries go into the PDF. Nothing sends automatically.</p></div>'+
      '<div class="rp-review-switch" role="group" aria-label="Review view"><button type="button" data-rp-view="preview" aria-pressed="true">Report preview</button><button type="button" data-rp-view="entries" aria-pressed="false">Included entries</button></div>'+
      '<p id="rpEntryCount" aria-live="polite"></p><div id="rpRecords" hidden></div><div id="rpPreview"></div></section></div>'+
      '<footer class="rp-footer"><button type="button" class="rp-cancel">Close</button><button type="button" class="rp-back" hidden>Back</button><button type="button" class="rp-next">Review report</button><button type="button" class="rp-export" hidden>Print / Save PDF</button></footer>';
    document.body.append(d);
    const q=sel=>d.querySelector(sel);
    let lastPrint=null,lastEntries='',step='setup',reviewView='preview';
    function setReviewView(next){
      reviewView=next;
      q('#rpRecords').hidden=next!=='entries';
      q('#rpPreview').hidden=next!=='preview';
      for(const btn of d.querySelectorAll('[data-rp-view]'))btn.setAttribute('aria-pressed',String(btn.dataset.rpView===next));
      q('.rp-body').scrollTop=0;
    }
    function setStep(next,focus=true){
      step=next;
      for(const [sel,on] of [['#rpSetup',next==='setup'],['#rpReview',next==='review'],['.rp-cancel',next==='setup'],['.rp-next',next==='setup'],['.rp-back',next==='review'],['.rp-export',next==='review']])q(sel).hidden=!on;
      for(const label of d.querySelectorAll('[data-rp-step-label]'))label.setAttribute('aria-current',label.dataset.rpStepLabel===step?'step':'false');
      if(next==='review')setReviewView('preview');
      q('.rp-body').scrollTop=0;
      if(focus)q((next==='setup'?'#rpSetup':'#rpReview')+' h3').focus({preventScroll:true});
    }
    function refresh(){
      const {r,available,included}=collect(model);
      q('.rp-date-fields').hidden=model.period!=='custom';
      q('#rpRangeStatus').textContent=r.error||r.note||'';
      q('#rpEntryCount').textContent=included.length+' of '+available.length+' included';
      const entries=available.map(x=>x.id).join(',');
      if(entries!==lastEntries||!q('#rpRecords').hasChildNodes()){
        lastEntries=entries;
        q('#rpRecords').innerHTML=available.length?available.map(x=>'<label class="rp-entry"><input type="checkbox" data-rp-entry="'+x.id+'" '+(!model.omitted.has(x.id)?'checked':'')+'><span><strong>'+dayLabel(x.day)+' · '+sections.find(row=>row[0]===x.section)[1]+'</strong><small>'+attr(summary(x))+'</small></span></label>').join(''):'<p class="rp-empty">No entries for the selected sections and dates.</p>';
      }
      lastPrint=reportMarkup(model);
      q('#rpPreview').innerHTML=lastPrint||'<p class="rp-empty">'+(r.error?'Choose valid dates to preview the report.':'Select at least one section to preview.')+'</p>';
      q('.rp-next').disabled=!lastPrint;
      q('.rp-export').disabled=!lastPrint||!included.length;
      if(!included.length&&step==='review')q('#rpEntryCount').textContent='0 of '+available.length+' included. Include at least one entry to print.';
      if(reviewView==='entries')q('#rpPreview').hidden=true;
    }
    d.addEventListener('change',({target:t})=>{
      if(t.name==='rp-clinician')model.clinician=t.value;
      else if(t.id==='rpPeriod')model.period=t.value;
      else if(t.id==='rpStart')model.start=t.value;
      else if(t.id==='rpEnd')model.end=t.value;
      else if(t.dataset.rpSection) t.checked?model.chosen.add(t.dataset.rpSection):model.chosen.delete(t.dataset.rpSection);
      else if(t.dataset.rpEntry) t.checked?model.omitted.delete(t.dataset.rpEntry):model.omitted.add(t.dataset.rpEntry);
      else return;
      refresh();
    });
    for(const sel of ['.rp-close','.rp-cancel'])q(sel).addEventListener('click',()=>d.close());
    q('.rp-next').addEventListener('click',()=>{if(!q('.rp-next').disabled)setStep('review')});
    q('.rp-back').addEventListener('click',()=>setStep('setup'));
    for(const btn of d.querySelectorAll('[data-rp-view]'))btn.addEventListener('click',()=>setReviewView(btn.dataset.rpView));
    q('.rp-export').addEventListener('click',()=>{if(lastPrint&&!q('.rp-export').disabled)printOnly(lastPrint)});
    d.addEventListener('close',()=>{d.remove();if(opener?.isConnected)opener.focus()},{once:true});
    refresh();setStep('setup',false);d.showModal();q('#sampleReportTitle').focus({preventScroll:true});
  }
  function entry(){
    return enabled()?'<section class="panel rp-entry-card"><div><h3>Appointment report</h3><small>Try it with fictional records</small></div><button type="button" class="primary" data-sample-report>Prepare report</button></section>':'';
  }
  if(typeof document!=='undefined')document.addEventListener('click',ev=>{
    const button=ev.target.closest?.('[data-sample-report]');
    if(button)open(button);
  });
  return {enabled,entry,defaults,range,collect,daily,reportMarkup,printDocument};
})();
if(typeof module!=='undefined')module.exports=BalanceSampleReport;
