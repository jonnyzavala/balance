'use strict';
// Package only files used by the current application, never historical releases or notes.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const rootFiles = new Set([
  'index.html', 'release.json', 'sw.js', 'manifest.webmanifest', 'icon.svg',
  'favicon-32.png', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png',
  'branding/balance-emblem-v03-transparent.svg'
]);

function releaseFiles(source) {
  const version = JSON.parse(fs.readFileSync(path.join(source, 'release.json'), 'utf8')).version;
  if (typeof version !== 'string' || !/^\d+\.\d+\.\d+$/.test(version)) throw Error('Invalid release version.');
  const worker = fs.readFileSync(path.join(source, 'sw.js'), 'utf8');
  const match = worker.match(/\bconst FILES\s*=\s*(\[[^;]+\]);/);
  if (!match) throw Error('Missing offline shell manifest.');
  const entries = JSON.parse(match[1].replaceAll("'", '"'));
  if (!Array.isArray(entries)) throw Error('Invalid offline shell manifest.');
  const files = new Set(['release.json', 'sw.js']);
  const prefix = 'assets/v' + version + '/';
  for (const entry of entries) {
    if (entry === './') continue;
    if (typeof entry !== 'string' || !entry.startsWith('./')) throw Error('Invalid shell asset.');
    const file = entry.slice(2);
    if (!/^[A-Za-z0-9_.-]+(?:\/[A-Za-z0-9_.-]+)*$/.test(file) ||
        file.split('/').some(part => part === '.' || part === '..') ||
        (!rootFiles.has(file) && !file.startsWith(prefix))) {
      throw Error('Unexpected shell asset: ' + file);
    }
    files.add(file);
  }
  for (const file of rootFiles) {
    if (!files.has(file)) throw Error('Required shell asset missing: ' + file);
  }
  for (const file of ['entry.js', 'owner-host.js', 'owner/index.html', 'privacy/owner-vault-crypto.js',
    'privacy/owner-vault-client.js', 'personal/report-layout.js', 'personal/report-png.js', 'personal/report-pdf.js']) {
    if (!files.has(prefix + file)) throw Error('Required versioned asset missing: ' + file);
  }
  return {version, files: [...files].sort()};
}

function inside(parent, child) {
  const relative = path.relative(parent, child);
  return relative === '' || (!relative.startsWith('..' + path.sep) && relative !== '..' && !path.isAbsolute(relative));
}

function packageDedicatedSite(target, source = root) {
  const sourceRoot = fs.realpathSync(source);
  if (!target || !path.isAbsolute(target) || inside(sourceRoot, path.resolve(target))) {
    throw Error('Pass an absolute output directory outside the source tree.');
  }
  const {version, files} = releaseFiles(sourceRoot);
  // Preflight every source before writing any package files.
  for (const file of files) {
    const from = path.join(sourceRoot, file);
    if (!fs.lstatSync(from).isFile() || fs.realpathSync(from) !== from) {
      throw Error('Shell asset must be a regular source file: ' + file);
    }
  }
  fs.mkdirSync(target, {recursive: true});
  const output = fs.realpathSync(target);
  if (inside(sourceRoot, output) || fs.lstatSync(target).isSymbolicLink()) {
    throw Error('Output must be a separate directory, not a symlink.');
  }
  if (fs.readdirSync(output).length) {
    throw Error('Output directory must be empty; use a fresh directory. Existing files were not removed.');
  }
  for (const file of files) {
    const dest = path.join(output, file);
    fs.mkdirSync(path.dirname(dest), {recursive: true});
    fs.copyFileSync(path.join(sourceRoot, file), dest, fs.constants.COPYFILE_EXCL);
  }
  return {version, files};
}

if (require.main === module) {
  const {version, files} = packageDedicatedSite(process.argv[2]);
  console.log('Packaged Balance v' + version + ': ' + files.length + ' active application files.');
}
module.exports = {releaseFiles, packageDedicatedSite};
