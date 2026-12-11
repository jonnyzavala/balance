'use strict';
const AUDIO_KEY='balance-audio-device-v1';let audioPrefs={volume:35,haptic:false,intro:false},audioContext=null,ambience=null,activeCues=new Set(),lastSliderSound=-Infinity;
const sliderValues=new WeakMap();
const touchPatterns={nav:8,toggle:8,slider:5,save:12,moment:12,complete:[12,35,10],undo:8,flex:12,milestone:[20,50,25]};
function requestTouch(pattern){
  if(typeof navigator.vibrate!=='function'||(typeof document!=='undefined'&&document.hidden))return false;
  try{return navigator.vibrate(pattern)===true;}catch{return false;}
}
function previewTouch(){return requestTouch([10,35,15]);}
try{const saved=JSON.parse(localStorage.getItem(AUDIO_KEY)||'null');if(saved&&Number.isFinite(saved.volume)&&saved.volume>=0&&saved.volume<=100)audioPrefs={volume:saved.volume,haptic:saved.haptic===true,intro:saved.intro===true}}catch{}
function soundSettings(inline=false){const cues=[['nav','Navigate'],['toggle','Select'],['slider','Adjust'],['save','Save'],['moment','Remember'],['complete','Complete'],['undo','Undo'],['flex','Flex home'],['milestone','Milestone'],['winddown','Wind-down']];const body='<p class="muted">A small original sound world: plucked wood, soft percussion and warm harmonics.</p><button type="button" id="toggleInteractionSound" aria-pressed="'+state.sound+'">'+(state.sound?'✓ Interaction sounds on':'Interaction sounds off')+'</button><form id="audioPrefs">'+rangeField('volume','Sound volume',0,100,audioPrefs.volume,'percent',5)+'<label class="intent-option"><input type="checkbox" name="haptic" '+(audioPrefs.haptic?'checked':'')+'> Touch feedback where supported</label><label class="intent-option"><input type="checkbox" name="intro" '+(audioPrefs.intro?'checked':'')+'> Play theme with intro preview</label><button class="primary">Save device preferences</button></form><div class="sound-theme"><strong>Homeward Light</strong><small> · Original opening theme</small><button type="button" data-sound-preview="intro">▶ Play opening theme</button><button type="button" data-stop-audio>Stop sound</button></div><details class="settings-sound-previews"><summary>Preview interaction cues</summary><div class="sound-preview-grid">'+cues.map(([id,label])=>'<button type="button" data-sound-preview="'+id+'">♪ Preview '+label.toLowerCase()+'</button>').join('')+'</div><p class="muted">Previews play only when tapped, even if interaction sounds are off.</p></details>';return inline?body:shell('Sound & touch',body)}
function getAudio(){const C=globalThis.AudioContext||globalThis.webkitAudioContext;if(!C)return null;try{if(!audioContext||audioContext.state==='closed')audioContext=new C();if(audioContext.state==='suspended')audioContext.resume().catch(()=>{});return audioContext}catch{return null}}
// Original compositions and synthesized percussion; no recordings or third-party melodies.
const soundScores={
nav:[[0,69,.16,.38],[.055,76,.22,.22]],
toggle:[[0,72,.13,.48],[.075,74,.17,.25]],
slider:[[0,67,.085,.28]],
save:[[0,64,.28,.52],[.12,69,.42,.55]],
moment:[[0,62,.33,.55],[.15,69,.36,.55],[.34,71,.57,.48]],
complete:[[0,65,.25,.52],[.12,69,.28,.65],[.27,74,.66,.58],[.30,50,.55,.25]],
undo:[[0,71,.22,.42],[.12,65,.34,.42]],
flex:[[0,57,.55,.42],[.15,64,.25,.6],[.31,67,.35,.6],[.56,69,.82,.68],[.58,53,.75,.32]],
milestone:[[0,50,.75,.38],[.1,65,.32,.62],[.27,69,.25,.65],[.45,72,.46,.62],[.81,74,.94,.78],[.83,53,.94,.38],[.92,69,.7,.35]],
winddown:[[0,62,.65,.42],[.32,57,.68,.38],[.78,53,1.15,.36]],
intro:[[0,50,1.5,.48],[.12,65,.54,.69],[.63,69,.27,.72],[.98,67,.48,.64],[1.45,62,.83,.58],[1.65,46,1.4,.36],[2.03,65,.34,.67],[2.43,64,.62,.58],[2.90,55,1.35,.39],[3.05,62,.37,.65],[3.45,67,.29,.63],[3.75,69,.68,.7],[4.28,72,.40,.56],[4.72,65,1.40,.74],[4.76,53,1.45,.45],[4.93,69,1.18,.36]]
};
function stopCues(){for(const o of activeCues){try{o.stop();o.disconnect()}catch{}}activeCues.clear()}
function voice(c,t,midi,length,amp,volume){const f=440*Math.pow(2,(midi-69)/12);for(const [ratio,weight,decay,type] of [[1,1,1,'sine'],[2,.19,.42,'sine'],[3.01,.075,.19,'sine'],[1.003,.09,.74,'triangle']]){const o=c.createOscillator(),g=c.createGain(),d=Math.max(.045,length*decay),a=Math.max(.0002,amp*volume*.085*weight);o.type=type;o.frequency.setValueAtTime(f*ratio,t);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(a,t+.008);g.gain.exponentialRampToValueAtTime(Math.max(.00012,a*.35),t+.026);g.gain.exponentialRampToValueAtTime(.0001,t+d+.045);o.connect(g);g.connect(c.destination);activeCues.add(o);o.onended=()=>{activeCues.delete(o);try{o.disconnect();g.disconnect()}catch{}};o.start(t);o.stop(t+d+.06)}}
function woodTap(c,t,amp,volume){const o=c.createOscillator(),g=c.createGain();o.type='sine';o.frequency.setValueAtTime(290,t);o.frequency.exponentialRampToValueAtTime(112,t+.075);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0002,amp*volume*.09),t+.004);g.gain.exponentialRampToValueAtTime(.0001,t+.13);o.connect(g);g.connect(c.destination);activeCues.add(o);o.onended=()=>{activeCues.delete(o);try{o.disconnect();g.disconnect()}catch{}};o.start(t);o.stop(t+.14)}
function chime(kind='moment',preview=false){if(audioPrefs.haptic&&!preview&&Object.hasOwn(touchPatterns,kind))requestTouch(touchPatterns[kind]);if(!preview&&!state.sound)return;if(!Object.hasOwn(soundScores,kind))return;const volume=audioPrefs.volume/100;if(!volume)return;const c=getAudio();if(!c)return;try{if(preview)stopCues();if(activeCues.size>100)return;const base=c.currentTime+.025;for(const [offset,midi,length,amp] of soundScores[kind])voice(c,base+offset,midi,length,amp,volume);const taps=kind==='intro'?[[.04,.45],[.97,.25],[1.66,.37],[2.89,.48],[3.75,.22],[4.71,.34]]:kind==='milestone'?[[0,.5],[.45,.3],[.81,.46]]:['complete','flex','save','toggle','nav'].includes(kind)?[[0,.22]]:[];for(const [offset,amp] of taps)woodTap(c,base+offset,amp,volume)}catch{}}
function interactionRangeSound(field){if(field?.type!=='range'||field.name==='volume')return;const value=String(field.value);if(sliderValues.get(field)===value)return;sliderValues.set(field,value);const now=Date.now();if(now-lastSliderSound<100)return;lastSliderSound=now;chime('slider')}
function stopAmbience(){if(!ambience)return;try{ambience.source.stop();ambience.source.disconnect();ambience.filter.disconnect();ambience.gain.disconnect()}catch{}ambience=null;updateAmbientButton()}
function updateAmbientButton(){const b=$('#ambientToggle');if(b){b.textContent=ambience?'Stop rain ambience':'Play rain ambience';b.setAttribute('aria-pressed',String(!!ambience))}}
function toggleAmbience(){if(ambience){stopAmbience();return}const c=getAudio();if(!c||!audioPrefs.volume){notify('Set sound volume above zero to hear rain.');return}try{const n=c.sampleRate*3,buffer=c.createBuffer(1,n,c.sampleRate),data=buffer.getChannelData(0);let v=0;for(let i=0;i<n;i++){v=(v+.035*(Math.random()*2-1))/1.035;data[i]=v*3}const source=c.createBufferSource(),filter=c.createBiquadFilter(),gain=c.createGain();source.buffer=buffer;source.loop=true;filter.type='lowpass';filter.frequency.value=1400;gain.gain.value=.13*audioPrefs.volume/100;source.connect(filter);filter.connect(gain);gain.connect(c.destination);source.start();ambience={source,gain,filter};updateAmbientButton()}catch{notify('Rain ambience is unavailable on this device.')}}
function saveAudioValues(x){
  const volume=Number(x.volume);
  if(!Number.isFinite(volume)||volume<0||volume>100)return false;
  try{
    const next={volume,haptic:x.haptic==='on',intro:x.intro==='on'};
    localStorage.setItem(AUDIO_KEY,JSON.stringify(next));audioPrefs=next;
    if(!volume)stopCues();if(ambience){if(!volume)stopAmbience();else ambience.gain.gain.value=.13*volume/100;}
    return true;
  }catch{return false;}
}
function saveAudio(f){if(saveAudioValues(Object.fromEntries(new FormData(f)))){forgetDraft(f);render();notify('Sound preferences saved.');return true;}notify('Sound preferences could not be saved.');return false;}
