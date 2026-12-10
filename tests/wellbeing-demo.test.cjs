'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const wb=require('../assets/v0.13.9/wellbeing-demo.js');

test('fictional wellbeing UI and report rows are unavailable without the demo gate',()=>{
  assert.equal(wb.todayEntry(),'');
  assert.equal(wb.balanceEntry(),'');
  assert.deepEqual(wb.reportItems(),[]);
});
test('sample check-ins distinguish skipped metrics and recorded zero',()=>{
  assert.equal(wb.normalize({note:'Only a note',mood:''}),null);
  assert.deepEqual(wb.normalize({mood:'0',anxiety:'11',energy:null,note:' demo '}),{mood:0,anxiety:null,energy:null,note:'demo'});
  assert.equal(wb.normalize({mood:'10',note:'x'.repeat(450)}).note.length,400);
});
test('sample trends group days and leave gaps where there is no rating',()=>{
  assert.deepEqual(wb.aggregate([
    {day:'2026-12-08',energy:8},{day:'2026-12-07',energy:null},
    {day:'2026-12-06',energy:0},{day:'2026-12-08',energy:10},{day:'2026-12-08',energy:99}
  ],'energy'),[{day:'2026-12-06',total:0,count:1,mean:0},{day:'2026-12-08',total:18,count:2,mean:9}]);
});
test('fictional patterns pair daily averages with known context and count missing days',()=>{
  const rows=[{day:'2026-12-04',mood:6},{day:'2026-12-04',mood:2},{day:'2026-12-08',mood:8},{day:'2026-12-01',mood:10},{day:'2026-12-07',mood:null}];
  const all=wb.comparePatterns(rows,'mood');
  assert.equal(all.length,7);
  const sleep=all.find(x=>x.title==='Sleep duration');
  assert.equal(sleep.missing,2);
  assert.deepEqual(sleep.groups,[{label:'7+ hours',n:0,mean:null},{label:'Under 7 hours',n:1,mean:4}]);
  assert.equal(all.find(x=>x.title==='Daylight & activity').groups[0].mean,8);
});
