/* The dedicated Balance origin owns its private records. No keys enter URLs or storage. */
(() => {
  'use strict';
  const origin='https://balance-one-key.wintry-orbit-6576.chatgpt.site';
  const local=['localhost','127.0.0.1','[::1]'].includes(location.hostname);
  const enabled=location.origin===origin||(local&&new URLSearchParams(location.search).get('owner')==='1');
  const ordinaryEnabled=enabled||local||(location.origin==='https://jonnyzavala.github.io'&&location.pathname.startsWith('/balance/'));
  if(!ordinaryEnabled)return;
  const source=new URL(document.currentScript.src);
  let dialog=null,frame=null,pendingKey='',pendingTimer=null,returnFocus=null,contextReader=null,liveContextReader=null;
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
  let nativePreview=null;
  function clearNativePreview(){
    const preview=nativePreview;nativePreview=null;
    if(preview){for(const url of preview.urls)URL.revokeObjectURL(url);preview.pane.remove();}
    if(dialog)delete dialog.dataset.nativePreview;
    if(frame)frame.hidden=false;
  }
  function presentOrdinaryReport(node,{pdf,makeImages,edit,editLabel='Edit selection'}={}){
    if(!ordinaryActive||!dialog?.open||!frame||node?.ownerDocument!==frame.contentDocument||node.id!=='report'||typeof edit!=='function')return false;
    clearNativeSetup();clearNativePreview();
    const pane=document.createElement('section');pane.id='balance-report-preview';pane.tabIndex=-1;pane.setAttribute('aria-label','Personal report preview');pane.setAttribute('role','region');
    pane.innerHTML='<div class="native-report-scroll"><article class="native-report-content"></article></div><footer class="native-report-footer"><div class="native-report-actions"><button type="button" data-edit-report>Edit selection</button><button type="button" data-print-report>Print</button><button type="button" data-share-report aria-expanded="false" aria-controls="balance-native-formats">Share report</button></div><div id="balance-native-formats" hidden role="group" aria-label="Choose report format"><button type="button" data-pdf>PDF</button><button type="button" data-png disabled>PNG</button><div data-downloads></div></div><p role="status" data-export-status></p></footer>';
    const content=pane.querySelector('.native-report-content');
    for(const child of node.childNodes)content.append(document.importNode(child,true));
    const state={pane,urls:[],images:null};nativePreview=state;
    const q=selector=>pane.querySelector(selector),status=value=>{if(nativePreview===state)q('[data-export-status]').textContent=value;};
    const share=async files=>{
      if(nativePreview!==state||!files?.length)return;
      try{if(navigator.canShare?.({files})){await navigator.share({files});return;}}catch(error){if(error.name==='AbortError'||nativePreview!==state)return;}
      if(nativePreview!==state)return;
      const downloads=q('[data-downloads]');downloads.replaceChildren();
      for(const url of state.urls.splice(0))URL.revokeObjectURL(url);
      for(const file of files){const a=document.createElement('a');a.href=URL.createObjectURL(file);state.urls.push(a.href);a.download=file.name;a.textContent='Download '+file.name;downloads.append(a);}
      status('Choose a file to download.');
    };
    q('[data-edit-report]').textContent=editLabel;
    q('[data-edit-report]').onclick=()=>{if(nativePreview!==state)return;clearNativePreview();edit();};
    q('[data-print-report]').hidden=!pdf;
    q('[data-print-report]').onclick=()=>{if(nativePreview===state)window.print();};
    const shareButton=q('[data-share-report]'),formats=q('#balance-native-formats');
    shareButton.hidden=!pdf;
    shareButton.onclick=async()=>{
      if(nativePreview!==state||!pdf)return;
      formats.hidden=false;shareButton.setAttribute('aria-expanded','true');q('[data-pdf]').focus();
      if(state.images||state.preparing)return;
      state.preparing=true;status('Preparing image…');
      try{const files=await makeImages();if(nativePreview!==state)return;state.images=files;q('[data-png]').disabled=!files?.length;status(files?.length>1?files.length+' numbered PNG pages':'');}
      catch{status('Image unavailable. PDF is ready.');}
      finally{state.preparing=false;}
    };
    q('[data-pdf]').onclick=()=>share(pdf?[pdf]:[]);
    q('[data-png]').onclick=()=>share(state.images);
    frame.hidden=true;dialog.dataset.nativePreview='true';dialog.append(pane);pane.focus({preventScroll:true});return true;
  }
  // The focused report engine remains the sole source of selection state.
  // Mirror only its report setup controls, not the rest of the owner document.
  let nativeSetup=null;
  function clearNativeSetup(){
    const setup=nativeSetup;nativeSetup=null;
    setup?.pane.remove();
    if(dialog)delete dialog.dataset.nativeSetup;
    if(frame&&!nativePreview)frame.hidden=false;
  }
  function presentOrdinarySetup(node,statusNode,focusPreview=false){
    if(!ordinaryActive||!dialog?.open||!frame||node?.ownerDocument!==frame.contentDocument||node.id!=='reportSetup'||node.hidden)return false;
    if(nativeSetup?.node===node){nativeSetup.refresh(focusPreview?'id:preview':null);return true;}
    clearNativeSetup();clearNativePreview();
    const pane=document.createElement('section');pane.id='balance-report-preparation';pane.tabIndex=-1;pane.setAttribute('role','region');pane.setAttribute('aria-label','Prepare appointment report');
    pane.innerHTML='<div class="native-setup-scroll"></div><footer class="native-setup-footer"><p role="status" data-setup-status></p></footer>';
    const state={node,pane,controls:new WeakMap(),refresh:null};nativeSetup=state;
    const scroller=pane.querySelector('.native-setup-scroll'),footer=pane.querySelector('.native-setup-footer');
    const controlSelector='input,select,button,summary';
    const key=el=>el.id?'id:'+el.id:el.tagName==='SUMMARY'?'summary:'+el.parentElement.id:el.hasAttribute('data-report-range')?'range:'+el.dataset.reportRange:el.hasAttribute('data-report-row')?'row:'+el.dataset.reportRow:el.hasAttribute('data-report-topic')?'topic:'+el.dataset.reportTopic:'factor:'+el.value;
    const status=()=>{pane.querySelector('[data-setup-status]').textContent=statusNode?.textContent||'';};
    const refresh=(focused=null)=>{
      if(nativeSetup!==state)return;
      const oldScroll=scroller.scrollTop,copy=document.importNode(node,true);
      const originals=[...node.querySelectorAll(controlSelector)],copies=[...copy.querySelectorAll(controlSelector)];
      if(originals.length!==copies.length){clearNativeSetup();return;}
      for(let i=0;i<originals.length;i++){
        const a=originals[i],b=copies[i];state.controls.set(b,a);b.dataset.nativeKey=key(a);
        if(a.matches('input,select'))b.value=a.value;
        if(a.matches('input[type=checkbox]'))b.checked=a.checked;
        if('disabled' in a)b.disabled=a.disabled;
      }
      const preview=copy.querySelector('#preview');
      if(!preview){clearNativeSetup();return;}
      scroller.replaceChildren(copy);footer.querySelector('#preview')?.remove();footer.append(preview);
      status();scroller.scrollTop=oldScroll;
      if(focused){const target=[...pane.querySelectorAll(controlSelector)].find(el=>el.dataset.nativeKey===focused);if(target&&!target.disabled&&target.getClientRects().length)target.focus({preventScroll:true});}
    };
    state.refresh=refresh;
    const dispatch=(original,type)=>original.dispatchEvent(new original.ownerDocument.defaultView.Event(type,{bubbles:true}));
    pane.addEventListener('input',event=>{
      const original=state.controls.get(event.target);if(nativeSetup!==state||!original||original.disabled)return;
      if(event.target.matches('input[type=range]')){
        original.value=event.target.value;dispatch(original,'input');
        const output=pane.querySelector('#reportPeriodValue');if(output)output.textContent=node.querySelector('#reportPeriodValue').textContent;
      }
    });
    pane.addEventListener('change',event=>{
      const original=state.controls.get(event.target);if(nativeSetup!==state||!original||original.disabled)return;
      if(original.matches('input[type=checkbox]'))original.checked=event.target.checked;else original.value=event.target.value;
      dispatch(original,'change');refresh(key(original));
    });
    pane.addEventListener('click',event=>{
      const control=event.target.closest('button,summary'),original=state.controls.get(control);
      if(nativeSetup!==state||!original||original.disabled)return;
      event.preventDefault();
      if(original.tagName==='SUMMARY')original.parentElement.open=!original.parentElement.open;else original.click();
      const focused=original.id==='reportSince'&&!node.querySelector('#reportFrom').value?'id:reportFrom':key(original);
      refresh(focused);
    });
    dialog.append(pane);frame.hidden=true;dialog.dataset.nativeSetup='true';refresh(focusPreview?'id:preview':null);
    if(nativeSetup===state&&!focusPreview)pane.focus({preventScroll:true});
    return nativeSetup===state;
  }
  function refreshOrdinarySetup(){nativeSetup?.refresh();}
  function setOrdinaryTitle(section){if(!ordinaryActive||!dialog?.open)return;if(section!=='report')clearNativeSetup();dialog.dataset.section=section;const title=({report:'Personal report',clinical:'Discussion topics & appointments',lifestyle:'Lifestyle comparisons'})[section];if(title){dialog.querySelector('.private-shell-bar strong').textContent=title;dialog.setAttribute('aria-label',title);if(frame)frame.title=title;}}
  function open(section='check-in',ordinary=false,range=null){
    if(!ordinary&&!enabled)return;
    if(!(ordinary?['check-in','trends','report','clinical','lifestyle']:['check-in','trends','report']).includes(section))section='check-in';
    if(!state.profile||localLoadError){openCloud();return;}
    clearNativeSetup();clearNativePreview();ordinaryActive=ordinary;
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
      style.textContent+="#balance-private-dialog iframe[hidden],#balance-report-preview [hidden]{display:none!important}#balance-private-dialog[data-native-preview=true][open]{display:flex;flex-direction:column}#balance-private-dialog .private-shell-bar{flex:none}#balance-report-preview{--report-ink:#25312f;--report-paper:#fbfaf7;--report-line:#ced8d3;--report-accent:#386c68;box-sizing:border-box;display:flex;flex-direction:column;flex:1;min-height:0;margin:0;padding:0;border:0;box-shadow:none;background:var(--report-paper);color:var(--report-ink);font:400 16px/1.45 system-ui,sans-serif;overflow:hidden}#balance-report-preview .native-report-scroll{flex:1;min-height:0;overflow:auto;padding:12px 14px;overscroll-behavior:contain}#balance-report-preview .native-report-content{width:min(100%,680px);margin:0 auto;overflow-wrap:anywhere}#balance-report-preview h1{font:700 1.45rem/1.2 system-ui;margin:0 0 8px;color:inherit}#balance-report-preview h2{font:680 1.05rem/1.25 system-ui;margin:16px 0 6px;color:inherit}#balance-report-preview h3{font:650 .92rem/1.25 system-ui;margin:0 0 5px;color:inherit}#balance-report-preview p{margin:6px 0;font-size:.88rem}#balance-report-preview ul{padding-left:20px;margin:6px 0;list-style:disc}#balance-report-preview table{width:100%;table-layout:fixed;border-collapse:collapse;font-size:clamp(.72rem,2.9vw,.86rem);margin:10px 0}#balance-report-preview th,#balance-report-preview td{border-bottom:1px solid var(--report-line);padding:6px 3px;text-align:left;overflow-wrap:anywhere}#balance-report-preview th:first-child{width:41%}#balance-report-preview svg{display:block;width:100%;height:auto;max-height:220px}#balance-report-preview svg text{fill:currentColor;font:11px system-ui}#balance-report-preview .guide{stroke:#9996}#balance-report-preview .mood{--tone:#45885f}#balance-report-preview .energy{--tone:#a58233}#balance-report-preview .anxiety{--tone:#b6694b}#balance-report-preview .trace{stroke:var(--tone);fill:none;stroke-width:2}#balance-report-preview svg circle{fill:var(--tone)}#balance-report-preview .legend{display:flex;gap:8px;flex-wrap:wrap;font-size:.8rem}#balance-report-preview .legend span{border-bottom:3px solid var(--tone)}#balance-report-preview .report-comparison{margin:8px 0;padding:9px;border:1px solid var(--report-line);border-radius:10px;background:transparent;box-shadow:none}#balance-report-preview .compare-row{display:grid;grid-template-columns:1fr auto;gap:3px 8px;font-size:.85rem;margin:8px 0}#balance-report-preview .compare-row small{display:block}#balance-report-preview .compare-row progress{grid-column:1/-1;width:100%;accent-color:var(--tone)}#balance-report-preview .native-report-footer{flex:none;display:block;margin:0;padding:8px 12px max(8px,env(safe-area-inset-bottom));border-top:1px solid var(--report-line);background:var(--report-paper)}#balance-report-preview .native-report-actions,#balance-native-formats{display:flex;flex-wrap:wrap;gap:6px;align-items:center}#balance-report-preview button{font:650 .85rem/1.2 system-ui;color:var(--report-ink);background:transparent;min-height:44px;min-width:44px;border:1px solid var(--report-line);border-radius:10px;padding:6px 9px}#balance-report-preview [data-share-report]{background:var(--report-accent);color:white;margin-left:auto}#balance-native-formats{margin-top:6px}#balance-report-preview [data-downloads]{flex-basis:100%;display:grid;gap:4px}#balance-report-preview [data-downloads]:empty,#balance-report-preview [data-export-status]:empty{display:none}#balance-report-preview [data-downloads] a{color:var(--report-accent);min-height:44px;display:flex;align-items:center;text-decoration:underline}#balance-report-preview [data-export-status]{font-size:.8rem;margin:4px 0 0}#balance-report-preview button:focus-visible,#balance-report-preview a:focus-visible{outline:2px solid var(--report-accent);outline-offset:2px}:root[data-theme=dark] #balance-report-preview{--report-ink:#e6efed;--report-paper:#242628;--report-line:#536360;--report-accent:#71b5a9}:root[data-theme=dark] #balance-report-preview [data-share-report]{color:#172b27}:root[data-theme=dark] #balance-report-preview .mood{--tone:#83c6a2}:root[data-theme=dark] #balance-report-preview .energy{--tone:#e1c175}:root[data-theme=dark] #balance-report-preview .anxiety{--tone:#e6a58b}@media print{:root:has(#balance-private-dialog[data-native-preview=true][open]),body:has(#balance-private-dialog[data-native-preview=true][open]){background:white!important;overflow:visible!important;height:auto!important}body:has(#balance-private-dialog[data-native-preview=true][open])>*:not(#balance-private-dialog){display:none!important}#balance-private-dialog[data-native-preview=true][open]{display:block!important;position:static!important;width:100%!important;max-width:none!important;height:auto!important;max-height:none!important;overflow:visible!important;border:0!important;border-radius:0!important;background:white!important;box-shadow:none!important}#balance-private-dialog[data-native-preview=true]::backdrop{background:transparent}#balance-private-dialog[data-native-preview=true] .private-shell-bar,#balance-report-preview .native-report-footer{display:none!important}#balance-report-preview{display:block!important;overflow:visible!important;background:white!important;color:black!important}#balance-report-preview .native-report-scroll{overflow:visible!important;padding:0!important}#balance-report-preview tr{break-inside:avoid}}";
      style.textContent+="#balance-private-dialog[data-native-setup=true][open]{display:flex;flex-direction:column}#balance-report-preparation{box-sizing:border-box;display:flex;flex-direction:column;flex:1;min-height:0;margin:0;padding:0;border:0;box-shadow:none;overflow:hidden;color:#25312f;background:#fbfaf7;font:400 16px/1.4 system-ui,sans-serif}#balance-report-preparation [hidden]{display:none!important}#balance-report-preparation .native-setup-scroll{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;padding:10px 14px}#balance-report-preparation #reportSetup{margin:0 auto;padding:0;border:0;box-shadow:none;width:min(100%,680px);background:transparent}#balance-report-preparation #reportTitle{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}#balance-report-preparation p{margin:5px 0;font-size:.83rem;overflow-wrap:anywhere}#balance-report-preparation label{font-size:.85rem;display:block;margin:7px 0 4px}#balance-report-preparation :is(select,input[type=date]){display:block;box-sizing:border-box;width:100%;min-width:0;max-width:100%;min-height:44px;border:1px solid #b8c5bf;border-radius:9px;padding:6px 8px;font:inherit;color:inherit;background:transparent}#balance-report-preparation button{font:650 .85rem/1.2 system-ui;min-height:44px;min-width:44px;border:1px solid #b8c5bf;border-radius:10px;color:inherit;background:transparent;padding:6px 8px}#balance-report-preparation :is(.report-period-heading,.report-date-row,.report-entry-tools){display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap}#balance-report-preparation .report-range-track{position:relative;height:44px;display:flex;align-items:center}#balance-report-preparation input[type=range]{appearance:none;width:100%;height:44px;margin:0;background:transparent;position:relative;z-index:1}#balance-report-preparation input[type=range]::-webkit-slider-runnable-track{height:4px;border-radius:99px;background:#91aaa1}#balance-report-preparation input[type=range]::-moz-range-track{height:4px;border-radius:99px;background:#91aaa1}#balance-report-preparation input[type=range]::-webkit-slider-thumb{appearance:none;background:white;border:1px solid #9eada7;border-radius:99px;width:25px;height:22px;margin-top:-9px;box-shadow:0 1px 4px #0003}#balance-report-preparation input[type=range]::-moz-range-thumb{background:white;border:1px solid #9eada7;border-radius:99px;width:25px;height:22px}#balance-report-preparation .report-period-ticks{position:absolute;left:12px;right:12px;top:28px;display:flex;justify-content:space-between;pointer-events:none}#balance-report-preparation .report-period-ticks i{width:1px;height:5px;background:#91aaa1}#balance-report-preparation .report-range-stops{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:2px}#balance-report-preparation .report-range-stops button{font-size:.72rem;min-width:0;padding:4px 1px}#balance-report-preparation [aria-pressed=true]{background:#dcebe5;border-color:#386c68}#balance-report-preparation .date-pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}#balance-report-preparation .date-pair label{min-width:0}#balance-report-preparation fieldset{border:1px solid #c4d1ca;border-radius:10px;padding:8px;margin:10px 0;min-width:0}#balance-report-preparation legend{font-size:.88rem;font-weight:650}#balance-report-preparation fieldset label,#balance-report-preparation .report-pick{display:flex;align-items:center;gap:9px;min-height:44px;margin:0;padding:5px 0;overflow-wrap:anywhere}#balance-report-preparation input[type=checkbox]{flex:none;width:20px;height:20px;accent-color:#386c68}#balance-report-preparation small{display:block;font-size:.73rem;opacity:.8}#balance-report-preparation details{border-top:1px solid #c4d1ca;margin:4px 0}#balance-report-preparation summary{min-height:44px;padding:10px 0;font-size:.88rem;font-weight:650;cursor:pointer;box-sizing:border-box}#balance-report-preparation .report-review{border-top:1px solid #c4d1ca;margin-top:8px;padding-top:6px}#balance-report-preparation .report-review h3{font-size:.92rem;margin:4px 0}#balance-report-preparation .native-setup-footer{flex:none;padding:8px 14px max(8px,env(safe-area-inset-bottom));border-top:1px solid #c4d1ca;display:block;background:inherit}#balance-report-preparation #preview{width:100%;background:#386c68;color:white;border:0}#balance-report-preparation #preview:disabled{opacity:.5}#balance-report-preparation [data-setup-status]:empty{display:none}#balance-report-preparation :is(button,input,select,summary):focus-visible{outline:2px solid #386c68;outline-offset:2px}:root[data-theme=dark] #balance-report-preparation{background:#242628;color:#e6efed}:root[data-theme=dark] #balance-report-preparation :is(fieldset,details,button,input,select,.native-setup-footer,.report-review){border-color:#536360}:root[data-theme=dark] #balance-report-preparation [aria-pressed=true]{background:#344c47}@media(max-width:360px){#balance-report-preparation .date-pair{grid-template-columns:1fr}}";
      style.textContent+='#balance-report-preview .report-metric-cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;padding:0;list-style:none}#balance-report-preview .report-metric-cards li{border:1px solid var(--report-line);border-radius:10px;padding:8px;font-size:.8rem;min-width:0}#balance-report-preview .report-metric-cards strong{display:block;font-size:1rem;color:var(--tone)}#balance-report-preview .report-finding{border-left:3px solid var(--report-accent);padding-left:8px}';
      style.textContent+='@media print{#balance-report-preview .report-comparison,#balance-report-preview .report-metric-cards{break-inside:avoid}}';
      style.textContent+='#balance-report-preview .personal-report-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;align-items:start}#balance-report-preview .personal-report-grid .personal-card{min-width:0;margin:0;padding:8px;border-radius:12px}#balance-report-preview .personal-report-grid .personal-wide{grid-column:1/-1}#balance-report-preview .personal-report-grid h2{font-size:.86rem;line-height:1.25;margin:0 0 7px}#balance-report-preview .personal-report-grid p,#balance-report-preview .personal-report-grid small{font-size:.73rem;line-height:1.4}#balance-report-preview .personal-report-grid .personal-value{font-size:1.12rem;line-height:1.2;font-variant-numeric:tabular-nums}#balance-report-preview .personal-score{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:1px 4px;padding:5px 0;border-bottom:1px solid var(--report-line);font-size:.76rem}#balance-report-preview .personal-score strong{color:var(--tone);font-size:.88rem;font-variant-numeric:tabular-nums}#balance-report-preview .personal-score small{grid-column:1/-1}#balance-report-preview .personal-report-grid .compare-row{font-size:.72rem;gap:3px}#balance-report-preview .personal-report-grid .compare-row strong{font-size:.77rem;overflow-wrap:anywhere}#balance-report-preview .personal-report-grid .report-finding{font-size:.73rem;padding-left:5px}#balance-report-preview .personal-activity{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}#balance-report-preview .personal-activity>div{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px;font-size:.74rem}#balance-report-preview .personal-activity progress{grid-column:1/-1;width:100%;height:5px;accent-color:var(--report-accent)}#balance-report-preview .personal-excluded{color:var(--report-ink);opacity:.7;font-size:.8rem}#balance-report-preview .personal-report-grid .report-topic-preview{font-size:.85rem}#balance-report-preview .personal-report-grid .personal-wide table{font-size:.75rem}#balance-report-preview .personal-report-grid .personal-card progress{max-width:100%}';
      style.textContent+=`#balance-private-dialog[data-ordinary=true]{--shell-accent:#a75580;--shell-tint:#f8e9f0;--shell-paper:#f8f7f2;--shell-line:#d3dad5;--shell-ink:#242d29;display:none;box-sizing:border-box;inset:0;margin:auto;width:min(450px,calc(100% - 28px));max-width:calc(100% - 28px);height:auto;max-height:min(84dvh,calc(100dvh - env(safe-area-inset-top,0px) - env(safe-area-inset-bottom,0px) - 28px));border:1px solid var(--shell-line);border-radius:22px;background:var(--shell-paper);color:var(--shell-ink);box-shadow:0 16px 44px #172c3033;overflow:hidden}#balance-private-dialog[data-ordinary=true][open]{display:flex;flex-direction:column}#balance-private-dialog[data-ordinary=true]::backdrop{background:#1015128c}#balance-private-dialog[data-ordinary=true] .private-shell-bar{background:var(--shell-tint);color:var(--shell-accent);border-color:var(--shell-line);padding:10px 14px;min-height:54px;gap:8px;box-sizing:border-box}#balance-private-dialog[data-ordinary=true] .private-shell-bar strong{font-size:1.13rem;line-height:1.2;letter-spacing:-.02em}#balance-private-dialog[data-ordinary=true] .private-shell-bar button{color:var(--shell-accent);background:transparent;border:0;font-size:.85rem;font-weight:650;min-width:48px;padding:4px 8px}#balance-private-dialog[data-ordinary=true] iframe{flex:1;min-height:0;height:auto;background:var(--shell-paper)}#balance-private-dialog[data-ordinary=true][data-section=clinical]{height:min(76dvh,700px)}#balance-private-dialog[data-ordinary=true][data-section=lifestyle]{height:min(76dvh,700px)}#balance-private-dialog[data-ordinary=true][data-native-setup=true]{height:fit-content}#balance-private-dialog[data-ordinary=true][data-native-setup=true] .native-setup-scroll{flex:0 1 auto;padding:12px 14px}#balance-private-dialog[data-ordinary=true][data-native-setup=true] .native-setup-footer{padding:10px 14px;background:var(--shell-paper)}#balance-private-dialog[data-ordinary=true][data-native-preview=true]{height:min(84dvh,850px)}#balance-private-dialog[data-ordinary=true] #balance-report-preview,#balance-private-dialog[data-ordinary=true] #balance-report-preparation{background:var(--shell-paper);color:var(--shell-ink)}#balance-private-dialog[data-ordinary=true] #balance-report-preparation #preview,#balance-private-dialog[data-ordinary=true] #balance-report-preview [data-share-report]{background:var(--shell-accent);color:white} :root[data-theme=dark] #balance-private-dialog[data-ordinary=true]{--shell-accent:#e0a0bd;--shell-tint:#392a35;--shell-paper:#242628;--shell-line:#485551;--shell-ink:#e5eae6}:root[data-theme=dark] #balance-private-dialog[data-ordinary=true] #balance-report-preparation #preview,:root[data-theme=dark] #balance-private-dialog[data-ordinary=true] #balance-report-preview [data-share-report]{background:#a75580;color:white}@media print{#balance-private-dialog[data-ordinary=true][data-native-preview=true]{width:100%;max-width:none;height:auto;max-height:none;border:0;border-radius:0;box-shadow:none}}`;
      style.textContent+='#balance-private-dialog[data-ordinary=true][data-native-setup=true] #balance-report-preparation{flex:0 1 auto}#balance-private-dialog[data-ordinary=true][data-native-setup=true] .native-setup-scroll{flex:0 1 auto}';
      style.textContent+=`#balance-report-preview .personal-card[data-tone]{--card-tone:#397e75;border-color:color-mix(in srgb,var(--card-tone) 60%,var(--report-line));background:color-mix(in srgb,var(--card-tone) 3%,var(--report-paper))}#balance-report-preview .personal-card[data-tone=sleep]{--card-tone:#507fae}#balance-report-preview .personal-card[data-tone=intention]{--card-tone:#a95d81}#balance-report-preview .personal-card[data-tone=activity]{--card-tone:#806ca7}#balance-report-preview .personal-card[data-tone=coverage]{--card-tone:#936e3d}#balance-report-preview .personal-card h2{color:var(--card-tone);display:flex;align-items:center;gap:5px;font-weight:700}#balance-report-preview .personal-icon{width:17px;height:17px;flex:none}#balance-report-preview .personal-card .personal-value{color:var(--card-tone);font-size:1.28rem;font-weight:750}#balance-report-preview .personal-factor-metric{border-top:1px solid var(--report-line);padding-top:6px;margin-top:6px}#balance-report-preview .personal-factor-metric h3{font-size:.8rem;color:var(--tone)}#balance-report-preview .personal-card .report-topic-preview{padding-left:17px;margin:2px 0}#balance-report-preview .personal-card .report-topic-preview li{margin:0;padding:6px 0;border-bottom:1px solid var(--report-line)}#balance-report-preview .personal-card .report-topic-preview li:last-child{border:0}#balance-report-preview .personal-card .personal-score strong{font-size:1.02rem}#balance-report-preview .personal-report-grid{gap:7px;align-items:stretch}:root[data-theme=dark] #balance-report-preview .personal-card[data-tone=wellbeing]{--card-tone:#91d3c4}:root[data-theme=dark] #balance-report-preview .personal-card[data-tone=sleep]{--card-tone:#9cc8ef}:root[data-theme=dark] #balance-report-preview .personal-card[data-tone=intention]{--card-tone:#e0a0bd}:root[data-theme=dark] #balance-report-preview .personal-card[data-tone=activity]{--card-tone:#c7b1e9}:root[data-theme=dark] #balance-report-preview .personal-card[data-tone=coverage]{--card-tone:#dfb77e}`;
      document.head.append(style);document.body.append(dialog);
      dialog.querySelector('button').onclick=close;
      dialog.addEventListener('close',()=>{clearKey();const wasOrdinary=ordinaryActive;ordinaryActive=false;reportRange=null;clearNativeSetup();clearNativePreview();frame?.remove();frame=null;returnFocus?.focus?.({preventScroll:true});if(wasOrdinary&&cloudMeta&&!cloudConflict)queueSync();});
    }
    const title=ordinary?({report:'Personal report',clinical:'Discussion topics & appointments',lifestyle:'Lifestyle comparisons'}[section]||'Wellbeing'):'Balance';
    dialog.dataset.ordinary=String(ordinary);dialog.dataset.section=section;
    dialog.querySelector('.private-shell-bar strong').textContent=title;
    dialog.setAttribute('aria-label',ordinary?title:'Private check-ins and appointment reports');
    returnFocus=document.getElementById('balance-studio')?.shadowRoot?.activeElement||document.activeElement;
    if(frame)frame.remove();
    frame=document.createElement('iframe');frame.title=ordinary?title:'Your private check-ins';frame.setAttribute('allow','web-share');
    const url=new URL('./owner/index.html',source);if(ordinary)url.searchParams.set('mode','ordinary');url.hash=section;frame.src=url.href;
    dialog.append(frame);if(!dialog.open)dialog.showModal();dialog.querySelector('button').focus({preventScroll:true});
  }
  const bridge={enabled,ordinaryEnabled,origin,ordinaryOpen:()=>ordinaryActive&&!!dialog?.open,ordinaryRead,ordinarySave,ordinaryStatus,setOrdinaryTitle,presentOrdinaryReport,presentOrdinarySetup,refreshOrdinarySetup,openOrdinary:(section,range)=>open(section,true,range),takeReportRange:()=>{const value=ordinaryActive?reportRange:null;reportRange=null;return value;},getWorkspace:()=>cloudMeta?.workspace||null,
    connected:()=>!!(cloudMeta&&cloudSession&&!localLoadError&&!cloudOtherTab),
    rpc:vaultRpc,rememberForUnlock,takeKey:()=>{const value=pendingKey;clearKey();return value||null;},
    open,close,openSync:()=>{close();openCloud();},
    setContextReader:reader=>{contextReader=reader;},
    setLiveContextReader:reader=>{liveContextReader=reader;},
    getLiveLifestyle:(from,through)=>{if(!ordinaryActive||!dialog?.open||!liveContextReader)throw Error('Open Balance to compare recorded days.');return liveContextReader(from,through);},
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
