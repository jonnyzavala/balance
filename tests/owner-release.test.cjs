'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=file=>fs.readFileSync(path.join(root,file),'utf8');
const version=JSON.parse(read('release.json')).version,base='assets/v'+version+'/';
test('private screen, crypto and recovery ship as one immutable offline release',()=>{
  const worker=read('sw.js');
  for(const source of ['owner/index.html','owner/checkins.js','owner/checkins.css',
    'privacy/owner-vault-crypto.js','privacy/owner-vault-client.js','privacy/private-record-envelope.js',
    'personal/report-layout.js','personal/report-png.js','personal/report-pdf.js']){
    assert.equal(read(base+source),read(source),'Rebuild the private release after changing '+source);
    assert.ok(worker.includes('./'+base+source),'Offline release lacks '+source);
  }
  const html=read('index.html');
  assert.ok(html.includes('./'+base+'owner-host.js'));
  assert.ok(html.includes('./'+base+'privacy/owner-vault-crypto.js'));
  assert.ok(!html.includes('owner-vault-client.js'),'Private transport loads only with its screen');
});
