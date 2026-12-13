'use strict';
// Same page geometry and selected payload as the PNG exporter. Non-ASCII text pages are
// rendered locally to an image to preserve arbitrary scripts without external font requests.
function appointmentPdf(rows,options={}){
  const L=typeof BalanceReportLayout!=='undefined'?BalanceReportLayout:require('./report-layout.js');
  const pages=L.build(rows,options),objects=['<< /Type /Catalog /Pages 2 0 R >>','',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>'],kids=[];
  const add=o=>{objects.push(o);return objects.length;};
  const rgb=hex=>[1,3,5].map(i=>(parseInt(hex.slice(i,i+2),16)/255).toFixed(4)).join(' ');
  const num=n=>Number(n.toFixed(3));
  const stream=s=>'<< /Length '+s.length+' >>\nstream\n'+s+'endstream';
  const lit=s=>String(s).replace(/[()\\]/g,'\\$&');
  for(const page of pages){
    const {width:W,height:H}=L.pageSize(page),Y=y=>num(H-y);
    let resources='/Font << /F1 3 0 R /F2 4 0 R >>',body='';
    if(page.some(o=>o.type==='text'&&/[^ -~]/.test(o.value))){
      const canvas=L.canvasFor(page),url=canvas.toDataURL('image/jpeg',.94),bytes=atob(url.split(',')[1]),hex=Array.from(bytes,c=>c.charCodeAt(0).toString(16).padStart(2,'0')).join('')+'>\n';
      const img=add('<< /Type /XObject /Subtype /Image /Width '+canvas.width+' /Height '+canvas.height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter [/ASCIIHexDecode /DCTDecode] /Length '+hex.length+' >>\nstream\n'+hex+'endstream');
      canvas.width=canvas.height=1;resources+=' /XObject << /PageImage '+img+' 0 R >>';body='q '+W+' 0 0 '+H+' 0 0 cm /PageImage Do Q\n';
    }else{
      for(const o of page){
        const c=rgb(o.color);
        if(o.type==='text')body+=c+' rg BT /'+(o.bold?'F2':'F1')+' '+o.size+' Tf 1 0 0 1 '+num(o.x)+' '+Y(o.y)+' Tm ('+lit(o.value)+') Tj ET\n';
        if(o.type==='rect')body+=c+' rg '+num(o.x)+' '+Y(o.y+o.h)+' '+num(o.w)+' '+num(o.h)+' re f\n';
        if(o.type==='line')body+=c+' RG '+o.w+' w '+num(o.x)+' '+Y(o.y)+' m '+num(o.x2)+' '+Y(o.y2)+' l S\n';
        if(o.type==='curve'){const m=num((o.x+o.x2)/2);body+=c+' RG '+o.w+' w '+num(o.x)+' '+Y(o.y)+' m '+m+' '+Y(o.y)+' '+m+' '+Y(o.y2)+' '+num(o.x2)+' '+Y(o.y2)+' c S\n';}
        if(o.type==='dot'){
          const x=o.x,y=H-o.y,r=o.r,k=r*.55228475;
          body+=c+' rg '+num(x+r)+' '+num(y)+' m '+num(x+r)+' '+num(y+k)+' '+num(x+k)+' '+num(y+r)+' '+num(x)+' '+num(y+r)+' c '+num(x-k)+' '+num(y+r)+' '+num(x-r)+' '+num(y+k)+' '+num(x-r)+' '+num(y)+' c '+num(x-r)+' '+num(y-k)+' '+num(x-k)+' '+num(y-r)+' '+num(x)+' '+num(y-r)+' c '+num(x+k)+' '+num(y-r)+' '+num(x+r)+' '+num(y-k)+' '+num(x+r)+' '+num(y)+' c f\n';
        }
      }
    }
    const content=add(stream(body));kids.push(add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+W+' '+H+'] /Resources << '+resources+' >> /Contents '+content+' 0 R >>'));
  }
  objects[1]='<< /Type /Pages /Count '+kids.length+' /Kids ['+kids.map(n=>n+' 0 R').join(' ')+'] >>';
  let out='%PDF-1.4\n',offsets=[0];objects.forEach((o,i)=>{offsets.push(out.length);out+=(i+1)+' 0 obj\n'+o+'\nendobj\n';});
  const start=out.length;out+='xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF\n';
  return new Blob([out],{type:'application/pdf'});
}
if(typeof module!=='undefined')module.exports=appointmentPdf;
