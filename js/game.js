import * as THREE from 'three';
import {Oslava} from './oslava.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {clamp,lerp,damp,dampAng,angDiff,rng} from './util.js';
import {Z,ROOM,inside,ground,height,blocked,resolve,addCol,lakeD,riverD,world as W} from './terrain.js';
import {buildWorld,MOODS,cycleAt,U,DECOR,makeDecor,ROOFS} from './world.js';
import {buildRoom} from './room.js';
import {makeGhost,makeBunny,makeSquirrel,OUTFITS} from './characters.js';
import {Animals,KINDS,SEATS,picnic} from './critters.js';
import {path,navReset} from './nav.js';
import {CHAPTERS,NAMES,ACC,LAST,DEDIC,GOLD,wish,need} from './story.js';
import {Store} from './store.js';
import {Net,cleanCode} from './net.js';
import {input,initInput,readMove} from './input.js';
import {initAudio,sound,setSound,setMusic,playMusic,setMusicMood,setRain,duck,setAmb,setNear,ambShot,hasShot,bellNote} from './audio.js';
import {voice,speak as say1,has as hasClip,stop as hush,unlock,mouth,sylab} from './voice.js';
import {itemMesh,ring,beam,glow,spotProp,bell,BELLC,bedProp,log,Bursts,COL} from './props.js';

const $=s=>document.querySelector(s),el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
const LS={get(k,d){try{const v=JSON.parse(localStorage.getItem('nerozlucni3d.'+k));return v??d}catch{return d}},set(k,v){try{localStorage.setItem('nerozlucni3d.'+k,JSON.stringify(v));return true}catch{return false}}};
const opt=Object.assign({sound:true,voice:true,q:'auto',cam:1},LS.get('opt2',{}));if(opt.music===undefined)opt.music=opt.sound;const saveOpt=()=>LS.set('opt2',opt);
const OTHER={z:'v',v:'z'};
const wait=()=>new Promise(r=>setTimeout(r,30));

/* ---------- Vykreslování ---------- */
const touch=matchMedia('(pointer:coarse)').matches;
let Q=opt.q==='auto'?(touch?1:2):+opt.q;
const canvas=$('#stage');let renderer;
try{renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})}catch{$('#load').textContent='Tenhle prohlížeč neumí 3D grafiku. Zkus prosím aktuální Chrome.';throw new Error('WebGL')}
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.92;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;
const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(52,1,.1,420);
let composer,bloom,T,bursts;const DPR=[1,1.5,1.75];let dprK=1;
function setSize(){const w=innerWidth,h=innerHeight,d=Math.min(devicePixelRatio||1,DPR[Q])*dprK;renderer.setPixelRatio(d);renderer.setSize(w,h,false);cam.aspect=w/h;cam.fov=w<h?62:50;cam.updateProjectionMatrix();if(composer){composer.setPixelRatio(d);composer.setSize(w,h)}}
function setQuality(q){Q=q;renderer.shadowMap.enabled=true;if(T){T.grass(q);T.sun.castShadow=q>0}setSize()}
addEventListener('resize',setSize);

/* ---------- Stav hry ---------- */
const S={mode:'menu',me:'z',store:null,net:null,code:'',playing:false,film:null,follow:true,wind:1,peer:{on:false,last:0,buf:[],id:null,film:false}};
const body={z:{x:-2,y:0,z:5,ry:0,vy:0,air:0,sp:0,tr:0},v:{x:2,y:0,z:5,ry:0,vy:0,air:0,sp:0,tr:0}};
const ch={};let boy,animals,time=0;
const other=()=>OTHER[S.me];
const partnerHere=()=>S.mode==='local'||S.peer.on;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

/* ---------- Úkoly ---------- */
const cnt=q=>{let n=0;const p=q.id+':';for(const i of S.store.items)if(i.startsWith(p))n++;return Math.min(n,need(q))};
const isDone=q=>cnt(q)>=need(q);
let cur={key:'',ch:-1,quests:[]},objs=new Map,lastDone=new Set;
function chapterNow(){for(let i=0;i<LAST;i++)if(!CHAPTERS[i].quests.every(isDone))return i;return LAST}
const duo=q=>q.who==='both'||q.who==='any';
// sólo úkoly běží souběžně, společné čekají, až mají oba hotovo
const isOpen=q=>cur.quests.slice(0,cur.quests.indexOf(q)).every(p=>isDone(p)||(!duo(q)&&!duo(p)&&p.who!==q.who));
const mine=q=>q.who===S.me||duo(q);
const QALL={};for(const c of CHAPTERS)for(const q of c.quests)QALL[q.id]=q;
const doneId=id=>isDone(QALL[id]);
const homeReady=()=>doneId('k3f');
const grp=new THREE.Group();scene.add(grp);
const dispose=o=>{grp.remove(o);o.traverse(n=>{n.geometry?.dispose();if(n.material&&n.userData.own)n.material.dispose()})};
const moodNow=()=>{const q=cur.quests.find(q=>!isDone(q)&&isOpen(q)&&q.mood);return q?.mood||CHAPTERS[cur.ch]?.mood||'dusk'};
const DAY=20*6e4,dayT=()=>{const w=+S.store.get('wake',0)||0;return((Date.now()-w)%DAY)/DAY};
function refresh(first){
  if(!S.store)return;
  const c=chapterNow();
  if(c===LAST){let w=wish(S.store.mem),g=0;while(w.quests.every(isDone)&&g++<50){S.store.setMem(S.store.mem+1);w=wish(S.store.mem);if(!first)celebrateMemory()}}
  const w=c===LAST?wish(S.store.mem):CHAPTERS[c],key=c===LAST?'m'+S.store.mem:'c'+c;
  if(key!==cur.key){// dokončení posledního úkolu kapitoly se oslaví ještě před přepnutím
    if(!first)finishQuests();
    for(const o of objs.values())dispose(o.g);objs.clear();const was=cur.ch;cur={key,ch:c,title:w.title,quests:w.quests};lastDone=new Set(w.quests.filter(isDone).map(q=>q.id));grab(false);plateT=0;S.sitT=0;
    if(c!==was&&S.playing&&(!first||!LS.get('seen.'+S.store.slot,[]).includes(c)))playFilm(c,!first)}
  finishQuests(first);
  for(const q of cur.quests){const open=isOpen(q)&&!isDone(q);if(open&&!objs.has(q.id))objs.set(q.id,buildQuest(q));if(!open&&objs.has(q.id)){dispose(objs.get(q.id).g);objs.delete(q.id)}}
  const m=moodNow();setMusicMood(m==='cycle'?'day':m);setRain(m==='storm'?1:0);
  T.setBridge(doneId('k5c'));
  const wed=c===5&&doneId('k6a')&&doneId('k6b')&&doneId('k6c')&&doneId('k6d');if(wed&&!S.wed&&!first&&!S.film){toast('Louka je připravená. Hosté už čekají',1);bursts.emit(Z.wedding.x,Z.wedding.h+3,Z.wedding.z-3,30,[0xff8fa8,0xffe39a,0xffffff],true,2.2);sound('chapter')}S.wed=wed;if(wed&&!doneId('k6g'))setMusicMood('svatba');for(const r of['z','v'])ch[r].wedding(wed);ch.v.belly(c===7&&!doneId('k8f'));
  T.petalA=c===5?1:c===1||c===LAST?.3:0;
  const frac=(cnt(QALL.k3b)+cnt(QALL.k3c)+cnt(QALL.k3d)+cnt(QALL.k3e))/22;let st=c>2||doneId('k3f')?5:Math.floor(frac*4+.001);if(c===6&&!doneId('k7e'))st=3+Math.floor(cnt(QALL.k7e)/4.01);
  if(T.setHome(st,S.store.get('roof',0)|0)&&!first){toast('Domeček roste');bursts.emit(Z.home.x,3.5,Z.home.z,24,[0xffe39a,0xc4f2cd],false,2.2);sound('light')}
  T.cradle.visible=doneId('k9a');
  boy.root.visible=doneId('k8f');
  for(const r of['z','v'])ch[r].outfit(S.store.get('fit.'+r,0)|0);
  // hosté na svatbě a na pikniku
  let seats=null;if(c===5){seats={};for(const q of[QALL.k6a,QALL.k6b])q.animals.forEach((k,i)=>{if(S.store.has(q.id+':'+i))seats[k]=SEATS[k]});if(Object.keys(seats).length)seats.zabka=SEATS.zabka;else seats=null}
  if(c===8&&doneId('k9d')&&!doneId('k9y'))seats=picnic(-9,-39);
  if(!S.film)animals.seat(seats,first);S.seats=seats;S.party=(c===5&&doneId('k6e')&&!(S.sv&&S.sv.ph<2))||(c===8&&!!seats);
  syncDecor();buildGold();S.hudDirty=true}
function finishQuests(quiet){for(const q of cur.quests){if(!isDone(q)||lastDone.has(q.id))continue;lastDone.add(q.id);if(quiet)continue;if(q.rings)S.sv={ph:1,t:0};if(q.id==='k6f'){oslava.salute();oslava.rain(9);ambShot('potlesk',.9);sound('zvony')}toast(q.done||q.title+' ✓',duo(q)?1:0);sound('done');if(duo(q))for(const r of['z','v'])if(r===S.me||partnerHere())bursts.emit(body[r].x,body[r].y+1.6,body[r].z,9,[0xff8fa8,0x8fe3a4,0xffe39a],true);
  (q.say||[]).forEach(([r,t],i)=>S.sayQ.push({id:q.id+'-'+(i+1),r,t}));if(q.type==='sleep'||q.baby)S.sayWait=time+1.2}}
function celebrateMemory(){toast('Nová vzpomínka v kronice',1);sound('chapter');const s=boyStage();if(s!==S.stage&&S.stage!=null)setTimeout(()=>toast('Chlapeček zase kousek povyrostl'),2600);S.stage=s}
const boyStage=()=>{const m=S.store?.mem||0;return m<2?0:m<6?1:m<14?2:3};
// kde se odehrává krok úkolu se střídáním: buď každé místo zvlášť, nebo dvakrát na stejném
const spotI=(q,n)=>q.same?n>>1:n;

function buildQuest(q){const g=new THREE.Group();grp.add(g);const o={g,q,items:[]},own=m=>{m.userData.own=true;return m};
  const G=(m,x,z,dy=0)=>{m.position.set(x,ground(x,z)+dy,z);g.add(m);return m};
  if(q.type==='collect')q.at().forEach(([x,z],i)=>{const it=new THREE.Group(),m=itemMesh(q.item);it.add(m);it.add(glow(COL[q.who],1.5));const r=own(ring(.6,COL[q.who]));r.position.y=-.62;it.add(r);if(q.who===S.me||S.mode==='local'){const b=own(beam(COL[q.who],4.5,.22));b.position.y=-.6;it.add(b)}G(it,x,z,.75);o.items.push({x,z,i,it,m})});
  if(q.type==='meet'||q.type==='hug'||q.type==='sit'){G(own(ring(q.r,COL.both)),...q.pos,.06);G(own(beam(COL.both,12,1)),...q.pos)}
  if(q.type==='plates')o.pl=[-1,1].map((s,i)=>{const x=q.pos[0]+s*q.gap/2,z=q.pos[1],r=own(ring(.85,i?COL.v:COL.z));G(r,x,z,.09);const b=own(beam(i?COL.v:COL.z,7,.5));G(b,x,z);return{x,z,r,b}});
  if(q.type==='dance'){o.r=G(own(ring(q.r,COL.both)),...q.pos,.08);G(own(beam(COL.both,9,.8)),...q.pos)}
  if(q.type==='relay'||q.type==='do'){o.spots=q.at().map(([x,z],i)=>{const p=spotProp(q.prop,q.cols?q.cols[i%2]:q.col||0xffd98a);p.userData.max=q.same?2:1;G(p,x,z);p.rotation.y=i*1.3;return{x,z,p}});o.b=own(beam(COL.both,7,.4));o.r=own(ring(.9,COL.both));g.add(o.b,o.r)}
  if(q.type==='bells'){o.bells=q.at().map(([x,z],i)=>{const b=bell(i);G(b,x,z);b.rotation.y=i*1.571;return{x,z,b}});o.b=own(beam(COL.both,8,.5));g.add(o.b);const R=rng(q.id);let l=-1;o.seq=Array.from({length:q.n},()=>{let k;do k=R()*4|0;while(k===l);return l=k})}
  if(q.type==='carry'){o.obj=q.obj==='log'?log():bedProp(q.obj==='cradle');g.add(o.obj);o.r=G(own(ring(1.6,COL.both)),...q.to,.08);o.cil=G(own(beam(COL.both,12,.9)),...q.to);o.r.visible=o.cil.visible=false;const p=S.store.get('o.'+q.id,null);o.p=p&&isFinite(p.x)&&isFinite(p.z)?{x:p.x,z:p.z}:{x:q.from[0],z:q.from[1]};o.ry=.6;o.halo=own(ring(1.9,COL.both));g.add(o.halo);o.sloup=own(beam(COL.both,12,.9));g.add(o.sloup)}
  if(q.type==='together')o.pts=q.pts.map(([x,z])=>{const r=G(own(ring(q.r,COL.both)),x,z,.1),b=G(own(beam(COL.both,14,1)),x,z);return{x,z,r,b}});
  if(q.type==='find'){const[x,z]=q.at()[0]||[-9,-36];o.h={x,z};o.gt=1}
  if(q.type==='lead'&&mine(q))o.b=G(own(beam(COL[q.who],12,.8)),...q.to);
  if(q.type==='invite')o.marks=q.animals.map(()=>{const b=own(beam(COL[q.who],5,.3));g.add(b);return b});
  return o}

let plateT=0,beatN=-1,beatHit=-1,carrying=null;S.sayQ=[];
const me=()=>body[S.me];
function grab(v,o){if(carrying&&!v&&carrying.both)S.store?.set('o.'+carrying.q.id,{x:+carrying.p.x.toFixed(2),z:+carrying.p.z.toFixed(2)});carrying=v?o:null;if(ch[S.me])ch[S.me].hold=!!v;netDirty=true}
const hint={};function nag(k,m,every=6){if(time-(hint[k]??-99)<every||time-(hint._??-9)<1.2)return;hint[k]=hint._=time;toast(m)}
function doSpot(o,n,r){const q=o.q,p=o.spots[q.type==='do'?n:spotI(q,n)];if(!S.store.add(q.id+':'+n))return;const c=q.prop;sound(c==='work'?'hammer':c==='sprout'?(n%2?'water':'grab'):c==='feeder'?'grab':'light');bursts.emit(p.x,ground(p.x,p.z)+1,p.z,14,COL[r],false);ch[r].hold=false}
let act=null; // {label, fn}
function updateQuests(dt){
  act=null;const A=me(),B=body[other()],here=partnerHere(),ot=other(),local=S.mode==='local',bothIn=(x,z,r)=>dist(A,{x,z})<r&&here&&dist(B,{x,z})<r+(local?3:0);let beatOn=false;S.wind=1;
  if(S.film&&local)return;const missing=()=>here?'Teď ještě '+NAMES[ot]+'.':'Tohle je úkol pro dva. Počkej na '+ACC[ot]+'.';
  for(const o of[...objs.values()]){const q=o.q;
    if(q.type==='collect'){for(const it of o.items){const got=S.store.has(q.id+':'+it.i);it.it.visible=!got;if(got)continue;it.m.rotation.y=time*1.3+it.i;it.m.position.y=Math.sin(time*2+it.i)*.1;
        const tryBy=(r,p)=>{if(Math.hypot(p.x-it.x,p.z-it.z)<1.3&&p.air<1.6){if(q.who===r){S.store.add(q.id+':'+it.i);sound('collect');bursts.emit(it.x,ground(it.x,it.z)+.9,it.z,10,COL[q.who],false);return true}if(r===S.me)nag('own'+q.id,'Tohle sbírá '+NAMES[q.who]+'.',12)}};
        tryBy(S.me,A)||(local&&tryBy(ot,B))}}
    else if(q.type==='meet'){if(bothIn(...q.pos,q.r)&&dist(A,B)<3.4)S.store.add(q.id+':0');else if(dist(A,{x:q.pos[0],z:q.pos[1]})<q.r)nag('m'+q.id,missing(),14)}
    else if(q.type==='hug'){if(bothIn(...q.pos,q.r)){if(dist(A,B)<2.3){act={label:'Obejmout',fn:()=>emote('hug')};if(ch[S.me].emote==='hug'||ch[ot].emote==='hug')S.store.add(q.id+':0')}}else if(dist(A,{x:q.pos[0],z:q.pos[1]})<q.r)nag('h'+q.id,missing(),14)}
    else if(q.type==='sit'){const inP=bothIn(...q.pos,q.r);if(dist(A,{x:q.pos[0],z:q.pos[1]})<q.r){if(ch[S.me].emote!=='sit')act={label:'Sednout si',fn:()=>emote('sit')};else if(!here||ch[ot].emote!=='sit'&&!local)nag('s'+q.id,missing(),12)}
      if(inP&&ch[S.me].emote==='sit'&&(ch[ot].emote==='sit'||local)){if(local&&ch[ot].emote!=='sit')ch[ot].play('sit',time);S.sitT=(S.sitT||0)+dt;if(Math.random()<dt*1.4)bursts.emit((A.x+B.x)/2,A.y+1.5,(A.z+B.z)/2,1,[0xff8fa8,0x8fe3a4],true);if(S.sitT>q.time)S.store.add(q.id+':0')}else S.sitT=0}
    else if(q.type==='plates'){const on=o.pl.map(p=>[dist(A,p)<.95,here&&dist(B,p)<.95]),ok=(on[0][0]&&on[1][1])||(on[1][0]&&on[0][1]);plateT=clamp(plateT+(ok?dt:-dt*2),0,q.time);
      o.pl.forEach((p,i)=>{const s=on[i][0]||on[i][1];p.r.scale.setScalar(damp(p.r.scale.x,s?1.25:1+.06*Math.sin(time*3),8,dt));p.b.material.uniforms.a.value=(s?1.6:.8)+plateT/q.time*1.6;p.b.scale.y=1+plateT/q.time});
      if(ok&&A.sp<.4)A.ry=dampAng(A.ry,Math.atan2(B.x-A.x,B.z-A.z),4,dt);if(ok&&Math.random()<dt*9)bursts.emit(q.pos[0],ground(...q.pos)+1,q.pos[1],1,[0xff8fa8,0xffe39a],true);
      if(plateT>=q.time){plateT=0;bursts.emit(q.pos[0],ground(...q.pos)+1.5,q.pos[1],34,[0xff8fa8,0x8fe3a4,0xffe39a,0xffffff],true,2.4);if(q.baby){bp.x=q.pos[0];bp.z=q.pos[1]+.3}S.store.add(q.id+':0');return}
      if((on[0][0]||on[1][0])&&!ok)nag('p'+q.id,here?'Na druhé místo patří '+NAMES[ot]+'.':missing(),12)}
    else if(q.type==='do'){let bi=-1,bd=1e9;o.spots.forEach((p,i)=>{const h=S.store.has(q.id+':'+i);p.p.userData.set(h?1:0);if(!h){const d=dist(A,p);if(d<bd){bd=d;bi=i}}});const p=o.spots[bi];if(p){o.b.position.set(p.x,ground(p.x,p.z),p.z);o.r.position.set(p.x,ground(p.x,p.z)+.08,p.z);o.b.material.uniforms.c.value.set(COL[q.who]);if(bd<2.5){if(q.who===S.me)act={label:q.verb,fn:()=>doSpot(o,bi,S.me)};else nag('do'+q.id,'Tohle udělá '+NAMES[q.who]+'.',12)}}}
    else if(q.type==='relay'){const n=cnt(q);o.spots.forEach((p,i)=>p.p.userData.set(q.same?clamp(n-i*2,0,2):i<n?1:0));const r=n%2?'v':'z',p=o.spots[spotI(q,n)];if(p){o.b.position.set(p.x,ground(p.x,p.z),p.z);o.r.position.set(p.x,ground(p.x,p.z)+.08,p.z);o.b.material.uniforms.c.value.set(COL[r]);if(dist(A,p)<2.5){if(r===S.me)act={label:q.verbs[n%2],fn:()=>doSpot(o,n,r)};else nag('l'+q.id+n,here?'Teď je na řadě '+NAMES[r]+'.':missing(),8)}}}
    else if(q.type==='bells'){const n=cnt(q),r=n%2?'v':'z',w=o.seq[n],near=o.bells.reduce((b,p,i)=>dist(A,p)<(b<0?1.7:dist(A,o.bells[b]))?i:b,-1),c={x:o.bells.reduce((a,p)=>a+p.x/4,0),z:o.bells.reduce((a,p)=>a+p.z/4,0)},close=dist(A,c)<9;o.c=c;o.bells.forEach(p=>p.b.userData.tick(time,dt));if(w==null)continue;const p=o.bells[w];
      o.b.visible=local||r!==S.me||!close;const at=close?p:c;o.b.position.set(at.x,ground(at.x,at.z),at.z);o.b.material.uniforms.c.value.set(close?BELLC[w][0]:COL.both);
      if(o.n!==n){o.n=n;o.nt=time}
      if(close&&here){if(r===S.me||local){if(near>=0)act={label:'Zazvonit',fn:()=>{const b=o.bells[near];b.b.userData.ring();bellNote(near);if(near===w){S.store.add(q.id+':'+n);bursts.emit(b.x,ground(b.x,b.z)+1.4,b.z,10,BELLC[near][0],false)}else toast('Tenhle ne. Zkus jiný.')}};if(!local)nag('b'+n,NAMES[ot]+' vidí, na který máš zazvonit.',10)}
        else{act={label:'Napovědět: '+BELLC[w][1],fn:()=>{S.net?.send('tell',{r:S.me,c:w},S.me+'p');subtitle(S.me,'Zazvoň na '+BELLC[w][1]+'!',3)}};nag('b'+n,NAMES[r]+' má zazvonit na '+BELLC[w][1]+'. Napověz!',10)}}else if(close)nag('bb',missing(),14)}
    else if(q.type==='carry')updateCarry(o,q,A,B,here,ot,dt);
    else if(q.type==='together'){const n=cnt(q);o.pts.forEach((p,i)=>{p.r.visible=p.b.visible=i===n});const p=o.pts[n];if(here){if(dist(A,B)>7.5&&T.cur.storm>.3){S.wind=.4;nag('w','Vítr je pro jednoho moc silný. Držte se u sebe.',8)}if(p&&bothIn(p.x,p.z,q.r)){S.store.add(q.id+':'+n);sound('light');bursts.emit(p.x,ground(p.x,p.z)+1.4,p.z,20,COL.both,false,2)}}else if(p&&dist(A,p)<9){S.wind=.4;nag('w2','Sám bouří neprojdeš. '+missing(),12)}}
    else if(q.type==='find'){if(dist(A,o.h)<26)o.ft=(o.ft||0)+dt;if(o.ft>40)nag('fi','Je kousek od tebe. Šipka ti napoví.',30);if((o.gt-=dt)<0){const d=dist(A,o.h);o.gt=clamp(d/9,1.3,5);if(d<26)sound('giggle')}const f=dist(A,o.h)<1.7||(here&&!local&&dist(B,o.h)<1.7);if(f){S.store.add(q.id+':0');boy.play('cheer',time)}}
    else if(q.type==='invite'){let bi=-1,bd=1e9;q.animals.forEach((k,i)=>{const h=S.store.has(q.id+':'+i),c=animals.by[k],b=o.marks[i];b.visible=!h;b.position.set(c.x,ground(c.x,c.z),c.z);if(!h&&dist(A,c)<bd){bd=dist(A,c);bi=i}});o.near=bi;if(bd<2.8){const k=q.animals[bi];if(q.who===S.me)act={label:'Pozvat: '+KINDS[k][0],fn:()=>{S.store.add(q.id+':'+bi);sound('collect');const c=animals.by[k];bursts.emit(c.x,ground(c.x,c.z)+1,c.z,10,[0xff8fa8,0xffe39a],true);toast(KINDS[k][0]+' moc ráda přijde'.replace('ráda',/jezek|jezevec/.test(k)?'rád':'ráda'))}};else nag('i'+q.id,'Tohohle hosta zve '+NAMES[q.who]+'.',12)}}
    else if(q.type==='fetch'){const m=animals.tom;if(m.mode==='follow'&&dist(A,m)<4.5&&cnt(q)<q.n)act={label:'Hodit míček',fn:()=>{throwBall();S.store.add(q.id+':'+cnt(q))}}}
    else if(q.type==='lead'){const t={x:q.to[0],z:q.to[1]},m=animals.tom;if(mine(q)&&dist(A,t)<5&&dist(m,t)<2.2){if(q.solo||(here&&dist(B,t)<6)){S.store.add(q.id+':0');sound('bark')}else nag('le'+q.id,missing(),12)}}
    else if(q.type==='calm'){const t={x:q.at[0],z:q.at[1]},i=S.me==='z'?0:1;if(dist(A,t)<2.6){if(!S.store.has(q.id+':'+i))act={label:'Pohladit Toma',fn:()=>{S.store.add(q.id+':'+i);animals.tom.pet=2;bursts.emit(t.x,ground(t.x,t.z)+1.1,t.z,8,[0xff8fa8],true);sound('hug')}};else if(!S.store.has(q.id+':'+(1-i)))nag('ca',missing(),10)}}
    else if(q.type==='photo'){if(here&&dist(A,B)<3.6)act={label:'Vyfotit se',fn:()=>takePhoto()};else nag('ph',missing(),16)}
    else if(q.type==='dance'){const near=dist(A,{x:q.pos[0],z:q.pos[1]})<q.r;if(bothIn(...q.pos,q.r)){beatOn=true;S.dance=q;beatDraw(q)}else if(near)nag('d'+q.id,missing(),12)}
  }
  const b=$('#beat');if(b.hidden===beatOn)b.hidden=!beatOn;if(!beatOn)S.dance=null}
const BP=1.3,OKNO=.27,dc=(q,r)=>S.store.count(q.id+':'+r);
// srdce se plní; plné a zlaté = klepnout. Zlaté svítí přesně po dobu, kdy se klepnutí počítá
function beatDraw(q){const f=(time%BP)/BP,n=Math.round(time/BP),b=$('#beat'),open=(f>1-OKNO||f<OKNO)&&n!==beatHit,k=f<OKNO?1:f<OKNO+.1?1-(f-OKNO)*7:.3+.7*clamp((f-OKNO-.1)/(1-2*OKNO-.1));$('#bf').style.transform=`scale(${k.toFixed(3)})`;b.classList.toggle('ted',open);
  const nb=Math.floor(time/BP);if(nb!==beatN){beatN=nb;sound('step')}if(f>.45&&f<.6)b.classList.remove('hit','vedle');const d=dc(q,S.me);put('#bcnt',Math.min(d,q.n)+' / '+q.n);put('#btip',d<3?'Klepni, když je srdce plné':d<q.n?'Krásně ti to jde':'Tancujte dál, ať to stihne i '+NAMES[other()])}
function beatTap(){const q=S.dance;if(!q)return;const f=(time%BP)/BP,err=Math.min(f,1-f),n=Math.round(time/BP),b=$('#beat');if(n===beatHit)return;
  if(err<OKNO+.02){beatHit=n;b.classList.remove('vedle');b.classList.add('hit');const k=dc(q,S.me);if(k<q.n)S.store.add(q.id+':'+S.me+k);else nag('dd','Ještě pár kroků pro druhého.',5);if(S.mode==='local'){const o=other(),j=dc(q,o);if(j<q.n)S.store.add(q.id+':'+o+j);ch[o].play('dance',time)}if(ch[S.me].emote!=='dance')emote('dance');else ch[S.me].emoteAt=Math.max(ch[S.me].emoteAt,time-1.2);bursts.emit(me().x,me().y+1.8,me().z,3,[0xff8fa8,0xffe39a],true)}else{b.classList.add('vedle');sound('ui')}}
const VEC={bed:['postel','posteli','ní','ji','ke dveřím domečku'],cradle:['kolébku','kolébce','ní','ji','ke dveřím domečku'],log:['kládu','kládě','ní','ji','ke stržené části mostu']};
function updateCarry(o,q,A,B,here,ot,dt){const p=o.p,iHold=carrying===o,bHold=here&&(S.mode==='local'?iHold:S.peer.grab);const both=iHold&&bHold&&dist(A,B)<7;
  if(both){if(!o.both){o.both=true;sound('grab');nag('cb'+q.id,'Teď pomalu a spolu.',60)}p.x=(A.x+B.x)/2;p.z=(A.z+B.z)/2;o.ry=dampAng(o.ry,Math.atan2(-(B.z-A.z),B.x-A.x),10,dt)}
  else{if(o.both){o.both=false;S.store.set('o.'+q.id,{x:+p.x.toFixed(2),z:+p.z.toFixed(2)})}const r=S.store.get('o.'+q.id,null);if(r&&isFinite(r.x)&&isFinite(r.z)&&!iHold){p.x=damp(p.x,r.x,6,dt);p.z=damp(p.z,r.z,6,dt)}if(iHold){nag('c',here?'Druhý konec chytí '+NAMES[ot]+'.':'Na tohle jsou potřeba dva.',10);if(dist(A,p)>3)grab(false)}}
  o.obj.position.set(p.x,damp(o.obj.position.y,(both?Math.max(A.y,B.y)+.75:height(p.x,p.z)+.3),10,dt),p.z);o.obj.rotation.y=o.ry;o.halo.visible=o.sloup.visible=!both;o.r.visible=o.cil.visible=both;o.halo.position.set(p.x,height(p.x,p.z)+.07,p.z);o.sloup.position.set(p.x,height(p.x,p.z),p.z);
  const st=both?3:iHold?2:dist(A,p)<4.5?1:0;if(st!==o.st){o.st=st;const W=VEC[q.obj],n=NAMES[ot];o.hint=[`Nejdřív dojděte k ${W[1]}. Vede tam šipka a svítí nad ${W[2]} světlo.`,`Teď ${W[3]} oba chyťte: tlačítko „Chytit ${W[0]}“ vpravo dole.`,here?`Držíš jeden konec. Teď čeká na to, až druhý chytí i ${n}.`.replace('Teď čeká na to, až','Počkej, až'):'Na tohle musíte být ve hře oba.',`Máte ji! Doneste ji spolu ${W[4]}, kde svítí světlo.`][st];S.hudDirty=true;if(st&&mine(q))qShow(true,8)}
  if(!iHold&&here&&S.mode==='online'&&S.peer.grab&&dist(B,p)<4)nag('cp'+q.id,NAMES[ot]+' už drží jeden konec. Chyť ten druhý.',12);
  if(iHold)act={label:'Pustit',fn:()=>grab(false)};else if(dist(A,p)<2.8)act={label:{bed:'Chytit postel',cradle:'Chytit kolébku'}[q.obj]||'Chytit kládu',fn:()=>{grab(true,o);sound('grab')}};
  if(both&&Math.hypot(p.x-q.to[0],p.z-q.to[1])<2.6){grab(false);S.store.add(q.id+':0')}}

/* cíl pro šipku a pro „Doveď mě" */
const DOOR=[ROOM.out[0],ROOM.out[1]],DOORI=[ROOM.door[0],ROOM.door[1]];
function rawTarget(){const A=me();let best=null,bd=1e9;const c=(x,z,o)=>{const d=dist(A,{x,z});if(d<bd){bd=d;best={x,z,...o}}};
  for(const o of objs.values()){const q=o.q;if(!mine(q))continue;const n=cnt(q);
    if(q.type==='collect')o.items.forEach(i=>S.store.has(q.id+':'+i.i)||c(i.x,i.z,{stop:.5,min:1.5}));
    else if(q.type==='carry')o.both?c(...q.to,{stop:.6}):c(o.p.x,o.p.z,{stop:2});
    else if(q.type==='do')o.spots.forEach((p,i)=>S.store.has(q.id+':'+i)||c(p.x,p.z,{stop:1.3,min:2}));
    else if(q.type==='relay'){const p=o.spots[spotI(q,n)];if(p)c(p.x,p.z,{stop:1.4,min:2})}
    else if(q.type==='bells'){if(o.c&&dist(A,o.c)>8)c(o.c.x,o.c.z,{stop:1})}
    else if(q.type==='together'){const p=o.pts[n];if(p)c(p.x,p.z,{stop:.8})}
    else if(q.type==='invite')q.animals.forEach((k,i)=>{const a=animals.by[k];S.store.has(q.id+':'+i)||c(a.x,a.z,{stop:1.8,min:2.6})});
    else if(q.type==='lead'){const m=animals.tom;if(m.mode==='lead')c(m.x,m.z,{stop:2,min:4})}
    else if(q.type==='calm')c(...q.at,{stop:1.6,min:2.4});
    else if(q.type==='fetch'){const m=animals.tom;if(m.mode==='follow')c(m.x,m.z,{stop:2,min:4})}
    else if(q.type==='sleep')c(...ROOM.bed,{stop:.9,min:1.4,in:true});
    else if(q.type==='find'){if(o.ft>40)c(o.h.x,o.h.z,{stop:1.2,min:1.5});else if(dist(A,o.h)>13)c(o.h.x+4,o.h.z+3,{stop:2,min:8})}
    else if(q.type==='photo'){if(partnerHere())c(body[other()].x,body[other()].z,{stop:1.5})}
    else if(q.type==='plates'){const i=partnerHere()&&dist(body[other()],o.pl[S.me==='z'?0:1])<.95?1:0,p=o.pl[S.me==='z'?i:1-i];c(p.x,p.z,{stop:.3,min:1.2})}
    else if(q.pos)c(...q.pos,{stop:.9})}
  return best}
function target(){const A=me(),t=rawTarget(),ins=inside(A.z);if(!t){return null}
  if(!!t.in!==ins){const d=ins?DOORI:DOOR;return{x:d[0],z:d[1],stop:.7,door:true,min:1.4,d:dist(A,{x:d[0],z:d[1]})}}return{...t,d:dist(A,t)}}

/* ---------- Domov: dveře, postel, noc ---------- */
function fade(fn){if(S.fade)return;S.fade=true;const f=$('#fade');f.classList.add('on');input.reset();setTimeout(()=>{fn();camSnap=true;setTimeout(()=>{f.classList.remove('on');S.fade=false},130)},260)}
function goDoor(){const ins=inside(me().z);if(!ins&&!homeReady())return;go=null;fade(()=>{const t=ins?[DOOR[0],DOOR[1]+1]:[DOORI[0],DOORI[1]-.7],put=r=>{const b=body[r],s=r===S.me?0:.9;b.x=t[0]+s;b.z=t[1];b.gy=null;b.air=0;b.vy=0;b.ry=ins?0:Math.PI;b.p=null};put(S.me);if(S.mode==='local'&&S.follow)put(other());vx=vz=0;input.yaw=ins?0:.35;if(!ins)updateFrames();netDirty=true})}
function updateFrames(){const l=photos();T.frames.forEach((f,i)=>{const p=l[i];if(!p||f.userData.t===p.t)return;f.userData.t=p.t;const im=new Image;im.onload=()=>{const t=new THREE.Texture(im);t.colorSpace=THREE.SRGBColorSpace;t.needsUpdate=true;f.material.map=t;f.material.color.set(0xffffff);f.material.needsUpdate=true};im.src=p.d})}
const bedPos=r=>[ROOM.bed[0]+(r==='z'?-.46:.46),ROOM.bed[1]+.95];
function lieDown(r){const b=body[r],p=bedPos(r);b.x=p[0];b.z=p[1];b.ry=0;b.sp=0;vx=vz=0;ch[r].play('lie',time);if(r===S.me){go=null;emoteN++;S.lastE='lie';netDirty=true;S.lieT=0}}
function standUp(){const c=ch[S.me],b=me();if(c.emote==='lie'){b.x=ROOM.bed[0]+1.55;b.z=ROOM.bed[1]+(S.me==='z'?.2:1.1);b.gy=null}c.emote='';netDirty=true}
function homeTick(dt){const A=me(),ins=inside(A.z);
  if(S.night){const n=S.night;n.t+=dt;if(n.t>2.6&&!n.done){n.done=true;const q=cur.quests.find(q=>q.type==='sleep'&&isOpen(q)&&!isDone(q));S.store.set('wake',Date.now());if(S.me==='z'||S.mode==='local'||!S.peer.on)S.store.set('day',(S.store.get('day',1)|0)+1);n.q=q}
    if(n.t>5.4){S.night=null;$('#night').classList.remove('on');for(const r of S.mode==='local'?['z','v']:[S.me]){ch[r].emote='';body[r].x=ROOM.bed[0]+1.55;body[r].z=ROOM.bed[1]+(r==='z'?.2:1.2);body[r].gy=null}S.snapMood=true;netDirty=true;input.enabled=true;if(n.q)S.store.add(n.q.id+':0');else toast('Den '+(S.store.get('day',1)|0),1)}return}
  if(ch[S.me].emote==='lie'){S.lieT=(S.lieT||0)+dt;const o=ch[other()],q=cur.quests.find(q=>q.type==='sleep'&&isOpen(q)&&!isDone(q));if(S.mode==='local'&&S.lieT>.5&&o.emote!=='lie')lieDown(other());
    if(S.lieT>1.8&&partnerHere()&&o.emote==='lie')return startNight();
    if(!q&&S.mode==='online')act={label:'Usnout',fn:startNight};else if(q&&!partnerHere())nag('sl','Usínat se bude ve dvou. Počkej na '+ACC[other()]+'.',12);return}
  if(ins){if(dist(A,{x:DOORI[0],z:DOORI[1]})<1.25)act={label:'Jít ven',fn:goDoor};else if(dist(A,{x:ROOM.bed[0],z:ROOM.bed[1]})<2.1&&A.x>ROOM.bed[0]+.5)act={label:'Lehnout si',fn:()=>lieDown(S.me)}}
  else if(homeReady()&&dist(A,{x:DOOR[0],z:DOOR[1]})<1.7&&!carrying&&(!act||/Obejm|Pochov|Pohlad/.test(act.label)))act={label:'Vejít domů',fn:goDoor}}
function startNight(){S.night={t:0};const n=$('#night');n.classList.add('on');$('#nightT').textContent=partnerHere()?'Dobrou noc':'Dobrou noc, '+(S.me==='z'?'Zajíčku':'Veveruško');sound('sleep');input.enabled=false}

/* ---------- Pes Tom a zvířátka ---------- */
let tomT=0,wasStorm=false;
function throwBall(){const A=me();animals.throwBall(A.x,A.z,A.ry);ch[S.me].play('wave',time);sound('jump');setTimeout(()=>sound('bark'),350)}
function npcTick(dt){if((tomT-=dt)>0)return;tomT=.4;const m=animals.tom,open=[...objs.values()].map(o=>o.q),q=open.find(q=>['lead','fetch','calm'].includes(q.type)&&mine(q))||open.find(q=>q.rings),A=me();
  if(S.film)return;
  if(q){if(q.type==='lead'){if(m.mode!=='lead'||m.arg?.to!==q.to){animals.callTom('lead',{to:q.to});sound('bark')}}else if(q.type==='calm'){if(m.mode!=='scared')animals.callTom('scared',{at:q.at})}else if(q.rings){if(m.mode!=='rings')animals.callTom('rings',{to:[Z.wedding.x+1.6,Z.wedding.z-2.9],ry:-.9})}else if(!['follow','fetch'].includes(m.mode)){animals.callTom('follow');sound('bark')}m.vis=true;return}
  // po seznámení chodí Tom občas na návštěvu
  const known=doneId('k4e'),home=known&&(cur.ch===8||cur.ch===3),vis=known&&cur.ch!==6&&(home||S.tomUntil>time||(Date.now()%27e4)<95e3);
  if(vis&&(m.mode==='off'||m.mode==='leave'||m.mode==='lead'||m.mode==='scared'||m.mode==='rings')){const off=m.mode==='off';animals.callTom('follow');if(off){sound('bark');toast('Přiběhl Tom')}}
  if(!vis&&(m.mode==='follow'||m.mode==='lead'||m.mode==='scared'||m.mode==='rings')){const a=Math.random()*6.28;animals.callTom('leave',{to:[clamp(A.x+Math.cos(a)*30,-60,60),clamp(A.z+Math.sin(a)*30,-60,60)]})}}

/* zlaté čtyřlístky */
let golds=null;function buildGold(){if(golds||cur.ch<1)return;golds=GOLD().map(([x,z],i)=>{const g=itemMesh('gold');g.position.set(x,ground(x,z)+.65,z);g.add(glow(0xffd23c,1.3));T.land.add(g);return{x,z,i,g}})}
function goldTick(){if(!golds)return;for(const c of golds){const h=S.store.has('g:'+c.i);c.g.visible=!h&&dist(me(),c)<34;if(!c.g.visible)continue;c.g.rotation.y=time*1.5;if(dist(me(),c)<1.3&&me().air<1.6){S.store.add('g:'+c.i);const n=S.store.count('g:');sound('light');bursts.emit(c.x,c.g.position.y+.4,c.z,16,0xffd23c,false);const u=Object.values(DECOR).find(d=>d[2]===n);toast(u?'Odemklo se: '+u[0]:'Zlatý čtyřlístek '+n+' z 20',u?1:0)}}}

/* ---------- Domov: nábytek ---------- */
const decor=new Map;
function syncDecor(){if(!S.store)return;let ch2=false;for(const k in S.store.reg){if(!k.startsWith('d.'))continue;const v=S.store.reg[k].v,has=decor.get(k);if(v&&Object.hasOwn(DECOR,v.t)&&isFinite(v.x)&&isFinite(v.z)&&isFinite(v.r)){if(!has&&decor.size<40){const g=makeDecor(v.t);g.position.set(v.x,ground(v.x,v.z),v.z);g.rotation.y=v.r;scene.add(g);decor.set(k,{g,v,c:['fence','bench','swing','arch','bed'].includes(v.t)?null:addCol(v.x,v.z,.35)});ch2=true}}else if(has){scene.remove(has.g);if(has.c)has.c.r=-9;decor.delete(k);ch2=true}}if(ch2)navReset()}
const atHome=()=>doneId('k3g')&&!inside(me().z)&&dist(me(),Z.home)<17;
function placeDecor(t){const A=me(),x=A.x+Math.sin(A.ry)*1.7,z=A.z+Math.cos(A.ry)*1.7;$('#dDecor').close();if(!atHome())return toast('Věci se staví jen u domečku.');if(decor.size>=30)return toast('Zahrádka je plná. Nejdřív něco seber.');if(blocked(x,z)||dist({x,z},{x:Z.home.x,z:Z.home.z-4.6})<3.7||dist({x,z},{x:DOOR[0],z:DOOR[1]})<1.6)return toast('Sem se to nevejde. Popojdi kousek.');
  S.store.set('d.'+Date.now().toString(36)+S.me,{t,x:+x.toFixed(2),z:+z.toFixed(2),r:+(A.ry+Math.PI).toFixed(2)});syncDecor();sound('hammer');bursts.emit(x,ground(x,z)+.6,z,10,0xffe39a,false)}
function extraActions(){goldTick();if(act||S.night)return;sideAct();if(act)act.soft=true}
function sideAct(){const A=me();
  for(const[k,d]of decor)if(dist(A,{x:d.v.x,z:d.v.z})<1.1){act={label:'Sebrat: '+DECOR[d.v.t][0].toLowerCase(),fn:()=>{S.store.set(k,null);syncDecor();sound('grab')}};return}
  const m=animals.tom;if(m.mode==='follow'&&dist(A,m)<2.3&&A.sp<1){act=(Math.floor(time/6)%2)?{label:'Hodit míček',fn:throwBall}:{label:'Pohladit Toma',fn:()=>{m.pet=2.5;sound('bark');bursts.emit(m.x,m.y+1.1,m.z,7,[0xff8fa8],true)}};return}
  if(boy.root.visible&&dist(A,bp)<1.5&&!hiding()){act={label:'Pochovat',fn:()=>{boy.play('cheer',time);emote('heart');sound('giggle');bursts.emit(bp.x,bp.y+1.1,bp.z,8,[0xff8fa8,0x8fe3a4],true)}};return}
  if(partnerHere()&&dist(A,body[other()])<2&&A.sp<1)act={label:'Obejmout',fn:()=>emote('hug')}}

/* ---------- Gesta ---------- */
let emoteN=0;
const NEAR={hug:['objetí','🤗 Posílám ti velké objetí.'],kiss:['pusu','💋 Posílám ti pusu.']},KE={z:'k němu',v:'k ní'},BLIZKO=1.25;
// objetí a pusa potřebují druhého hned vedle sebe: kousek dojde postava sama, z dálky se hra nejdřív zeptá
function emote(e){const A=me(),B=body[other()];if(NEAR[e]&&!carrying&&ch[S.me].emote!=='lie'){if(S.want?.e===e)return;const far=!partnerHere()||inside(A.z)!==inside(B.z)||dist(A,B)>2.8;if(far)return askNear(e);if(dist(A,B)>BLIZKO)return comeTo(e)}doEmote(e)}
function doEmote(e){S.want=null;ch[S.me].play(e==='bye'?'wave':e,time);emoteN++;S.lastE=e;netDirty=true;go=null;const A=me(),B=body[other()];
  if(NEAR[e]&&partnerHere()){if(S.mode==='local')B.p=null;if(ch[other()].emote!=='lie')ch[other()].play(e,time);hugFx(A,B,e)}
  if(e==='heart')bursts.emit(A.x,A.y+2,A.z,8,[0xff8fa8,0x8fe3a4],true);hail(S.me,e,emoteN)}
function comeTo(e){S.want={e,t:0,n:0};netDirty=true}
function wantTick(dt){const w=S.want;if(!w)return;const A=me(),B=body[other()];w.t+=dt;if(!partnerHere()||S.film||S.night||S.fade&&!w.door||carrying||w.t>45){S.want=null;return}
  if(inside(A.z)!==inside(B.z)){w.door=true;if(!go){const d=inside(A.z)?DOORI:DOOR;if(!goTo(d[0],d[1],{stop:.7,mark:false,door:true}))S.want=null}return}
  const d=dist(A,B);if(d<BLIZKO){go=null;vx*=.5;vz*=.5;if(A.sp<.45)doEmote(w.e);return}
  if((w.n-=dt)<0||!go){w.n=.45;if(!goTo(B.x,B.z,{stop:1.05,mark:false})){S.want=null;toast('Tam se teď nedá dojít.')}}}
function askNear(e){const o=other(),n=NEAR[e],here=partnerHere(),D=$('#dNear');D.className=S.me;$('#nT').textContent=here?'Kousek od sebe':'Každý jinde';
  $('#nP').textContent=here?NAMES[o]+(inside(me().z)!==inside(body[o].z)?' je za dveřmi domečku.':(dist(me(),body[o])>28?' je až na druhém konci lesa.':' je o pár kroků dál.'))+' Dojdeš '+KE[o]+' pro '+n[0]+'?':NAMES[o]+' tu zrovna není. Můžeš '+(o==='v'?'jí':'mu')+' ale nechat '+n[0]+' ve zprávách.';
  const y=$('#nY');y.textContent=here?'Dojít '+KE[o]:'Nechat '+n[0];$('#nN').textContent=here?'Zůstat tady':'Počkám';sound('ui');
  y.onclick=()=>{D.close();if(!partnerHere()){S.store.say(S.me,n[1]);bub[S.me]={x:n[1],t:time+5};renderLog();sendState(true);sound('light')}else comeTo(e)};$('#nN').onclick=()=>D.close();if(!D.open)D.showModal()}
/* krátká slova ke gestům: bublina nad hlavou, a když je nahrávka, i hlas */
const HAIL={z:{wave:['Ahoj, Veveruško.'],hug:['Pojď sem ke mně.'],heart:['Mám tě rád.','Miluju tě.'],kiss:['Ještě jednu.'],dance:['Smím prosit?'],sit:['Pojď si sednout vedle mě.'],bye:['Zatím ahoj. Budu tu na tebe čekat.']},
  v:{wave:['Ahoj, Zajíčku.'],hug:['Pojď, obejmu tě.'],heart:['Mám tě ráda.','Miluju tě.'],kiss:['Ta byla hezká.'],dance:['Tak pojď, zatancujem si.'],sit:['Sedni si ke mně.'],bye:['Zatím ahoj. Brzy se uvidíme.']}};
let hailT={z:-99,v:-99};
function hail(r,e,n=0,late){if(e==='kiss'&&!late){setTimeout(()=>hail(r,e,n,true),1650);return}const l=HAIL[r][e];if(!l||S.dance||S.film||S.night||sayNow||S.sayQ?.length||time-hailT[r]<5||(['dance','sit','hug','kiss'].includes(e)&&!partnerHere()))return;hailT[r]=time;const k=n%l.length,x=l[k],id='g-'+r+'-'+e+(k?k+1:'');bub[r]={x,t:time+3.4+x.length*.06,h:1};if(hasClip(id)&&say1(id,x,r,()=>duck(false)))duck(true)}
/* svatba: po slibu polibek, pak sláva; v noci po svatbě ohňostroj */
const oslava=new Oslava(scene);let ohnT=0,ohnN=0;
function svatbaTick(dt){const s=S.sv,A=me(),B=body[other()];if(s){s.t+=dt;
    if(s.ph===1){if(!S.cine&&s.t<.2)S.cine={t:0,d:60};if(s.t>1&&((!sayNow&&!S.sayQ.length)||s.t>26||S.store.get('o.pusa',0))){if(!S.store.get('o.pusa',0))S.store.set('o.pusa',1);s.ph=2;s.t=0;s.n=0;if(partnerHere()&&dist(A,B)<4&&!carrying&&!S.film){go=null;for(const r of['z','v'])ch[r].play('kiss',time);hugFx(A,B,'kiss')}}}
    else if(s.ph===2){if(!s.n&&s.t>1.05){s.n=1;S.party=true;oslava.salute();oslava.release();oslava.rain(16);ambShot('potlesk');sound('zvony');toast('Ať žijí novomanželé!',1);bursts.emit((A.x+B.x)/2,A.y+1.8,(A.z+B.z)/2,40,[0xff8fa8,0xffb3c4,0x8fe3a4,0xffe39a],true,2.6);for(const r of['z','v'])setTimeout(()=>{if(!ch[r].emote||ch[r].emote==='kiss')ch[r].play('cheer',time)},1700);if(S.cine)S.cine.d=S.cine.t+7}
      for(const[k,t]of[[1,4],[2,7.5],[3,11]])if(s.n===k&&s.t>t){s.n++;oslava.salute();if(k===2)ambShot('potlesk',.7)}if(s.t>16)S.sv=null}}
  if(S.cine){S.cine.t+=dt;const[ix,iy]=readMove();if(S.cine.t>S.cine.d||S.film||S.night||(S.cine.t>.8&&(Math.hypot(ix,iy)>.08||input.dragging||go)))S.cine=null}
  const cn=!!S.cine;if(cn!==S.cn){S.cn=cn;$('#hud').classList.toggle('obrad',cn)}
  // noc po svatbě
  if(S.wed&&doneId('k6g')&&!doneId('k6x')&&!S.film&&!S.night&&ohnN<60){if(!ohnN&&ohnT<=0){toast('Podívejte na oblohu',1);ohnT=1.6;ohnN=1}if((ohnT-=dt)<0){ohnT=.7+Math.random()*1.3;ohnN++;if(!inside(A.z)){const a=input.yaw+Math.PI+(Math.random()-.5)*1.1,d=24+Math.random()*12;oslava.yaw=input.yaw;oslava.rocket(A.x+Math.sin(a)*d,13+Math.random()*6,A.z+Math.cos(a)*d,.9+Math.random()*.4);sound('ohnostroj')}}}
  oslava.update(time,dt,{show:S.wed&&!inside(A.z),party:S.party?(doneId('k6f')||S.dance?2:1):0,at:{x:(A.x+B.x)/2,y:A.y,z:(A.z+B.z)/2}})}
/* kdo spolu mluví, otočí se k sobě; hráč má ale vždycky přednost */
function faceTick(dt){if(S.film||S.night||carrying)return;const A=me(),B=body[other()],pair=partnerHere()&&inside(A.z)===inside(B.z),e=ch[S.me].emote,he=ch[other()].emote,tom=animals.tom;
  // po síti se postavy nesmí překrývat: každý ustoupí o kousek
  if(S.mode==='online'&&pair&&A.sp<.6&&!NEAR[e]&&!NEAR[he]&&e!=='lie'&&he!=='lie'){const q=dist(A,B);if(q<.8){const a=q>.05?Math.atan2(A.x-B.x,A.z-B.z):S.me==='z'?1.57:-1.57,s=Math.min(.8-q,dt*.8);step(A,Math.sin(a)*s,Math.cos(a)*s);netDirty=true}}
  const talk=!!sayNow||bub.z&&time<bub.z.t-1||bub.v&&time<bub.v.t-1,kiss=NEAR[e]||NEAR[he];if(!talk&&!kiss&&!S.dance)return;
  const toTom=sayNow&&/\bTome\b/.test(sayNow.t)&&tom.root.visible&&tom.mode!=='off',d=dist(A,B);
  const turn=(p,r,o,sp)=>{if(p.sp>.45||ch[r].emote==='lie'||p.air>0)return;const w=Math.atan2(o.x-p.x,o.z-p.z),q=p.ry;p.ry=dampAng(p.ry,w,sp,dt);if(r===S.me&&Math.abs(angDiff(q,p.ry))>.004)netDirty=true};
  const aim=r=>toTom&&sayNow.r===r?tom:pair&&d<16&&d>.05?body[r===S.me?other():S.me]:null;
  if(!go&&!plateOn()){const o=aim(S.me);if(o)turn(A,S.me,o,kiss?12:6)}
  if(S.mode==='local'&&!B.p){const o=aim(other());if(o)turn(B,other(),o,kiss?12:6)}
  if(S.dance&&pair&&d<4.5&&d>.1&&!go&&A.sp<1.6&&(e==='dance'||he==='dance')){const q=S.dance.pos,ang=(p,r,o)=>{const ry=Math.atan2(o.x-p.x,o.z-p.z);p.ry=dampAng(p.ry,ry,7,dt)},mv=(p,o,s)=>{const x=(o.x-p.x)/d,z=(o.z-p.z)/d,c=clamp(d-1.25,-.5,1)*1.5,cx=q[0]-(A.x+B.x)/2,cz=q[1]-(A.z+B.z)/2;step(p,(x*c-z*.62+cx*.25)*dt*s,(z*c+x*.62+cz*.25)*dt*s)};ang(A,S.me,B);mv(A,B,1);if(S.mode==='local'){ang(B,other(),A);mv(B,A,1);B.p=null}else netDirty=true;return}
  if(NEAR[e]&&pair&&d>.97&&d<1.8){const s=Math.min(d-.95,dt*(S.mode==='local'?.9:.5));step(A,(B.x-A.x)/d*s,(B.z-A.z)/d*s)}
  // při rozhovoru v příběhu k sobě i dojdou, pokud hráč zrovna nic nedělá
  if(sayNow&&sayNow.id&&!toTom&&pair&&!sayNow.met&&time-sayNow.from>.25){sayNow.met=true;if(d>2.4&&d<11&&!go&&(!e||e==='wave')&&A.sp<.4&&!input.dragging&&!plateOn()){if(goTo(B.x,B.z,{stop:S.mode==='local'?1.6:d/2+.8,mark:false})&&go)go.meet=true}}
  if(go?.meet&&(d<1.8||!talk))go=null}
const plateOn=()=>[...objs.values()].some(o=>o.pl&&o.pl.some(p=>dist(me(),p)<.95));
function hugFx(A,B,e){const fx=()=>bursts.emit((A.x+B.x)/2,A.y+1.7,(A.z+B.z)/2,14,[0xff8fa8,0xffb3c4,0x8fe3a4],true);
  // pusa: srdíčka i mlasknutí přijdou, až když se dotknou (v polovině pohybu)
  if(e==='kiss'){setTimeout(()=>{if(hasShot('pusa'))ambShot('pusa');else sound('hug')},960);setTimeout(fx,1080)}else{sound('hug');fx()}}

/* zvuky míst: lampa, ptáci ve stromech, jezero, potok a sova. Síla podle vzdálenosti */
const KRB=[ROOM.x+2.35,ROOM.z-ROOM.hz+.56];let nearT=0,barkT=0,owlT=0,owlIn=false;function nearTick(night,storm){if(time-nearT<.2)return;nearT=time;const A=me(),off=S.film||S.night;const k=(d,a,b)=>clamp((b-d)/(b-a));
  if(!S.film&&inside(A.z)){setNear({krb:.45+.55*k(Math.hypot(A.x-KRB[0],A.z-KRB[1]),1,6.5)});return}
  if(off){setNear({});return}let l=99,t=99;for(const p of T.lamps)l=Math.min(l,Math.hypot(p.x-A.x,p.z-A.z));for(const p of T.trees)t=Math.min(t,Math.hypot(p[0]-A.x,p[1]-A.z));
  setNear({lampa:storm?0:k(l,1.2,9),ptaci:storm?0:k(t,2.5,14)*clamp((.8-T.cur.stars)/.35),jezero:k(lakeD(A.x,A.z)-14,0,26)*(storm?.5:1),potok:k(Math.abs(riverD(A.x,A.z))-2.5,0,20)*(storm?.6:1)});
  // Tom si občas štěkne radostí, když je poblíž
  const tm=animals.tom;if(time>barkT){const first=!barkT;barkT=time+40+Math.random()*50;if(!first&&!sayNow&&tm.root.visible&&(tm.mode==='follow'||tm.mode==='lead')&&dist(tm,A)<9)sound('bark')}
  const o=animals.by.sova,d=dist(o,A);if(d<14){if(!owlIn&&time>owlT){owlIn=true;owlT=time+14;const v=.35+.65*k(d,3,14);ambShot('sova',v);setTimeout(()=>ambShot('sova',v*.6,.94),2100)}}else if(d>19)owlIn=false}

/* ---------- Pohyb ---------- */
function step(p,dx,dz){const ox=p.x,oz=p.z;p.x+=dx;p.z+=dz;resolve(p);if(blocked(p.x,p.z)){const nx=p.x,nz=p.z;p.x=nx;p.z=oz;if(blocked(p.x,p.z)){p.x=ox;p.z=nz;if(blocked(p.x,p.z)){p.x=ox;p.z=oz}}}}
let vx=0,vz=0,go=null;
// chůze ťuknutím nebo na „Doveď mě": trasa kolem stromů i přes most
function goTo(x,z,opt={}){const A=me(),p=path(A.x,A.z,x,z);if(!p){go=null;return false}const e=p[p.length-1],ed=Math.hypot(e[0]-x,e[1]-z);if(ed>.05&&ed<2.6&&!inside(z))p.push([x,z]);go={p,x,z,stop:opt.stop??.35,t:0,bad:0,door:opt.door};if(opt.mark!==false){tapRing.position.set(x,ground(x,z)+.06,z);tapRing.visible=true;tapRing.userData.t=1}return true}
function guide(){const t=target();if(!t)return;if(ch[S.me].emote==='lie'){if(cur.quests.some(q=>q.type==='sleep'&&isOpen(q)&&!isDone(q)))return;standUp()}hideTip();goTo(t.x,t.z,{stop:t.stop??1,mark:false,door:t.door})}
const tapRing=ring(.55,0xffe39a);tapRing.visible=false;scene.add(tapRing);tapRing.userData.t=0;
function tapAt(px,py){if(!S.playing||S.film||S.night||!input.enabled)return;const nd=new THREE.Vector3(px/innerWidth*2-1,1-py/innerHeight*2,.5).unproject(cam).sub(cam.position).normalize(),p=cam.position.clone();const A=me();
  for(let i=0;i<260;i++){p.addScaledVector(nd,.16);if(inside(A.z)!==inside(p.z)&&i>40)break;if(p.y<=ground(p.x,p.z)+.02){if(Math.hypot(p.x-A.x,p.z-A.z)<42){S.want=null;goTo(p.x,p.z)}return}}}
function moveMe(dt){
  // náklad mohl dokončit protějšek dřív: pustit ho i tady, jinak by se postava jen plazila
  if(carrying&&(isDone(carrying.q)||objs.get(carrying.q.id)!==carrying)){carrying.both=false;grab(false)}
  const A=me(),free=input.enabled&&!S.film&&!S.night&&!S.fade;let[ix,iy]=free?readMove():[0,0];
  let mag=Math.hypot(ix,iy);const max=(carrying?.both?2.4:4.7)*S.wind,sy=Math.sin(input.yaw),cy=Math.cos(input.yaw);let tx=(cy*ix-sy*iy)*max,tz=(-sy*ix-cy*iy)*max,auto=false;
  if(mag>.08){go=null;S.want=null}else if(go&&free){const n=go.p[0],dx=n[0]-A.x,dz=n[1]-A.z,d=Math.hypot(dx,dz),last=go.p.length===1;go.t+=dt;if(d<(last?go.stop:.55)){go.p.shift();if(!go.p.length){if(go.door)goDoor();go=null}}else{const v=max*Math.min(1,last?.35+d*.6:1);tx=dx/d*v;tz=dz/d*v;auto=true;mag=v/max;if(A.sp<.5&&go.t>.6)go.bad+=dt;else go.bad=0;if(go.bad>.8){const p=path(A.x,A.z,go.x,go.z);go.tries=(go.tries||0)+1;if(!p||go.tries>3)go=null;else{go.p=p;go.bad=0}}}}
  if(mag>.08&&(ch[S.me].emote==='sit'||ch[S.me].emote==='lie'))standUp();
  // při nošení se ten, kdo zrovna nejde, nechá vést
  if(carrying?.both&&mag<.08){const B=body[other()],d=dist(A,B);if(d>3.2){tx=(B.x-A.x)/d*2.3;tz=(B.z-A.z)/d*2.3}}
  const k=1-Math.exp(-dt*(mag?12:15));vx+=(tx-vx)*k;vz+=(tz-vz)*k;const ox=A.x,oz=A.z;
  if(carrying?.both){const B=body[other()],d0=dist(A,B),n={x:A.x+vx*dt,z:A.z+vz*dt},d1=dist(n,B);if((d1>4.2&&d1>d0)||(d1<1.7&&d1<d0)){vx*=.12;vz*=.12}}
  if(ch[S.me].emote!=='lie')step(A,vx*dt,vz*dt);const sp=dt?Math.hypot(A.x-ox,A.z-oz)/dt:0;A.sp=damp(A.sp,sp,14,dt);
  const pr=A.ry;if(mag>.08&&Math.hypot(vx,vz)>.2)A.ry=dampAng(A.ry,Math.atan2(vx,vz),13,dt);A.tr=damp(A.tr,dt?angDiff(pr,A.ry)/dt:0,8,dt);
  // kamera se sama plynule natáčí za postavu, dokud ji hráč neotáčí
  if(free&&mag>.1&&performance.now()/1000-input.lastDrag>.9&&!input.dragging){if(auto){const w=Math.atan2(-vx,-vz);input.yaw=dampAng(input.yaw,w,1.5,dt)}else input.yaw-=ix*dt*(iy<-.5?.5:1.55)}
  if(free&&input.jump&&A.air<=0&&!carrying){A.vy=5.6;A.air=.001;sound('jump');if(ch[S.me].emote)ch[S.me].emote=''}input.jump=false;gravity(A,dt,true)}
function gravity(A,dt,snd){const g=ground(A.x,A.z);if(A.vy||A.air>0){A.vy-=14.5*dt;A.air+=A.vy*dt;if(A.air<=0){A.air=0;A.vy=0;if(snd)sound('land')}}A.gy=A.gy==null||Math.abs(A.gy-g)>3?g:damp(A.gy,g,18,dt);A.y=A.gy+A.air}
const standAt=p=>{for(let i=0;i<12;i++){const a=i*.524+1.57,x=p.x+Math.cos(a)*1.2,z=p.z+Math.sin(a)*1.2;if(!blocked(x,z)&&!W.cols.some(c=>Math.hypot(c.x-x,c.z-z)<c.r+.45))return[x,z]}return[p.x,p.z]};
function moveFollower(dt){const B=body[other()],A=me(),b=ch[other()];if(S.night||b.emote==='lie'){B.sp=0;gravity(B,dt);return}
  let tx=B.x,tz=B.z,stop=.15,run=false,face=null;const Q=S.follow?[...objs.values()]:[];
  if(carrying){const o=carrying,ang=o.fa??=Math.atan2(o.p.z-A.z,o.p.x-A.x),d=Math.atan2(B.z-A.z,B.x-A.x),a=dist(A,B)>.6&&dist(A,B)<5?d:ang;tx=A.x+Math.cos(a)*2.9;tz=A.z+Math.sin(a)*2.9;run=true;stop=.05;b.hold=true}else b.hold=false;
  if(!run)for(const o of Q){const q=o.q;if(o.pl){const i=o.pl.findIndex(p=>dist(A,p)<.95);if(i>=0){tx=o.pl[1-i].x;tz=o.pl[1-i].z;run=true;face=A;if(Math.hypot(tx-B.x,tz-B.z)<.5)B.ry=dampAng(B.ry,Math.atan2(A.x-B.x,A.z-B.z),6,dt)}}
    if(q.type==='relay'){const n=cnt(q);if((n%2?'v':'z')===other()&&o.spots[spotI(q,n)]){const p=o.spots[spotI(q,n)];if(dist(A,p)<16){const w=o.st?.[spotI(q,n)]??((o.st??=[])[spotI(q,n)]=standAt(p));tx=w[0];tz=w[1];run=true;stop=.3;if(dist(B,p)<2.2){o.auto=(o.auto||0)+dt;if(o.auto>.5){o.auto=0;doSpot(o,n,other())}}}}}
    if(q.type==='calm'&&S.store.has(q.id+':'+(S.me==='z'?0:1))&&!S.store.has(q.id+':'+(S.me==='z'?1:0))){tx=q.at[0]+.9;tz=q.at[1]+.7;run=true;stop=.4;if(Math.hypot(tx-B.x,tz-B.z)<.7)S.store.add(q.id+':'+(S.me==='z'?1:0))}}
  if(!run&&S.follow&&!S.want&&!b.emote&&(dist(A,B)>2.8||(A.sp>1&&dist(A,B)>1.3))){const c=Math.cos(A.ry),n=Math.sin(A.ry),s=(B.x-A.x)*c-(B.z-A.z)*n>0?1:-1;const w=innerWidth<innerHeight?1.35:1.85;tx=A.x+c*w*s-n*.15;tz=A.z-n*w*s-c*.15;run=true}
  if(b.emote==='sit'&&dist(A,B)>3.5)b.emote='';
  const d=Math.hypot(tx-B.x,tz-B.z),ox=B.x,oz=B.z;if(run&&d>stop){let gx=tx,gz=tz;if(d>4.5&&!carrying){B.rt=(B.rt||0)-dt;if(!B.p||B.rt<0){B.p=path(B.x,B.z,tx,tz);B.rt=.7}if(B.p?.length){if(Math.hypot(B.p[0][0]-B.x,B.p[0][1]-B.z)<.5)B.p.shift();if(B.p[0])[gx,gz]=B.p[0]}}else B.p=null;
    const dx=gx-B.x,dz=gz-B.z,e=Math.hypot(dx,dz)||1,v=Math.min(d*3,carrying?3.4:d>6?5.9:4.95)*S.wind**.5;step(B,dx/e*Math.min(e,v*dt),dz/e*Math.min(e,v*dt));B.ry=dampAng(B.ry,carrying?Math.atan2(A.x-B.x,A.z-B.z):Math.atan2(dx,dz),9,dt)}
  if(!carrying&&!['hug','kiss','lie'].includes(b.emote)&&ch[S.me].emote!=='lie'){const e=dist(A,B);if(e<.85){const a=e>.05?Math.atan2(B.x-A.x,B.z-A.z):A.ry+1.57,m=Math.min(.85-e,dt*2.5);step(B,Math.sin(a)*m,Math.cos(a)*m)}}
  const slow=run&&d>Math.max(stop,.6)+.3&&Math.hypot(B.x-ox,B.z-oz)<.6*dt;B.stuck=slow?(B.stuck||0)+dt:Math.max(0,(B.stuck||0)-dt);
  if(S.follow&&!carrying&&(dist(A,B)>26||B.stuck>1.8)){B.x=A.x-Math.sin(A.ry)*1.6;B.z=A.z-Math.cos(A.ry)*1.6;if(blocked(B.x,B.z)){B.x=A.x+.1;B.z=A.z}B.gy=null;B.stuck=0;bursts.emit(B.x,A.y+1,B.z,10,0xc4f2cd,false)}
  B.sp=damp(B.sp,dt?Math.hypot(B.x-ox,B.z-oz)/dt:0,12,dt);gravity(B,dt)}
/* protějšek po síti: vyhlazení se zpožděním 160 ms */
function movePeer(dt){const B=body[other()],P=S.peer,b=ch[other()];if(!P.on)return;const t=performance.now()-160,u=P.buf;while(u.length>2&&u[1].t<=t)u.shift();
  if(u.length){let a=u[0],c=u[1],x=a.x,z=a.z,ry=a.ry,air=a.a;if(c&&c.t>a.t){const k=clamp((t-a.t)/(c.t-a.t),0,1.25);x=lerp(a.x,c.x,k);z=lerp(a.z,c.z,k);ry=a.ry+angDiff(a.ry,c.ry)*Math.min(1,k);air=lerp(a.a,c.a,Math.min(1,k))}
    if(Math.hypot(x-B.x,z-B.z)>9||inside(z)!==inside(B.z)){B.x=x;B.z=z;B.gy=null}const ox=B.x,oz=B.z;B.x=damp(B.x,x,20,dt);B.z=damp(B.z,z,20,dt);const pr=B.ry;B.ry=dampAng(B.ry,ry,14,dt);B.tr=damp(B.tr,dt?angDiff(pr,B.ry)/dt:0,8,dt);B.sp=damp(B.sp,dt?Math.hypot(B.x-ox,B.z-oz)/dt:0,8,dt);const g=ground(B.x,B.z);B.gy=B.gy==null?g:damp(B.gy,g,18,dt);const pa=B.air;B.air=damp(B.air,air,22,dt);B.vy=B.air>.08?(B.air-pa)/Math.max(dt,.001):0;B.y=B.gy+B.air}b.hold=P.grab;if(P.lie){B.sp=0;B.ry=0;if(b.emote!=='lie')b.play('lie',time)}else if(b.emote==='lie')b.emote='';if(P.sit&&!b.emote&&B.sp<.5)b.play('sit',time);if(!P.sit&&b.emote==='sit'&&time-b.emoteAt>1)b.emote=''}
/* chlapeček */
let bp0=0;const bp={x:Z.home.x+2,y:0,z:Z.home.z+3,ry:0,sp:0,vy:0,air:0};
const hiding=()=>[...objs.values()].find(o=>o.q.type==='find');
function moveBoy(dt){if(!boy.root.visible)return;const h=hiding(),st=boyStage(),sc=[.42,.52,.64,.76][st];boy.root.scale.setScalar(damp(boy.root.scale.x,sc,3,dt));const A=me();const ox=bp.x,oz=bp.z;
  if(h){bp.x=h.h.x;bp.z=h.h.z;bp.ry=Math.atan2(A.x-bp.x,A.z-bp.z);boy.body.visible=dist(A,bp)<9}
  else{boy.body.visible=true;const B=partnerHere()?body[other()]:A,mx=(A.x+B.x)/2,mz=(A.z+B.z)/2,far=dist(A,B)>9,cx=far?A.x:mx,cz=far?A.z:mz,wx=cx+Math.sin(time*.23)*2,wz=cz+Math.cos(time*.19)*2,d=Math.hypot(wx-bp.x,wz-bp.z);
    if(d>24||inside(A.z)!==inside(bp.z)){const t=inside(A.z)?[ROOM.x+.6,ROOM.z+.6]:blocked(wx,wz)?[A.x,A.z]:[wx,wz];bp.x=t[0];bp.z=t[1]}else if(d>1.2){const s=Math.min(d*1.3,5.2)*dt;step(bp,(wx-bp.x)/d*s,(wz-bp.z)/d*s);if(d>1.6)bp.ry=dampAng(bp.ry,Math.atan2(wx-bp.x,wz-bp.z),5,dt)}}
  if(!h)for(const r of['z','v'])if(ch[r].root.visible){const o=body[r],d=dist(o,bp)||.01;if(d<.95){bp.x+=(bp.x-o.x)/d*(.95-d)*Math.min(1,dt*8);bp.z+=(bp.z-o.z)/d*(.95-d)*Math.min(1,dt*8)}}
  bp.sp=damp(bp.sp,dt?Math.hypot(bp.x-ox,bp.z-oz)/dt:0,8,dt);bp.y=damp(bp.y||0,ground(bp.x,bp.z)+(h?0:.22+.12*Math.sin(time*1.8)),12,dt);boy.root.position.set(bp.x,bp.y,bp.z);boy.root.rotation.y=bp.ry;boy.update(time,dt,Math.min(bp.sp,3))}

/* ---------- Kamera ---------- */
// záběry na začátku kapitol: odkud, kam, na co
const VIEWS={heart:[[7,3.4,11],[-5,2.7,9.5],[0,2.7,0]],lake:[[-8,3.4,21],[5,2.9,22.5],[0,1.1,42]],home:[[1,4.4,-31],[-15,3.2,-34],[-9,3.9,-50]],wedding:[[-42.6,3.1,-9.5],[-41.6,2.1,-17.2],[-42,2.15,-26]],bridge:[[12,4.4,-11],[17.5,4,-20.5],[27,1.6,-27]],hill:[[35,10.4,-31],[47,10.4,-32.5],[45,7.6,-46]]};
const cp=new THREE.Vector3,ct=new THREE.Vector3,v3=new THREE.Vector3;let camSnap=true;
let uPv;
function camera(dt){const w=innerWidth,h=innerHeight,port=w<h;cam.clearViewOffset();
  if(S.mode==='menu'){const a=.18*Math.sin(time*.12)+.05;ct.set(0,1.75,4.4);const r=port?6.9:6.3;cp.set(Math.sin(a)*r,2.25,4.8+Math.cos(a)*r);cam.position.copy(cp);cam.lookAt(ct);if(!port)cam.setViewOffset(w,h,-w*.2,0,w,h);else cam.setViewOffset(w,h,0,-h*.055,w,h);return}
  if(S.film){const f=S.film,V=VIEWS[f.view],k=.5-.5*Math.cos(Math.min(1,(time-f.t0)/26)*Math.PI);cp.set(lerp(V[0][0],V[1][0],k),lerp(V[0][1],V[1][1],k),lerp(V[0][2],V[1][2],k));cp.y=Math.max(cp.y,height(cp.x,cp.z)+1.4);ct.set(...V[2]);if(port){v3.copy(cp).sub(ct).multiplyScalar(1.12);cp.copy(ct).add(v3)}cam.position.copy(cp);cam.lookAt(ct);if(!port&&h<=470)cam.setViewOffset(w,h,-w*.23,0,w,h);else cam.setViewOffset(w,h,0,h*(port?.17:.13),w,h);camSnap=true;return}
  if(inside(me().z)){const A=me(),d=port?8.6:7.4,p=clamp(input.pitch+.38,.38,1.0);v3.set(clamp(A.x-ROOM.x,-1.6,1.6)+ROOM.x,.95,clamp(A.z-ROOM.z,-1.1,1.1)+ROOM.z);if(camSnap)ct.copy(v3);else ct.lerp(v3,1-Math.exp(-dt*6));cp.set(ct.x+Math.sin(input.yaw)*Math.cos(p)*d,ct.y+Math.sin(p)*d,ct.z+Math.cos(input.yaw)*Math.cos(p)*d);if(camSnap)cam.position.copy(cp);else cam.position.lerp(cp,1-Math.exp(-dt*14));camSnap=false;cam.lookAt(ct);T.roomCam(input.yaw);return}
  if(S.cine){const A=me(),B=partnerHere()?body[other()]:A,t=S.cine.t,a=.42*Math.sin(t*.19),r=(port?8:5.6)-1.6*clamp(t/12)+2.4*(S.sv?.ph===2?clamp((S.sv.t-1)/4):0);v3.set((A.x+B.x)/2,(A.y+B.y)/2+1.5,(A.z+B.z)/2);ct.lerp(v3,1-Math.exp(-dt*3));cp.set(ct.x+Math.sin(a)*r,ct.y+.75+.12*r*clamp(t/10),ct.z+Math.cos(a)*r);cam.position.lerp(cp,1-Math.exp(-dt*2.2));cam.lookAt(ct);input.yaw=a;return}
  const A=me(),d=input.dist*(port?1.14:1),p=input.pitch;v3.set(A.x,A.y-A.air*.45+1.45,A.z);
  // kamera se u domečku stáčí tak, aby nevlezla do kmene
  {const hx=Z.home.x-A.x,hz=Z.home.z-4.6-A.z,D=Math.hypot(hx,hz),HR=4.9;if(D<HR+d*Math.cos(p)){const a=angDiff(Math.atan2(hx,hz),input.yaw),lim=Math.asin(Math.min(1,HR/D));if(Math.abs(a)<lim)input.yaw+=(a<0?-1:1)*Math.min(lim-Math.abs(a),camSnap?9:dt*3.2)}}if(carrying?.both){const B=body[other()];v3.x=(A.x+B.x)/2;v3.z=(A.z+B.z)/2}
  if(camSnap){ct.copy(v3)}else ct.lerp(v3,1-Math.exp(-dt*13));
  cp.set(ct.x+Math.sin(input.yaw)*Math.cos(p)*d,ct.y+Math.sin(p)*d,ct.z+Math.cos(input.yaw)*Math.cos(p)*d);const g=Math.max(height(cp.x,cp.z),-.7)+.45;if(cp.y<g)cp.y=g;
  if(camSnap)cam.position.copy(cp);else cam.position.lerp(cp,1-Math.exp(-dt*18));camSnap=false;cam.lookAt(ct)}

/* ---------- Síť ---------- */
let netDirty=false,lastP=0,lastS=0,sPend=false;const joinT=Date.now();
function sendPresence(force){if(!S.net?.online)return;const t=performance.now(),A=me(),mv=A.sp>.05||A.air>0,gap=netDirty||force?70:mv?105:1100;if(t-lastP<gap)return;lastP=t;netDirty=false;S.net.send('p',{r:S.me,x:+A.x.toFixed(2),z:+A.z.toFixed(2),y:+angDiff(0,A.ry).toFixed(2),a:+A.air.toFixed(2),e:S.lastE||'',en:emoteN,si:ch[S.me].emote==='sit'?1:ch[S.me].emote==='lie'?2:0,h:carrying?1:0,j:joinT,f:S.film?1:0,g:S.store.digest()},S.me+'p')}
function sendState(now){if(!S.net)return;sPend=true;if(now)lastS=0}
function netTick(){if(S.mode!=='online'||!S.net)return;const si=ch[S.me].emote==='sit'||ch[S.me].emote==='lie';if(si!==S.wasSit){S.wasSit=si;netDirty=true}sendPresence();const t=performance.now();if(sPend&&S.net.online&&t-lastS>700){lastS=t;sPend=false;S.net.send('s',{r:S.me,st:S.store.json()},S.me+'s',true)}
  if(S.peer.on&&t-S.peer.last>7500)peerGone();if(t-(S.aT||0)>500){S.aT=t;aloneTick()}}
function peerGone(){S.peer.on=false;S.peer.buf=[];S.peer.grab=false;ch[other()].root.visible=false;toast(NAMES[other()]+' se na chvíli vzdálil'+(other()==='v'?'a':'')+'.');S.hudDirty=true}
const fin=(v,m=200)=>typeof v==='number'&&isFinite(v)&&Math.abs(v)<m;
function onNet(o){
  if(o.k==='s'){const n=S.store.merge(o.st);if(n.mem||n.items.length||n.regs.length){const f=n.items.filter(i=>/^(k|m)\d/.test(i));if(f.length&&S.peer.on)sound('collect');if(n.mem&&S.synced)celebrateMemory();refresh(!S.synced)}S.synced=true;
    for(const m of n.msgs)if(m.r!==S.me)gotMsg(m);if(n.msgs.length)renderLog();return}
  if(o.r!=='z'&&o.r!=='v')return;
  if(o.k==='bye'){if(S.peer.on&&S.peer.id===o.id)peerGone();return}
  if(o.k==='tell'){const c=BELLC[o.c|0];if(c)subtitle(o.r,'Zazvoň na '+c[1]+'!',3);return}
  if(o.k!=='p'||!fin(o.x)||!fin(o.z)||!fin(o.y,9)||!fin(o.a,9))return;
  if(o.r===S.me){if(o.j<joinT||(o.j===joinT&&o.id<S.net.id)){toast(NAMES[S.me]+' už v lese je. Hraješ za druhou postavu.');switchRole(other())}else{sendPresence(true)}return}
  const P=S.peer;if(!P.on||P.id!==o.id){const fresh=!P.on;P.on=true;P.id=o.id;P.buf=[];P.en=o.en;body[o.r].x=o.x;body[o.r].z=o.z;body[o.r].gy=null;ch[o.r].root.visible=true;if(fresh){toast(NAMES[o.r]+' je tady s tebou.',1);sound('hug')}sendState(true);sendPresence(true);S.hudDirty=true}
  P.last=performance.now();P.buf.push({t:P.last,x:o.x,z:o.z,ry:o.y,a:o.a});if(P.buf.length>12)P.buf.shift();P.grab=!!o.h;P.film=!!o.f;P.sit=o.si===1;if(o.g===S.store.digest())P.dt=0;else{P.dt=P.dt||P.last;if(P.last-P.dt>2200){P.dt=P.last;sendState(true)}}P.lie=o.si===2;
  if(o.en!==P.en){P.en=o.en;if(['wave','hug','heart','dance','sit','cheer','kiss','bye'].includes(o.e)){ch[o.r].play(o.e==='bye'?'wave':o.e,time);hail(o.r,o.e,o.en|0);const A=me(),B=body[o.r];if((o.e==='hug'||o.e==='kiss')&&dist(A,B)<3.2){hugFx(A,B,o.e);if(A.sp<.8&&ch[S.me].emote!=='lie'){ch[S.me].play(o.e,time);go=null;S.want=null;netDirty=true}}if(o.e==='heart')bursts.emit(o.x,B.y+2,o.z,8,[0xff8fa8,0x8fe3a4],true)}}}
function switchRole(r){grab(false);const a=body[S.me];S.me=r;const w=LS.get('world',null);if(w&&S.mode==='online')LS.set('world',{...w,role:r});S.peer.on=false;S.peer.buf=[];ch.z.root.visible=ch.v.root.visible=true;if(S.mode==='online')ch[other()].root.visible=false;for(const o of objs.values())dispose(o.g);objs.clear();camSnap=false;refresh(true);sendPresence(true)}

/* ---------- Rozhraní ---------- */
function toast(x,big){const t=el('div','toast'+(big?' big':''),x);const b=$('#toasts');b.append(t);while(b.children.length>3)b.firstChild.remove();setTimeout(()=>t.remove(),big?4200:3400)}
const WAITS=q=>q.who===S.me?'':NAMES[q.who]+': ';
const put=(s,t)=>{const e=$(s);if(e.textContent!==t)e.textContent=t;return e};
// tabulka s úkoly: jeden řádek, po ťuknutí nebo při novém úkolu se rozbalí i popis
let qOpen=false,qWide=0,qUntil=0,qKey='',qN='';
function qShow(on,secs=0){qOpen=on;qUntil=on&&secs?time+secs:0;const Q=$('#quests');Q.classList.toggle('open',on);Q.classList.add('wide');clearTimeout(qWide);qWide=on?-1:setTimeout(()=>{qWide=0;Q.classList.remove('wide')},300);$('#qrow').setAttribute('aria-expanded',on);$('#qmore').inert=!on}
function hudUpdate(){S.hudDirty=false;const open=cur.quests.filter(q=>!isDone(q)&&isOpen(q)),q=open.find(mine),ot=open.filter(q=>!mine(q)),later=!q&&cur.quests.some(q=>!isDone(q)&&mine(q)),n=q?need(q):0,c=n>1?cnt(q)+'/'+n:'';
  $('#quests').className=(q?duo(q)?'both':q.who:'lock')+(qOpen?' open':'')+(qWide?' wide':'');put('#qname',q?q.title:'Máš hotovo');put('#qtitle',cur.title);
  const solo=S.mode==='online'&&!S.peer.on;put('#qhint',q&&duo(q)&&solo?'Tohle zvládnete jen spolu, počká to na vás. Zatím můžeš hledat zlaté čtyřlístky, hrát si s Tomem nebo zařizovat domov.':q?(q.type==='carry'&&objs.get(q.id)?.hint||q.hint):solo?'Svoje máš hotové a uložené. Teď je na řadě '+NAMES[other()]+', klidně až se připojí.':S.mode==='local'?'Teď je na řadě '+NAMES[other()]+'. Přepni se tlačítkem dole.':later?'Dál to půjde společně, až skončí i '+NAMES[other()]+'.':'Chvilku počkej.');
  const e=put('#qcnt',c),k=cur.key+(q?q.id:'-');if(c!==qN&&k===qKey&&c){e.classList.remove('pop');void e.offsetWidth;e.classList.add('pop')}qN=c;
  if(k!==qKey&&!S.film&&!S.night){qKey=k;qShow(true,7)}
  const L=$('#qlist'),sig=ot.map(q=>q.id+cnt(q)).join();if(L._s!==sig){L._s=sig;L.replaceChildren(...ot.map(q=>{const li=el('li',q.who);li.append(el('i'),el('span','',NAMES[q.who]+': '+q.title),el('em','',need(q)>1?cnt(q)+'/'+need(q):''));return li}))}
  const G=$('#qgo');G.hidden=!rawTarget();G.classList.toggle('on',!!go);
  const p=$('#partner');if(S.mode==='local')p.hidden=true;else{p.hidden=false;p.className=S.peer.on?'on':S.net?.online?'wait':'';const on=S.peer.on||S.net?.online;put('#pName',on?NAMES[other()]:'Připojuji…');put('#pMore',on?(S.peer.on?'je tady':'tu není'):'')}
  $('#bHome').hidden=!atHome();const s=$('#bSwitch');s.hidden=S.mode!=='local';s.textContent='Hrát za '+ACC[other()]}
/* rozhovory postav: titulek dole, hlas a pohled na sebe */
let sayNow=null;function subtitle(r,t,d,id){sayNow={r,until:time+(d||Math.max(2.6,t.length*.07)),hold:false,from:time,len:Math.min(d||9,.5+t.length*.055)};const e=$('#say');e.hidden=false;e.className=r;e.firstElementChild.textContent=NAMES[r];e.lastElementChild.textContent=t;if(id&&say1(id,t,r,()=>{if(sayNow?.id===id){sayNow.hold=false;sayNow.until=Math.min(sayNow.until,time+.5)}})){sayNow.id=id;sayNow.hold=true;sayNow.max=time+16;duck(true)}}
function sayTick(){if(sayNow){if(sayNow.hold?time>sayNow.max:time>sayNow.until){sayNow=null;$('#say').hidden=true;duck(false)}else return}
  if(S.film||S.night||!S.sayQ.length||time<(S.sayWait||0))return;const l=S.sayQ.shift();subtitle(l.r,l.t,0,l.id);const c=ch[l.r];if(c.root.visible&&!c.emote&&body[l.r].sp<.5&&/[!?]/.test(l.t))c.play('wave',time-1)}
/* první kroky: tři krátké rady, každá zmizí, jakmile ji hráč použije */
const TIPS=[[()=>touch?'Levým palcem choď. Nebo ťukni na zem a dojdu tam.':'Choď klávesami WASD. Nebo klikni na zem a dojdu tam.',()=>S.moved>5],[()=>touch?'Tahem po pravé straně se rozhlížej, dvěma prsty přibližuj.':'Tažením myši se rozhlížej, kolečkem přibližuj.',()=>Math.abs(input.lastDrag)>0&&S.looked>.5],[()=>'Žlutá šipka ukazuje, kam jít. Zelené tlačítko nahoře tě tam dovede samo.',()=>S.tipT>9]];
function hideTip(){if(S.tip==null)return;S.tip++;S.tipT=0;S.moved=S.looked=0;if(S.tip>=TIPS.length){S.tip=null;LS.set('tut2',1);$('#tip').hidden=true}}
let tl={x:0,z:0,y:0};function tipTick(){if(S.tip==null)return;const e=$('#tip');if(S.film||S.night){e.hidden=true;return}const A=me(),dt=.016;S.moved=(S.moved||0)+Math.min(1,Math.hypot(A.x-tl.x,A.z-tl.z));if(input.dragging)S.looked=(S.looked||0)+Math.abs(input.yaw-tl.y);tl={x:A.x,z:A.z,y:input.yaw};S.tipT=(S.tipT||0)+dt;e.hidden=false;const x=TIPS[S.tip][0]();if(e.firstElementChild.textContent!==x)e.firstElementChild.textContent=x;if(S.tipT>1.2&&TIPS[S.tip][1]())hideTip()}
const nameEls={};
function label(k,pos,h,text,cls){let e=nameEls[k];if(!text){if(e)e.hidden=true;return}if(!e){e=nameEls[k]=el('div',cls);$('#labels').append(e)}v3.set(pos.x,pos.y+h,pos.z).project(cam);const on=v3.z<1&&Math.abs(v3.x)<1.1&&Math.abs(v3.y)<1.1;e.hidden=!on;if(!on)return;if(e._t!==text){e.textContent=text;e._t=text}e.className=cls;e.style.transform=`translate(${((v3.x+1)/2*innerWidth).toFixed(1)}px,${((1-v3.y)/2*innerHeight).toFixed(1)}px) translate(-50%,-100%)`}
const bub={z:null,v:null};
function labels(){const show=S.playing&&!S.film&&!S.night;for(const r of['z','v']){const vis=show&&ch[r].root.visible,b=bub[r];label('b'+r,body[r],2.45,vis&&b&&time<b.t?b.x:'','bubble');label('n'+r,body[r],2.2,vis&&r!==S.me&&!(b&&time<b.t)?NAMES[r]:'','name '+r)}
  const p=$('#pointer'),t=show&&!S.night?target():null;if(!t||t.d<(t.min??3.2)){p.hidden=true;return}p.hidden=false;v3.set(t.x,ground(t.x,t.z)+1.2,t.z).project(cam);let x=v3.x,y=v3.y;const back=v3.z>1;if(back){x=-x;y=-Math.abs(y)-1}const out=back||Math.abs(x)>.86||Math.abs(y)>.72;let a=0;if(out){const k=1/Math.max(Math.abs(x)/.86,Math.abs(y)/.6);x*=k;y*=k;a=Math.atan2(x*innerWidth,y*innerHeight)}else a=Math.PI;
  p.firstElementChild.style.transform=`rotate(${a}rad)`;p.style.transform=`translate(${(x+1)/2*innerWidth}px,${(1-y)/2*innerHeight-(out?0:34)}px)`;p.lastElementChild.style.top=out?'18px':'-38px';p.lastElementChild.textContent=Math.round(t.d)+' m'}
/* film */
function playFilm(i,late){const c=CHAPTERS[i];const start=()=>{if(!S.playing)return;if(late&&(S.sayQ.length||sayNow||S.night)&&(S.filmW=(S.filmW||0)+1)<60){setTimeout(start,500);return}S.filmW=0;S.film={i,p:0,view:c.view,t0:time,pages:[...c.text]};if(i===LAST)S.film.pages.push(...DEDIC);
    if(i===5)animals.seat(SEATS,true);if(i===LAST)animals.seat(picnic(0,4.5),true);
    $('#hud').hidden=true;$('#say').hidden=true;$('#toasts').replaceChildren();$('#film').hidden=false;$('#film').className=c.who;input.enabled=false;input.reset();grab(false);duck(opt.voice);sound('chapter');S.snapMood=true;showPage();$('#fnext').focus({preventScroll:true})};late?setTimeout(start,2600):start()}
const DP=CHAPTERS[LAST].text.length;
function showPage(){const f=S.film,c=CHAPTERS[f.i],ded=f.i===LAST&&f.p>=DP;$('#fwho').textContent=ded?(f.p===DP?'Věnování':''):'Vypráví '+NAMES[c.who];$('#ftitle').textContent=c.title;$('#ftext').textContent=f.pages[f.p];$('#fnext').textContent=f.p<f.pages.length-1?'Dál':f.i===LAST?'Psát dál':'Začít kapitolu';$('#fvoice').textContent=opt.voice?'Vypnout hlas':'Zapnout hlas';
  if(!ded)say1(c.id+'-'+(f.p+1),f.pages[f.p],c.who);else if(f.p===DP)say1('venovani',f.pages[f.p],'z');else hush()}
function nextPage(){const f=S.film;if(!f)return;sound('ui');if(++f.p<f.pages.length)return showPage();endFilm()}
function endFilm(){const f=S.film;if(!f)return;const k='seen.'+S.store.slot,l=LS.get(k,[]);if(!l.includes(f.i)){l.push(f.i);LS.set(k,l)}S.film=null;$('#film').hidden=true;$('#hud').hidden=false;input.enabled=true;duck(false);hush();S.hudDirty=true;S.snapMood=true;animals.seat(S.seats||null,true);if(f.i===0&&!LS.get('tut2',0)){S.tip=0;S.tipT=S.moved=S.looked=0;tl={x:me().x,z:me().z,y:input.yaw}}}
/* zprávy */
let unread=0;const gotMsg=m=>{if(Date.now()-m.t<6e4&&S.peer.on)bub[m.r]={x:m.x,t:time+4+m.x.length*.06};if(!$('#dChat').open){unread++;$('#unread').hidden=false;$('#unread').textContent=unread;sound('msg')}};
function renderLog(){const L=$('#log');L.replaceChildren();if(!S.store.msgs.length)L.append(el('p','empty',S.mode==='local'?'Tady si můžete nechávat vzkazy.':'Zatím tu nic není. Zpráva počká, i když tu druhý zrovna není.'));for(const m of S.store.msgs){const p=el('p',m.r===S.me?'me':'',m.x);p.append(el('time','',new Date(m.t).toLocaleTimeString('cs-CZ',{hour:'2-digit',minute:'2-digit'})));L.append(p)}L.scrollTop=1e6}
/* kronika a fotky */
const photos=()=>LS.get('photos',[]);
function takePhoto(){const hid=[grp,...(golds||[]).map(g=>g.g)].filter(o=>o.visible);hid.forEach(o=>o.visible=false);renderFrame();const c=document.createElement('canvas'),w=canvas.width,h=canvas.height,r=4/3;let sw=w,sh=w/r;if(sh>h){sh=h;sw=h*r}c.width=640;c.height=480;c.getContext('2d').drawImage(canvas,(w-sw)/2,(h-sh)/2,sw,sh,0,0,640,480);hid.forEach(o=>o.visible=true);const l=photos();l.unshift({d:c.toDataURL('image/jpeg',.72),t:Date.now(),c:cur.title});while(l.length>24)l.pop();let ok=true;while(l.length&&!LS.set('photos',l)){if(l.length===1){ok=false;break}l.pop()}
  const f=el('div');f.style.cssText='position:fixed;inset:0;background:#fff;pointer-events:none;z-index:9';document.body.append(f);f.animate([{opacity:.85},{opacity:0}],350).onfinish=()=>f.remove();sound('light');
  // album zvířátek: co je v záběru, to se zapíše
  const neu=[];const see=(k,o)=>{if(!o.root.visible||S.store.has('a:'+k))return;v3.set(o.x,(o.y||0)+.5,o.z);if(v3.distanceTo(cam.position)>17)return;v3.project(cam);if(v3.z<1&&Math.abs(v3.x)<.85&&Math.abs(v3.y)<.85){S.store.add('a:'+k);neu.push(k==='tom'?'Tom':KINDS[k][0])}};if(!inside(me().z)){animals.list.forEach(a=>see(a.k,a));if(animals.tom.mode!=='off')see('tom',animals.tom)}
  toast(neu.length?'Do alba přibyli: '+neu.join(', '):ok?'Fotka je v kronice':'Na další fotku už není místo.');
  const q=cur.quests.find(q=>q.type==='photo'&&isOpen(q)&&!isDone(q));if(q&&partnerHere()&&dist(me(),body[other()])<3.6)S.store.add(q.id+':0')}
const kv=(a,b)=>{const p=el('p','kv');p.append(el('span','',a),el('b','',b));return p};
function openBook(){const B=$('#book');B.replaceChildren();const c=chapterNow();
  if(c>0){const a=el('article');a.append(el('h3','','Co ještě v lese najdete'),kv('Zlaté čtyřlístky',S.store.count('g:')+' z 20'),el('small','','Leží různě po lese. Každých pět odemkne novou věc k domečku.'),kv('Album zvířátek',S.store.count('a:')+' z '+(Object.keys(KINDS).length+1)));const al=el('div','album');for(const k of[...Object.keys(KINDS),'tom']){const h=S.store.has('a:'+k),d=el('span',h?'':'no',(h?(k==='tom'?'🐕':KINDS[k][1]):'❔')+' '+(k==='tom'?'Tom':KINDS[k][0]));al.append(d)}a.append(al,el('small','','Zvířátko přidáš tak, že ho vyfotíš.'));if(c===LAST)a.append(kv('Společné vzpomínky',String(S.store.mem)));if(homeReady())a.append(kv('Společné dny',String(S.store.get('day',1)|0)));B.append(a)}
  CHAPTERS.forEach((x,i)=>{const d=i<c;if(i>c+1)return;const a=el('article',d||i===c?'':'todo');a.append(el('h3','',(i+1)+'. '+(d||i===c?x.title:'Nenapsaná stránka')));a.append(el('p','',d||i===LAST&&c===LAST?x.memory:i===c?'Tuhle kapitolu právě píšete.':'Čeká na vás.'));if(d||i===c&&S.playing){const l=el('div','links'),b=el('button','','Přehrát vyprávění');b.onclick=()=>{$('#dBook').close();playFilm(i)};l.append(b);a.append(l)}B.append(a)});
  if(S.store.mem){const a=el('article');a.append(el('h3','','Poslední vzpomínky'));const n=S.store.mem,l=[];for(let i=n-1;i>=Math.max(0,n-8);i--)l.push(wish(i).title);a.append(el('p','',l.join(', ')+'.'));B.append(a)}
  const a=el('article');a.append(el('h3','','Fotky'));const ps=photos();if(!ps.length)a.append(el('p','','Vyfoť si vzpomínku tlačítkem s foťákem. Uloží se tady v tomhle zařízení a poslední tři visí doma na zdi.'));else{const g=el('div','photos');ps.forEach((p,i)=>{const f=el('figure'),m=el('img');m.src=p.d;m.alt='Fotka: '+p.c;f.append(m);const k=el('figcaption','',new Date(p.t).toLocaleDateString('cs-CZ'));const s=el('button','','Uložit');s.onclick=()=>{const x=el('a');x.href=p.d;x.download='nerozlucni-'+(i+1)+'.jpg';x.click()};k.append(s);f.append(k);g.append(f)});a.append(g)}B.append(a);$('#dBook').showModal();B.parentElement.scrollTop=0}
function openDecor(){const D=$('#decor'),n=S.store.count('g:');D.replaceChildren();for(const k in DECOR){const d=DECOR[k],lk=d[2]&&n<d[2],b=el('button');b.append(el('span','',lk?'🔒':d[1]),lk?d[2]+' zlatých čtyřlístků':d[0]);b.disabled=!!lk;b.onclick=()=>placeDecor(k);D.append(b)}const R=$('#roofs');R.replaceChildren();['Cihlová','Lesní','Fialková','Medová'].forEach((n,i)=>{const b=el('button',(S.store.get('roof',0)|0)===i?'sel':'');b.style.background='#'+ROOFS[i].toString(16).padStart(6,'0');b.setAttribute('aria-label',n+' střecha');b.onclick=()=>{S.store.set('roof',i);refresh();openDecor()};R.append(b)});if(!$('#dDecor').open)$('#dDecor').showModal()}
const inviteUrl=()=>{const u=new URL(location.href);u.search='';u.hash='svet='+S.code+'&za='+other();return u.href};
async function share(){const u=inviteUrl();try{if(navigator.share&&touch){await navigator.share({title:'Nerozluční',text:'Čekám na tebe v našem lese. 🍀',url:u});return}}catch(e){if(e.name==='AbortError')return}try{await navigator.clipboard.writeText(u);toast('Odkaz je zkopírovaný.')}catch{prompt('Zkopíruj si odkaz:',u)}}
/* celá obrazovka */
const D=document,canFull=()=>!!(D.fullscreenEnabled||D.webkitFullscreenEnabled),isFull=()=>!!(D.fullscreenElement||D.webkitFullscreenElement);
async function toggleFull(){const r=D.documentElement;opt.full=!isFull();saveOpt();try{if(isFull())await(D.exitFullscreen||D.webkitExitFullscreen).call(D);else await(r.requestFullscreen||r.webkitRequestFullscreen).call(r,{navigationUI:'hide'})}catch{toast('Tenhle prohlížeč celou obrazovku nepovolil.')}}
function fullUI(){const f=isFull();for(const b of D.querySelectorAll('[data-full]')){b.hidden=!canFull();b.classList.toggle('on',f);b.setAttribute('aria-label',f?'Ukončit celou obrazovku':'Na celou obrazovku')}if($('#dSet').open)openSettings()}
function openSettings(){unlock();const B=$('#settings');B.replaceChildren();const row=(t,opts,curV,fn)=>{const r=el('div','row');r.append(el('b','',t));const o=el('div','opts');opts.forEach(([v,n])=>{const b=el('button',v===curV?'sel':'',n);b.setAttribute('aria-pressed',v===curV);b.onclick=()=>{fn(v);openSettings()};o.append(b)});r.append(o);B.append(r)};
  if(S.playing){if(S.mode==='online'){B.append(el('p','','PIN vašeho světa: '+S.code));const b=el('button','gold','Poslat odkaz protějšku');b.onclick=share;B.append(b)}
    else row('Druhá postava',[[true,'Chodí se mnou'],[false,'Čeká na místě']],S.follow,v=>S.follow=v)}
  if(canFull())row('Celá obrazovka',[[true,'Zapnutá'],[false,'Vypnutá']],isFull(),v=>{if(v!==isFull())toggleFull()});
  row('Hudba',[[true,'Zapnutá'],[false,'Vypnutá']],opt.music,v=>{opt.music=v;setMusic(v);saveOpt()});
  row('Zvuky hry',[[true,'Zapnuté'],[false,'Vypnuté']],opt.sound,v=>{opt.sound=v;setSound(v);saveOpt();sound('light')});
  row('Vypravěč a hlasy',[[true,'Zapnuté'],[false,'Vypnuté']],opt.voice,v=>{opt.voice=voice.on=v;saveOpt();S.vt?.();v?say1('k1e-1','Ahoj. Ty mě… ty mě vidíš?','z'):hush()});
  row('Otáčení pohledu',[[.65,'Pomalé'],[1,'Střední'],[1.5,'Rychlé']],opt.cam,v=>{opt.cam=input.sens=v;saveOpt()});
  row('Kvalita obrazu',[['auto','Sama'],['0','Úsporná'],['1','Střední'],['2','Vysoká']],String(opt.q),v=>{opt.q=v;saveOpt();dprK=1;setQuality(v==='auto'?(touch?1:2):+v)});
  if(S.playing){row('Oblečení',OUTFITS.map((o,i)=>[i,o[2]]),S.store.get('fit.'+S.me,0)|0,v=>{S.store.set('fit.'+S.me,v);refresh()});
    const h=el('button','','Vrátit se k čtyřlístku');h.onclick=()=>{const A=me();grab(false);go=null;ch[S.me].emote='';A.x=0;A.z=4.5;A.gy=null;camSnap=true;$('#dSet').close()};const tu=el('button','','Zopakovat rady k ovládání');tu.onclick=()=>{S.tip=0;S.tipT=S.moved=S.looked=0;$('#dSet').close()};const x=el('button','','Odejít do hlavní nabídky');x.onclick=()=>{S.net?.send('bye',{r:S.me},S.me+'p');S.store.flush();setTimeout(()=>{history.replaceState(null,'',location.pathname+location.search);location.reload()},150)};B.append(h,tu,x)}
  B.append(el('p','',touch?'Levým palcem chodíš, tahem vpravo se rozhlížíš. Ťuknutím na zem tam dojdeš sám.':'WASD nebo šipky chůze, mezerník skok, E akce, myš pohled. Kliknutím na zem tam dojdeš sám.'),el('p','','Hlasy a zvuky lesa: elevenlabs.io'));if(!$('#dSet').open)$('#dSet').showModal()}

/* ---------- Start hry ---------- */
const openStore=slot=>{S.store=new Store(slot+'.2');S.store.onChange=()=>{sendState();refresh()}};
function connect(){const code=S.code;LS.set('world',{code,role:S.me});history.replaceState(null,'',location.pathname+location.search+'#svet='+code+'&za='+S.me);
  const n=S.net=new Net(code,{msg:o=>{if(S.net===n)onNet(o)},state:()=>{if(S.net!==n)return;S.hudDirty=true;if(n.online){sendState(true);sendPresence(true)}}});sendState(true)}
function joinWorld(code){if(code===S.code)return;const old=S.net,st=S.store;old?.send('bye',{r:S.me},S.me+'p');setTimeout(()=>old?.close(),400);S.net=null;st.flush();Object.assign(S.peer,{on:false,id:null,buf:[],grab:false});ch[other()].root.visible=false;
  S.code=code;S.synced=false;openStore(code);S.store.merge(st.json(),true);S.store.flush();connect();S.alone=performance.now();S.waited=false;refresh(true);drawWait()}
function aloneTick(){if(S.mode!=='online'||!S.net)return;const t=performance.now();if(S.peer.on){S.alone=t;S.met=true;if(!S.store.get('spolu',0))S.store.set('spolu',1);if($('#dWait').open)$('#dWait').close();return}
  if(!S.net.online)return;const w=t-S.alone;
  if(w>12000&&!S.waited&&!S.met&&S.store.get('spolu',0)&&!S.film){S.waited=true;toast('Hraješ teď sám za sebe. Společné úkoly na '+ACC[other()]+' počkají.')}
  if(w>12000&&!S.waited&&!S.met&&!S.film&&!S.night&&!document.querySelector('dialog[open]')){S.waited=true;openWait()}
  if($('#dWait').open)drawWait()}
function drawWait(){put('#wName','Čekáš na '+ACC[other()]);put('#wCode',S.code);const i=S.net?.info||{ok:0,all:0};put('#wNet',i.ok?`Tvůj telefon je připojený (${i.ok} ze ${i.all} serverů).`:S.net?.online?'Ověřuji spojení…':'Tvůj telefon se zatím nepřipojil. Zkontroluj internet.');$('#wNet').className=i.ok?'ok':''}
function openWait(){drawWait();$('#wIn').value='';$('#wErr').hidden=true;if(!$('#dWait').open)$('#dWait').showModal()}
function start(mode,role,code){window.hraje=true;unlock();setSound(opt.sound);setMusic(opt.music);playMusic();S.mode=mode;S.me=role;S.code=code||'';openStore(mode==='local'?'spolu':code);
  if(mode==='online'){connect();S.alone=performance.now()}
  const c=chapterNow(),p=CHAPTERS[c].spawn;for(const r of['z','v']){const b=body[r],s=r==='z'?-1:1;const q=p||(mode==='local'?[role==='z'?-40+s:40+s,20]:r==='z'?[-40,20]:[40,20]);b.x=q[0]+(p?s:0);b.z=q[1];b.gy=null;b.ry=Math.atan2(-b.x,-b.z)}
  T.setBridge(doneId('k5c'));navReset();ch[other()].root.visible=mode==='local';input.yaw=me().ry+Math.PI;camSnap=true;S.playing=true;S.stage=boyStage();
  document.body.classList.remove('in-menu');$('#menu').hidden=true;$('#hud').hidden=false;input.enabled=true;cur={key:'',ch:-1,quests:[]};refresh(true);renderLog();S.snapMood=true;
  try{if(touch&&opt.full!==false&&!isFull()&&document.documentElement.requestFullscreen)document.documentElement.requestFullscreen({navigationUI:'hide'}).catch(()=>{})}catch{}
  navigator.wakeLock?.request('screen').catch(()=>{});navigator.storage?.persist?.().catch(()=>{})}
let pend={kind:'join',code:''};
function menu(){const show=id=>{for(const s of['mHome','mRole'])$('#'+s).hidden=s!==id};
  const w=LS.get('world',null),h=new URLSearchParams(location.hash.slice(1)),hc=cleanCode(h.get('svet')),hr=h.get('za');
  if(w&&cleanCode(w.code)){const b=$('#mCont');b.hidden=false;const pin=w.code.length===4;b.textContent='Pokračovat jako '+NAMES[w.role==='v'?'v':'z']+(pin?', PIN '+w.code:' ve starém lese');b.className=pin?'gold':'';b.onclick=()=>start('online',w.role==='v'?'v':'z',cleanCode(w.code));if(pin)$('#mNew').className='';else $('#mNew').after(b)}
  const role=(k,code='')=>{pend={kind:k,code};$('#codeRow').hidden=k!=='join';$('#codeErr').hidden=true;$('#codeIn').value=code;document.querySelectorAll('[data-role]').forEach(b=>b.classList.toggle('sel',!!code&&b.dataset.role===hr));show('mRole')};
  for(const b of D.querySelectorAll('[data-full]'))b.onclick=toggleFull;for(const e of['fullscreenchange','webkitfullscreenchange'])D.addEventListener(e,fullUI);fullUI();
  for(const b of document.querySelectorAll('[data-set]'))b.onclick=openSettings;const vt=()=>{const b=$('#mVoice');b.textContent='Vypravěč: '+(opt.voice?'zapnutý':'vypnutý');b.setAttribute('aria-pressed',opt.voice)};vt();S.vt=vt;$('#mVoice').onclick=()=>{opt.voice=!opt.voice;voice.on=opt.voice;saveOpt();vt();unlock();if(opt.voice)say1('k1e-1','Ahoj. Ty mě… ty mě vidíš?','z');else hush()};
  $('#mNew').onclick=()=>role('join');$('#mLocal').onclick=()=>role('local');document.querySelectorAll('[data-back]').forEach(b=>b.onclick=()=>show('mHome'));
  document.querySelectorAll('[data-role]').forEach(b=>b.onclick=()=>{const r=b.dataset.role;if(pend.kind==='local')return start('local',r);const c=cleanCode($('#codeIn').value);if(!c){$('#codeErr').textContent='PIN má čtyři číslice.';$('#codeErr').hidden=false;$('#codeIn').focus();return}start('online',r,c)});
  addEventListener('hashchange',()=>{if(!S.playing)location.reload()});
  for(const i of['#codeIn','#wIn'])$(i).addEventListener('input',e=>{const v=e.target.value.replace(/\D/g,'');if(v!==e.target.value)e.target.value=v});
  if(hc&&!(w&&cleanCode(w.code)===hc))role('join',hc)}
function bind(){initInput(canvas,$('#stick'),$('#knob'));
  $('#bAct').onclick=()=>{input.act=true};$('#bJump').onpointerdown=e=>{e.preventDefault();input.jump=true};$('#bJump').onclick=e=>{if(e.detail===0)input.jump=true};$('#beat').onpointerdown=e=>{e.preventDefault();beatTap()};
  $('#bEmote').onclick=()=>{$('#emotes').hidden=!$('#emotes').hidden};document.querySelectorAll('[data-e]').forEach(b=>b.onclick=()=>{$('#emotes').hidden=true;emote(b.dataset.e)});
  $('#bSwitch').onclick=()=>switchRole(other());$('#fnext').onclick=nextPage;$('#fvoice').onclick=()=>{opt.voice=voice.on=!opt.voice;saveOpt();if(S.film){showPage();duck(opt.voice)}if(!opt.voice)hush()};$('#bBook').onclick=openBook;$('#bPhoto').onclick=takePhoto;$('#bHome').onclick=openDecor;$('#qrow').onclick=()=>{qShow(!qOpen);sound('ui')};$('#qgo').onclick=()=>{S.want=null;if(go)go=null;else guide();S.hudDirty=true};$('#tip').onclick=hideTip;input.onTap=tapAt;$('#partner').onclick=()=>{if(!S.peer.on)openWait()};$('#wShare').onclick=share;$('#wForm').onsubmit=e=>{e.preventDefault();const v=$('#wIn').value,c=cleanCode(v);if(!c||c===S.code){$('#wErr').textContent=c?'V tomhle světě už jsi.':'PIN má čtyři číslice.';$('#wErr').hidden=false;return}$('#wErr').hidden=true;$('#dWait').close();joinWorld(c);toast('Přecházíš do světa s PINem '+c+'.')};$('#bMenu').onclick=openSettings;
  $('#bChat').onclick=()=>{unread=0;$('#unread').hidden=true;renderLog();$('#dChat').showModal();$('#log').scrollTop=1e6};
  $('#chatForm').onsubmit=e=>{e.preventDefault();const i=$('#chatIn'),x=i.value.trim();if(!x)return;i.value='';S.store.say(S.me,x);bub[S.me]={x,t:time+4+x.length*.06};renderLog();sendState(true);if(!touch)return;$('#dChat').close()};
  document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());document.querySelectorAll('dialog').forEach(d=>{d.addEventListener('click',e=>{if(e.target===d)d.close()});d.addEventListener('close',()=>input.reset())});
  addEventListener('pagehide',()=>{S.store?.flush();S.net?.send('bye',{r:S.me},S.me+'p')});document.addEventListener('visibilitychange',()=>{if(!document.hidden){S.net?.kick();last=performance.now();sendPresence(true);navigator.wakeLock?.request('screen').catch(()=>{})}else S.store?.flush()});
  setInterval(()=>{if(document.hidden)netTick()},900)}

/* ---------- Smyčka ---------- */
let last=0,acc=0,frames=0,slow=0,hudT=0;
function renderFrame(){if(Q>1&&composer)composer.render();else renderer.render(scene,cam)}
let bad=0,lost=0;
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();S.store?.flush();lost=setTimeout(()=>location.reload(),6000);toast('Obraz se na chvíli ztratil, obnovuji ho.')});
canvas.addEventListener('webglcontextrestored',()=>{clearTimeout(lost);lost=0;setQuality(Math.max(0,Q-1));last=performance.now()});
function frame(now){requestAnimationFrame(frame);const raw=(now-last)/1000;last=now;if(lost)return;const dt=clamp(raw,0,.05);
  // jednotlivá chyba hru nezastaví; kdyby se opakovala, uloží se postup a hra se načte znovu
  try{tick(dt);renderFrame();bad=0}catch(e){console.error(e);if(++bad===120){S.store?.flush();if(!sessionStorage.getItem('nz.znovu')){sessionStorage.setItem('nz.znovu','1');location.reload()}}}
  if(!document.hidden&&raw<.5){acc+=raw;if(++frames>=90){const fps=frames/acc;frames=0;acc=0;if(opt.q==='auto'){if(fps<38)slow++;else slow=0;if(slow>=2){slow=0;if(Q>0)setQuality(Q-1);else if(dprK>.6){dprK-=.15;setSize()}}}S.fps=fps}}}
// kdo zrovna mluví, tomu se hýbou ústa: podle nahrávky, bez hlasu po dobu, za kterou by se věta řekla, a krátce i u zprávy
function talking(r){const m=mouth(r);if(m)return m;if(S.film)return 0;if(sayNow&&sayNow.r===r&&!sayNow.hold&&time-sayNow.from<sayNow.len)return sylab(time);const b=bub[r];return b&&b.x&&time<b.t-3.4?sylab(time)*.8:0}
function tick(dt){time+=dt;
  if(S.playing){moveMe(dt);if(S.mode==='local')moveFollower(dt);else movePeer(dt);wantTick(dt);faceTick(dt);svatbaTick(dt);updateQuests(dt);extraActions();homeTick(dt);npcTick(dt);sayTick(dt);tipTick();if(tapRing.visible){tapRing.userData.t-=dt*1.6;tapRing.scale.setScalar(1.3-tapRing.userData.t*.4);if(tapRing.userData.t<0&&!go)tapRing.visible=false}
    if(input.act){input.act=false;if(S.dance)beatTap();else if(act&&!S.film&&!S.night&&!S.fade)act.fn()}
    netTick();const b=$('#bAct');const l=act&&!S.dance&&!S.night?act.label:'';if(b._l!==l){b._l=l;b.hidden=!l;if(l){b.textContent=l;b.classList.toggle('soft',!!act.soft)}}
    if(qUntil&&time>qUntil)qShow(false);if((hudT-=dt)<0||S.hudDirty){hudT=.4;hudUpdate()}}
  else{body.z.y=body.v.y=0;for(const r of['z','v']){const b=body[r];b.y=ground(b.x,b.z)}body.z.x=-.62;body.v.x=.68;body.z.z=body.v.z=4.6;body.z.ry=.28;body.v.ry=-.3}
  for(const r of['z','v']){const c=ch[r],b=body[r];c.root.position.set(b.x,b.y,b.z);c.root.rotation.y=b.ry;const o=body[OTHER[r]];if(!S.playing)c.look=(r==='z'?1:-1)*(.35+.2*Math.sin(time*.5));else c.look=ch[OTHER[r]].root.visible&&dist(b,o)<4.5&&b.sp<.6?angDiff(b.ry,Math.atan2(o.x-b.x,o.z-b.z))*.7:0;c.talk=talking(r);if(c.root.visible)c.update(time,dt,b.sp,b.air>.03?b.vy:0,b.tr)}
  {const q=Math.max(ch.z.lie||0,ch.v.lie||0);T.quilt.visible=q>.3;if(q>.3)T.quilt.scale.y=.3+.7*Math.min(1,(q-.3)/.6)}
  moveBoy(dt);bursts.update(dt);for(const d of decor.values())if(d.g.userData.swing)d.g.userData.swing.rotation.x=.28*Math.sin(time*1.6);
  U.p1.value.set(body.z.x,0,body.z.z);U.p2.value.set(ch.v.root.visible?body.v.x:999,0,body.v.z);
  camera(dt);cam.updateMatrixWorld();uPv.value.copy(ct).applyMatrix4(cam.matrixWorldInverse).negate();T.leafMat.userData.on.value=S.playing&&!S.film?1:0;
  let a=MOODS.dusk,b=null,mx=0;if(S.playing){const m=S.film?CHAPTERS[S.film.i].mood:moodNow();if(m==='cycle')[a,b,mx]=cycleAt(dayT());else a=MOODS[m];if(cur.ch===6&&!S.film){const n=S.store.count('k7d:');if(n){b=MOODS.sunset;mx=n/5*.7}}
    const night=T.cur.stars>.5;setAmb({night,storm:T.cur.storm>.4,room:inside(me().z)});nearTick(night,T.cur.storm>.4);T.inRoom=inside(me().z)&&!S.film;if(T.land.visible===T.inRoom)T.land.visible=!T.inRoom;for(const d of decor.values())d.g.visible=!T.inRoom;grp.visible=!T.inRoom||cur.quests.some(q=>q.inRoom);
    animals.update(time,dt,S.film?{x:VIEWS[S.film.view][2][0],z:VIEWS[S.film.view][2][2],sp:9,ry:0}:me(),body[other()],{night,storm:T.cur.storm>.4,party:S.party})}
  else{T.inRoom=false;animals.update(time,dt,{x:0,z:4,sp:9,ry:0},body.v,{night:false,storm:false})}
  T.petals.uniforms.uA.value=damp(T.petals.uniforms.uA.value,S.playing?T.petalA||0:.7,1,dt);T.petalMesh.visible=T.petals.uniforms.uA.value>.02;
  T.update(time,dt,S.playing&&!S.film?ct:S.film?v3.set(...VIEWS[S.film.view][2]).setY(1):ct,cam,a,b,mx,S.snapMood||time<.2);S.snapMood=false;if(T.inRoom){T.rain.visible=false;T.petalMesh.visible=false}if(S.playing)labels()}

(async()=>{await wait();T=buildWorld(scene,Q);{const L=new THREE.Group();for(const o of [...scene.children])if(!o.isLight&&o!==T.sky&&o!==T.sun.target&&o!==grp&&o!==tapRing)L.add(o);scene.add(L);T.land=L}uPv=T.leafMat.userData.PV;buildRoom(scene,T);ch.z=makeBunny();ch.v=makeSquirrel();boy=makeGhost({child:true,color:0xb4f08a});boy.root.visible=false;boy.root.scale.setScalar(.4);scene.add(ch.z.root,ch.v.root,boy.root);animals=new Animals(T.land,T);animals.tom.root.removeFromParent();scene.add(animals.tom.root);bursts=new Bursts(scene);input.sens=opt.cam;voice.on=opt.voice;T.onFlash=()=>setTimeout(()=>sound('thunder'),500);
  composer=new EffectComposer(renderer,new THREE.WebGLRenderTarget(4,4,{type:THREE.HalfFloatType,samples:4}));composer.addPass(new RenderPass(scene,cam));bloom=new UnrealBloomPass(new THREE.Vector2(256,256),.34,.45,1);composer.addPass(bloom);composer.addPass(new OutputPass);
  setQuality(Q);T.setHome(0,0);navReset();bind();menu();T.sun.castShadow=Q>0;try{await renderer.compileAsync(scene,cam)}catch{}$('#load').hidden=true;document.body.classList.remove('loading');last=performance.now();requestAnimationFrame(frame);
  if(/^(localhost|127\.0\.0\.1)$/.test(location.hostname))Object.assign(window,{__g:{S,body,input,start,T,tick,ch,get cur(){return cur},objs,isDone,cnt,need,refresh,endFilm,emote,setQuality,get act(){return act},dist,bp,beatTap,animals,target,guide,goTo,playFilm,takePhoto,openBook,get go(){return go},get time(){return time},cam,renderer}})})();
