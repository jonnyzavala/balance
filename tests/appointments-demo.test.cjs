'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const appointments = require('../assets/v0.13.9/appointments-demo.js');

test('appointment sample entry and data remain gated outside demo', () => {
  assert.equal(appointments.entry(),'');
  assert.deepEqual(appointments.reportItems(),[]);
  assert.equal(appointments.lastVisit('therapist'),null);
});

test('each clinician has an independent discussion flag for shared topics', () => {
  const m = appointments.createModel();
  const shared = m.addTopic('Fictional topic', '2026-12-06', ['therapist','psychiatrist']);
  assert.ok(m.setDiscussed(shared.id,'therapist',true));
  assert.deepEqual(m.reportItems().find(t=>t.id===shared.id).discussed,{therapist:true,psychiatrist:false});
  assert.equal(m.setDiscussed('t2','psychiatrist',true),false);
});

test('appointment history and follow-ups stay scoped while open topics carry forward', () => {
  const m = appointments.createModel(), reset = appointments.createModel();
  assert.equal(m.lastVisit('therapist'),'2026-12-03');
  assert.equal(m.lastVisit('psychiatrist'),null);
  const logged = m.addVisit('psychiatrist','2026-12-09',{takeaways:'Sample takeaway', recommendations:'Sample recommendation',followUps:'Bring fictional list\nReview fictional example'});
  assert.equal(logged.takeaways,'Sample takeaway');
  assert.deepEqual(logged.followUps,['Bring fictional list','Review fictional example']);
  assert.equal(m.lastVisit('therapist'),'2026-12-03');
  assert.equal(m.lastVisit('psychiatrist'),'2026-12-09');
  assert.equal(m.reportItems().find(t=>t.id==='t3').discussed.psychiatrist,false);
  assert.ok(m.reportItems().slice(-2).every(t=>t.audiences.join()==='psychiatrist'&&!t.discussed.psychiatrist));
  assert.equal(reset.lastVisit('psychiatrist'),null);
});

test('bad dates and follow-up limits are rejected without partial writes', () => {
  const m = appointments.createModel();
  assert.equal(m.addTopic('Topic','2026-11-31',['therapist']),null);
  assert.equal(m.addTopic('Topic','2026-12-04',[]),null);
  assert.equal(m.addVisit('therapist','2026-12-10'),null);
  assert.equal(m.addVisit('therapist','2026-12-04',{followUps:'Short line\n'+'a'.repeat(161)}),null);
  assert.equal(m.reportItems().length,3);
});
