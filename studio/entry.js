/* Development-only entry. The installed app still starts on its original route. */
(() => {
  'use strict';
  if (!['localhost','127.0.0.1','[::1]'].includes(location.hostname) ||
      new URLSearchParams(location.search).get('design') !== 'studio') return;
  const entry = document.currentScript.src;
  import(new URL('./view.mjs', entry)).then(({mount}) => {
    // Never connect a paired browser or bypass recovery under the development route.
    if (!state.profile || localLoadError || cloudMeta || cloudSession) return;
    const shell = document.querySelector('body > main');
    finishLaunch();
    const surface = document.createElement('div');
    surface.id = 'balance-studio';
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
        mode:'shift', label:'Workday', duration:'Shift hours not set', p:0, caption:'Set hours in the current scheduler'
      } : {
        mode:'shift', label:shift.phase === 'before' ? 'Until shift starts' : shift.phase === 'after' ? 'Shift complete' :
          shift.flexEnd ? 'Until flexing home' : 'Until clock-out',
        duration:shift.phase === 'after' ? 'Home awaits' : shiftDuration(shift.phase === 'before' ? shift.untilStart : shift.remaining),
        p:shift.elapsed / shift.duration, start:formatClock(shift.start), end:formatClock(shift.end),
        caption:shift.flexEnd ? 'Originally ' + formatClock(shift.originalEnd) : 'Scheduled shift'
      };
      const windowDays = chartDays(period), records = state.log.filter(x => windowDays.includes(x.day));
      const weekDays = chartDays(7);
      return {
        dateLabel:reader.format(now), day:currentDay, name:state.profile.name.trim().split(/\s+/)[0],
        hour:now.getHours(), partner:partnerLabel(), dark:document.documentElement.dataset.theme === 'dark',
        scene, dayType:exempt() ? 'Exception day' : shift ? 'Workday' : 'Regular day',
        week:intentionStats(state.log.filter(x => weekDays.includes(x.day))),
        intention:intentionStats(records), last:state.log.filter(x => x.day === currentDay).slice(0,3).map(pick),
        actions:careRecords().map(({id,type,name,group,done,ready,canDo,status}) => ({id,type,name,group,done,ready,canDo,status})),
        workDays:[...state.workDays], exceptionDays:[...state.exceptionDays],
        plans:state.plans.map(({id,name,day,time}) => ({id,name,day,sortTime:time||'',time:time ? formatClock(time) : ''})),
        dates:windowDays.map(day => ({day,stats:intentionStats(records.filter(r => r.day === day))}))
      };
    };
    const pick = ({name,duration,intention}) => ({name,duration,intention});
    const actions = {
      moment(values) {
        return !!values.name.trim() && validDuration(values.duration) &&
          saveQuickMoment({...values,cat:'Other'}) === true;
      },
      complete(type,id) {
        const row = careRecords().find(x => x.type === type && x.id === id);
        if (!row || row.done || !row.canDo || !row.ready) return false;
        const before = state.log.length;
        intentionAction({intent:type,id});
        return state.log.length > before;
      },
      plan(values) {
        if (editingPlan || planningIdea || !values.name.trim() || !validDate(values.day) ||
            values.time && !validTime(values.time) || !validDuration(values.duration)) return false;
        const before = state.plans.length;
        savePlan(null, values);
        return state.plans.length === before + 1;
      }
    };
    const path = new URL(location.href);
    path.searchParams.delete('design');
    path.searchParams.delete('report');
    const view = mount(surface, {read, actions, exit:path.pathname + path.search, emblem:new URL('../branding/balance-emblem-v03-transparent.svg',entry).href});
    shell.inert = true;
    shell.hidden = true;
    const update = () => { if (!document.hidden) view.refresh(); };
    setInterval(update, 60_000);
    window.addEventListener('focus', update);
    document.addEventListener('visibilitychange', update);
  }).catch(error => console.error('Development design could not start:',error));
})();
