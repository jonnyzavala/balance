'use strict';
async function appointmentImages(rows){
  const perPage=22,total=Math.ceil(rows.length/perPage),files=[];
  const keys=['mood','energy','anxiety'],colors=['#397b52','#916b21','#ae5837'];
  const means=keys.map(key=>{
    const rated=rows.filter(row=>row[key]!==null);
    return rated.length?(rated.reduce((sum,row)=>sum+row[key],0)/rated.length).toFixed(1)+' / 10 · '+rated.length+' rated':'Unrated';
  });
  for(let i=0;i<total;i++){
    const page=rows.slice(i*perPage,(i+1)*perPage);
    const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=430+page.length*46;
    const ctx=canvas.getContext('2d');
    if(!ctx)throw Error('Image unavailable');
    ctx.fillStyle='#faf9f6';ctx.fillRect(0,0,canvas.width,canvas.height);
    const line=(text,x,y,size=24,color='#20252a',weight=400)=>{
      ctx.font=weight+' '+size+'px system-ui, sans-serif';ctx.fillStyle=color;ctx.fillText(text,x,y);
    };
    line('Appointment report',48,72,48,'#20252a',700);
    line(rows.at(-1).when.replace('T',' ')+'  –  '+rows[0].when.replace('T',' '),48,122);
    line('Self-reported · '+rows.length+' check-ins · Averages per check-in',48,165);
    keys.forEach((key,k)=>{
      const x=48+k*333;
      line(key[0].toUpperCase()+key.slice(1),x,230,30,colors[k],650);
      line(means[k],x,273);
    });
    const xs=[48,510,704,892];
    ['Local date and time','Mood','Energy','Anxiety'].forEach((v,j)=>line(v,xs[j],341,25,'#20252a',600));
    page.forEach((row,j)=>{
      const y=390+j*46;ctx.fillStyle='#deded9';ctx.fillRect(48,y-34,976,1);
      [row.when.replace('T',' '),...keys.map(k=>row[k]??'—')].forEach((v,k)=>line(String(v),xs[k],y));
    });
    line('—  Unrated',48,canvas.height-25,20);line('Page '+(i+1)+' of '+total,862,canvas.height-25,20);
    const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Image export failed')),'image/png'));
    canvas.width=canvas.height=1;
    files.push(new File([blob],'Balance-appointment-report'+(total>1?'-'+String(i+1).padStart(String(total).length,'0'):'')+'.png',{type:'image/png'}));
  }
  return files;
}
