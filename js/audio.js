// Zvuky vznikají přímo v prohlížeči. Hudba jsou předem spočítané kousky z hudba/ (vyrábí je nastroje/hudba.html),
// takže při hraní telefon nic neskládá a hudba se nezadrhává, ani když má grafika napilno.
// Tři samostatné cesty: hudba, zvuky hry (přes kompresor) a hlasy. Navzájem se neovlivňují.
let ac,bus,sfx,rev,noiseB,rainG,duckG,musG,voiceG,rain=0,sfxOn=true,musOn=true,mood='dusk',play=false;
const mtof=m=>440*2**((m-69)/12),VOL=.28;
export function initAudio(){if(ac){wake();return}try{ac=new(window.AudioContext||window.webkitAudioContext)({latencyHint:.08})}catch{return}
  bus=ac.createGain();bus.gain.value=sfxOn?.8:0;const cp=ac.createDynamicsCompressor();bus.connect(cp).connect(ac.destination);
  sfx=ac.createGain();sfx.gain.value=.7;sfx.connect(bus);
  duckG=ac.createGain();musG=ac.createGain();musG.gain.value=musOn?VOL:0;duckG.connect(musG).connect(ac.destination);voiceG=ac.createGain();voiceG.gain.value=.95;voiceG.connect(ac.destination);
  rev=ac.createConvolver();const L=ac.sampleRate*1.8|0,b=ac.createBuffer(2,L,ac.sampleRate);for(let c=0;c<2;c++){const d=b.getChannelData(c);for(let i=0;i<L;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/L,2.4)}rev.buffer=b;const rg=ac.createGain();rg.gain.value=.55;rev.connect(rg).connect(bus);
  noiseB=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate);const n=noiseB.getChannelData(0);for(let i=0;i<n.length;i++)n[i]=Math.random()*2-1;
  const wind=ac.createBufferSource();wind.buffer=noiseB;wind.loop=true;const f=ac.createBiquadFilter();f.type='lowpass';f.frequency.value=420;const g=ac.createGain();g.gain.value=.022;const lfo=ac.createOscillator(),lg=ac.createGain();lfo.frequency.value=.09;lg.gain.value=.012;lfo.connect(lg).connect(g.gain);lfo.start();wind.connect(f).connect(g).connect(bus);wind.start();
  const rn=ac.createBufferSource();rn.buffer=noiseB;rn.loop=true;const hf=ac.createBiquadFilter();hf.type='bandpass';hf.frequency.value=2600;hf.Q.value=.35;rainG=ac.createGain();rainG.gain.value=rain*.085;rn.connect(hf).connect(rainG).connect(bus);rn.start();
  // po hovoru nebo návratu z jiné aplikace se zvuk sám probudí, na pozadí mlčí
  document.addEventListener('visibilitychange',()=>document.hidden?ac.suspend().catch(()=>{}):wake());addEventListener('pointerdown',wake,true);
  setInterval(tick,700)}
function wake(){if(ac&&ac.state!=='running'&&!document.hidden)ac.resume().catch(()=>{})}
export function setSound(v){sfxOn=v;if(ac)bus.gain.setTargetAtTime(v?.8:0,ac.currentTime,.08)}
export function setMusic(v){musOn=v;if(!ac)return;musG.gain.setTargetAtTime(v?VOL:0,ac.currentTime,v?.4:.12);if(!v)fade(.5);else tick()}
export function playMusic(){play=true;tick()}
export const setMusicMood=m=>{mood=m};
export function setRain(v){if(v===rain)return;rain=v;if(ac)rainG.gain.setTargetAtTime(v*.085,ac.currentTime,.8)}
// při řeči se hudba jemně ztiší a zpátky jde pomalu, ať mezi větami nepumpuje
export function duck(v){if(!ac)return;const g=duckG.gain,t=ac.currentTime;g.cancelScheduledValues(t);v?g.setTargetAtTime(.42,t,.35):g.setTargetAtTime(1,t+.9,.9)}

/* ---------- hudba ---------- */
// délka kousku bez dozvuku v sekundách (4 takty po 6 dobách); dozvuk se překrývá s dalším kouskem
const LEN={svatba:.44*24,dusk:.62*24,sunset:.56*24,gold:.52*24,storm:.74*24,night:.68*24,dawn:.54*24,day:.52*24},PARTS=6;
let grp=null,files=new Map,busy=false,want='',wantT=0;
function fade(d){if(!grp)return;const g=grp;grp=null;const t=ac.currentTime;g.g.gain.setTargetAtTime(0,t,d/3);for(const s of g.src)try{s.stop(t+d*1.6)}catch{}setTimeout(()=>g.g.disconnect(),d*2000+500)}
async function part(m,i){const k=m+'-'+i;let a=files.get(k);if(!a){const r=await fetch('hudba/'+k+'.mp3');if(!r.ok)throw 0;a=await r.arrayBuffer();if(files.size>17)files.delete(files.keys().next().value);files.set(k,a)}return ac.decodeAudioData(a.slice(0))}
async function tick(){if(!ac||ac.state!=='running'||!play||!musOn||busy)return;const m=LEN[mood]?mood:'day',now=ac.currentTime;
  if(m!==want){want=m;wantT=now}
  // nová nálada: až když chvíli vydrží, a starou necháme hrát, dokud není nová připravená
  const change=grp&&grp.m!==m&&now-wantT>1.2;if(grp&&!change&&grp.next-now>9)return;const use=grp&&!change?grp.m:m;
  busy=true;let i;do i=Math.random()*PARTS|0;while(grp&&grp.m===use&&grp.i===i);let b=null;
  try{b=await part(use,i)}catch{if(grp&&grp.m===use&&grp.next-ac.currentTime<3)b=grp.buf}
  busy=false;if(!b||!musOn||ac.state==='closed')return;
  if(!grp||grp.m!==use){fade(3.2);const g=ac.createGain();g.gain.setValueAtTime(0,ac.currentTime);g.gain.linearRampToValueAtTime(1,ac.currentTime+1.2);g.connect(duckG);grp={m:use,g,src:new Set,next:ac.currentTime+.15}}
  const g=grp,s=ac.createBufferSource(),t=Math.max(g.next,ac.currentTime+.1);s.buffer=b;s.connect(g.g);s.onended=()=>{g.src.delete(s);s.disconnect()};s.start(t);g.src.add(s);g.i=i;g.buf=b;g.next=t+LEN[use]}
export const musicInfo=()=>({mood:grp?.m,ahead:grp?grp.next-ac.currentTime:0,state:ac?.state,n:grp?.src.size||0});

/* ---------- hlasy ---------- */
const clips=new Map;
// přehraje nahrávku; vrací ovladač {time, stop}, nebo null, když zvuk není k dispozici
export function clip(url,onend,onfail){if(!ac)return null;wake();let src=null,g=null,t0=0,dead=false;
  (async()=>{let b=clips.get(url);if(!b){const r=await fetch(url);if(!r.ok)throw 0;b=await ac.decodeAudioData(await r.arrayBuffer());if(clips.size>5)clips.delete(clips.keys().next().value);clips.set(url,b)}
    if(dead)return;src=ac.createBufferSource();g=ac.createGain();src.buffer=b;src.connect(g).connect(voiceG);src.onended=()=>{g.disconnect();if(!dead){dead=true;onend()}};t0=ac.currentTime+.03;src.start(t0)})().catch(()=>{if(!dead){dead=true;onfail()}});
  return{get time(){return src&&!dead?ac.currentTime-t0-(ac.outputLatency||0):-1},stop(){if(dead)return;dead=true;if(src){g.gain.setTargetAtTime(0,ac.currentTime,.02);try{src.stop(ac.currentTime+.12)}catch{}}}}}

/* ---------- zvuky míst ---------- */
// nahrávky ze zvuky/ (jen ty, které jsou v seznam.json); smyčky se načtou, až když k nim hráč poprvé dojde
const LOOPS={krb:.14,lampa:.12,ptaci:.22,jezero:.13,potok:.13},SHOTS={sova:.26,pusa:.4,tom:.3,potlesk:.34};let places=new Set;const pl={},sb=new Map;
fetch('zvuky/seznam.json'+new URL(import.meta.url).search).then(r=>r.ok?r.json():[]).then(l=>{places=new Set(l)}).catch(()=>{});
const load=k=>{let p=sb.get(k);if(!p){p=fetch('zvuky/'+k+'.mp3').then(r=>{if(!r.ok)throw 0;return r.arrayBuffer()}).then(b=>ac.decodeAudioData(b));p.catch(()=>setTimeout(()=>sb.delete(k),20000));sb.set(k,p)}return p};
export function setNear(o){if(!ac||ac.state!=='running')return;if(places.has('pusa')&&!sb.has('pusa'))load('pusa');for(const k in LOOPS){if(!places.has(k))continue;const v=sfxOn?o[k]||0:0,p=pl[k];
    if(v>.01&&!p){pl[k]={g:null,v,q:0};load(k).then(b=>{const s=ac.createBufferSource(),g=ac.createGain();g.gain.value=0;s.buffer=b;s.loop=true;s.connect(g).connect(bus);s.start(0,Math.random()*b.duration);Object.assign(pl[k],{s,g})}).catch(()=>{delete pl[k]});continue}
    if(!p?.g)continue;p.g.gain.setTargetAtTime(v**1.4*LOOPS[k],ac.currentTime,.45);if(v>.01)p.q=0;else if((p.q+=.2)>12){p.s.stop();p.s.disconnect();p.g.disconnect();delete pl[k]}}}
export function ambShot(k,v=1,rate=1){if(!ac||!sfxOn||ac.state!=='running'||!places.has(k))return;load(k).then(b=>{const s=ac.createBufferSource(),g=ac.createGain();g.gain.value=SHOTS[k]*v;s.buffer=b;s.playbackRate.value=rate;s.connect(g).connect(bus);s.onended=()=>g.disconnect();s.start()}).catch(()=>{})}
export const hasShot=k=>places.has(k);
export const placeInfo=()=>Object.fromEntries(Object.entries(pl).map(([k,p])=>[k,+(p.g?.gain.value||0).toFixed(3)]));

/* ---------- zvuky hry ---------- */
function tone(f,t,d,{type='sine',g=.1,a=.006,out=sfx,wet=.5,slide}={}){const o=ac.createOscillator(),e=ac.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(slide)o.frequency.exponentialRampToValueAtTime(slide,t+d);e.gain.setValueAtTime(0,t);e.gain.linearRampToValueAtTime(g,t+a);e.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(e);e.connect(out);if(wet){const w=ac.createGain();w.gain.value=wet;e.connect(w).connect(rev)}o.onended=()=>e.disconnect();o.start(t);o.stop(t+d+.05)}
let amb={day:1,night:0,storm:0,room:0};export const setAmb=a=>{amb=a};
setInterval(()=>{if(!ac||!sfxOn||ac.state!=='running'||document.hidden)return;const t=ac.currentTime+.05;if(amb.storm||amb.room)return;
  if(amb.night){if(Math.random()<.7)for(let i=0;i<4;i++)tone(4300+Math.random()*120,t+i*.07,.05,{g:.012,wet:.2});if(!places.has('sova')&&Math.random()<.05){tone(420,t,.35,{g:.05,a:.08,slide:380,wet:.9});tone(400,t+.55,.7,{g:.05,a:.1,slide:350,wet:.9})}}
  else if(!places.has('ptaci')&&Math.random()<.42){const f=2200+Math.random()*1900,n=2+Math.random()*5|0,k=Math.random();for(let i=0;i<n;i++)tone(f*(k<.5?1+i*.05:1-(i%2)*.12),t+i*(.08+k*.07),.07+k*.05,{g:.016+Math.random()*.014,slide:f*(1.15+Math.random()*.3),wet:.7})}},1300);
export function bellNote(i){if(!ac||!sfxOn||ac.state!=='running')return;const t=ac.currentTime,m=[72,76,79,84][i];tone(mtof(m),t,2.4,{g:.2,wet:.9});tone(mtof(m)*2.76,t,.9,{g:.05,wet:.8})}
let combo=0,ct=0;
export function sound(n){if(!ac||!sfxOn||ac.state!=='running')return;const t=ac.currentTime,R=1+(Math.random()-.5)*.04;
  if(n==='collect'){combo=t-ct<4?Math.min(combo+1,6):0;ct=t;const m=74+[0,2,4,7,9,12,14][combo];tone(mtof(m)*R,t,.7,{g:.16});tone(mtof(m+7)*R,t+.07,.9,{g:.1})}
  if(n==='done')[67,71,74,79,83].forEach((m,i)=>tone(mtof(m),t+i*.09,1.4,{g:.13}));
  if(n==='chapter')[60,64,67,72,76,79,84].forEach((m,i)=>{tone(mtof(m),t+i*.13,2.6,{g:.12,wet:.9});tone(mtof(m-12),t+i*.13,2,{g:.04,type:'triangle'})});
  if(n==='hug')[72,76,79].forEach((m,i)=>tone(mtof(m),t+i*.12,1.6,{g:.1,a:.05,wet:.9}));
  if(n==='jump')tone(260*R,t,.16,{g:.06,slide:480,wet:.1});
  if(n==='land')tone(130*R,t,.12,{g:.07,slide:70,wet:0});
  if(n==='ui')tone(880*R,t,.1,{g:.04,wet:.1});
  if(n==='light'){tone(mtof(79)*R,t,1.2,{g:.12});tone(mtof(86)*R,t+.05,1.4,{g:.06})}
  if(n==='step')tone(mtof([67,69,72,74][combo++%4]),t,.4,{g:.12});
  if(n==='miss')tone(200,t,.12,{g:.05,type:'triangle',wet:0});
  if(n==='msg'){tone(mtof(81),t,.25,{g:.07});tone(mtof(86),t+.09,.35,{g:.07})}
  if(n==='zvony')for(let i=0;i<10;i++){const f=mtof([72,67,69,64][i%4]);for(const[m,g,d]of[[1,.05,2.6],[2,.03,1.7],[2.41,.018,1.2],[3.01,.012,.8],[.5,.03,3]])tone(f*m,t+i*.46,d,{g:g*(1-i*.05),wet:.7})}
  if(n==='ohnostroj'){const s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();s.buffer=noiseB;f.type='lowpass';f.frequency.setValueAtTime(420,t+.25);f.frequency.exponentialRampToValueAtTime(70,t+1.3);g.gain.setValueAtTime(0,t+.25);g.gain.linearRampToValueAtTime(.11,t+.27);g.gain.exponentialRampToValueAtTime(.001,t+1.4);s.connect(f).connect(g).connect(sfx);s.onended=()=>g.disconnect();s.start(t+.25);s.stop(t+1.5);for(let i=0;i<7;i++)tone(2100+Math.random()*1900,t+.4+Math.random()*.7,.07,{g:.007,wet:.6})}
  if(n==='giggle')for(let i=0;i<5;i++)tone((620+Math.random()*260),t+i*.11,.09,{g:.07,slide:900+Math.random()*200,wet:.3});
  if(n==='bark'&&places.has('tom')){ambShot('tom',1,.97+Math.random()*.06);return}
  if(n==='bark')for(let i=0;i<2;i++){tone(330*R,t+i*.24,.13,{type:'sawtooth',g:.09,slide:170,wet:.15});tone(210,t+i*.24,.12,{type:'square',g:.04,slide:120,wet:0})}
  if(n==='hammer')for(let i=0;i<3;i++){tone(210,t+i*.2,.08,{type:'square',g:.07,slide:120,wet:.15});tone(1500,t+i*.2,.03,{g:.05,wet:.2})}
  if(n==='water')for(let i=0;i<9;i++)tone(700+Math.random()*900,t+i*.06,.07,{g:.03,slide:500+Math.random()*1200,wet:.3});
  if(n==='sleep')[76,72,69,64,60].forEach((m,i)=>tone(mtof(m),t+i*.42,2.6,{g:.09,a:.05,wet:.9}));
  if(n==='grab'||n==='thunder'){const s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain(),d=n==='grab'?.12:2.6;s.buffer=noiseB;f.type='lowpass';f.frequency.setValueAtTime(n==='grab'?700:320,t);f.frequency.exponentialRampToValueAtTime(60,t+d);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(n==='grab'?.25:.3,t+(n==='grab'?.01:.12));g.gain.exponentialRampToValueAtTime(.001,t+d);s.connect(f).connect(g).connect(sfx);s.start(t);s.stop(t+d)}}
