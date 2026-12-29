// Vypravěč: nejdřív nahrávka z hlasy/<id>.mp3, jinak nejhezčí český hlas zařízení
let have=new Set,cur=null,seq=0,base='hlasy/';
export const voice={on:true};
fetch(base+'seznam.json').then(r=>r.ok?r.json():[]).then(l=>{have=new Set(l)}).catch(()=>{});
const el=typeof Audio!=='undefined'?new Audio:null;if(el)el.preload='auto';
// první dotyk hráče odemkne přehrávání i pro pozdější věty
export function unlock(){if(!el||el._u)return;el._u=true;el.muted=true;el.src='data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';el.play().catch(()=>{}).finally(()=>{el.muted=false});try{speechSynthesis.getVoices()}catch{}}
const FEM=/zuzana|vlasta|female|žen|iveta|google|cfs|cfr/i,MAL=/jakub|antonin|antonín|male|muž/i,GOOD=/natural|neural|online|enhanced|premium|google/i;
function pick(r){let l=[];try{l=speechSynthesis.getVoices().filter(v=>/^cs/i.test(v.lang.replace('_','-')))}catch{}if(!l.length)return null;const sc=v=>(GOOD.test(v.name)?4:0)+(r==='v'?(FEM.test(v.name)?3:0)-(MAL.test(v.name)&&!/female/i.test(v.name)?5:0):(MAL.test(v.name)&&!/female/i.test(v.name)?3:0));return l.sort((a,b)=>sc(b)-sc(a))[0]}
export function stop(){seq++;if(el&&!el.paused&&!el.muted)el.pause();try{speechSynthesis.cancel()}catch{}}
export function speak(id,text,r,done){stop();const my=seq,end=()=>{if(my===seq){seq++;done?.()}};if(!voice.on)return false;
  const tts=()=>{if(my!==seq)return;if(!('speechSynthesis'in window))return end();const u=new SpeechSynthesisUtterance(text.replace(/[❤️🍀💚]/gu,'')),v=pick(r);u.lang='cs-CZ';if(v)u.voice=v;u.rate=.93;u.pitch=r==='v'?1.12:(v&&MAL.test(v.name)?1:.72);u.onend=end;u.onerror=end;cur=u;speechSynthesis.speak(u)};
  if(el&&have.has(id)){el.src=base+id+'.mp3';el.onended=end;el.onerror=tts;el.play().catch(tts)}else tts();return true}
