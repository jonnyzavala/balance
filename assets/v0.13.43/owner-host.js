/* The dedicated Balance origin owns its private records. No keys enter URLs or storage. */
(() => {
  'use strict';
  const origin='https://balance-one-key.wintry-orbit-6576.chatgpt.site';
  const local=['localhost','127.0.0.1','[::1]'].includes(location.hostname);
  const enabled=location.origin===origin||(local&&new URLSearchParams(location.search).get('owner')==='1');
  const ordinaryEnabled=enabled||local||(location.origin==='https://jonnyzavala.github.io'&&location.pathname.startsWith('/balance/'));
  if(!ordinaryEnabled)return;
  const source=new URL(document.currentScript.src);
  let dialog=null,frame=null,pendingKey='',pendingTimer=null,returnFocus=null,contextReader=null;
  const clearKey=()=>{pendingKey='';clearTimeout(pendingTimer);};
  function rememberForUnlock(value){
    if(!/^balance1-[0-9a-f]{64}$/.test(value))return;
    clearKey();pendingKey=value;pendingTimer=setTimeout(clearKey,60000);
  }
  async function vaultRpc(action,payload={}){
    if(localLoadError||cloudOtherTab)throw Error('Resolve this device’s recovery or other-tab state before private sync.');
    const work=async()=>{
      cloudStorageCheck();
      let token=await getToken();
      try{return await cloudRequest('/rest/v1/rpc/balance_vault_rpc',{action,payload},token);}
      catch(error){if(error.status!==401)throw error;token=await getToken(false,true);return cloudRequest('/rest/v1/rpc/balance_vault_rpc',{action,payload},token);}
    };
    return navigator.locks?.request?navigator.locks.request('balance-owner-sync',work):work();
  }
  function close(){
    clearKey();
    if(dialog?.open)dialog.close();
  }
  let ordinaryActive=false,reportRange=null;
  const emptyWellbeing=()=>({version:4,records:[],topics:[],appointments:[],contexts:[]});
  function ordinaryRead(){if(!ordinaryActive||localLoadError||cloudOtherTab)throw Error('Open Balance on this device after resolving storage recovery.');cloudStorageCheck();return JSON.stringify(state.wellbeing??emptyWellbeing());}
  function ordinarySave(expected,text){
    if(!ordinaryActive||localLoadError||cloudOtherTab||cloudConflict)throw Error('Resolve the current sync conflict before saving.');
    cloudStorageCheck();const next=JSON.parse(text);
    if(!validWellbeing(next)||canonical(JSON.parse(expected))!==canonical(state.wellbeing??emptyWellbeing()))throw Error('Records changed or are invalid. Reopen wellbeing.');
    const before=state;state={...state,wellbeing:next};try{if(!validSnapshot(state)||new TextEncoder().encode(JSON.stringify(state)).length>1900000||!save())throw Error('Could not save wellbeing records.');}catch(error){state=before;throw error;}
    previous=null;return {status:cloudMeta?'pending':'local',pending:!!cloudMeta,locked:false};
  }
  function ordinaryStatus(){return {status:cloudConflict?'conflict':!cloudMeta?'local':cloudDisplayStatus()==='synced'?'synced':cloudDisplayStatus()==='offline'?'offline':'pending',pending:!!cloudMeta&&cloudDisplayStatus()!=='synced',locked:false};}
  function setOrdinaryTitle(section){if(!ordinaryActive||!dialog?.open)return;const title=({report:'Appointment report',clinical:'Discussion topics & appointments',lifestyle:'Lifestyle comparisons'})[section];if(title){dialog.querySelector('.private-shell-bar strong').textContent=title;dialog.setAttribute('aria-label',title);if(frame)frame.title=title;}}
  function open(section='check-in',ordinary=false,range=null){
    if(!ordinary&&!enabled)return;
    if(!(ordinary?['check-in','trends','report','clinical','lifestyle']:['check-in','trends','report']).includes(section))section='check-in';
    if(!state.profile||localLoadError){openCloud();return;}
    ordinaryActive=ordinary;
    reportRange=null;
    if(ordinary&&section==='report'&&range&&['7','14','30','90','all','custom'].includes(range.range)){
      const day=date(),valid=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value;
      if(valid(range.from)&&valid(range.through)&&range.from<=range.through&&range.through<=day)reportRange={range:range.range,from:range.from,through:range.through};
    }
    if(!dialog){
      dialog=document.createElement('dialog');dialog.id='balance-private-dialog';
      dialog.setAttribute('aria-label','Private check-ins and appointment reports');
      dialog.innerHTML='<div class="private-shell-bar"><strong>Balance</strong><button type="button" aria-label="Close private check-ins">Close</button></div>';
      const style=document.createElement('style');
      style.textContent='#balance-private-dialog{box-sizing:border-box;position:fixed;inset:0;margin:auto;padding:0;border:1px solid #9cbbb7;border-radius:18px;width:min(100vw,960px);max-width:100vw;height:100dvh;max-height:100dvh;background:#fbfaf7;overflow:hidden}#balance-private-dialog::backdrop{background:#172c30aa}.private-shell-bar{display:flex;align-items:center;justify-content:space-between;padding:calc(6px + env(safe-area-inset-top)) 14px 6px;background:#f3f4ed;color:#24413d;border-bottom:1px solid #cad7ce}.private-shell-bar button{font:inherit;font-size:16px;min-height:44px;min-width:64px;border:1px solid #8cab9d;border-radius:12px;background:#fff;color:#24413d}#balance-private-dialog iframe{display:block;width:100%;height:calc(100% - 58px - env(safe-area-inset-top));border:0;background:#fbfaf7}@media(min-width:700px){#balance-private-dialog{height:94dvh;max-height:960px}.private-shell-bar{padding-top:6px}#balance-private-dialog iframe{height:calc(100% - 58px)}}';
      style.textContent+=':root[data-theme=dark] #balance-private-dialog,:root[data-theme=dark] #balance-private-dialog iframe{background:#242628;color:#eee}:root[data-theme=dark] .private-shell-bar{background:#292f30;color:#e6efed;border-color:#4a5b58}:root[data-theme=dark] .private-shell-bar button{background:#343c3b;color:#e6efed;border-color:#75928a}';
      document.head.append(style);document.body.append(dialog);
      dialog.querySelector('button').onclick=close;
      dialog.addEventListener('close',()=>{clearKey();const wasOrdinary=ordinaryActive;ordinaryActive=false;reportRange=null;frame?.remove();frame=null;returnFocus?.focus?.({preventScroll:true});if(wasOrdinary&&cloudMeta&&!cloudConflict)queueSync();});
    }
    const title=ordinary?({report:'Appointment report',clinical:'Discussion topics & appointments',lifestyle:'Lifestyle comparisons'}[section]||'Wellbeing'):'Balance';
    dialog.querySelector('.private-shell-bar strong').textContent=title;
    dialog.setAttribute('aria-label',ordinary?title:'Private check-ins and appointment reports');
    returnFocus=document.getElementById('balance-studio')?.shadowRoot?.activeElement||document.activeElement;
    if(frame)frame.remove();
    frame=document.createElement('iframe');frame.title=ordinary?title:'Your private check-ins';frame.setAttribute('allow','web-share');
    const url=new URL('./owner/index.html',source);if(ordinary)url.searchParams.set('mode','ordinary');url.hash=section;frame.src=url.href;
    dialog.append(frame);if(!dialog.open)dialog.showModal();dialog.querySelector('button').focus({preventScroll:true});
  }
  const bridge={enabled,ordinaryEnabled,origin,ordinaryOpen:()=>ordinaryActive&&!!dialog?.open,ordinaryRead,ordinarySave,ordinaryStatus,setOrdinaryTitle,openOrdinary:(section,range)=>open(section,true,range),takeReportRange:()=>{const value=ordinaryActive?reportRange:null;reportRange=null;return value;},getWorkspace:()=>cloudMeta?.workspace||null,
    connected:()=>!!(cloudMeta&&cloudSession&&!localLoadError&&!cloudOtherTab),
    rpc:vaultRpc,rememberForUnlock,takeKey:()=>{const value=pendingKey;clearKey();return value||null;},
    open,close,openSync:()=>{close();openCloud();},
    setContextReader:reader=>{contextReader=reader;},
    getLifestyle:(period,groups)=>{if(!contextReader)throw Error('Balance is still opening.');return contextReader(period,groups);},
    openRequested:()=>{
      const section=new URLSearchParams(location.search).get('private');
      if(section&&['check-in','trends','report'].includes(section))open(section,!(local&&new URLSearchParams(location.search).get('owner')==='1'));
      else if(pendingKey)open('check-in');
    }};
  Object.defineProperty(window,'BalanceOwnerBridge',{value:Object.freeze(bridge),configurable:false});
  window.addEventListener('pagehide',clearKey);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)clearKey();});
})();
