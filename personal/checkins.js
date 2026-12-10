'use strict';
(async () => {
  const q=id=>document.getElementById(id);
  const status=message=>{q('status').textContent=message};
  const production='https://balance-personal-checkins.wintry-orbit-6576.chatgpt.site';
  if(location.origin!==production&&!['127.0.0.1','localhost'].includes(location.hostname)){
    status('Open Personal check-ins from Balance on the private site.');return;
  }
  const metrics=['mood','energy','anxiety'];
  const label=key=>key[0].toUpperCase()+key.slice(1);
  const scope='balance/personal-checkins/v1';
  const pad=n=>String(n).padStart(2,'0');
  const localStamp=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())+'T'+pad(d.getHours())+':'+pad(d.getMinutes());
  const stampValid=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(s)&&Number.isFinite(Date.parse(s+'Z'))&&new Date(s+'Z').toISOString().slice(0,16)===s;
  const dateLabel=s=>s.replace('T',' ');
  const API=BalancePrivateRecordEnvelope;
  let db, revision=0, secret='', records=[], generation=0, busy=false, restoreEnvelope=null, idle;
  function openDatabase(){
    return new Promise((resolve,reject)=>{
      const req=indexedDB.open('balance-personal-ratings',1);
      req.onupgradeneeded=()=>req.result.createObjectStore('vault');
      req.onsuccess=()=>resolve(req.result);
      req.onerror=()=>reject(req.error);
    });
  }
  function read(){
    return new Promise((resolve,reject)=>{
      const req=db.transaction('vault').objectStore('vault').get('ratings');
      req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
    });
  }
  function write(envelope,expected){
    return new Promise((resolve,reject)=>{
      const tx=db.transaction('vault','readwrite'),store=tx.objectStore('vault');
      const req=store.get('ratings');
      req.onsuccess=()=>{
        if((req.result?.revision??0)!==expected){tx.abort();return;}
        store.put({revision:expected+1,envelope},'ratings');
      };
      tx.oncomplete=()=>resolve(expected+1);tx.onabort=tx.onerror=()=>reject(new Error('Save failed'));
    });
  }
  function decode(text){
    const data=JSON.parse(text);
    if(data.version!==1||!Array.isArray(data.records)||!data.records.every(r=>r&&stampValid(r.when)&&
        typeof r.id==='string'&&metrics.every(k=>r[k]===null||(Number.isInteger(r[k])&&r[k]>=0&&r[k]<=10))&&
        metrics.some(k=>r[k]!==null))||new Set(data.records.map(r=>r.id)).size!==data.records.length)throw Error('Invalid records');
    return data.records;
  }
  async function gate(){
    const item=await read();
    q('gateTitle').textContent=item?'Unlock your check-ins':restoreEnvelope?'Restore your check-ins':'Create your private check-ins';
    q('help').textContent=item?'Enter your passphrase to view saved ratings.':restoreEnvelope?'Enter the passphrase for this backup.':'Choose a passphrase of at least 16 characters and store it somewhere safe. It cannot be reset. Ratings are encrypted on this device.';
    const creating=!item&&!restoreEnvelope;
    q('confirmLabel').hidden=!creating;q('confirm').required=creating;q('restore').disabled=!!item;
    q('pass').autocomplete=creating?'new-password':'current-password';
    q('enter').textContent=item?'Unlock':restoreEnvelope?'Restore backup':'Create vault';
    q('enter').disabled=false;
  }
  function lock(){
    generation++;clearTimeout(idle);secret='';records=[];restoreEnvelope=null;q('restore').value='';q('unlock').reset();
    closeReport(false);for(const id of ['report','history','chart'])q(id).replaceChildren();
    q('rating').reset();q('content').hidden=q('lock').hidden=true;q('gate').hidden=false;status('');
    if(db)gate().catch(()=>status('Browser storage is unavailable.'));
  }
  const activity=()=>{clearTimeout(idle);if(secret)idle=setTimeout(lock,5*60*1000)};
  document.addEventListener('pointerdown',activity);document.addEventListener('keydown',activity);
  window.addEventListener('pagehide',lock);
  let printing=false, reportFile=null, images=null, exportRows=[];
  const downloadUrls=[];
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&!printing)lock()});
  q('lock').onclick=lock;
  function setupScales(){
    q('scales').replaceChildren();
    for(const key of metrics){
      const div=document.createElement('div');div.className='scale '+key;
      div.innerHTML='<label><input type="checkbox"> '+label(key)+' <output>—</output></label><input type="range" min="0" max="10" value="5" disabled aria-label="'+label(key)+' rating">';
      const [include,range]=div.querySelectorAll('input'),out=div.querySelector('output');
      range.name=key;include.onchange=()=>{range.disabled=!include.checked;out.value=include.checked?range.value:'—'};
      range.oninput=()=>{out.value=range.value};q('scales').append(div);
    }
    q('when').value=localStamp(new Date());
  }
  function selected(){
    const end=localStamp(new Date()).slice(0,10), first=new Date();first.setDate(first.getDate()-Number(q('period').value)+1);
    const start=q('period').value==='all'?'':localStamp(first).slice(0,10);
    return records.filter(r=>r.when.slice(0,10)>=start&&r.when.slice(0,10)<=end).sort((a,b)=>b.when.localeCompare(a.when));
  }
  function table(rows){
    return '<table><thead><tr><th>Local date &amp; time</th>'+metrics.map(k=>'<th>'+label(k)+'</th>').join('')+'</tr></thead><tbody>'+
      rows.map(r=>'<tr><td>'+dateLabel(r.when)+'</td>'+metrics.map(k=>'<td>'+(r[k]??'—')+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
  }
  function chart(rows){
    if(!rows.length)return '<p>No check-ins in this period.</p>';
    const buckets=new Map();
    for(const r of rows){
      const day=r.when.slice(0,10);
      if(!buckets.has(day))buckets.set(day,Object.fromEntries(metrics.map(k=>[k,[]])));
      for(const k of metrics)if(r[k]!==null)buckets.get(day)[k].push(r[k]);
    }
    const days=[...buckets.keys()].sort(),first=Date.parse(days[0]),last=Date.parse(days.at(-1));
    const x=day=>first===last?170:26+288*(Date.parse(day)-first)/(last-first),y=value=>122-value*10;
    const guides=[0,5,10].map(v=>'<path class="guide" d="M24 '+y(v)+'H318"/><text x="4" y="'+(y(v)+3)+'">'+v+'</text>').join('');
    const traces=metrics.map(k=>{
      let previous;return days.map(day=>{
        const values=buckets.get(day)[k];if(!values.length){previous=null;return '';}
        const value=values.reduce((a,b)=>a+b,0)/values.length,px=x(day),py=y(value);
        const line=previous&&Date.parse(day)-Date.parse(previous.day)===86400000?'<path class="trace '+k+'" d="M'+previous.x+' '+previous.y+'L'+px+' '+py+'"/>':'';
        previous={day,x:px,y:py};return line+'<circle class="'+k+'" cx="'+px+'" cy="'+py+'" r="3"><title>'+day+' '+label(k)+' '+value.toFixed(1)+'</title></circle>';
      }).join('');
    }).join('');
    return '<p>Daily averages · 0–10</p><svg viewBox="0 0 330 150" role="img" aria-label="Daily mood, energy and anxiety ratings">'+guides+traces+'<text x="22" y="146">'+days[0]+'</text><text x="316" y="146" text-anchor="end">'+days.at(-1)+'</text></svg><div class="legend">'+metrics.map(k=>'<span class="'+k+'">'+label(k)+'</span>').join('')+'</div>';
  }
  function render(){
    const rows=selected();q('chart').innerHTML=chart(rows);q('history').innerHTML=rows.length?table(rows):'';
  }
  q('period').onchange=render;
  q('unlock').onsubmit=async event=>{
    event.preventDefault();if(busy)return;busy=true;
    const epoch=generation,pass=q('pass').value,restoring=restoreEnvelope;
    try{
      const item=await read();if(epoch!==generation)return;
      if(!item&&!restoring&&pass!==q('confirm').value){status('The passphrases differ. Enter them again.');return;}
      if(item&&restoring)throw Error('Vault already exists');
      const envelope=item?.envelope??restoring;
      const rows=envelope?decode(await API.open(envelope,pass,scope)):[];
      const sealed=envelope??await API.seal(JSON.stringify({version:1,records:[]}),pass,scope);
      if(epoch!==generation)return;
      const rev=item?.revision??await write(sealed,0);
      if(epoch!==generation)return;
      revision=rev;records=rows;secret=pass;restoreEnvelope=null;q('restore').value='';q('unlock').reset();
      q('gate').hidden=true;q('content').hidden=q('lock').hidden=false;status('');setupScales();render();activity();
    }catch{status('Could not open the vault. Check your passphrase, backup and browser storage.');}finally{busy=false;}
  };
  q('rating').onsubmit=async event=>{
    event.preventDefault();if(!secret||busy)return;
    const data=new FormData(event.target),row={id:crypto.randomUUID(),when:q('when').value};
    for(const key of metrics)row[key]=data.has(key)?Number(data.get(key)):null;
    if(!stampValid(row.when)||row.when>localStamp(new Date())||metrics.every(k=>row[k]===null)){status('Choose at least one rating and a time up to now.');return;}
    busy=true;const epoch=generation;
    try{
      const next=[...records,row],envelope=await API.seal(JSON.stringify({version:1,records:next}),secret,scope);
      if(epoch!==generation)return;
      const rev=await write(envelope,revision);if(epoch!==generation)return;
      records=next;revision=rev;setupScales();render();status('Check-in saved on this device.');
    }catch{status('Save failed. Your previous entries are intact. If another tab saved a change, lock and reopen before retrying.');}finally{busy=false;}
  };
  q('preview').onclick=()=>{
    const rows=selected();
    clearExport();
    q('exports').hidden=!rows.length;
    if(rows.length){
      const blob=appointmentPdf(rows);
      exportRows=rows;
      reportFile=new File([blob],'Balance-appointment-report.pdf',{type:'application/pdf'});

    }
    if(!rows.length){
      q('report').innerHTML='<h1>Appointment report</h1><p>No saved check-ins in this period. Close this preview to change the date range or save your first check-in.</p>';
      showReport();return;
    }
    const averages=metrics.map(k=>{const rated=rows.filter(r=>r[k]!==null);return '<li>'+label(k)+': '+(rated.length?(rated.reduce((a,r)=>a+r[k],0)/rated.length).toFixed(1)+' / 10 ('+rated.length+' rated)':'No ratings')+'</li>'}).join('');
    q('report').innerHTML='<h1>Appointment report</h1><p>Self-reported ratings · '+q('period').selectedOptions[0].textContent+'<br>'+dateLabel(rows.at(-1).when)+' – '+dateLabel(rows[0].when)+'</p><p>'+rows.length+' check-in'+(rows.length===1?'':'s')+'. A dash indicates an unrated item.</p><h2>Average per check-in</h2><ul>'+averages+'</ul>'+table(rows);
    showReport();
  };
  function showReport(){
    q('content').hidden=true;q('sheet').hidden=false;
    q('sheet').focus();q('sheet').scrollIntoView({block:'start'});
  }
  q('print').onclick=()=>{printing=true;window.print()};
  window.addEventListener('afterprint',()=>{printing=false;if(document.hidden)lock();else activity()});
  function clearExport(){
    for(const url of downloadUrls.splice(0))URL.revokeObjectURL(url);
    images=null;reportFile=null;exportRows=[];q('downloads').replaceChildren();
    q('formats').hidden=true;q('shareReport').setAttribute('aria-expanded','false');q('formatStatus').textContent='';
  }
  q('shareReport').onclick=async()=>{
    if(!reportFile)return;
    q('formats').hidden=false;q('shareReport').setAttribute('aria-expanded','true');q('pdfChoice').focus();
    if(images)return;
    const current=reportFile;
    q('pngChoice').disabled=true;q('formatStatus').textContent='Preparing image…';
    try{
      const files=await appointmentImages(exportRows);
      if(current!==reportFile)return;
      images=files;q('pngChoice').disabled=false;
      q('formatStatus').textContent=files.length>1?files.length+' numbered PNG pages':'';
    }catch{if(current===reportFile)q('formatStatus').textContent='Image unavailable. PDF is ready.';}
  };
  async function shareFiles(files){
    if(!files?.length)return;
    const current=reportFile;
    try{
      if(navigator.canShare?.({files})){await navigator.share({files});return;}
    }catch(error){if(error.name==='AbortError'||reportFile!==current)return;}
    q('downloads').replaceChildren();
    for(const url of downloadUrls.splice(0))URL.revokeObjectURL(url);
    for(const file of files){
      const a=document.createElement('a');a.href=URL.createObjectURL(file);downloadUrls.push(a.href);
      a.download=file.name;a.textContent='Download '+file.name;q('downloads').append(a);
    }
    q('formatStatus').textContent='Choose a file to download.';
  }
  q('pdfChoice').onclick=()=>shareFiles(reportFile?[reportFile]:[]);
  q('pngChoice').onclick=()=>shareFiles(images);
  function closeReport(returnToRatings){
    clearExport();
    printing=false;q('sheet').hidden=true;q('report').replaceChildren();
    if(returnToRatings&&secret){q('content').hidden=false;q('preview').focus();}
  }
  q('close').onclick=()=>closeReport(true);
  q('backup').onclick=async()=>{
    try{
      const item=await read();if(!secret||!item)return;
      const url=URL.createObjectURL(new Blob([JSON.stringify(item.envelope)],{type:'application/json'}));
      const a=document.createElement('a');a.href=url;a.download='balance-checkins-encrypted.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
    }catch{status('Could not export the encrypted backup.');}
  };
  q('restore').onchange=async event=>{
    const file=event.target.files[0];restoreEnvelope=null;
    try{if(file){if(file.size>2*1024*1024)throw Error();restoreEnvelope=JSON.parse(await file.text());}await gate();}
    catch{status('Could not read this encrypted backup.');}
  };
  try{db=await openDatabase();await gate();}catch{status('Private browser storage is unavailable.');}
})();
