'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {releaseFiles, packageDedicatedSite} = require('../scripts/package-dedicated-site.cjs');
const root = path.resolve(__dirname, '..');
function temp(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'balance-package-test-'));
  t.after(() => fs.rmSync(dir, {recursive:true, force:true}));
  return dir;
}
function filesUnder(dir, base = dir) {
  return fs.readdirSync(dir, {withFileTypes:true}).flatMap(entry => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? filesUnder(full, base) : [path.relative(base, full).split(path.sep).join('/')];
  }).sort();
}
test('dedicated site contains exactly the current offline shell plus release and worker', t => {
  const target = path.join(temp(t), 'dist');
  const {version, files} = packageDedicatedSite(target);
  const worker = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  const cached = JSON.parse(worker.match(/const FILES=(\[[^;]+\]);/)[1].replaceAll("'", '"'));
  const expected = [...new Set([...cached.filter(x=>x!=='./').map(x=>x.slice(2)), 'release.json', 'sw.js'])].sort();
  assert.deepEqual(files, expected);
  assert.deepEqual(filesUnder(target), expected);
  assert.ok(files.includes('assets/v'+version+'/owner/index.html'));
  assert.ok(files.includes('branding/balance-emblem-v03-transparent.svg'));
  for (const file of files) assert.deepEqual(fs.readFileSync(path.join(target,file)),fs.readFileSync(path.join(root,file)),file);
  assert.ok(!files.some(x=>x.includes('achievement-ideas')||x.includes('balance-master-')||x.startsWith('studio/')||x.startsWith('personal/')));
});
test('refuses stale output without deleting or replacing anything', t => {
  const target = temp(t);
  const sentinel = path.join(target,'old-release.html');
  fs.writeFileSync(sentinel,'preserve');
  assert.throws(()=>packageDedicatedSite(target),/must be empty/);
  assert.equal(fs.readFileSync(sentinel,'utf8'),'preserve');
  assert.deepEqual(fs.readdirSync(target),['old-release.html']);
});
test('refuses output inside the source tree', () => {
  assert.throws(()=>packageDedicatedSite(path.join(root,'dist')),/outside the source tree/);
});
test('rejects historical, traversal and unlisted source assets before copying', t => {
  const source = temp(t);
  const current = JSON.parse(fs.readFileSync(path.join(root,'release.json'),'utf8'));
  fs.writeFileSync(path.join(source,'release.json'),JSON.stringify(current));
  const original = fs.readFileSync(path.join(root,'sw.js'),'utf8');
  for (const entry of ['./branding/achievement-ideas.md','./assets/v0.0.1/app.js','./assets/v'+current.version+'/../private.txt','./docs/PROJECT_STATE.md']) {
    fs.writeFileSync(path.join(source,'sw.js'),original.replace('const FILES=[',"const FILES=['"+entry+"',"));
    assert.throws(()=>releaseFiles(source),/Unexpected shell asset/);
  }
});
test('missing source fails preflight before creating package files', t => {
  const dir = temp(t), source = path.join(dir,'source'), target = path.join(dir,'output');
  fs.mkdirSync(source);
  for (const file of ['release.json','sw.js']) fs.copyFileSync(path.join(root,file),path.join(source,file));
  assert.throws(()=>packageDedicatedSite(target,source),/ENOENT/);
  assert.ok(!fs.existsSync(target));
});
