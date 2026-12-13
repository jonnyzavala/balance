'use strict';
async function appointmentImages(rows,options={}){
  const pages=BalanceReportLayout.build(rows,options),files=[];
  for(let i=0;i<pages.length;i++){
    const canvas=BalanceReportLayout.canvasFor(pages[i]);
    const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Image export failed')),'image/png'));
    canvas.width=canvas.height=1;
    files.push(new File([blob],'Balance-appointment-report'+(pages.length>1?'-'+String(i+1).padStart(String(pages.length).length,'0'):'')+'.png',{type:'image/png'}));
  }
  return files;
}
