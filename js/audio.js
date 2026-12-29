// Veškerá hudba a zvuky vznikají přímo v prohlížeči, žádné nahrávky.
let ac,master,music,sfx,rev,noiseB,rainG,on=true,mood='dusk',bar=0,timer=null,next=0;
const mtof=m=>440*2**((m-69)/12);
export function initAudio(){if(ac){ac.resume();return}try{ac=new(window.AudioContext||window.webkitAudioContext)()}catch{return}
  master=ac.createGain();master.gain.value=on?.8:0;const cp=ac.createDynamicsCompressor();master.connect(cp).connect(ac.destination);
  music=ac.createGain();music.gain.value=.5;sfx=ac.createGain();sfx.gain.value=.7;music.connect(master);sfx.connect(master);
  rev=ac.createConvolver();const L=ac.sampleRate*2.6,b=ac.createBuffer(2,L,ac.sampleRate);for(let c=0;c<2;c++){const d=b.getChannelData(c);for(let i=0;i<L;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/L,2.8)}rev.buffer=b;const rg=ac.createGain();rg.gain.value=.55;rev.connect(rg).connect(master);
  noiseB=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate);const n=noiseB.getChannelData(0);for(let i=0;i<n.length;i++)n[i]=Math.random()*2-1;
  const wind=ac.createBufferSource();wind.buffer=noiseB;wind.loop=true;const f=ac.createBiquadFilter();f.type='lowpass';f.frequency.value=420;const g=ac.createGain();g.gain.value=.022;const lfo=ac.createOscillator(),lg=ac.createGain();lfo.frequency.value=.09;lg.gain.value=.012;lfo.connect(lg).connect(g.gain);lfo.start();wind.connect(f).connect(g).connect(master);wind.start();
  const rain=ac.createBufferSource();rain.buffer=noiseB;rain.loop=true;const hf=ac.createBiquadFilter();hf.type='bandpass';hf.frequency.value=2600;hf.Q.value=.35;rainG=ac.createGain();rainG.gain.value=0;rain.connect(hf).connect(rainG).connect(master);rain.start();
  next=ac.currentTime+.3;timer=setInterval(sched,400)}
export function setSound(v){on=v;if(ac)master.gain.setTargetAtTime(v?.8:0,ac.currentTime,.1)}
export const setMusicMood=m=>{mood=m};
export function setRain(v){if(ac)rainG.gain.setTargetAtTime(v*.085,ac.currentTime,.8)}
export function duck(v){if(ac)music.gain.setTargetAtTime(v?.18:.5,ac.currentTime,.3)}
function tone(f,t,d,{type='sine',g=.1,a=.006,out=sfx,wet=.5,slide}={}){const o=ac.createOscillator(),e=ac.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(slide)o.frequency.exponentialRampToValueAtTime(slide,t+d);e.gain.setValueAtTime(0,t);e.gain.linearRampToValueAtTime(g,t+a);e.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(e);e.connect(out);if(wet){const w=ac.createGain();w.gain.value=wet;e.connect(w).connect(rev)}o.start(t);o.stop(t+d+.05)}
const box=(m,t,v)=>{const f=mtof(m);tone(f,t,2.2,{g:.085*v,out:music,wet:.8});tone(f*3.01,t,.7,{g:.018*v,out:music,wet:.6});tone(f*2,t,1.1,{g:.022*v,out:music,wet:.6})};
const pad=(m,t,d)=>{for(const k of[-4,4]){const o=ac.createOscillator(),e=ac.createGain(),fl=ac.createBiquadFilter();o.type='triangle';o.frequency.value=mtof(m);o.detune.value=k;fl.type='lowpass';fl.frequency.value=900;e.gain.setValueAtTime(0,t);e.gain.linearRampToValueAtTime(.028,t+d*.35);e.gain.linearRampToValueAtTime(0,t+d*1.15);o.connect(fl).connect(e).connect(music);e.connect(rev);o.start(t);o.stop(t+d*1.2)}};
const SET={ // [tónina, akordy, tempo doby]
  dusk:[62,[[0,3,7],[-4,0,3],[3,7,10],[-2,2,5]],.62],sunset:[65,[[0,4,7],[-3,0,4],[5,9,12],[-5,2,7]],.56],gold:[67,[[0,4,7],[7,11,14],[-3,0,4],[5,9,12]],.52],
  storm:[57,[[0,3,7],[-4,0,3],[-7,0,5],[-5,-1,2]],.74],night:[64,[[0,4,7],[4,7,11],[5,9,12],[0,4,7]],.68],dawn:[62,[[0,4,7],[5,9,12],[-3,0,4],[7,11,14]],.54],day:[60,[[0,4,7],[-3,0,4],[5,9,12],[7,11,14]],.52]};
let last=7;
function sched(){if(!ac||ac.state!=='running')return;if(next<ac.currentTime)next=ac.currentTime+.1;
  while(next<ac.currentTime+1.4){const[k,ch,b]=SET[mood]||SET.day,c=ch[bar%4],d=b*6;c.forEach((n,i)=>pad(k-12+n+(i?0:-12),next,d));
    const sc=[...c,...c.map(n=>n+12)];const pat=bar%2?[0,2,3,5]:[0,1,2,4,5];
    for(const s of pat){if(Math.random()<.16)continue;const st=[-2,-1,1,2][Math.random()*4|0];last=Math.min(5,Math.max(0,((last+st)%6+6)%6));box(k+12+sc[last],next+s*b+Math.random()*.02,.7+Math.random()*.4)}
    if(bar%8===7)box(k+24+c[2],next+4*b,.6);next+=d;bar++}}
let amb={day:1,night:0,storm:0,room:0};export const setAmb=a=>{amb=a};
setInterval(()=>{if(!ac||ac.state!=='running'||document.hidden)return;const t=ac.currentTime+.05;if(amb.storm||amb.room)return;
  if(amb.night){if(Math.random()<.7)for(let i=0;i<4;i++)tone(4300+Math.random()*120,t+i*.07,.05,{g:.012,wet:.2});if(Math.random()<.05){tone(420,t,.35,{g:.05,a:.08,slide:380,wet:.9});tone(400,t+.55,.7,{g:.05,a:.1,slide:350,wet:.9})}}
  else if(Math.random()<.42){const f=2200+Math.random()*1900,n=2+Math.random()*5|0,k=Math.random();for(let i=0;i<n;i++)tone(f*(k<.5?1+i*.05:1-(i%2)*.12),t+i*(.08+k*.07),.07+k*.05,{g:.016+Math.random()*.014,slide:f*(1.15+Math.random()*.3),wet:.7})}},1300);
export function bellNote(i){if(!ac||ac.state!=='running')return;const t=ac.currentTime,m=[72,76,79,84][i];tone(mtof(m),t,2.4,{g:.2,wet:.9});tone(mtof(m)*2.76,t,.9,{g:.05,wet:.8})}
let combo=0,ct=0;
export function sound(n){if(!ac||ac.state!=='running')return;const t=ac.currentTime,R=1+(Math.random()-.5)*.04;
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
  if(n==='giggle')for(let i=0;i<5;i++)tone((620+Math.random()*260),t+i*.11,.09,{g:.07,slide:900+Math.random()*200,wet:.3});
  if(n==='bark')for(let i=0;i<2;i++){tone(330*R,t+i*.24,.13,{type:'sawtooth',g:.09,slide:170,wet:.15});tone(210,t+i*.24,.12,{type:'square',g:.04,slide:120,wet:0})}
  if(n==='hammer')for(let i=0;i<3;i++){tone(210,t+i*.2,.08,{type:'square',g:.07,slide:120,wet:.15});tone(1500,t+i*.2,.03,{g:.05,wet:.2})}
  if(n==='water')for(let i=0;i<9;i++)tone(700+Math.random()*900,t+i*.06,.07,{g:.03,slide:500+Math.random()*1200,wet:.3});
  if(n==='sleep')[76,72,69,64,60].forEach((m,i)=>tone(mtof(m),t+i*.42,2.6,{g:.09,a:.05,wet:.9}));
  if(n==='grab'||n==='thunder'){const s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain(),d=n==='grab'?.12:2.6;s.buffer=noiseB;f.type='lowpass';f.frequency.setValueAtTime(n==='grab'?700:320,t);f.frequency.exponentialRampToValueAtTime(60,t+d);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(n==='grab'?.25:.3,t+(n==='grab'?.01:.12));g.gain.exponentialRampToValueAtTime(.001,t+d);s.connect(f).connect(g).connect(sfx);s.start(t);s.stop(t+d)}}
