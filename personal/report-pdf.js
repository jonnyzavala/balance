'use strict';
// All report text is built from validated timestamps, numeric ratings and fixed labels.
function appointmentPdf(rows){
  if(!rows.length)throw new RangeError('No check-ins selected');
  const pageSize=32, pages=Math.ceil(rows.length/pageSize);
  const fields=['mood','energy','anxiety'];
  const averages=fields.map(key=>{
    const values=rows.map(row=>row[key]).filter(value=>value!==null);
    return key[0].toUpperCase()+key.slice(1)+' '+(values.length?(values.reduce((sum,value)=>sum+value,0)/values.length).toFixed(1)+' ('+values.length+' rated)':'unrated');
  }).join('    ');
  const objects=['<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Count '+pages+' /Kids ['+Array.from({length:pages},(_,i)=>(4+2*i)+' 0 R').join(' ')+'] >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
  const line=(x,y,size,value)=>{
    const safe=String(value).replace(/[^ -~]/g,'?').replace(/[()\\]/g,'\\$&');
    return 'BT /F1 '+size+' Tf 1 0 0 1 '+x+' '+y+' Tm ('+safe+') Tj ET\n';
  };
  for(let i=0;i<pages;i++){
    let stream=line(44,738,22,'Appointment report')+line(44,712,11,'Self-reported ratings (0-10) | '+rows.length+' check-ins')+
      line(44,692,11,rows.at(-1).when.replace('T',' ')+' through '+rows[0].when.replace('T',' '))+
      line(44,662,12,'Average per check-in')+line(44,640,11,averages)+line(44,609,12,'Local date and time');
    const columns=[280,374,464];
    ['Mood','Energy','Anxiety'].forEach((key,j)=>{stream+=line(columns[j],609,12,key)});
    rows.slice(i*pageSize,(i+1)*pageSize).forEach((row,j)=>{
      const y=586-16*j;
      stream+=line(44,y,11,row.when.replace('T',' '));
      fields.forEach((key,n)=>{stream+=line(columns[n],y,11,row[key]??'-')});
    });
    stream+=line(44,47,10,'A dash indicates an unrated item.')+line(472,47,10,'Page '+(i+1)+' of '+pages);
    objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents '+(5+2*i)+' 0 R >>',
      '<< /Length '+stream.length+' >>\nstream\n'+stream+'endstream');
  }
  let pdf='%PDF-1.4\n';const offsets=[0];
  objects.forEach((obj,i)=>{offsets.push(pdf.length);pdf+=(i+1)+' 0 obj\n'+obj+'\nendobj\n'});
  const start=pdf.length;
  pdf+='xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+
    'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF\n';
  return new Blob([pdf],{type:'application/pdf'});
}
if(typeof module!=='undefined')module.exports=appointmentPdf;
