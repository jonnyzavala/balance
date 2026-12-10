'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {mkdtempSync, readFileSync, rmSync} = require('node:fs');
const {tmpdir} = require('node:os');
const {join} = require('node:path');
const {execFileSync} = require('node:child_process');
const {request} = require('node:https');
const {createLocalStage} = require('../privacy/local-vault-stage.js');
const {seal,open} = require('../privacy/private-record-envelope.js');

test('fictional HTTPS staging rejects unauthorized access, stale writes and plaintext',async t=>{
  const pem = mkdtempSync(join(tmpdir(),'balance-stage-cert-'));
  t.after(()=>rmSync(pem,{recursive:true,force:true}));
  const certFile=join(pem,'cert.pem'), keyFile=join(pem,'key.pem');
  execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=127.0.0.1','-addext','subjectAltName=IP:127.0.0.1','-keyout',keyFile,'-out',certFile],{stdio:'ignore'});
  const cert=readFileSync(certFile);
  let tick=0;
  const stage=await createLocalStage({key:readFileSync(keyFile),cert,clock:()=>tick});
  t.after(()=>stage.close());
  const owner=stage.issueFixtureSession('owner-one','phone'), other=stage.issueFixtureSession('owner-two','phone');
  const partner=stage.issueFixtureSession('owner-one','partner-device','partner');
  const expired=stage.issueFixtureSession('owner-one','old-device','owner',5);
  const revoked=stage.issueFixtureSession('owner-one','old-phone');
  const write = (token,body,opts={}) => send(token,{method:'PUT',body,...opts});
  function send(token,{method='GET',path='/v1/records/sample',body,origin=stage.origin}={}){
    return new Promise((resolve,reject)=>{
      const data=body===undefined?null:JSON.stringify(body);
      const req=request(stage.origin+path,{method,ca:cert,headers:{
        ...(token?{Authorization:'Bearer '+token}:{}),...(origin?{Origin:origin}:{}),
        ...(data===null?{}:{'Content-Type':'application/json','Content-Length':Buffer.byteLength(data)})
      }},res=>{
        let raw=''; res.setEncoding('utf8');
        res.on('data',chunk=>raw+=chunk);
        res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,raw,data:JSON.parse(raw)}));
      });
      req.on('error',reject); req.end(data);
    });
  }
  const password='fictional stage unlock phrase';
  const clear=JSON.stringify({note:'SYNTHETIC mark never visible at server'});
  const envelope=await seal(clear,password,'owner-one/sample');
  assert.equal((await send()).status,401);
  assert.equal((await send('legacy-session-wrong-type')).status,401);
  assert.equal((await send(partner)).status,403);
  assert.equal((await write(owner,{expectedRevision:0,envelope},{origin:'https://not-the-test-origin.example'})).status,403);
  assert.equal((await write(owner,{expectedRevision:0,envelope},{origin:null})).status,403);
  assert.equal((await write(owner,{expectedRevision:0,envelope,owner:'owner-two'})).status,400);
  assert.equal((await write(owner,{expectedRevision:0,envelope:{...envelope,note:'clear'}})).status,400);
  assert.equal((await write(owner,{expectedRevision:0,envelope:{...envelope,ciphertext:'not-a-record'}})).status,400);
  assert.equal((await write(owner,{expectedRevision:0,envelope})).data.revision,1);
  assert.equal((await send(other)).status,404);
  assert.equal((await write(other,{expectedRevision:1,envelope})).status,409);
  const read=await send(owner);
  assert.equal(read.status,200);
  assert.equal(read.headers['cache-control'],'no-store');
  assert.equal(read.headers['access-control-allow-origin'],undefined);
  assert.doesNotMatch(read.raw,/SYNTHETIC mark|fictional stage unlock/);
  assert.equal(await open(read.data.envelope,password,'owner-one/sample'),clear);
  await assert.rejects(open(read.data.envelope,password,'owner-one/another-record'));
  const race=await Promise.all([write(owner,{expectedRevision:1,envelope}),write(owner,{expectedRevision:1,envelope})]);
  assert.deepEqual(race.map(x=>x.status).sort(),[200,409]);
  assert.equal((await send(owner)).data.revision,2);
  stage.revokeFixtureDevice('owner-one','old-phone');
  assert.equal((await send(revoked)).status,401);
  assert.equal((await write(revoked,{expectedRevision:2,envelope})).status,401);
  tick=5;
  assert.equal((await send(expired)).status,401);
  assert.equal((await send(owner)).data.revision,2);
});
