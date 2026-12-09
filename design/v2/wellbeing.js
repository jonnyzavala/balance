'use strict';
// Pure functions only. No storage, network, or production integration.
const metrics=['mood','anxiety','energy'];
const clinicians=['therapist','psychiatrist'];
const validDay=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
const rating=v=>Number.isInteger(v)&&v>=0&&v<=10;
const validCheckin=r=>!!r&&typeof r.id==='string'&&r.id.length>0&&validDay(r.day)&&typeof r.at==='string'&&Number.isFinite(Date.parse(r.at))&&metrics.every(k=>r[k]==null||rating(r[k]))&&metrics.some(k=>rating(r[k]))&&(r.note==null||typeof r.note==='string'&&r.note.length<=4000);
function dailySeries(records,start,end,excluded=[]){
 if(!validDay(start)||!validDay(end)||start>end)throw Error('Invalid report period');
 const omit=new Set(excluded),groups=new Map(),seen=new Set();
 for(const r of records){if(!validCheckin(r))throw Error('Invalid check-in');if(seen.has(r.id))throw Error('Duplicate check-in ID');seen.add(r.id);if(r.day<start||r.day>end||omit.has(r.id))continue;const group=groups.get(r.day)||[];group.push(r);groups.set(r.day,group)}
 const days=[];for(let t=Date.parse(start);t<=Date.parse(end);t+=86400000){if(days.length>=3660)throw Error('Period too long');const day=new Date(t).toISOString().slice(0,10),rows=groups.get(day)||[];const values={};for(const k of metrics){const a=rows.map(r=>r[k]).filter(rating);values[k]={mean:a.length?a.reduce((s,v)=>s+v,0)/a.length:null,count:a.length}}days.push({day,count:rows.length,values})}return days;
}
function summarize(days){return Object.fromEntries(metrics.map(k=>{const a=days.map(d=>d.values[k].mean).filter(v=>v!==null);return [k,{mean:a.length?a.reduce((s,v)=>s+v,0)/a.length:null,days:a.length,readings:days.reduce((s,d)=>s+d.values[k].count,0)}]}))}
function sinceAppointment(appointments,clinician,end){if(!clinicians.includes(clinician)||!validDay(end))throw Error('Invalid appointment query');const dates=appointments.filter(a=>a.clinician===clinician&&validDay(a.day)&&a.day<=end).map(a=>a.day).sort();return dates.at(-1)||null}
function agenda(topics,clinician){if(!clinicians.includes(clinician))throw Error('Invalid clinician');return topics.filter(t=>Array.isArray(t.audience)&&t.audience.includes(clinician)&&!t.discussed?.[clinician])}
const wellbeingAPI={validCheckin,dailySeries,summarize,sinceAppointment,agenda};
if(typeof module!=='undefined'&&module.exports)module.exports=wellbeingAPI;
else globalThis.BalanceWellbeing=Object.freeze(wellbeingAPI);
