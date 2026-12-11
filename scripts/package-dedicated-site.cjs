'use strict';
// Copy only deployable application files: no credentials, user data, tests or history.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),target=process.argv[2];
if(!target||!path.isAbsolute(target)||path.resolve(target)===root)throw Error('Pass an absolute separate dist directory.');
const version=JSON.parse(fs.readFileSync(path.join(root,'release.json'),'utf8')).version;
const files=['index.html','release.json','sw.js','manifest.webmanifest','icon.svg','favicon-32.png',
  'apple-touch-icon.png','icon-192.png','icon-512.png','branding','assets/v'+version];
fs.mkdirSync(target,{recursive:true});
for(const file of files){
  const dest=path.join(target,file);fs.mkdirSync(path.dirname(dest),{recursive:true});
  fs.cpSync(path.join(root,file),dest,{recursive:true});
}
// The original private Site and its browser-local records remain independent.
console.log('Packaged Balance v'+version+' application files.');
