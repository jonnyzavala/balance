/* An explicit, reversible choice on the existing Balance origin. */
(() => {
  'use strict';
  const local=['localhost','127.0.0.1','[::1]'].includes(location.hostname);
  const deployed=location.origin==='https://jonnyzavala.github.io'&&location.pathname.startsWith('/balance/');
  if(!local&&!deployed)return;
  const url=new URL(location.href), request=url.searchParams.get('design'), fallback=url.searchParams.get('panel');
  const demo=local&&request==='studio', prefKey='balance-interface-v1';
  const choose=(next,panel='')=>{
    const link=new URL(location.href);
    link.searchParams.delete('report');
    link.searchParams.set('design',next);
    if(panel)link.searchParams.set('panel',panel);else link.searchParams.delete('panel');
    return link.pathname+link.search;
  };
  let preference='';
  try {
    if(request==='classic')localStorage.removeItem(prefKey);
    preference=localStorage.getItem(prefKey)||'';
  } catch {}
  if(request==='classic'&&fallback==='settings'&&state.profile&&!localLoadError){finishLaunch();tab='Settings';render();}
  if(request==='classic'&&fallback==='sync'&&state.profile){finishLaunch();openCloud();}
  const toolsTabs={foundation:'Foundation',home:'Our home',world:'Our world',outings:'Adventures'};
  if(request==='tools'&&Object.hasOwn(toolsTabs,fallback)&&state.profile&&!localLoadError){
    finishLaunch();tab=toolsTabs[fallback];if(fallback==='outings')planSurface='ideas';render();
    const link=document.createElement('a');
    link.href=choose('new');link.textContent='Return to new Balance';link.className='studio-return';
    link.addEventListener('click',ev=>{
      if(cloudBusy||hasDrafts()){ev.preventDefault();notify('Finish editing or syncing before switching designs.');}
    });
    document.querySelector('body > main')?.prepend(link);
  }
  // Insert outside the replaced Appearance choices so classic access remains stable.
  const appearancePanel=$('#appearanceDialog');
  if(appearancePanel){
    const button=document.createElement('button');
    button.type='button';button.className='primary';button.textContent='Try the new Balance';
    button.addEventListener('click',()=>{
      if(launchActive||cloudBusy||cloudOtherTab||hasDrafts()){
        const result=appearancePanel.querySelector('[data-design-message]');
        result.textContent='Finish editing or syncing before switching designs.';
        return;
      }
      location.assign(choose('new'));
    });
    const footer=document.createElement('div');footer.className='menu-row';
    const feedback=document.createElement('small');feedback.dataset.designMessage='';feedback.setAttribute('role','status');
    footer.append(button,feedback);appearancePanel.append(footer);
    button.disabled=!state.profile||localLoadError;
  }
  if(request==='classic'||(!demo&&request!=='new'&&(request||preference!=='new')))return;
  if(!state.profile||localLoadError||cloudOtherTab||(demo&&(cloudMeta||cloudSession)))return;
  const entry=document.currentScript.src;
  import(new URL('./view.mjs', entry)).then(async ({mount}) => {
    if(!state.profile||localLoadError||cloudOtherTab)return;
    const shell = document.querySelector('body > main');
    finishLaunch();
    const surface = document.createElement('div');
    surface.id = 'balance-studio';
    surface.style.display='none';
    shell.after(surface);
    const reader = new Intl.DateTimeFormat(undefined, {weekday:'long', month:'long', day:'numeric'});
    const read = (period = 7) => {
      const now = new Date(), currentDay = date(), sunlight = daylightContext(now), shift = shiftContext(now);
      const p = sunlight.night
        ? ((sunlight.minutes - sunlight.end + 1440) % 1440) / (1440 - sunlight.end + sunlight.start)
        : (sunlight.minutes - sunlight.start) / (sunlight.end - sunlight.start);
      const nightMinutes = sunlight.minutes < sunlight.start
        ? sunlight.start - sunlight.minutes : 1440 - sunlight.minutes + sunlight.start;
      const daylight = {
        mode: effectiveAtmosphere(sunlight), label: sunlight.night ? 'Until sunrise' : 'Daylight remaining',
        duration: shiftDuration(sunlight.night ? nightMinutes : sunlight.end - sunlight.minutes),
        end: formatClock(sunlight.night ? sunlight.sunrise : sunlight.sunset),
        start: formatClock(sunlight.night ? sunlight.sunset : sunlight.sunrise),
        p, moon: sunlight.night, caption: sunlight.source === 'city' ? 'Local daylight' : 'Manual daylight'
      };
      const scene = !shift ? daylight : shift.phase === 'unknown' ? {
        mode:'shift', label:'Workday', duration:'Shift hours not set', p:0, caption:'Open day settings to set hours'
      } : {
        mode:'shift', label:shift.phase === 'before' ? 'Until shift starts' : shift.phase === 'after' ? 'Shift complete' :
          shift.flexEnd ? 'Until flexing home' : 'Until clock-out',
        duration:shift.phase === 'after' ? 'Home awaits' : shiftDuration(shift.phase === 'before' ? shift.untilStart : shift.remaining),
        p:shift.elapsed / shift.duration, start:formatClock(shift.start), end:formatClock(shift.end),
        caption:shift.flexEnd ? 'Originally ' + formatClock(shift.originalEnd) : 'Scheduled shift'
      };
      const windowDays = chartDays(period), records = state.log.filter(x => windowDays.includes(x.day));
      const weekDays = chartDays(7), linkedPlans=new Map();
      for(const plan of state.plans)if(plan.ideaId&&!linkedPlans.has(plan.ideaId))linkedPlans.set(plan.ideaId,plan);
      return {
        dateLabel:reader.format(now), day:currentDay, name:state.profile.name.trim().split(/\s+/)[0],
        hour:now.getHours(), partner:partnerLabel(), dark:document.documentElement.dataset.theme === 'dark', appearance, sync:syncInfo(),
        scene, daylight, canFlex:shift?.phase==='during',
        rituals:state.rituals.map(r=>{
          const elapsed=days(last(r)), done=last(r)===currentDay;
          return {id:r.id,name:r.name,group:ritualGroup(r),done,allowed:!done&&!r.paused&&(!r.snooze||r.snooze<=currentDay),
            interval:r.flexible?null:r.interval,elapsed,status:ritualStatus(r)};
        }),
        patterns:[['Connection','her','her',r=>r.cat==='Connection'],['Outdoor time','me','me',r=>norm(r.name)==='outdoor time'],
          ['Morning routine','sun','gold',r=>norm(r.name)==='morning routine'],['Reading','book','us',r=>norm(r.name)==='reading'],
          ['Art','spark','unassigned',r=>norm(r.name)==='art'],['Intentional gaming','game','unassigned',r=>norm(r.name)==='intentional gaming']]
          .map(([name,icon,tone,match])=>{
            const logged=new Set(state.log.filter(match).map(r=>r.day));
            return {name,icon,tone,days:weekDays.map(day=>({day,context:dayContext(day),logged:logged.has(day)}))};
          }),
        nights:weekDays.map(day=>addDateDays(day,-1)).reverse().map(day=>({day,...showSleep(day)})),
        dayType:exempt() ? 'Exception day' : shift ? 'Workday' : 'Regular day',
        week:intentionStats(state.log.filter(x => weekDays.includes(x.day))),
        intention:intentionStats(records), last:state.log.filter(x => x.day === currentDay).slice(0,3).map(pick),
        actions:careRecords().map(({id,type,key,name,group,done,ready,canDo,status}) => ({id,type,key,name,group,done,ready,canDo,status})),
        workDays:[...state.workDays], exceptionDays:[...state.exceptionDays],
        ideas:state.ideas.map(x=>{
          const plan=linkedPlans.get(x.id);
          return {id:x.id,title:x.note||x.link,url:safeIdeaLink(x.link),stage:plan?'planned':x.stage==='completed'?'completed':'inbox',
            planId:plan?.id,planDay:plan?.day};
        }),
        plans:state.plans.map(({id,name,day,time}) => ({id,name,day,sortTime:time||'',time:time ? formatClock(time) : ''})),
        dates:windowDays.map(day => ({day,stats:intentionStats(records.filter(r => r.day === day))}))
      };
    };
    const showSleep = day => {
      const row=state.sleep.find(x=>x.day===day);
      const minutes=sleepMinutes(row);
      const clock=key=>validTime(row?.[key])?timeM(row[key]):null;
      return {minutes,recorded:!!row,context:dayContext(day),onset:clock('onset'),wake:clock('wake'),partnerBed:clock('partnerBed'),join:clock('join'),summary:minutes===null?(row?'Time incomplete':'Not logged'):shiftDuration(minutes)};
    };
    function syncInfo(){
      if(cloudOtherTab)return {kind:'conflict',label:'Another tab changed Balance'};
      if(cloudStatus==='conflict')return {kind:'conflict',label:'Sync conflict'};
      if(navigator.onLine===false)return {kind:'offline',label:'Offline · saved locally'};
      return {kind:cloudStatus,label:({synced:'Synced',syncing:'Synchronizing',error:'Sync error'})[cloudStatus]||'Local only'};
    }
    function readHistory(filters) {
      const query=norm(filters.text||''), limit=20;
      const records=state.log.filter(row=>
        (!filters.day||row.day===filters.day)&&
        (!query||norm(row.name+' '+row.cat).includes(query))&&
        (filters.period==='all'||days(row.day)<Number(filters.period))
      ).slice().sort((a,b)=>b.day.localeCompare(a.day));
      const pages=Math.max(1,Math.ceil(records.length/limit));
      const page=Math.min(pages,Math.max(1,filters.page));
      return {page,pages,total:records.length,rows:records.slice((page-1)*limit,page*limit).map(row=>({
        id:row.id,name:row.name,day:row.day,duration:row.duration,cat:row.cat,direction:intentionLabel(intentionValue(row))
      }))};
    }
    const inputs = {
      ritual(id) {
        if(!id)return {name:'',linked:'',audience:'unassigned',interval:7,flexible:true,paused:false};
        const row=state.rituals.find(x=>x.id===id);
        return row&&{name:row.name,linked:row.linked||'',audience:ritualGroup(row),interval:row.interval,flexible:!!row.flexible,
          paused:!!row.paused,snooze:row.snooze||null};
      },
      idea(id) {
        if(!id)return {link:'',note:''};
        const row=state.ideas.find(x=>x.id===id);
        return row&&{link:row.link,note:row.note||''};
      },
      planIdea(id) {
        const row=state.ideas.find(x=>x.id===id);
        if(!row||state.plans.some(p=>p.ideaId===id))return null;
        const url=safeIdeaLink(row.link);
        return {name:(row.note||(url?'':row.link)).slice(0,160),day:date(),ideaId:row.id};
      },
      record(id) {
        const row=state.log.find(x=>x.id===id);
        return row && {name:row.name,day:row.day,duration:row.duration??'',intention:intentionValue(row),together:row.together,cat:row.cat};
      },
      flex(day) {
        const shift=shiftFor(day);
        if(day!==date()||shiftContext()?.phase!=='during'||!shift)return null;
        return {day,flex:shift.flexEnd||'',original:formatClock(shift.end)};
      },
      exceptions(day) {return {start:day,end:day};},
      sleep(day) {
        const row=state.sleep.find(x=>x.day===day);
        return {day,...Object.fromEntries(['partnerBed','join','onset','wake','rise'].map(name=>[name,row?.[name]||'']))};
      },
      day(day) {
        const shift=shiftFor(day);
        return {day,work:workday(day),exception:exempt(day),start:shift?.start||'',end:shift?.end||'',flex:shift?.flexEnd||''};
      },
      plan(id) {
        if(!id)return {};
        const row=state.plans.find(x=>x.id===id);
        return row && {name:row.name,day:row.day,time:row.time||'',duration:row.duration??'',confirmed:!!row.confirmed};
      },
      action(id) {
        if(!id)return {name:'',intention:null,timing:'flexible',repeat:7,level:'full',planned:'',paused:false};
        const a=careRecords().find(x=>x.key===id),r=a&&actionRecord(a);
        if(!r)return null;
        return {type:a.type,name:r.name,intention:intentionValue(r),together:r.together, timing:actionTiming(a,r),
          repeat:a.type==='ritual'?r.interval:r.repeat||7,level:r.level||'full',planned:r.planned||'',paused:!!r.paused};
      }
    };
    const pick = ({name,duration,intention}) => ({name,duration,intention});
    let removedMoment=null;
    const actions = {
      removeMoment(id) {
        const index=state.log.findIndex(x=>x.id===id);if(index<0)return false;
        const row=structuredClone(state.log[index]), next=state.log[index+1]?.id;
        if(!commit(()=>state.log.splice(index,1),'Moment removed'))return false;
        removedMoment={row,index,next};
        return true;
      },
      canRestoreMoment() {
        return !!removedMoment&&!state.log.some(x=>x.id===removedMoment.row.id);
      },
      restoreMoment() {
        if(!actions.canRestoreMoment())return false;
        const {row,index,next}=removedMoment, later=next?state.log.findIndex(x=>x.id===next):-1;
        if(!commit(()=>state.log.splice(later>=0?later:Math.min(index,state.log.length),0,row),'Moment restored'))return false;
        removedMoment=null;
        return true;
      },
      ritual(values,id) {
        const name=values.name.trim(),linked=values.linked.trim(),interval=Number(values.interval);
        if(!name||name.length>150||linked.length>150||!Number.isInteger(interval)||interval<1||interval>365||
          !ritualGroups.some(g=>g[0]===values.audience))return false;
        const row=id?state.rituals.find(x=>x.id===id):null;
        if(id&&!row)return false;
        const fields={name,linked,interval,flexible:values.timing==='flexible',audience:values.audience,paused:values.paused==='on'};
        return commit(()=>{if(row)Object.assign(row,fields);else state.rituals.push({id:uid(),...fields});},id?'Ritual updated':'Ritual added');
      },
      snoozeRitual(id,days) {
        const row=state.rituals.find(x=>x.id===id);
        return !!row&&[0,1,3,7].includes(days)&&commit(()=>row.snooze=days?nextDate(days):null,days?'Ritual snoozed':'Snooze cleared');
      },
      removeRitual(id) {
        if(!state.rituals.some(x=>x.id===id))return false;
        return commit(()=>state.rituals=state.rituals.filter(x=>x.id!==id),'Ritual removed');
      },
      idea(values,id) {
        const link=values.link.trim(),note=values.note.trim();
        if(!link||link.length>1000||note.length>1000)return false;
        const row=id?state.ideas.find(x=>x.id===id):null;
        if(id&&!row)return false;
        return commit(()=>{if(row)Object.assign(row,{link,note});else state.ideas.unshift({id:uid(),link,note,stage:'inbox'});},'Idea saved');
      },
      removeIdea(id) {
        if(!state.ideas.some(x=>x.id===id))return false;
        return commit(()=>{
          state.ideas=state.ideas.filter(x=>x.id!==id);
          for(const plan of state.plans)if(plan.ideaId===id)plan.ideaId=null;
        },'Idea removed');
      },
      exportPlan(id) {
        const row=state.plans.find(x=>x.id===id);if(!row)return false;
        try {download('balance-plan.ics',icsContent(row),'text/calendar;charset=utf-8');return true;} catch {return false;}
      },
      planIdea(values,ideaId) {return actions.plan(values,null,ideaId);},
      past(values) {
        if(!values.name.trim()||!validDay(values.day)||!validDuration(values.duration))return false;
        return log(values.name,'Other',values.day,values.duration,undefined,values.intention,values.together)===true;
      },
      record(values,id) {
        const row=state.log.find(x=>x.id===id);
        if(!row||!values.name.trim()||!validDay(values.day)||!validDuration(values.duration))return false;
        // Keep the category and source link, and leave untouched legacy rating fields as-is.
        return commit(()=>{
          row.name=values.name.trim();row.day=values.day;
          if(values.duration)row.duration=Number(values.duration);else delete row.duration;
          const rating=parseIntention(values.intention);
          const together=values.together==='yes'?true:values.together==='no'?false:undefined;
          if(rating!==intentionValue(row)){
            const fields=intentionFields(rating,values.together);
            row.intention=fields.intention;row.audience=fields.audience;
          }
          if(together!==row.together){
            if(together===undefined)delete row.together;else row.together=together;
          }
        },'Activity updated');
      },
      flex(values) {
        if(!inputs.flex(values.day)||!validTime(values.flex))return false;
        return saveFlexEnd(values.day,values.flex);
      },
      restoreClockOut(day) {return !!inputs.flex(day)?.flex && removeFlexEnd(day);},
      exceptions(values) {return saveExceptions(values);},
      moment(values) {
        return !!values.name.trim() && validDuration(values.duration) &&
          saveQuickMoment({...values,cat:'Other'}) === true;
      },
      remember(id) {
        const r=state.rituals.find(x=>x.id===id);
        return !!r&&!r.paused&&(!r.snooze||r.snooze<=date())&&rememberRitual(r)===true;
      },
      complete(type,id) {
        const row = careRecords().find(x => x.type === type && x.id === id);
        if (!row || row.done || !row.canDo || !row.ready) return false;
        const before = state.log.length;
        intentionAction({intent:type,id});
        return state.log.length > before;
      },
      sleep(values) {
        const times=['partnerBed','join','onset','wake','rise'];
        if(!validDay(values.day)||!times.some(k=>values[k])||times.some(k=>values[k]&&!validTime(values[k])))return false;
        // Same local snapshot format and rollback path as the installed sleep form.
        const row={day:values.day,...Object.fromEntries(times.map(k=>[k,values[k]||'']))};
        return commit(()=>{state.sleep=state.sleep.filter(x=>x.day!==row.day);state.sleep.unshift(row)},'Sleep entry saved');
      },
      day(values) {
        const existing=inputs.day(values.day);
        const marked=values.work==='on', exception=values.exception==='on';
        const start=marked?(values.start||''):'',end=marked?(values.end||''):'';
        if(!validDate(values.day)||Boolean(start)!==Boolean(end)||
          marked&&!existing.work&&state.workDays.length>=10000||
          exception&&!existing.exception&&state.exceptionDays.length>=10000)return false;
        const old=shiftFor(values.day);
        if(marked && old?.flexEnd && (!start || !shiftValid({start,end,flexEnd:old.flexEnd})))return false;
        const shift = start?{start,end,...(old?.flexEnd?{flexEnd:old.flexEnd}:{}),
          ...(correctedShiftEnd({start,end})?{customHours:true}:{})}:null;
        if(shift&&!shiftValid(shift))return false;
        // Work and exception flags are independent. Save them together or leave both unchanged.
        return commit(()=>{
          const flag=(days,on)=>[...new Set([...days.filter(d=>d!==values.day),...(on?[values.day]:[])])].sort();
          state.workDays=flag(state.workDays,marked);state.exceptionDays=flag(state.exceptionDays,exception);
          if(shift)state.workShifts[values.day]=shift;else delete state.workShifts[values.day];
        },'Day settings saved');
      },
      action(values,id) {
        const before=JSON.stringify(state.responsibilities);
        const row=id?careRecords().find(x=>x.key===id):null;
        if(id&&!row||!values.name.trim())return false;
        const original=id?inputs.action(id):null;
        // The underlying action command covers the distinct routine, ritual and household rules.
        saveUnifiedAction({dataset:{id}}, {...values,together:typeof original?.together==='boolean'?(original.together?'yes':'no'):'',intention:values.intention??''});
        if(!id)return JSON.stringify(state.responsibilities)!==before;
        const after=inputs.action(id);
        if(!after || after.name!==values.name.trim() || after.intention!==parseIntention(values.intention))return false;
        if(row.type!=='routine'&&after.timing!==values.timing)return false;
        if(values.timing==='repeat'&&row.type!=='routine'&&after.repeat!==Number(values.repeat))return false;
        if(row.type==='routine'&&after.level!==values.level)return false;
        if(row.type==='ritual'&&after.paused!==(values.paused==='on'))return false;
        if(row.type==='home'&&actionRecord(row)?.stage!==5&&after.planned!==(values.planned||''))return false;
        return true;
      },
      plan(values,id,ideaId=null) {
        if (editingPlan || planningIdea || !values.name.trim() || !validDate(values.day) ||
            values.time && !validTime(values.time) || !validDuration(values.duration)) return false;
        const before=state.plans.length;
        const found=id&&state.plans.find(x=>x.id===id);
        if(id&&!found||ideaId&&!inputs.planIdea(ideaId))return false;
        // Pass the original idea association back so an edit never unlinks it.
        editingPlan=id||null;
        planningIdea=found?.ideaId||ideaId||null;
        try {
          savePlan(null,values);
          if(!id)return state.plans.length===before+1;
          const after=inputs.plan(id);
          return after?.name===values.name.trim()&&after.day===values.day&&after.time===(values.time||'')&&
            String(after.duration)===String(values.duration||'')&&after.confirmed===(values.confirmed==='on');
        } finally {editingPlan=null;planningIdea=null;}
      }
    };
    // Keep the existing local save, sync and conflict pathways. Writes do not go around
    // a known conflict or a different tab, and the optic never reads private demo data.
    const guarded=Object.fromEntries(Object.entries(actions).map(([key,write])=>[key,(...args)=>
      !cloudOtherTab&&cloudStatus!=='conflict'&&!localLoadError&&write(...args)]));
    const classic=choose('classic'), settings=choose('classic','settings'), sync=choose('classic','sync');
    // Keep the development fixture exit canonical; installed opt-in is a device preference.
    const view = mount(surface, {read, readHistory, inputs, actions:guarded,
      exit:demo?location.pathname:classic, toolsLinks:Object.fromEntries(Object.keys(toolsTabs).map(k=>[k,choose('tools',k)])), settings, sync, syncInfo, preview:demo,
      theme:setAppearance, emblem:new URL('../../branding/balance-emblem-v03-transparent.svg',entry).href});
    try{await view.ready;}catch(error){surface.remove();throw error;}
    if(localLoadError||cloudOtherTab){surface.remove();return;}
    shell.inert=true;
    shell.hidden=true;
    surface.style.removeProperty('display');
    if(!demo){
      try {
        localStorage.setItem(prefKey,'new');
      }catch{}
    }
    const update=()=>{if(!document.hidden)view.refresh();};
    setInterval(update,60_000);
    for(const event of ['online','offline','storage','focus'])window.addEventListener(event,update);
    document.addEventListener('visibilitychange',update);
    const syncAnchor=$('#syncStatus');
    let lastSnapshot=seenLocal;
    if(syncAnchor)new MutationObserver(()=>{
      view.updateStatus();
      if(lastSnapshot!==seenLocal){lastSnapshot=seenLocal;view.refresh(true);}
    }).observe(syncAnchor,{attributes:true,childList:true,subtree:true});
    window.addEventListener('beforeunload',event=>{
      if(!view.hasEditor())return;
      event.preventDefault();event.returnValue='';
    });

  }).catch(error => console.error('Development design could not start:',error));
})();
