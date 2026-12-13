'use strict';const $=s=>document.querySelector(s),key='balance-local-v01';const fresh=()=>({profile:null,log:[],rituals:[],ideas:[],plans:[],sleep:[],mode:'auto',sunset:'16:45',sunrise:'06:35',foundationMode:'full',routines:[],responsibilities:[],intentions:{home:[],connection:[]},exceptionDays:[],workDays:[],workShifts:{},partnerNotes:[],gaming:{allowance:2,nights:[],bedtime:'00:30',lead:30,wake:''},filter:{budget:'any',duration:'any',energy:'any',setting:'any'},buffer:30,sound:false,awards:[],reflections:[],worldPrefs:{scene:'garden',avatarA:'gold',avatarB:'jade',companion:true,motion:true}});let state,localLoadError=false;try{const raw=localStorage.getItem(key);state=raw===null?fresh():JSON.parse(raw);if(!state||typeof state!=='object'||Array.isArray(state)){localLoadError=true;state=fresh()}}catch{localLoadError=true;state=fresh()}let tab='Today',previous=null,timer;state={...fresh(),...state};const tabs=[['Today','#E5BD7D','sun'],['Care','#A9C68E','heart'],['Adventures','#81B8D7','compass'],['Insights','#CB9DCB','chart']];
function isRecord(v){return !!v&&typeof v==='object'&&!Array.isArray(v)}
function textValue(v,max=1000,empty=true){return typeof v==='string'&&v.length<=max&&(empty||!!v.trim())}
function optionalText(v,max=1000){return v===undefined||v===null||textValue(v,max)}
function validRecordId(x){return isRecord(x)&&textValue(x.id,200,false)}
function uniqueRecords(list,check){return Array.isArray(list)&&list.length<=30000&&list.every(x=>validRecordId(x)&&check(x))&&new Set(list.map(x=>x.id)).size===list.length}
function validIntentionalFields(r){return (r.intention===undefined||r.intention===null||Number.isInteger(r.intention)&&r.intention>=0&&r.intention<=10)&&(r.together===undefined||typeof r.together==='boolean')}
// New owner-authenticated wellbeing is optional for compatibility with existing snapshots.
  const wellbeingContextGroups={sleep:['sleepMinutes','bedtime'],schedule:['workMarked','exception'],activity:['outdoor','morning','reading','art','gaming','connection','loggedMoments'],intention:['intention','ratedMoments']};
  const wellbeingTimingKeys=['outdoorMinutes','outdoorTimedEntries','outdoorUntimedEntries'];
  const wellbeingContextKeys=[...Object.values(wellbeingContextGroups).flat(),...wellbeingTimingKeys];
  function validWellbeingContextValue(key,v){
    if(v===null)return true;
    if(['workMarked','exception','outdoor','morning','reading','art','gaming','connection'].includes(key))return typeof v==='boolean';
    if(key==='intention')return typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=10;
    if(key==='sleepMinutes')return Number.isInteger(v)&&v>0&&v<1440;
    if(key==='bedtime')return Number.isInteger(v)&&v>=0&&v<1440;
    if(key==='outdoorMinutes')return Number.isInteger(v)&&v>0&&v<=1440000000;
    if(key==='outdoorTimedEntries'||key==='outdoorUntimedEntries')return Number.isInteger(v)&&v>=0&&v<=1000000;
    return Number.isInteger(v)&&v>0&&v<=1000000;
  }
  function validWellbeingOutdoorTiming(row){
    if(!wellbeingTimingKeys.some(key=>Object.hasOwn(row,key)))return true;
    if(!wellbeingTimingKeys.every(key=>Object.hasOwn(row,key)))return false;
    const minutes=row.outdoorMinutes,timed=row.outdoorTimedEntries,untimed=row.outdoorUntimedEntries;
    if(row.outdoor===null)return minutes===null&&timed===null&&untimed===null&&row.loggedMoments===null;
    if(!Number.isInteger(timed)||!Number.isInteger(untimed)||!Number.isInteger(row.loggedMoments)||timed+untimed>row.loggedMoments)return false;
    if(row.outdoor===false)return minutes===null&&timed===0&&untimed===0;
    return row.outdoor===true&&timed+untimed>0&&(timed>0?Number.isInteger(minutes)&&minutes>=timed&&minutes<=timed*1440:minutes===null);
  }
  function validWellbeingContext(row,allowOutdoorTiming=true){
    if(!row||typeof row!=='object'||Array.isArray(row)||!validDate(row.day))return false;
    const fields=Object.keys(row).filter(k=>k!=='day');
    return fields.length>0&&fields.every(k=>wellbeingContextKeys.includes(k)&&(allowOutdoorTiming||!wellbeingTimingKeys.includes(k))&&validWellbeingContextValue(k,row[k]))&&validWellbeingOutdoorTiming(row);
  }
  function validWellbeingContexts(rows,max=3660,allowOutdoorTiming=true){
    return Array.isArray(rows)&&rows.length<=max&&rows.every(row=>validWellbeingContext(row,allowOutdoorTiming))&&new Set(rows.map(r=>r.day)).size===rows.length;
  }

function validWellbeing(v){
  if(!isRecord(v)||v.version!==4||Object.keys(v).some(k=>!['version','records','topics','appointments','contexts'].includes(k)))return false;
  if(JSON.stringify(v).length>900000)return false;
  const stamp=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(s)&&validDate(s.slice(0,10))&&validTime(s.slice(11));
  const rating=n=>n===null||Number.isInteger(n)&&n>=0&&n<=10;
  const roles=['therapist','psychiatrist'];
  return uniqueRecords(v.records,r=>stamp(r.when)&&(r.note===undefined||textValue(r.note,1000))&&['mood','energy','anxiety'].every(k=>rating(r[k]))&&['mood','energy','anxiety'].some(k=>r[k]!==null))&&
    uniqueRecords(v.topics,t=>textValue(t.text,1000,false)&&validDate(t.created)&&Array.isArray(t.recipients)&&t.recipients.length>0&&new Set(t.recipients).size===t.recipients.length&&t.recipients.every(k=>roles.includes(k))&&isRecord(t.discussed)&&roles.every(k=>typeof t.discussed[k]==='boolean'&&(t.recipients.includes(k)||!t.discussed[k])))&&
    uniqueRecords(v.appointments,t=>roles.includes(t.clinician)&&validDate(t.day)&&textValue(t.takeaways,2000)&&textValue(t.recommendations,2000))&&
    validWellbeingContexts(v.contexts);
}
function validSnapshot(v){if(!isRecord(v)||Object.hasOwn(v,'wellbeing')&&!validWellbeing(v.wellbeing))return false;const x={...fresh(),...v};if(x.profile!==null&&(!isRecord(x.profile)||!textValue(x.profile.name,150)||!textValue(x.profile.brand,150)||!optionalText(x.profile.partner,150)))return false;
if(!uniqueRecords(x.log,a=>validIntentionalFields(a)&&textValue(a.name,150,false)&&textValue(a.cat,150,false)&&validDate(a.day)&&optionalText(a.source,300)&&validDuration(a.duration)&&(a.audience===undefined||ritualGroups.some(g=>g[0]===a.audience))))return false;
if(!uniqueRecords(x.rituals,r=>validIntentionalFields(r)&&textValue(r.name,150,false)&&optionalText(r.linked,150)&&(r.audience===undefined||ritualGroups.some(g=>g[0]===r.audience))&&Number.isInteger(r.interval)&&r.interval>=1&&r.interval<=365&&(!r.snooze||validDate(r.snooze))&&(r.paused===undefined||typeof r.paused==='boolean')&&(r.flexible===undefined||typeof r.flexible==='boolean')))return false;
if(!uniqueRecords(x.ideas,r=>textValue(r.link,1000,false)&&optionalText(r.note,1000)&&(!r.stage||['inbox','ready','completed'].includes(r.stage))))return false;
if(!uniqueRecords(x.plans,r=>textValue(r.name,150,false)&&validDate(r.day)&&(!r.time||validTime(r.time))&&validDuration(r.duration)&&optionalText(r.ideaId,200)&&(!r.created||validDate(r.created))&&(r.confirmed===undefined||typeof r.confirmed==='boolean')))return false;
if(!Array.isArray(x.sleep)||x.sleep.length>30000||!x.sleep.every(r=>isRecord(r)&&validDate(r.day)&&(r.sharedBed===undefined||typeof r.sharedBed==='boolean')&&['partnerBed','join','onset','wake','rise'].every(k=>!r[k]||validTime(r[k])))||new Set(x.sleep.map(r=>r.day)).size!==x.sleep.length)return false;
if(!Array.isArray(x.workDays)||x.workDays.length>10000||!x.workDays.every(validDate)||new Set(x.workDays).size!==x.workDays.length)return false;
if(!isRecord(x.workShifts)||Object.keys(x.workShifts).length>10000||!Object.entries(x.workShifts).every(([day,shift])=>validDate(day)&&x.workDays.includes(day)&&shiftValid(shift)))return false;
if(!Array.isArray(x.exceptionDays)||x.exceptionDays.length>10000||!x.exceptionDays.every(validDate)||new Set(x.exceptionDays).size!==x.exceptionDays.length)return false;
if(!uniqueRecords(x.partnerNotes,n=>partnerTiles.some(t=>t[0]===n.category)&&textValue(n.title,100,false)&&optionalText(n.note,250)&&(!n.when||validDate(n.when))))return false;
if(!isRecord(x.intentions)||!Array.isArray(x.intentions.home)||!x.intentions.home.every(v=>textValue(v,200,false))||!Array.isArray(x.intentions.connection)||!x.intentions.connection.every(i=>Number.isInteger(i)&&actions[i]&&['Connection','Thoughtfulness'].includes(actions[i][1]))||!gamingValid(x.gaming))return false;
if(!uniqueRecords(x.routines,r=>validIntentionalFields(r)&&textValue(r.name,100,false)&&['full','reduced','recovery'].includes(r.level)))return false;
if(!uniqueRecords(x.responsibilities,r=>validIntentionalFields(r)&&textValue(r.name,120,false)&&Number.isInteger(r.stage)&&r.stage>=0&&r.stage<=5&&Number.isInteger(r.repeat)&&r.repeat>=0&&r.repeat<=365&&optionalText(r.category,150)&&(r.genericAction===undefined||typeof r.genericAction==='boolean')&&(r.flexible===undefined||typeof r.flexible==='boolean')&&(r.audience===undefined||['me','us','her','unassigned'].includes(r.audience))&&(!r.next||validDate(r.next))&&(!r.planned||validDate(r.planned))))return false;
if(!uniqueRecords(x.awards,r=>validDate(r.day))||!Array.isArray(x.reflections)||x.reflections.some(v=>!textValue(v,100,false)))return false;
if(!isRecord(x.worldPrefs)||!islandScenes.some(s=>s[0]===x.worldPrefs.scene)||!Object.hasOwn(avatarColors,x.worldPrefs.avatarA)||!Object.hasOwn(avatarColors,x.worldPrefs.avatarB)||typeof x.worldPrefs.companion!=='boolean'||typeof x.worldPrefs.motion!=='boolean')return false;
if(!['auto','morning','afternoon','rain','night'].includes(x.mode)||!validTime(x.sunrise)||!validTime(x.sunset)||!['full','reduced','recovery'].includes(x.foundationMode)||!isRecord(x.filter)||!Number.isFinite(x.buffer)||x.buffer<0||x.buffer>180||typeof x.sound!=='boolean')return false;
return true}
function cleanSnapshot(v){if(!validSnapshot(v))throw Error('Snapshot format is invalid; no local data was replaced.');return {...fresh(),...v}}
