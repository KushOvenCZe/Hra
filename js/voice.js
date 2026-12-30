// Vypravěč: nejdřív nahrávka z hlasy/<id>.mp3, jinak nejhezčí český hlas zařízení
let have=new Set,cur=null,seq=0,base='hlasy/';
export const voice={on:true};
fetch(base+'seznam.json').then(r=>r.ok?r.json():[]).then(l=>{have=new Set(l)}).catch(()=>{});
let env={},now=null;fetch(base+'usta.json').then(r=>r.ok?r.json():{}).then(o=>{env=o}).catch(()=>{});
// otevření úst 0 až 1 pro postavu r: u nahrávky podle její hlasitosti, jinak po slabikách
const sylab=t=>Math.max(0,Math.sin(t*15)*.55+Math.sin(t*9.3+1)*.45);
export function mouth(r){if(!now||now.r!==r)return 0;if(now.id){const e=env[now.id];if(!e||el.paused)return 0;const x=el.currentTime*15,i=x|0,a=+(e[i]||0),b=+(e[i+1]||0);return(a+(b-a)*(x-i))/9}return sylab(performance.now()/1000)}
export {sylab};
const el=typeof Audio!=='undefined'?new Audio:null;if(el)el.preload='auto';
// první dotyk hráče odemkne přehrávání i pro pozdější věty
export function unlock(){if(!el||el._u)return;el._u=true;el.muted=true;el.src='data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';el.play().catch(()=>{}).finally(()=>{el.muted=false});try{speechSynthesis.getVoices()}catch{}}
const FEM=/zuzana|vlasta|female|žen|iveta|google|cfs|cfr/i,MAL=/jakub|antonin|antonín|male|muž/i,GOOD=/natural|neural|online|enhanced|premium|google/i;
function pick(r){let l=[];try{l=speechSynthesis.getVoices().filter(v=>/^cs/i.test(v.lang.replace('_','-')))}catch{}if(!l.length)return null;const sc=v=>(GOOD.test(v.name)?4:0)+(r==='v'?(FEM.test(v.name)?3:0)-(MAL.test(v.name)&&!/female/i.test(v.name)?5:0):(MAL.test(v.name)&&!/female/i.test(v.name)?3:0));return l.sort((a,b)=>sc(b)-sc(a))[0]}
export function stop(){seq++;now=null;if(el&&!el.paused&&!el.muted)el.pause();try{speechSynthesis.cancel()}catch{}}
export function speak(id,text,r,done){stop();const my=seq,end=()=>{if(my===seq){seq++;now=null;done?.()}};if(!voice.on)return false;
  const tts=()=>{if(my!==seq)return;now=null;if(!('speechSynthesis'in window))return end();const u=new SpeechSynthesisUtterance(text.replace(/[❤️🍀💚]/gu,'')),v=pick(r);u.lang='cs-CZ';if(v)u.voice=v;u.rate=.93;u.pitch=r==='v'?1.12:(v&&MAL.test(v.name)?1:.72);u.onstart=()=>{if(my===seq)now={r}};u.onend=end;u.onerror=end;cur=u;speechSynthesis.speak(u)};
  if(el&&have.has(id)){now={r,id};el.src=base+id+'.mp3';el.onended=end;el.onerror=tts;el.play().catch(tts)}else tts();return true}
