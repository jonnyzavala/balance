const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const W=require('./wellbeing.js');
const source=fs.readFileSync(path.join(__dirname,'preview.js'),'utf8');
test('all report periods and recipients render with every section',()=>{
const el={innerHTML:'',addEventListener(){}};
const doc={querySelector:()=>el,addEventListener(){}};
const results=new Function('globalThis','document',source+`
tab='Balance';report=true;const results=[];
for(const p of ['7','14','30','90','since'])for(const c of ['therapist','psychiatrist']){
period=p;clinician=c;reportSections=new Set(sectionLabels.map(x=>x[0]));render();
results.push({html:main.innerHTML,period:p,clinician:c});
}return results;`)({BalanceWellbeing:W},doc);
assert.equal(results.length,10);
for(const r of results){assert.ok(r.html.includes('report-print'));assert.ok(!r.html.includes('undefined'));assert.ok(r.html.includes('Personal observations'))}
});
