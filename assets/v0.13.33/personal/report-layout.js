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
  function build(rows,opts={}){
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
  function canvasFor(page){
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
  return {width,height,build,canvasFor};
})();
if(typeof module!=='undefined')module.exports=BalanceReportLayout;
