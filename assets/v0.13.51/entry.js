/* The sole four-tab interface on the existing Balance origin. */
(() => {
  'use strict';
  const local=['localhost','127.0.0.1','[::1]'].includes(location.hostname);
  const deployed=(location.origin==='https://jonnyzavala.github.io'&&location.pathname.startsWith('/balance/'))||!!window.BalanceOwnerBridge?.enabled;
  if(!local&&!deployed){const status=document.getElementById('bootStatus');if(status)status.textContent='Open Balance on its installed or trusted site.';return;}
  const entry=document.currentScript.src;
  if(localLoadError||!state.profile){
    window.addEventListener('balance-ready',()=>{if(window.BalanceOwnerBridge?.enabled){const next=document.createElement('script');next.src=entry;document.body.append(next);}else location.reload();},{once:true});
    return;
  }
  import(new URL('./view.mjs', entry)).then(async ({mount}) => {
    if(!state.profile||localLoadError)return;
    const shell = document.getElementById('balance-bootstrap');
    finishLaunch();
    const surface = document.createElement('div');
    surface.id = 'balance-studio';
    surface.style.display='none';
    shell.after(surface);
    const reader = new Intl.DateTimeFormat(undefined, {weekday:'long', month:'long', day:'numeric'});
    const read = (period = 7, weight = 'moments', withLifestyle=false) => {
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
        caption:shift.flexEnd ? 'Originally ' + formatClock(shift.originalEnd) : 'Scheduled shift',
        lunchIncluded:(shift.start==='07:00'&&shift.originalEnd==='19:30')||(shift.start==='09:00'&&shift.originalEnd==='21:30')
      };
      const windowDays = chartDays(period), records = state.log.filter(x => windowDays.includes(x.day));
      const weekDays = chartDays(7), linkedPlans=new Map();
      for(const plan of state.plans)if(plan.ideaId&&!linkedPlans.has(plan.ideaId))linkedPlans.set(plan.ideaId,plan);
      return {
        dateLabel:reader.format(now), day:currentDay, brand:state.profile.brand, name:state.profile.name.trim().split(/\s+/)[0],
        hour:now.getHours(), partner:partnerLabel(), dark:document.documentElement.dataset.theme === 'dark', appearance, sync:syncInfo(),
        scene, daylight, canFlex:shift?.phase==='during',wellbeing:(state.wellbeing?.records||[]).map(r=>({...r})),
        adventures:filteredIdeas(),adventureFilter:state.filter||{},
        openDay:Array.from({length:7},(_,i)=>addDateDays(currentDay,i+1)).find(day=>!workday(day)&&!exempt(day)&&!state.plans.some(p=>p.day===day)),
        rituals:state.rituals.map(r=>{
          const elapsed=days(last(r)), done=last(r)===currentDay;
          return {id:r.id,name:r.name,group:ritualGroup(r),done,allowed:!done&&!r.paused&&(!r.snooze||r.snooze<=currentDay),
            paused:r.paused,snooze:r.snooze,interval:r.flexible?null:r.interval,elapsed,status:ritualStatus(r)};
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
        homeBy:state.buffer>0?formatClock(String(Math.floor(Math.max(0,sunlight.end-state.buffer)/60)).padStart(2,'0')+':'+String(Math.max(0,sunlight.end-state.buffer)%60).padStart(2,'0')):null,
        homeBuffer:state.buffer,
        outdoorToday:state.log.filter(x=>x.day===currentDay&&norm(x.name)==='outdoor time').reduce((a,x)=>({count:a.count+1,minutes:a.minutes+(Number.isInteger(x.duration)&&x.duration>0?x.duration:0),timed:a.timed+(Number.isInteger(x.duration)&&x.duration>0?1:0)}),{count:0,minutes:0,timed:0}),
        pendingIntentions:state.log.filter(x=>intentionValue(x)===null).length,
        presence:{together:records.filter(x=>x.together===true).length,solo:records.filter(x=>x.together===false).length,unknown:records.filter(x=>typeof x.together!=='boolean').length},
        week:intentionStats(state.log.filter(x => weekDays.includes(x.day))),
        intention:intentionStats(records,weight), last:state.log.filter(x => x.day === currentDay).slice(0,3).map(pick),
        actions:careRecords().map(row => {const {id,type,key,name,group,done,ready,canDo,status}=row;const n=intentionValue(actionRecord(row));return {id,type,key,name,group,savedGroup:n===null?'unassigned':n<5?'me':n>5?'her':'us',done,ready,canDo,status,nextIntention:nextActionValue(row)};}),
        lifestyle:withLifestyle?lifestyleOverview(windowDays):null,
        workDays:[...state.workDays], exceptionDays:[...state.exceptionDays],
        ideas:state.ideas.map(x=>{
          const plan=linkedPlans.get(x.id);
          return {id:x.id,title:x.note||x.link,url:safeIdeaLink(x.link),stage:plan?'planned':x.stage==='completed'?'completed':'inbox',
            planId:plan?.id,planDay:plan?.day};
        }),
        plans:state.plans.map(({id,name,day,time}) => ({id,name,day,sortTime:time||'',time:time ? formatClock(time) : ''})),
        dates:windowDays.map(day => ({day,stats:intentionStats(records.filter(r => r.day === day),weight)}))
      };
    };
    const showSleep = day => {
      const row=state.sleep.find(x=>x.day===day);
      const minutes=sleepMinutes(row);
      const clock=key=>validTime(row?.[key])?timeM(row[key]):null;
      return {shared:row?.sharedBed,minutes,recorded:!!row,context:dayContext(day),onset:clock('onset'),wake:clock('wake'),partnerBed:clock('partnerBed'),join:clock('join'),summary:minutes===null?(row?'Time incomplete':'Not logged'):shiftDuration(minutes)};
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
        (!filters.pending||intentionValue(row)===null)&&
        (!filters.day||row.day===filters.day)&&
        (!query||norm(row.name+' '+row.cat).includes(query))&&
        (filters.period==='all'||days(row.day)<Number(filters.period))
      ).slice().sort((a,b)=>b.day.localeCompare(a.day));
      const pages=Math.max(1,Math.ceil(records.length/limit));
      const page=Math.min(pages,Math.max(1,filters.page));
      return {page,pages,total:records.length,pending:state.log.filter(x=>intentionValue(x)===null).length,rows:records.slice((page-1)*limit,page*limit).map(row=>({
        id:row.id,name:row.name,day:row.day,duration:row.duration,cat:row.cat,needsIntention:intentionValue(row)===null,direction:intentionLabel(intentionValue(row))
      }))};
    }
    const inputs = {
      checkin(id){if(id){const r=state.wellbeing?.records.find(x=>x.id===id);return r?{...r,day:r.when.slice(0,10),time:r.when.slice(11)}:null;}const now=new Date();return {day:date(),time:String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0'),mood:null,energy:null,anxiety:null,note:''};},
      ritual(id) {
        if(!id)return {name:'',linked:'',intention:null,interval:7,flexible:true,paused:false};
        const row=state.rituals.find(x=>x.id===id),rating=row?intentionValue(row):null;
        return row&&{name:row.name,linked:row.linked||'',intention:rating,interval:row.interval,flexible:!!row.flexible,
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
        return {day,shared:row?.sharedBed,...Object.fromEntries(['partnerBed','join','onset','wake','rise'].map(name=>[name,row?.[name]||'']))};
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
      completion(id) {
        const row=state.plans.find(x=>x.id===id);
        return row&&row.day<=date()?{name:row.name,day:date(),duration:row.duration??'',intention:null}:null;
      },
      actionRating(id) {
        const row=careRecords().find(x=>x.key===id);
        return row&&!row.done&&row.canDo?{name:row.name,day:date(),intention:nextActionValue(row)}:null;
      },
      action(id) {
        if(!id)return {name:'',intention:null,timing:'flexible',repeat:7,level:'full',planned:'',paused:false};
        const a=careRecords().find(x=>x.key===id),r=a&&actionRecord(a);
        if(!r)return null;
        return {type:a.type,name:r.name,intention:intentionValue(r),together:r.together, timing:actionTiming(a,r),
          repeat:a.type==='ritual'?r.interval:r.repeat||7,level:r.level||'full',planned:r.planned||'',paused:!!r.paused};
      }
    };
    const pick = ({id,name,duration,intention}) => ({id,name,duration,intention});
    let removedMoment=null;
    const readPreferences=()=>({
      brand:state.profile.brand,name:state.profile.name,partner:state.profile.partner||'',mode:state.mode,
      sunrise:state.sunrise,sunset:state.sunset,buffer:state.buffer,sound:state.sound===true,volume:audioPrefs.volume,haptic:audioPrefs.haptic,intro:audioPrefs.intro,
      launch:launchEnabled,reduceMotion:reduceMotion(),touchSupported:typeof navigator.vibrate==='function',ambience:!!ambience,
      weather:{city:weatherCity?.name||'',zone:weatherCity?.zone||'',source:daylightContext().source,busy:weatherBusy,message:weatherMessage||'',query:weatherQuery||'',results:weatherResults.map(x=>({name:x.name,zone:x.zone}))},
      paired:!!(cloudMeta||cloudSession)
    });
    const liveGroups=['sleep','schedule','activity','intention'];
    function lifestyleRows(days,groups=liveGroups){
      return days.map(day=>{
          const dayLogs=state.log.filter(x=>x.day===day),night=state.sleep.find(x=>x.day===addDateDays(day,-1));
          const match=name=>dayLogs.length?dayLogs.some(r=>norm(r.name)===name):null;
          const row={day};
          if(groups.includes('sleep')){row.sleepMinutes=sleepMinutes(night);row.bedtime=validTime(night?.onset)?timeM(night.onset):null;}
          if(groups.includes('schedule')){row.workMarked=workday(day);row.exception=exempt(day);}
          if(groups.includes('activity')){
            row.outdoor=match('outdoor time');row.morning=match('morning routine');row.reading=match('reading');row.art=match('art');row.gaming=match('intentional gaming');
            row.connection=dayLogs.length?dayLogs.some(r=>r.cat==='Connection'):null;row.loggedMoments=dayLogs.length||null;
            const outdoor=dayLogs.filter(r=>norm(r.name)==='outdoor time'),timed=outdoor.filter(r=>Number.isInteger(r.duration)&&r.duration>0);
            row.outdoorMinutes=timed.length?timed.reduce((sum,r)=>sum+r.duration,0):null;
            row.outdoorTimedEntries=dayLogs.length?timed.length:null;
            row.outdoorUntimedEntries=dayLogs.length?outdoor.length-timed.length:null;
          }
          if(groups.includes('intention')){const stats=intentionStats(dayLogs);row.intention=stats.mean;row.ratedMoments=stats.rated||null;}
          return row;
        });
    }
    function lifestyleSummary(period,groups){
      if(![7,14,30,90].includes(period)||!Array.isArray(groups)||!groups.length||groups.some(k=>!liveGroups.includes(k)))throw Error('Choose a date range and at least one category.');
      return {format:'balance-lifestyle-summary-v2',groups:[...new Set(groups)],rows:lifestyleRows(chartDays(period),groups)};
    }
    function lifestyleRange(from,through){
      if((from!==''&&!validDay(from))||!validDay(through)||from>through)throw Error('Choose valid dates.');
      const dates=new Set([...state.log.map(r=>r.day),...state.sleep.map(r=>addDateDays(r.day,1)),...state.workDays,...state.exceptionDays,...(state.wellbeing?.records||[]).map(r=>r.when.slice(0,10))]);
      return lifestyleRows([...dates].filter(day=>validDay(day)&&day>=from&&day<=through).sort());
    }
    function lifestyleOverview(days){
      const rows=(state.wellbeing?.records||[]).filter(r=>days.includes(r.when.slice(0,10))),contexts=lifestyleRows(days);
      const nonException=contexts.filter(r=>!r.exception),regular=nonException.filter(r=>!r.workMarked);
      const selected=source=>{const set=new Set(source.map(r=>r.day));return rows.filter(r=>set.has(r.when.slice(0,10)));};
      const L=BalanceReportLayout;
      return {ratedDays:new Set(rows.map(r=>r.when.slice(0,10))).size,items:Object.entries(L.factorLabels).filter(([key])=>key!=='exception').map(([key,label])=>{
        const source=key==='workMarked'?nonException:regular,rated=selected(source);
        return {key,label,results:['mood','energy','anxiety'].map(metric=>L.compareRows(rated,metric,key,source)).filter(L.supportedComparison).map(r=>{const {pairs,...summary}=L.supportedGroups(r);return {...summary,finding:L.finding(summary)};})};
      }).filter(item=>item.results.length)};
    }
    window.BalanceOwnerBridge?.setContextReader(lifestyleSummary);
    window.BalanceOwnerBridge?.setLiveContextReader(lifestyleRange);
    const activityCategory=name=>windowActivityCategory(name);
    const actions = {
      removeCheckin(id){const current=state.wellbeing;if(!current||!current.records.some(r=>r.id===id))return false;const before=state;state={...state,wellbeing:{...current,records:current.records.filter(r=>r.id!==id)}};if(!save()){state=before;return false;}previous=null;render();notify('Check-in removed.');return true;},
      checkin(values,id){
        if(!validDay(values.day)||!validTime(values.time)||localLoadError||cloudOtherTab||cloudConflict||String(values.note||'').length>1000)return false;
        const when=values.day+'T'+values.time;if(new Date(when).getTime()>Date.now())return false;
        const record={id:id||uid(),when};for(const k of ['mood','energy','anxiety']){const n=values[k];if(n!==''&&!/^(?:[0-9]|10)$/.test(n))return false;record[k]=n===''?null:Number(n);}
        if(['mood','energy','anxiety'].every(k=>record[k]===null))return false;
        if(values.note?.trim())record.note=values.note.trim();
        const current=state.wellbeing??{version:4,records:[],topics:[],appointments:[],contexts:[]};if(id&&!current.records.some(r=>r.id===id))return false;
        const next={...current,records:[record,...current.records.filter(r=>r.id!==record.id)]};
        if(!validWellbeing(next)||new TextEncoder().encode(JSON.stringify({...state,wellbeing:next})).length>1900000)return false;
        const before=state;state={...state,wellbeing:next};if(!save()){state=before;return false;}previous=null;render();notify('Check-in saved on this device.');chime('save');return true;
      },
      saveDaylight(values) {
        const buffer=Number(values.buffer);
        if(!validTime(values.sunrise)||!validTime(values.sunset)||timeM(values.sunrise)>=timeM(values.sunset)||
          !Number.isInteger(buffer)||buffer<0||buffer>180||!['auto','morning','afternoon','rain','night'].includes(values.mode))return false;
        return commit(()=>{state.mode=values.mode;state.sunrise=values.sunrise;state.sunset=values.sunset;state.buffer=buffer;},'Daylight preferences saved');
      },
      saveIdentity(values) {
        const brand=String(values.brand||'').trim(),name=String(values.name||'').trim(),partner=String(values.partner||'').trim();
        if(!brand||!name||[brand,name,partner].some(x=>x.length>150))return false;
        return commit(()=>{state.profile={...state.profile,brand,name,partner};},'Names saved');
      },
      toggleSound() {
        const saved=commit(()=>state.sound=!state.sound,'Interaction sound preference saved','toggle');
        if(saved&&!state.sound)stopCues();return saved;
      },
      saveSound(values) {
        if(!saveAudioValues(values))return false;
        render();notify('Sound preferences saved.');return true;
      },
      saveLaunch(value) {
        if(!['on','off'].includes(value))return false;
        try{localStorage.setItem(LAUNCH_PREF,value);launchEnabled=value==='on';render();notify('Opening preference saved');return true;}catch{return false;}
      },
      resetLocal() {
        if(cloudMeta||cloudSession||!confirm('Erase this browser’s local data? Export first if you want a copy.'))return false;
        const before=state;state=fresh();
        if(!save()){state=before;return false;}
        previous=null;formDrafts.clear();tab='Today';return true;
      },
      async exportContext(values,forceDownload=false) {
        const period=Number(values.period),groups=['sleep','schedule','activity','intention'].filter(k=>values[k]==='on');
        if(![7,14,30,90].includes(period)||!groups.length)return 'Choose a date range and at least one category.';
        const {rows}=lifestyleSummary(period,groups);
        const content=JSON.stringify({format:'balance-lifestyle-summary-v2',groups,rows}),filename='balance-lifestyle-summary.json';
        try{
          const file=new File([content],filename,{type:'application/json'});
          if(!forceDownload&&navigator.canShare?.({files:[file]})){await navigator.share({files:[file]});return 'Share sheet closed. Import the saved summary in your private check-ins.';}
          download(filename,content,'application/json');return 'Summary download requested. Import it in private check-ins, then remove the unencrypted file.';
        }catch(error){
          if(error.name==='AbortError')return 'Share canceled.';
          try{download(filename,content,'application/json');return 'Share unavailable. Summary download requested.';}catch{return 'Could not export summary.';}
        }
      },
      adventureFilter(key,value) {
        const allowed={budget:['any','0','15','25'],duration:['any','30','60','120'],energy:['any','low'],setting:['any','inside','outside']};
        if(!allowed[key]?.includes(value))return false;
        return commit(()=>{state.filter={...state.filter,[key]:value};},'Adventure preferences updated');
      },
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
        const name=values.name.trim(),linked=values.linked.trim(),interval=Number(values.interval),rating=parseIntention(values.intention);
        if(!name||name.length>150||linked.length>150||!Number.isInteger(interval)||interval<1||interval>365||
          rating===null)return false;
        const row=id?state.rituals.find(x=>x.id===id):null;
        if(id&&!row)return false;
        const fields={name,linked,interval,flexible:values.timing==='flexible',...intentionFields(rating),paused:values.paused==='on'};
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
      setNextIntention(key,value) {
        const row=careRecords().find(x=>x.key===key);
        if(!row||row.done||!row.canDo||row.type!=='ritual'&&!row.ready)return false;
        const record=actionRecord(row);
        if(row.type==='ritual'&&record.snooze&&record.snooze>date()||parseIntention(value)===null)return false;
        nextActionIntention.set(key,parseIntention(value));return true;
      },
      removeAction(id) {
        const row=careRecords().find(x=>x.key===id);
        if(!row||!['routine','home'].includes(row.type))return false;
        const field=row.type==='routine'?'routines':'responsibilities';
        if(!commit(()=>{state[field]=state[field].filter(x=>x.id!==row.id);},'Action removed'))return false;
        nextActionIntention.delete(id);return true;
      },
      actionRating(values,id) {
        const row=careRecords().find(x=>x.key===id),rating=parseIntention(values.intention);
        if(!row||rating===null||!validDay(values.day))return false;
        if(values.day!==date()){
          const r=actionRecord(row),day=values.day;if(!r)return false;
          const matches=x=>row.type==='ritual'?ritualMatches(r,x):x.source===id||row.type==='routine'&&!x.source&&x.cat==='Foundation'&&norm(x.name)===norm(r.name);
          if(state.log.some(x=>x.day===day&&matches(x)))return false;
          const lastDay=state.log.filter(matches).map(x=>x.day).sort().at(-1);
          const name=row.type==='ritual'?ritualLogName(r):r.name,cat=row.type==='routine'?'Foundation':row.type==='home'?r.category||(r.genericAction?'Other':'Household'):(activityCategory(name));
          return commit(()=>{state.log.unshift({id:uid(),name,cat,day,source:id,...intentionFields(rating,r.together,row.group)});if(row.type==='home'&&(!lastDay||lastDay<day)&&(!r.planned||r.planned<=day)){r.stage=5;r.planned=null;r.next=r.repeat?addDateDays(day,r.repeat):null;}},'Action logged for '+day,'complete');
        }
        const had=nextActionIntention.has(id),before=nextActionIntention.get(id);
        if(!actions.setNextIntention(id,rating))return false;
        const saved=row.type==='ritual'?actions.remember(row.id):actions.complete(row.type,row.id);
        if(!saved){if(had)nextActionIntention.set(id,before);else nextActionIntention.delete(id);}
        return saved;
      },
      completion(values,id) {
        const row=state.plans.find(x=>x.id===id);
        if(!row||row.day>date()||!validDay(values.day)||!validDuration(values.duration)||parseIntention(values.intention)===null)return false;
        const count=state.log.length;
        completePlan({dataset:{id}},values);
        return state.log.length===count+1&&!state.plans.some(x=>x.id===id);
      },
      removePlan(id) {
        const row=state.plans.find(x=>x.id===id);if(!row)return false;
        return commit(()=>{
          const idea=state.ideas.find(x=>x.id===row.ideaId);if(idea)idea.stage='ready';
          state.plans=state.plans.filter(x=>x.id!==id);
        },'Plan removed');
      },
      exportPlan(id) {
        const row=state.plans.find(x=>x.id===id);if(!row)return false;
        try {download('balance-plan.ics',icsContent(row),'text/calendar;charset=utf-8');return true;} catch {return false;}
      },
      planIdea(values,ideaId) {return actions.plan(values,null,ideaId);},
      record(values,id) {
        const row=state.log.find(x=>x.id===id);
        if(!row||!values.name.trim()||!validDay(values.day)||!validDuration(values.duration)||parseIntention(values.intention)===null)return false;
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
        return !!values.name.trim() && validDay(values.day) && validDuration(values.duration) && parseIntention(values.intention)!==null &&
          saveQuickMoment({...values,cat:'Other'}) === true;
      },
      remember(id) {
        const r=state.rituals.find(x=>x.id===id);
        const row=r&&careRecords().find(x=>x.key==='ritual:'+id);
        if(!r||r.paused||r.snooze&&r.snooze>date()||nextActionValue(row)===null)return false;
        const saved=rememberRitual(r)===true;
        if(saved)nextActionIntention.delete(row.key);
        return saved;
      },
      complete(type,id) {
        const row = careRecords().find(x => x.type === type && x.id === id);
        if (!row || row.done || !row.canDo || !row.ready || nextActionValue(row)===null) return false;
        const before = state.log.length;
        intentionAction({intent:type,id});
        return state.log.length > before;
      },
      sleep(values) {
        if(!validDay(values.day)||!validTime(values.onset)||!validTime(values.wake))return false;
        const previous=state.sleep.find(row=>row.day===values.day);
        if(!['','yes','no'].includes(values.shared))return false;
        const row={...previous,day:values.day,onset:values.onset,wake:values.wake};
        if(values.shared==='')delete row.sharedBed;
        else row.sharedBed=values.shared==='yes';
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
        if(id&&!row||!values.name.trim()||parseIntention(values.intention)===null)return false;
        const original=id?inputs.action(id):null;
        // The underlying action command covers the distinct routine, ritual and household rules.
        saveUnifiedAction({dataset:{id}}, {...values,together:values.together??(typeof original?.together==='boolean'?(original.together?'yes':'no'):''),intention:values.intention??''});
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
    const view = mount(surface, {read, readHistory, inputs, actions:guarded, syncInfo,
      nativeCheckin:!!window.BalanceOwnerBridge?.ordinaryEnabled&&!(local&&new URLSearchParams(location.search).get('owner')==='1'),
      openSync:openCloud,openPrivate:window.BalanceOwnerBridge?.ordinaryEnabled?(new URLSearchParams(location.search).get('owner')==='1'&&local?window.BalanceOwnerBridge.open:window.BalanceOwnerBridge.openOrdinary):undefined,
      releaseInfo:()=>({version:APP_RELEASE,pending:releasePending}),
      openHeaderDialog:kind=>{
        const dialog=document.getElementById(kind==='version'?'changes':'brandDialog');
        if(!dialog||dialog.open)return;
        const trigger=surface.shadowRoot?.activeElement;
        dialog.addEventListener('close',()=>trigger?.focus({preventScroll:true}),{once:true});
        dialog.showModal();
      },
      feedback:(kind,field)=>kind==='slider'?interactionRangeSound(field):chime(kind),
      readPreferences,
      preferenceUtilities:{
        searchCity:async query=>{await searchWeatherCity(query);},
        chooseCity:index=>useWeatherCity(index),
        clearCity:()=>clearWeatherCity(),
        refreshWeather:()=>refreshWeather(true),
        previewSound:kind=>{if(Object.hasOwn(soundScores,kind))chime(kind,true);},
        stopSound:()=>{stopCues();stopAmbience();},
        toggleRain:()=>toggleAmbience(),
        exportLocal:()=>{try{download('balance-local-backup.json',JSON.stringify(state,null,2),'application/json');return true;}catch{return false;}},
        restoreLocal:async file=>{
          if(cloudMeta||cloudSession||cloudOtherTab||cloudStatus==='conflict')return {changed:false,reload:false,message:'Disconnect sync and resolve conflicts before restoring.'};
          const before=seenLocal;
          await importBackup(file);
          return {reload:!state.profile,changed:seenLocal!==before,message:seenLocal!==before?'Backup restored on this device.': 'No local data changed. Review the backup and retry if needed.'};
        },
        previewLaunch:()=>{
          if(reduceMotion())return 'Opening preview is disabled by reduced-motion preferences.';
          const overlay=$('#launchIntro');if(!overlay||launchActive)return '';
          const z=overlay.style.zIndex;overlay.style.zIndex='2147483001';beginLaunch(true);
          if(!launchActive){overlay.style.zIndex=z;return 'Opening preview unavailable.';}
          surface.inert=true;
          if(audioPrefs.intro)chime('intro',true);
          const observer=new MutationObserver(()=>{
            if(launchActive)return;
            observer.disconnect();surface.inert=false;overlay.style.zIndex=z;
            surface.shadowRoot?.querySelector('[data-preferences="space-settings"]')?.focus({preventScroll:true});
          });
          observer.observe(overlay,{attributes:true,attributeFilter:['class']});return '';
        }
      },
      theme:setAppearance, emblem:new URL('../../branding/balance-emblem-v03-transparent.svg',entry).href});
    try{await view.ready;}catch(error){surface.remove();throw error;}
    if(localLoadError){surface.remove();return;}
    for(const node of shell.querySelectorAll('dialog, #toast'))document.body.append(node);
    shell.inert=true;
    shell.hidden=true;
    surface.style.removeProperty('display');
    document.getElementById('bootStatus').hidden=true;
    window.BalanceOwnerBridge?.openRequested();
    beginLaunch();
    const update=()=>{if(!document.hidden&&!launchActive)view.refresh();};
    document.addEventListener('close',()=>queueMicrotask(()=>{
      if(!document.hidden&&!launchActive)view.refresh(true);
    }),true);
    setInterval(update,60_000);
    for(const event of ['online','offline','storage','focus'])window.addEventListener(event,update);
    document.addEventListener('visibilitychange',update);
    const syncAnchor=$('#syncStatus');
    let lastSnapshot=seenLocal;
    if(syncAnchor)new MutationObserver(()=>{
      view.updateStatus();
      if(lastSnapshot!==seenLocal){lastSnapshot=seenLocal;if(!launchActive)view.refresh(true);}
    }).observe(syncAnchor,{attributes:true,childList:true,subtree:true});
    const versionAnchor=$('#version');
    if(versionAnchor)new MutationObserver(()=>view.updateStatus()).observe(versionAnchor,{attributes:true,childList:true,subtree:true});
    window.addEventListener('beforeunload',event=>{
      if(!view.hasEditor())return;
      event.preventDefault();event.returnValue='';
    });

  }).catch(error => {
    console.error('Balance could not start',error);
    const status=document.getElementById('bootStatus');if(status){status.hidden=false;status.replaceChildren();
      const button=document.createElement('button');button.textContent='Reload Balance';button.onclick=()=>location.reload();
      status.append('Balance could not open. Your saved data has not been reset. ',button);}
  });
})();
