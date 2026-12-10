/* Synthetic, reset-on-reload clinician sample. No app state or network. */
'use strict';
const BalanceDemoAppointments = (() => {
  const MIN = '2026-11-01', END = '2026-12-09';
  const clinicians = ['therapist', 'psychiatrist'];
  const labels = {therapist: 'Therapist', psychiatrist: 'Psychiatrist'};
  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[ch]);
  const displayDay = day => new Intl.DateTimeFormat('en-US', {month:'short', day:'numeric', year:'numeric', timeZone:'UTC'}).format(new Date(day+'T12:00:00Z'));
  const demoOn = () => typeof BalanceSampleReport !== 'undefined' && BalanceSampleReport.enabled();
  const validDay = day => {
    if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day) || day < MIN || day > END) return false;
    const d = new Date(day+'T12:00:00Z');
    return Number.isFinite(+d) && d.toISOString().slice(0,10) === day;
  };
  const clean = (value,max) => typeof value === 'string' && value.trim().length <= max ? value.trim() : '';
  function createModel() {
    let seq = 1;
    const topics = [
      {id:'t1',day:'2026-12-04',section:'topics',audiences:['therapist','psychiatrist'],discussed:{therapist:true,psychiatrist:false},text:'Sample shared topic: making a routine easier to restart.'},
      {id:'t2',day:'2026-12-07',section:'topics',audiences:['therapist'],discussed:{therapist:false},text:'Sample therapist topic: making plans less overwhelming.'},
      {id:'t3',day:'2026-12-08',section:'topics',audiences:['psychiatrist'],discussed:{psychiatrist:false},text:'Sample psychiatrist topic: reviewing the sleep pattern.'}
    ];
    const visits = [{id:'sample-visit-0', clinician:'therapist', day:'2026-12-03', takeaways:'Sample: start the week with a shorter list.', recommendations:'Sample: bring one example next time.', followUps:[]}];
    const copyTopic = topic => ({...topic, audiences:[...topic.audiences], discussed:{...topic.discussed}});
    const history = clinician => visits.filter(v=>v.clinician === clinician).sort((a,b)=>b.day.localeCompare(a.day)).map(v=>({...v,followUps:[...v.followUps]}));
    function addTopic(text, day, audiences) {
      const title = clean(text, 160), assigned = clinicians.filter(c=>Array.isArray(audiences)&&audiences.includes(c));
      if (!title || !validDay(day) || !assigned.length) return null;
      const topic = {id:'sample-topic-'+seq++, day, section:'topics', text:title, audiences:assigned, discussed:Object.fromEntries(assigned.map(c=>[c,false]))};
      topics.push(topic);
      return copyTopic(topic);
    }
    function setDiscussed(id, clinician, discussed) {
      const topic = topics.find(t=>t.id===id && t.audiences.includes(clinician));
      if (!topic || typeof discussed !== 'boolean') return false;
      topic.discussed[clinician] = discussed;
      return true;
    }
    function addVisit(clinician, day, entries={}) {
      if (!clinicians.includes(clinician) || !validDay(day)) return null;
      const raw = typeof entries.followUps === 'string' ? entries.followUps.split(/\r?\n/).map(x=>x.trim()).filter(Boolean) : [];
      if(raw.length > 5 || raw.some(x=>x.length > 160)) return null;
      const followUps = raw.map(text=>addTopic(text,day,[clinician]).text);
      const visit = {id:'sample-visit-'+seq++, clinician, day, takeaways:clean(entries.takeaways,600), recommendations:clean(entries.recommendations,600), followUps};
      visits.push(visit);
      return {...visit,followUps:[...followUps]};
    }
    return {
      reportItems:()=>topics.map(copyTopic),
      history,
      lastVisit:clinician=>history(clinician)[0]?.day ?? null,
      addTopic, setDiscussed, addVisit
    };
  }
  const model = createModel();
  let clinician = 'therapist', focusTarget = null;
  function topicRows(closed) {
    const list = model.reportItems().filter(t=>t.audiences.includes(clinician) && Boolean(t.discussed[clinician])===closed)
      .sort((a,b)=>b.day.localeCompare(a.day));
    if (!list.length) return '<p class="ap-empty">'+(closed?'No discussed topics.':'No open topics for this clinician.')+'</p>';
    return '<ul class="ap-list">'+ list.map(t=>'<li><label><input type="checkbox" data-ap-topic="'+t.id+'" '+(closed?'checked':'')+' aria-label="Mark '+esc(t.text)+' as discussed"><span>'+esc(t.text)+'<small>'+displayDay(t.day)+(t.audiences.length>1?' · Both clinicians':'')+'</small></span></label></li>').join('')+'</ul>';
  }
  function historyRows() {
    const items = model.history(clinician);
    if (!items.length) return '<p class="ap-empty">No sample appointments for this clinician yet.</p>';
    return '<ul class="ap-list ap-history">'+items.map(v=>'<li><strong>'+displayDay(v.day)+'</strong>'+
      (v.takeaways?'<p><b>Takeaways:</b> '+esc(v.takeaways)+'</p>':'')+
      (v.recommendations?'<p><b>Recommendations:</b> '+esc(v.recommendations)+'</p>':'')+
      (v.followUps.length?'<p><b>Follow-up:</b> '+v.followUps.map(esc).join('; ')+'</p>':'')+'</li>').join('')+'</ul>';
  }
  function agenda() {
    return '<div class="ap-switch" role="group" aria-label="Clinician">'+clinicians.map(c=>'<button type="button" data-ap-clinician="'+c+'" aria-pressed="'+(c===clinician)+'">'+labels[c]+'</button>').join('')+'</div>'+
      '<p class="ap-disclaimer">Fictional entries only. Changes disappear when you reload. Nothing is sent.</p>'+
      '<section class="ap-section"><div class="ap-section-head"><h3>Open agenda</h3><button type="button" data-ap-view="topic">Add topic</button></div>'+topicRows(false)+
      '<details><summary>Discussed topics</summary>'+topicRows(true)+'</details></section>'+
      '<section class="ap-section"><div class="ap-section-head"><h3>Appointment history</h3><button type="button" data-ap-view="visit">Log appointment</button></div>'+historyRows()+'</section>';
  }
  function editor(kind) {
    const visit=kind==='visit';
    return '<h3 class="ap-form-title" tabindex="-1">'+(visit?'Log appointment':'Add agenda topic')+'</h3>'+
      '<form data-ap-form="'+kind+'">'+
      (visit?'<p class="ap-disclaimer">Log a sample visit for '+labels[clinician]+'. Topics stay open until marked discussed.</p>':'<label>Topic<input name="topic" maxlength="160" required placeholder="Example: bring a list of questions"></label>')+
      '<label>'+ (visit?'Appointment date':'Topic date') +'<input type="date" name="day" required min="'+MIN+'" max="'+END+'" value="'+END+'"></label>'+
      (visit?'<label>Takeaways <small>Optional</small><textarea name="takeaways" maxlength="600" rows="2"></textarea></label><label>Recommendations <small>Optional</small><textarea name="recommendations" maxlength="600" rows="2"></textarea></label><label>Follow-up topics <small>Up to 5 lines; added to this agenda</small><textarea name="followUps" maxlength="804" rows="3"></textarea></label>'
        :'<fieldset><legend>Discuss with</legend><div class="ap-audiences">'+clinicians.map(c=>'<label><input type="checkbox" name="audience" value="'+c+'" '+(c===clinician?'checked':'')+'>'+labels[c]+'</label>').join('')+'</div></fieldset>')+
      '<p class="ap-error" role="alert"></p><div class="ap-form-actions"><button type="button" data-ap-view="agenda">Cancel</button><button type="submit" class="primary">'+(visit?'Save appointment':'Save topic')+'</button></div></form>';
  }
  function open(button) {
    if (!demoOn() || document.getElementById('sampleAppointmentsDialog')) return;
    focusTarget = button;
    const dialog = document.createElement('dialog');
    dialog.id = 'sampleAppointmentsDialog';
    dialog.setAttribute('aria-labelledby','sampleAppointmentsTitle');
    dialog.innerHTML = '<header><div><small>FICTIONAL SAMPLE</small><h2 id="sampleAppointmentsTitle" tabindex="-1">Clinician agendas</h2></div><button type="button" class="ap-close" aria-label="Close clinician agendas">×</button></header><div class="ap-body"></div><p class="ap-status" role="status"></p>';
    const body = dialog.querySelector('.ap-body'), status=dialog.querySelector('.ap-status');
    function paint(kind='agenda',focus) {
      const discussedOpen = body.querySelector('details')?.open;
      body.innerHTML = kind === 'agenda' ? agenda() : editor(kind);
      if (discussedOpen && kind === 'agenda') body.querySelector('details').open = true;
      if (focus) body.querySelector(focus)?.focus({preventScroll:true});
    }
    dialog.addEventListener('click', ev=>{
      ev.stopPropagation();
      const b = ev.target.closest('button');
      if (!b) return;
      if (b.classList.contains('ap-close')) dialog.close();
      else if (clinicians.includes(b.dataset.apClinician)) {
        clinician = b.dataset.apClinician;
        status.textContent='';
        paint('agenda','[data-ap-clinician="'+clinician+'"]');
      } else if (['agenda','topic','visit'].includes(b.dataset.apView)) {
        const before = b.dataset.apView;
        status.textContent='';
        paint(before,before === 'agenda'?'[data-ap-clinician="'+clinician+'"]':'.ap-form-title');
      }
    });
    dialog.addEventListener('input',ev=>ev.stopPropagation());
    dialog.addEventListener('change',ev=>{
      ev.stopPropagation();
      const field=ev.target, id=field.dataset.apTopic;
      if (!id || !demoOn()) return;
      if (model.setDiscussed(id,clinician,field.checked)) {
        const checked=field.checked;
        paint();
        const moved=body.querySelector('[data-ap-topic="'+id+'"]');
        if(moved?.closest('details') && checked) body.querySelector('summary')?.focus({preventScroll:true});
        else moved?.focus({preventScroll:true});
        status.textContent=checked?'Marked as discussed for '+labels[clinician]+'.':'Moved back to the open agenda.';
      }
    });
    dialog.addEventListener('submit',ev=>{
      ev.stopPropagation();
      if (!ev.target.matches('[data-ap-form]')) return;
      ev.preventDefault();
      if (!demoOn()) return;
      const form=ev.target, fields=new FormData(form), visit=form.dataset.apForm==='visit';
      const result=visit?model.addVisit(clinician,fields.get('day'),Object.fromEntries(fields)):model.addTopic(fields.get('topic'),fields.get('day'),fields.getAll('audience'));
      if (!result) {
        form.querySelector('.ap-error').textContent=visit?'Use a sample date and no more than five follow-up lines of 160 characters each.':'Enter a topic, choose at least one clinician, and use a sample date.';
        return;
      }
      paint('agenda',visit?'[data-ap-view="visit"]':'[data-ap-view="topic"]');
      status.textContent=visit?'Sample appointment saved.':'Sample topic added.';
    });
    dialog.addEventListener('close',()=>{
      dialog.remove();
      if(focusTarget?.isConnected) focusTarget.focus({preventScroll:true});
      focusTarget=null;
    },{once:true});
    document.body.append(dialog);
    paint();
    dialog.showModal();
    dialog.querySelector('h2').focus({preventScroll:true});
  }
  if (typeof document !== 'undefined') document.addEventListener('click',e=>{
    const b=e.target.closest?.('[data-demo-appointments]');
    if (b) open(b);
  });
  return {
    entry:()=>demoOn()?'<section class="panel ap-entry"><div><h3>Clinician agendas</h3><small>Try sample topics and appointments</small></div><button type="button" class="primary" data-demo-appointments>Open agenda</button></section>':'',
    reportItems:()=>demoOn()?model.reportItems():[],
    lastVisit:clinician=>demoOn()?model.lastVisit(clinician):null,
    createModel
  };
})();
if (typeof module === 'object' && module.exports) module.exports = BalanceDemoAppointments;
