'use strict';
// Shared, local-only visual document model. Receives only explicitly selected export data.
const BalanceReportLayout=(()=>{
  const width=612,height=792,keys=['mood','energy','anxiety'],colors=['#397b52','#916b21','#ae5837'],ink='#20252a',muted='#53616a',rule='#d9dedb',paper='#faf9f6';
  const title=k=>k[0].toUpperCase()+k.slice(1), date=s=>s.replace('T',' ');
  const makePage=()=>[], text=(p,x,y,size,value,color=ink,bold=false)=>p.push({type:'text',x,y,size,value:String(value),color,bold});
  const line=(p,x,y,x2,y2,color=rule,w=1)=>p.push({type:'line',x,y,x2,y2,color,w});
  const rect=(p,x,y,w,h,color)=>p.push({type:'rect',x,y,w,h,color});
  const dot=(p,x,y,r,color)=>p.push({type:'dot',x,y,r,color});
  const curve=(p,x,y,x2,y2,color)=>p.push({type:'curve',x,y,x2,y2,color,w:1.7});
  function wrap(value,max=74){
    const out=[];
    for(const paragraph of String(value).replace(/\r\n?/g,'\n').split('\n')){
      let row='';
      for(const word of paragraph.split(/\s+/)){
        if(!word)continue;
        if([...word].length>max){
          if(row){out.push(row);row='';}
          const chars=[...word];while(chars.length>max)out.push(chars.splice(0,max).join(''));row=chars.join('');
        }else if([...row].length+(row?1:0)+[...word].length>max){out.push(row);row=word;}
        else row+=(row?' ':'')+word;
      }
      out.push(row);
    }
    return out;
  }
  const metrics=['mood','energy','anxiety'],outdoorTimingKeys=['outdoorMinutes','outdoorTimedEntries','outdoorUntimedEntries'];
  const mean=values=>values.length?values.reduce((a,b)=>a+b,0)/values.length:null;
  const factorLabels={sleep:'Prior-night duration',bedtime:'Prior-night bedtime',workMarked:'Workday flag',exception:'Exception flag',outdoor:'Outdoor activity logged',outdoorMinutes:'Recorded outdoor time',morning:'Morning routine',reading:'Reading',art:'Art',gaming:'Intentional gaming',connection:'Connection activity',loggedMoments:'Recorded activity count',intention:'Daily intention'};
  const factorKey=factor=>factor==='sleep'?'sleepMinutes':factor;
  function outdoorTimingStatus(row){
    if(!row||row.outdoor==null)return 'missing';
    if(row.outdoor===false)return 'notLogged';
    if(!outdoorTimingKeys.every(key=>Object.hasOwn(row,key)))return 'missing';
    if(row.outdoorTimedEntries===0)return 'untimed';
    return row.outdoorUntimedEntries>0?'partial':'complete';
  }
  function compareRows(rows,metric,factor,contexts){
    const key=factorKey(factor),daily=new Map(),byDay=new Map(contexts.map(r=>[r.day,r]));
    if(!metrics.includes(metric)||!Object.hasOwn(factorLabels,factor))return null;
    for(const r of rows){
      if(r[metric]===null)continue;const day=r.when.slice(0,10);
      if(!daily.has(day))daily.set(day,[]);daily.get(day).push(r[metric]);
    }
    const matched=[...daily].map(([day,values])=>({day,rating:mean(values),context:byDay.get(day)}));
    const pairs=matched.filter(p=>p.context&&p.context[key]!=null&&(factor!=='outdoorMinutes'||outdoorTimingStatus(p.context)==='complete'));
    const groups=comparisonGroups(pairs,factor).map(g=>({name:g.name,count:g.values.length,mean:mean(g.values)}));
    let note='';
    if(factor==='outdoorMinutes'){
      const excluded=[['partial','partially timed'],['untimed','untimed'],['notLogged','without an outdoor entry'],['missing','without outdoor timing data']].map(([key,name])=>{
        const count=matched.filter(p=>outdoorTimingStatus(p.context)===key).length;return count?count+' '+(count===1?'day':'days')+' '+name:'';
      }).filter(Boolean);
      note='Includes only days with a duration for every recorded outdoor entry.'+(excluded.length?' Excluded: '+excluded.join('; ')+'.':'')+' Recorded minutes are self-reported outdoor activity, not measured daylight exposure.';
    }
    return {factor:factorLabels[factor],metric,ratedDays:daily.size,pairedDays:groups.reduce((n,g)=>n+g.count,0),groups,pairs,note};
  }
  function comparisonGroups(pairs,factor){
    const definitions={
      sleep:[['Under 7 hours',r=>r.sleepMinutes<420],['7 hours or more',r=>r.sleepMinutes>=420]],
      outdoorMinutes:[['1-29 min recorded',r=>r.outdoorMinutes<30],['30+ min recorded',r=>r.outdoorMinutes>=30]],
      bedtime:[['6 PM–midnight',r=>r.bedtime>=1080],['Midnight–noon',r=>r.bedtime<720]],
      loggedMoments:[['1–2 recorded moments',r=>r.loggedMoments<=2],['3+ recorded moments',r=>r.loggedMoments>=3]],
      intention:[['Toward me',r=>r.intention<5],['Shared (5)',r=>r.intention===5],['Toward partner',r=>r.intention>5]],
      workMarked:[['Marked workday',r=>r.workMarked===true],['Not marked workday',r=>r.workMarked===false]],
      exception:[['Marked exception',r=>r.exception===true],['Not marked exception',r=>r.exception===false]]
    };
    const defs=definitions[factor]??[['Activity logged',r=>r[factor]===true],['No matching entry',r=>r[factor]===false]];
    return defs.map(([name,test])=>({name,values:pairs.filter(p=>test(p.context)).map(p=>p.rating)}));
  }
  // Display threshold, not a statistical significance test. Require observations
  // on at least three distinct local days in each of two or more groups.
  function supportedComparison(s){return !!s&&s.groups.filter(g=>Number.isFinite(g.mean)&&g.count>=3).length>=2;}
  function supportedGroups(s){const groups=s.groups.filter(g=>Number.isFinite(g.mean)&&g.count>=3);return {...s,groups,pairedDays:groups.reduce((n,g)=>n+g.count,0)};}
  function finding(s){
    const groups=s.groups.filter(g=>g.mean!==null&&g.count>0);
    if(groups.length<2)return 'Not enough recorded days in both groups for a comparison.';
    const sorted=[...groups].sort((a,b)=>a.mean-b.mean),low=sorted[0],high=sorted.at(-1);
    const metric=title(s.metric),small=low.count<3||high.count<3?' Small sample; interpret cautiously.':'';
    if(high.mean-low.mean<0.05)return metric+' averages were similar in the recorded groups.'+small;
    return metric+' averaged '+high.mean.toFixed(1)+'/10 on '+high.name.toLowerCase()+' ('+high.count+' days) versus '+low.mean.toFixed(1)+'/10 on '+low.name.toLowerCase()+' ('+low.count+' days).'+small;
  }
  const factorNames={'Prior-night duration':'Sleep & wellbeing','Prior-night bedtime':'Bedtime & wellbeing','Workday flag':'Work & wellbeing','Outdoor activity logged':'Outdoor time','Recorded outdoor time':'Outdoor duration','Daily intention':'Intention & wellbeing','Recorded activity count':'Activity frequency'};
  function groupedComparisons(results){
    const groups=new Map();
    for(const r of results||[]){
      if(!supportedComparison(r))continue;
      const key=r.factor;
      if(!groups.has(key))groups.set(key,{name:factorNames[key]||key,results:[]});
      const s=supportedGroups(r);groups.get(key).results.push({...s,finding:finding(s)});
    }
    return [...groups.values()];
  }
  // One observed-date axis for personal preview, PDF and PNG. Include both
  // endpoints; short ranges mark every day and longer ranges bound the density.
  function personalDayAxis(startDay,endDay){
    const first=Date.parse(startDay),last=Date.parse(endDay),dayMs=86400000;
    const count=Math.round((last-first)/dayMs)+1;
    if(!Number.isFinite(count)||count<1)return {ticks:[],labels:[]};
    const segments=Math.min(6,count-1);
    const labelIndices=segments?Array.from({length:segments+1},(_,i)=>Math.round(i*(count-1)/segments)):[0];
    const indices=new Set(labelIndices),stride=Math.max(1,Math.ceil(count/90));
    for(let i=0;i<count;i+=stride)indices.add(i);
    const iso=i=>new Date(first+i*dayMs).toISOString().slice(0,10);
    return {ticks:[...indices].sort((a,b)=>a-b).map(iso),labels:labelIndices.map(i=>({
      day:iso(i),weekday:['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][new Date(first+i*dayMs).getUTCDay()],date:iso(i).slice(5).replace('-','/')
    }))};
  }
  // All selected ordinary report modules use a common page width. Short modules
  // pack together; long lists split into continued cards at the page boundary.
  function buildModular(rows,cfg){
    rows=[...rows].sort((a,b)=>b.when.localeCompare(a.when));
    const width=cfg.personal?540:612,height=cfg.personal?900:792;
    const pages=[],left=cfg.personal?30:42,right=width-left,cardWidth=right-left,top=122,bottom=height-60;
    const gutter=12,halfWidth=(cardWidth-gutter)/2;
    // Reserve room for the title and the ascent of the first value or metric band.
    const cardTop=cfg.personal?46:42;
    let p=null,y=top,column=0,rowHeight=0;
    const from=cfg.from||'All recorded dates',through=cfg.through||'Not specified';
    function newPage(){
      p=makePage();Object.defineProperty(p,'pageSize',{value:{width,height}});pages.push(p);y=top;column=0;rowHeight=0;
      rect(p,0,0,width,height,paper);rect(p,0,0,width,7,'#386c68');
      text(p,left,50,23,cfg.personal?'Personal Balance report':'Appointment report',ink,true);
      text(p,left,74,11,(cfg.clinician?title(cfg.clinician)+' | ':'')+from+' through '+through,muted);
      text(p,left,95,10,'Balance | Selected self-reported observations',muted);
      line(p,left,109,right,109);
    }
    function flushRow(){
      if(column){y+=rowHeight+10;column=0;rowHeight=0;}
    }
    function compactCard(name,bodyHeight,draw,tone='#386c68'){
      const titles=wrap(name,cfg.personal?27:30),h=bodyHeight+cardTop+14*(titles.length-1);
      if(h>bottom-top)throw new RangeError('Compact module exceeds one page');
      if(!p)newPage();
      if(column&&y+Math.max(rowHeight,h)>bottom)flushRow();
      if(y+h>bottom)newPage();
      const x=left+column*(halfWidth+gutter);
      rect(p,x,y,halfWidth,h,cfg.personal?tone:'#e4e9e5');rect(p,x+1,y+1,halfWidth-2,h-2,'#ffffff');
      rect(p,x+1,y+1,4,h-2,tone);
      titles.forEach((v,i)=>text(p,x+16,y+23+14*i,12,v,tone,true));
      draw(p,y+cardTop+14*(titles.length-1),x,halfWidth);
      rowHeight=Math.max(rowHeight,h);column++;
      if(column===2){y+=rowHeight+10;column=0;rowHeight=0;}
    }
    function card(name,h,draw,tone='#386c68'){
      flushRow();
      if(!p||y+h>bottom)newPage();
      if(h>bottom-top)throw new RangeError('Report module exceeds one page');
      rect(p,left,y,cardWidth,h,cfg.personal?tone:'#e4e9e5');rect(p,left+1,y+1,cardWidth-2,h-2,'#ffffff');
      rect(p,left+1,y+1,4,h-2,tone);text(p,left+16,y+23,13,name,tone,true);
      draw(p,y+42);y+=h+10;
    }
    function tableCards(name,items,headers,drawRow,tone='#386c68'){
      flushRow();
      let at=0;
      while(at<items.length){
        if(!p||bottom-y<82)newPage();
        const take=Math.max(1,Math.min(items.length-at,Math.floor((bottom-y-62)/17)));
        const chunk=items.slice(at,at+take);
        card(name+(at?' (continued)':''),62+chunk.length*17,(page,base)=>{
          headers.forEach(([x,label])=>text(page,x,base,10,label,muted,true));
          line(page,left+16,base+6,right-16,base+6);
          chunk.forEach((r,i)=>drawRow(page,base+19+i*17,r));
        },tone);at+=take;
      }
    }
    const duration=n=>Math.floor(n/60)+'h '+n%60+'m';
    const nights=cfg.sleep||[];
    if(cfg.personal&&cfg.schedule){
      const s=cfg.schedule;
      compactCard('Day coverage',94,(page,base,x)=>{
        text(page,x+16,base,14,s.regular+' recorded regular days','#386c68',true);
        text(page,x+16,base+20,10,s.work+' workdays | '+s.exception+' exception days',muted);
        text(page,x+16,base+37,10,s.excludedRatings+(s.excludedRatings===1?' check-in':' check-ins')+' excluded from routine',muted);
        wrap('Workday comparisons retain non-exception workdays.',40).forEach((v,i)=>text(page,x+16,base+56+i*13,9,v,muted));
      });
    }
    if(cfg.intention){
      compactCard('Intention',94,(page,base,x)=>{
        text(page,x+16,base+6,19,cfg.intention.mean.toFixed(1)+' / 10','#386c68',true);
        text(page,x+16,base+26,10,cfg.intention.count+' rated regular-day moments',muted);
        text(page,x+16,base+46,10,'0 = Me | 5 = Us | 10 = Partner',muted);
      });
    }
    if(rows.length&&cfg.summary!==false){
      compactCard('Average per check-in',105,(page,base,x,w)=>{
        keys.forEach((key,k)=>{
          const values=rows.filter(r=>r[key]!==null).map(r=>r[key]),yy=base+k*31;
          rect(page,x+16,yy-7,w-32,27,['#e9f4ec','#f8efd8','#fae9e2'][k]);
          text(page,x+22,yy+4,10,title(key),colors[k],true);
          text(page,x+w-91,yy+4,12,values.length?mean(values).toFixed(1)+' / 10':'Unrated',colors[k],true);
          text(page,x+22,yy+15,9,values.length+' rated',muted);
        });
      });
    }
    if(nights.length){
      const values=nights.map(r=>r.minutes),avg=Math.round(mean(values));
      compactCard('Sleep patterns',105,(page,base,x,w)=>{
        text(page,x+16,base+4,17,duration(avg)+' average','#254c96',true);
        text(page,x+16,base+25,10,nights.length+' recorded nights',muted);
        text(page,x+16,base+42,10,'Missing nights excluded.',muted);
        wrap('Estimated prior-night duration, assigned to the following day.',40).forEach((v,i)=>text(page,x+16,base+60+13*i,9,v,muted));
      },'#254c96');
    }
    if(rows.length&&cfg.chart!==false&&(!cfg.personal||new Set(rows.map(r=>r.when.slice(0,10))).size>=2)){
      card('Daily wellbeing trends',190,(page,base)=>{
        const days=[...new Set(rows.map(r=>r.when.slice(0,10)))].sort(),first=Date.parse(days[0]),last=Date.parse(days.at(-1));
        const l=left+40,r=right-18,t=base+2,b=base+88;
        const pos=d=>first===last?(l+r)/2:l+(r-l)*(Date.parse(d)-first)/(last-first),yy=n=>b-(b-t)*n/10;
        for(const n of [0,5,10]){line(page,l,yy(n),r,yy(n));text(page,left+16,yy(n)+3,9,String(n),muted);}
        keys.forEach((key,k)=>{
          let prev=null;
          for(const day of days){const vals=rows.filter(row=>row.when.slice(0,10)===day&&row[key]!==null).map(row=>row[key]);if(!vals.length){prev=null;continue;}
            const x=pos(day),v=yy(mean(vals));if(prev&&Date.parse(day)-Date.parse(prev.day)===86400000)curve(page,prev.x,prev.y,x,v,colors[k]);dot(page,x,v,2.6,colors[k]);prev={day,x,y:v};}
        });
        if(cfg.personal){
          const axis=personalDayAxis(days[0],days.at(-1));
          for(const day of axis.ticks)line(page,pos(day),b,pos(day),b+3,muted,.6);
          for(const mark of axis.labels){const x=Math.min(r-15,Math.max(l+15,pos(mark.day)));text(page,x-12,b+12,8,mark.weekday,muted);text(page,x-12,b+22,8,mark.date,muted);}
        }else{text(page,l,b+13,9,days[0],muted);if(days.length>1)text(page,r-60,b+13,9,days.at(-1),muted);}
        keys.forEach((key,k)=>{dot(page,left+18+k*145,b+40,3,colors[k]);text(page,left+26+k*145,b+43,10,title(key),colors[k]);});
      });
    }
    if(cfg.personal){
      for(const item of groupedComparisons(cfg.comparisons)){
        const sections=item.results.map(s=>({s,lines:wrap(s.finding,78),notes:s.note?wrap(s.note,78):[]}));
        const total=56+sections.reduce((n,a)=>n+19+23*a.s.groups.length+12*(a.lines.length+a.notes.length),0);
        // Each factor is one visual unit; split unusually tall notes into continued cards.
        function drawSection(page,base,a){
          const color=colors[keys.indexOf(a.s.metric)]||ink;
          text(page,left+16,base,12,title(a.s.metric),color,true);base+=18;
          for(const g of a.s.groups){
            text(page,left+16,base,10,g.name+' ('+g.count+' days)',ink);
            text(page,right-76,base,12,g.mean.toFixed(1)+'/10',color,true);
            rect(page,left+16,base+6,cardWidth-32,4,rule);
            rect(page,left+16,base+6,(cardWidth-32)*g.mean/10,4,color);base+=23;
          }
          for(const v of [...a.lines,...a.notes]){text(page,left+16,base,9,v,muted);base+=12;}
          return base+1;
        }
        if(total<=bottom-top)card(item.name,total,(page,base)=>{for(const a of sections)base=drawSection(page,base,a);},'#386c68');
        else for(const [i,a] of sections.entries()){
          const h=76+23*a.s.groups.length+12*(a.lines.length+a.notes.length);
          if(h<=bottom-top)card(item.name+(i?' (continued)':''),h,(page,base)=>drawSection(page,base,a),'#386c68');
          else {
            const main={...a,notes:[]};
            card(item.name+(i?' (continued)':''),76+23*a.s.groups.length+12*a.lines.length,(page,base)=>drawSection(page,base,main),'#386c68');
            for(let j=0;j<a.notes.length;j+=40){const chunk=a.notes.slice(j,j+40);card('Comparison notes',54+12*chunk.length,(page,base)=>chunk.forEach((v,k)=>text(page,left+16,base+12*k,9,v,muted)));}
          }
        }
      }
    }else for(const s of cfg.comparisons||[]){
      const tone=colors[keys.indexOf(s.metric)]||ink,notes=wrap(s.finding||finding(s),88),extra=s.note?wrap(s.note,88):[];
      const lines=[...notes,...extra];
      const narrowLines=[...wrap(s.finding||finding(s),cfg.personal?35:40),...(s.note?wrap(s.note,cfg.personal?35:40):[])];
      const groupLines=s.groups.map(g=>wrap(g.name,cfg.personal?26:30));
      const narrowHeight=34+groupLines.reduce((sum,v)=>sum+42+12*(v.length-1),0)+13*narrowLines.length;
      const name=s.factor+' | '+title(s.metric);
      if(narrowHeight+42+14*(wrap(name,cfg.personal?27:30).length-1)<=bottom-top){
        compactCard(name,narrowHeight,(page,base,x,w)=>{
          text(page,x+16,base,10,s.pairedDays+' of '+s.ratedDays+' rated days included',muted);
          let yy=base+18;
          s.groups.forEach((g,i)=>{
            groupLines[i].forEach((v,j)=>text(page,x+16,yy+j*12,10,v,ink,true));
            yy+=12*groupLines[i].length;
            text(page,x+16,yy,9,g.count+' paired days',muted);
            text(page,x+w-84,yy,11,g.mean===null?'Unrated':g.mean.toFixed(1)+' / 10',tone,true);
            rect(page,x+16,yy+7,w-32,5,rule);
            if(g.mean!==null)rect(page,x+16,yy+7,(w-32)*g.mean/10,5,tone);
            yy+=30;
          });
          narrowLines.forEach((v,i)=>text(page,x+16,yy+i*13,9,v,muted));
        },tone);
        continue;
      }
      const h=70+35*s.groups.length+13*lines.length;
      if(h>bottom-top){
        card(s.factor+' | '+title(s.metric),70+35*s.groups.length,(page,base)=>drawComparison(page,base,s,tone),tone);
        for(let i=0;i<lines.length;i+=30)card('Comparison notes',52+13*Math.min(30,lines.length-i),(page,base)=>lines.slice(i,i+30).forEach((v,j)=>text(page,left+16,base+j*13,10,v,muted)),tone);
      }else card(s.factor+' | '+title(s.metric),h,(page,base)=>{
        const end=drawComparison(page,base,s,tone);
        lines.forEach((v,i)=>text(page,left+16,end+13*i,10,v,muted));
      },tone);
    }
    function drawComparison(page,base,s,tone){
      text(page,left+16,base,10,s.pairedDays+' of '+s.ratedDays+' rated days included',muted);
      let yy=base+16;
      for(const g of s.groups){
        text(page,left+16,yy,10,g.name,ink,true);text(page,right-104,yy,11,g.mean===null?'Unrated':g.mean.toFixed(1)+' / 10',tone,true);
        text(page,left+16,yy+12,9,g.count+' paired days',muted);
        rect(page,left+16,yy+17,cardWidth-32,5,rule);if(g.mean!==null)rect(page,left+16,yy+17,(cardWidth-32)*g.mean/10,5,tone);
        yy+=35;
      }
      return yy;
    }
    if(cfg.activity?.length){
      compactCard('Activity patterns',24+cfg.activity.length*27,(page,base,x,w)=>{cfg.activity.forEach((r,i)=>{const yy=base+i*27;text(page,x+16,yy,10,r.name,ink,true);text(page,x+w-80,yy,10,r.logged+' / '+r.observed,muted);rect(page,x+16,yy+6,w-32,4,rule);rect(page,x+16,yy+6,(w-32)*r.logged/r.observed,4,'#386c68');});});
    }
    if(cfg.schedule?.excluded.length)tableCards('Days excluded from routine',cfg.schedule.excluded,[[left+16,'Date'],[left+300,'Reason']],(page,base,r)=>{text(page,left+16,base,10,r.day,muted);text(page,left+300,base,10,r.reason,muted);});
    if(nights.length)tableCards('Recorded sleep',nights,[[left+16,'Following day'],[left+330,'Duration']],(page,base,r)=>{text(page,left+16,base,10,r.day);text(page,left+330,base,10,duration(r.minutes));},'#254c96');
    if(rows.length&&cfg.table!==false)tableCards('Individual readings',rows,[[left+16,'Local date and time'],[left+cardWidth*.45,'Mood'],[left+cardWidth*.62,'Energy'],[left+cardWidth*.79,'Anxiety']],(page,base,r)=>{
      text(page,left+16,base,10,date(r.when));keys.forEach((key,k)=>text(page,left+cardWidth*(.45+k*.17),base,10,r[key]??'-'));
    });
    if(cfg.personal&&(cfg.topics||[]).length){
      flushRow();
      const agenda=cfg.topics.flatMap(topic=>{
        const lines=wrap(topic.text,68),chunks=[];
        for(let i=0;i<lines.length;i+=35)chunks.push({lines:lines.slice(i,i+35),label:i?'Continued':topic.discussed?'Discussed':'Open'});
        return chunks;
      });
      let at=0;
      while(at<agenda.length){
        if(!p||bottom-y<86)newPage();
        let used=48,end=at;
        while(end<agenda.length){const h=20+13*agenda[end].lines.length;if(used+h>bottom-y&&end>at)break;if(used+h>bottom-y){newPage();continue;}used+=h;end++;}
        card('Discussion agenda'+(at?' (continued)':''),used,(page,base)=>{
          for(const item of agenda.slice(at,end)){text(page,left+16,base,9,item.label,'#8a335f',true);base+=14;for(const v of item.lines){text(page,left+16,base,10,v,ink);base+=13;}base+=6;}
        },'#8a335f');at=end;
      }
    }else for(const topic of cfg.topics||[]){
      const lines=wrap(topic.text,78);
      for(let i=0;i<lines.length;i+=35){const chunk=lines.slice(i,i+35);
        card('Discussion topic'+(i?' (continued)':'')+' | '+(topic.discussed?'Discussed':'Open'),52+chunk.length*14,(page,base)=>chunk.forEach((v,j)=>text(page,left+16,base+j*14,11,v)), '#8a335f');
      }
    }
    if(!pages.length)throw new RangeError('No selected entries');
    if(!cfg.personal)card('How to read this report',99,(page,base)=>{
      ['Self-reported observations; not a diagnostic screen or causal conclusion.',
       'Comparisons use one average rating per local day; missing values are excluded.',
       'Unmarked workdays are not confirmed days off. No entry does not establish absence.',
       'Sleep duration is an estimate. Small samples may not reflect a reliable pattern.'].forEach((v,i)=>text(page,left+16,base+i*13,9,v,muted));
    });
    pages.forEach((page,i)=>{if(cfg.personal){text(page,left,height-51,8,'Routine excludes work/exception days; work comparisons retain non-exception workdays.',muted);text(page,left,height-41,8,'Recorded values only. Descriptive observations, not causes or diagnoses.',muted);}line(page,left,height-35,right,height-35);text(page,left,height-23,9,'Balance | Private report',muted);text(page,right-69,height-23,9,'Page '+(i+1)+' of '+pages.length,muted);});
    return pages;
  }
  function build(rows,opts={}){
    if(opts.modular)return buildModular(rows,opts);
    rows=[...rows].sort((a,b)=>b.when.localeCompare(a.when));
    const cfg={summary:true,chart:true,table:true,topics:[],comparisons:[],...opts},pages=[];
    const from=cfg.from===''?'All recorded dates':cfg.from||rows.at(-1)?.when.slice(0,10)||'All recorded dates',through=cfg.through||rows[0]?.when.slice(0,10)||'Not specified';
    const head=(section)=>{
      const p=makePage();pages.push(p);rect(p,0,0,width,height,paper);rect(p,0,0,width,7,'#386c68');
      text(p,42,52,23,'Appointment report',ink,true);
      text(p,42,75,11,(cfg.clinician?title(cfg.clinician)+' | ':'')+from+' through '+through,muted);
      text(p,42,96,10,section,muted);line(p,42,109,570,109);return p;
    };
    const hasRatings=rows.length&&(cfg.summary||cfg.chart||cfg.table);
    if(hasRatings){
      const count=cfg.table?Math.ceil(rows.length/22):1;
      for(let page=0;page<count;page++){
        const p=head('Self-reported ratings (0-10) | '+rows.length+' selected check-ins');
        let y=130;
        if(cfg.summary){
          text(p,42,y,12,'Average per check-in',ink,true);y+=24;
          keys.forEach((key,k)=>{const values=rows.filter(r=>r[key]!==null).map(r=>r[key]),x=42+k*177;
            text(p,x,y,13,title(key)+' '+(values.length?(values.reduce((s,v)=>s+v,0)/values.length).toFixed(1):'unrated'),colors[k],true);
            text(p,x,y+15,10,values.length+' rated',muted);
          });y+=38;
        }
        if(cfg.chart){
          text(p,42,y,12,'Daily averages',ink,true);y+=12;
          const days=[...new Set(rows.map(r=>r.when.slice(0,10)))].sort(),first=Date.parse(days[0]),last=Date.parse(days.at(-1));
          const left=66,right=562,top=y+10,bottom=y+95;
          const pos=d=>first===last?(left+right)/2:left+(right-left)*(Date.parse(d)-first)/(last-first);
          const yy=v=>bottom-(bottom-top)*v/10;
          for(const k of [0,5,10]){line(p,left,yy(k),right,yy(k));text(p,42,yy(k)+3,9,String(k),muted);}
          keys.forEach((key,k)=>{
            let prior=null;
            for(const day of days){
              const vals=rows.filter(r=>r.when.slice(0,10)===day&&r[key]!==null).map(r=>r[key]);
              if(!vals.length){prior=null;continue;}
              const x=pos(day),v=yy(vals.reduce((s,n)=>s+n,0)/vals.length);
              if(prior&&Date.parse(day)-Date.parse(prior.day)===86400000)curve(p,prior.x,prior.y,x,v,colors[k]);
              dot(p,x,v,2.6,colors[k]);prior={day,x,y:v};
            }
          });
          text(p,left,bottom+14,9,days[0],muted);
          if(days.length>1)text(p,right-60,bottom+14,9,days.at(-1),muted);
          keys.forEach((key,k)=>{dot(p,44+k*117,bottom+30,3,colors[k]);text(p,52+k*117,bottom+33,10,title(key),colors[k]);});
          y=bottom+53;
        }
        if(cfg.table){
          const cols=[42,292,384,480];
          text(p,42,y,11,'Local date and time',ink,true);keys.forEach((key,k)=>text(p,cols[k+1],y,11,title(key),colors[k],true));y+=10;line(p,42,y,570,y);
          rows.slice(page*22,(page+1)*22).forEach(r=>{y+=15;text(p,42,y,10,date(r.when));keys.forEach((key,k)=>text(p,cols[k+1],y,10,r[key]??'-'));});
        }
        text(p,42,738,9,'Missing ratings are not zero. Self-reported observations are not a diagnostic screen.',muted);
      }
    }
    if(cfg.comparisons.length){
      let p=head('Lifestyle comparisons'),y=136;
      const caveats=['One mean rating per local day, based on included check-ins.','Missing context is excluded. Descriptive averages only, not evidence of causation.','Unmarked workdays are not confirmed days off. No matching entry does not establish absence.','Sleep duration is a bedtime-to-wake estimate.'];
      for(const s of cfg.comparisons){
        const notes=s.note?wrap(s.note,96):[];
        const block=54+42*s.groups.length+(s.pairedDays<5?15:0)+13*notes.length;
        if(y+block>696){p=head('Lifestyle comparisons (continued)');y=136;}
        const color=colors[keys.indexOf(s.metric)]||ink;
        text(p,42,y,13,s.factor+' | '+title(s.metric),ink,true);y+=18;
        text(p,42,y,10,s.pairedDays+' of '+s.ratedDays+' rated days included | '+(s.ratedDays-s.pairedDays)+' without usable context',muted);y+=20;
        for(const g of s.groups){
          text(p,42,y,11,g.name,ink,true);text(p,425,y,11,g.mean===null?'Unrated':g.mean.toFixed(1)+' / 10',color,true);
          text(p,42,y+14,9,g.count+' paired '+(g.count===1?'day':'days'),muted);
          rect(p,42,y+22,528,5,rule);if(g.mean!==null)rect(p,42,y+22,528*g.mean/10,5,color);y+=42;
        }
        for(const note of notes){text(p,42,y,9,note,muted);y+=13;}
        if(s.pairedDays<5){text(p,42,y,9,'Very few paired days; differences may be unreliable.',muted);y+=15;}
        line(p,42,y,570,y);y+=16;
      }
      if(y+70>714){p=head('Lifestyle comparisons | Interpretation');y=139;}
      for(const c of caveats){text(p,42,y,9,c,muted);y+=15;}
    }
    if(cfg.topics.length){
      let p=head('Selected discussion topics'),y=139;
      for(const topic of cfg.topics){
        const status=topic.discussed?'Discussed':'Open';
        const lines=wrap(topic.text,68);
        if(y+33>713){p=head('Selected discussion topics (continued)');y=139;}
        text(p,42,y,11,status,'#386c68',true);y+=18;
        for(const value of lines){
          if(y>713){p=head('Selected discussion topics (continued)');y=139;}
          text(p,54,y,11,value);y+=16;
        }
        y+=10;line(p,42,y-5,570,y-5);
      }
    }
    if(!pages.length)throw new RangeError('No selected entries');
    pages.forEach((p,i)=>{line(p,42,751,570,751);text(p,42,769,9,'Balance | Private report',muted);text(p,501,769,9,'Page '+(i+1)+' of '+pages.length,muted);});
    return pages;
  }
  function pageSize(page){return page.pageSize||{width,height};}
  function canvasFor(page){
    const {width,height}=pageSize(page);
    const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=Math.round(1080*height/width);
    const ctx=canvas.getContext('2d');if(!ctx)throw Error('Image unavailable');ctx.scale(canvas.width/width,canvas.height/height);
    for(const o of page){
      ctx.fillStyle=o.color;ctx.strokeStyle=o.color;
      if(o.type==='text'){ctx.font=(o.bold?'650 ':'400 ')+o.size+'px Arial, sans-serif';ctx.fillText(o.value,o.x,o.y,width-o.x-36);}
      if(o.type==='rect')ctx.fillRect(o.x,o.y,o.w,o.h);
      if(o.type==='dot'){ctx.beginPath();ctx.arc(o.x,o.y,o.r,0,Math.PI*2);ctx.fill();}
      if(o.type==='line'||o.type==='curve'){ctx.lineWidth=o.w;ctx.beginPath();ctx.moveTo(o.x,o.y);if(o.type==='line')ctx.lineTo(o.x2,o.y2);else{const m=(o.x+o.x2)/2;ctx.bezierCurveTo(m,o.y,m,o.y2,o.x2,o.y2);}ctx.stroke();}
    }
    return canvas;
  }
  return {width,height,build,canvasFor,pageSize,factorLabels,factorKey,outdoorTimingStatus,compareRows,finding,supportedComparison,supportedGroups,groupedComparisons,personalDayAxis};
})();
if(typeof module!=='undefined')module.exports=BalanceReportLayout;
