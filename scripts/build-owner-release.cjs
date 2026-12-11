'use strict';
// Keep active private assets immutable with the rest of a Balance release.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const version=JSON.parse(fs.readFileSync(path.join(root,'release.json'),'utf8')).version;
if(!/^\d+\.\d+\.\d+$/.test(version))throw Error('Invalid release');
const destination=path.join(root,'assets','v'+version);
const files=['owner/index.html','owner/checkins.js','owner/checkins.css',
  'privacy/owner-vault-crypto.js','privacy/owner-vault-client.js','privacy/private-record-envelope.js',
  'personal/report-layout.js','personal/report-png.js','personal/report-pdf.js'];
for(const file of files){
  const target=path.join(destination,file);fs.mkdirSync(path.dirname(target),{recursive:true});
  fs.copyFileSync(path.join(root,file),target);
}
const worker=path.join(root,'sw.js');let code=fs.readFileSync(worker,'utf8');
const match=code.match(/const FILES=(\[[^;]+\]);/);if(!match)throw Error('Missing shell manifest');
const paths=JSON.parse(match[1].replace(/'/g,'"'));
const extra=['./assets/v'+version+'/owner-host.js',...files.map(file=>'./assets/v'+version+'/'+file)];
code=code.replace(match[0],"const FILES="+JSON.stringify([...new Set([...paths,...extra])]).replaceAll('"',"'")+';');
fs.writeFileSync(worker,code);
console.log('Prepared '+files.length+' immutable private assets for v'+version+'.');
