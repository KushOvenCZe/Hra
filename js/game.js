import * as THREE from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {clamp,lerp,damp,dampAng,angDiff} from './util.js';
import {Z,ground,height,blocked,resolve,addCol,world as W} from './terrain.js';
import {buildWorld,MOODS,cycleAt,U,DECOR,makeDecor,ROOFS} from './world.js';
import {makeGhost,makeSquirrel,OUTFITS} from './characters.js';
import {CHAPTERS,NAMES,wish,need} from './story.js';
import {Store} from './store.js';
import {Net,newCode,cleanCode} from './net.js';
import {input,initInput,readMove} from './input.js';
import {initAudio,sound,setSound,setMusicMood,setRain,duck} from './audio.js';
import {itemMesh,ring,beam,glow,lantern,log,table,Bursts,COL} from './props.js';

const $=s=>document.querySelector(s),el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
const LS={get(k,d){try{const v=JSON.parse(localStorage.getItem('nerozlucni3d.'+k));return v??d}catch{return d}},set(k,v){try{localStorage.setItem('nerozlucni3d.'+k,JSON.stringify(v));return true}catch{return false}}};
const opt=Object.assign({sound:true,voice:false,q:'auto'},LS.get('opt',{}));const saveOpt=()=>LS.set('opt',opt);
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
const ch={};let boy,time=0;
const other=()=>OTHER[S.me];
const partnerHere=()=>S.mode==='local'||S.peer.on;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

/* ---------- Úkoly ---------- */
const cnt=q=>{let n=0;const p=q.id+':';for(const i of S.store.items)if(i.startsWith(p))n++;return Math.min(n,need(q))};
const isDone=q=>cnt(q)>=need(q);
let cur={key:'',ch:-1,quests:[]},objs=new Map,lastDone=new Set;
function chapterNow(){for(let i=0;i<6;i++)if(!CHAPTERS[i].quests.every(isDone))return i;return 6}
const isOpen=q=>q.who!=='both'||cur.quests.slice(0,cur.quests.indexOf(q)).every(isDone);
const mine=q=>q.who===S.me||q.who==='both'||q.who==='any';
const grp=new THREE.Group();scene.add(grp);
const dispose=o=>{grp.remove(o);o.traverse(n=>{if(n.material&&n.userData.own){n.material.dispose();n.geometry?.dispose()}})};
function refresh(first){
  if(!S.store)return;
  let c=chapterNow();
  if(c===6){let w=wish(S.store.mem);let g=0;while(w.quests.every(isDone)&&g++<50){S.store.setMem(S.store.mem+1);w=wish(S.store.mem);if(!first)celebrateMemory()}}
  const w=c===6?wish(S.store.mem):CHAPTERS[c],key=c===6?'m'+S.store.mem:'c'+c;
  if(key!==cur.key){for(const o of objs.values())dispose(o.g);objs.clear();const was=cur.ch;cur={key,ch:c,title:w.title,quests:w.quests};lastDone=new Set(w.quests.filter(isDone).map(q=>q.id));grab(false);plateT=0;S.sitT=0;
    if(c!==was){setMusicMood(CHAPTERS[c].mood==='cycle'?'day':CHAPTERS[c].mood);setRain(c===3?1:0);if(S.playing&&(!first||!LS.get('seen.'+S.store.slot,[]).includes(c)))playFilm(c,!first)}}
  for(const q of cur.quests){if(isDone(q)&&!lastDone.has(q.id)){lastDone.add(q.id);if(!first){toast(q.done||q.title+' ✓',q.who==='both'?1:0);sound('done');if(q.who==='both')for(const r of['z','v'])if(r===S.me||partnerHere())bursts.emit(body[r].x,body[r].y+1.6,body[r].z,9,[0xff8fa8,0x8fe3a4,0xffe39a],true)}}}
  for(const q of cur.quests){const open=isOpen(q)&&!isDone(q);if(open&&!objs.has(q.id))objs.set(q.id,buildQuest(q));if(!open&&objs.has(q.id)){dispose(objs.get(q.id).g);objs.delete(q.id)}}
  const doneId=id=>{for(const C of CHAPTERS)for(const q of C.quests)if(q.id===id)return isDone(q)};
  const br=doneId('c4c');T.setBridge(!!br);
  const wed=c>2||(c===2&&doneId('c3b'));for(const r of['z','v'])ch[r].wedding(c===2&&wed);
  T.petalA=c===2?1:c===1||c===6?.35:0;
  const h=CHAPTERS[5].quests,k=cnt(h[0])+cnt(h[1]);const st=c>5||isDone(h[3])?5:Math.floor(k/12*4+.001);
  if(T.setHome(st,S.store.get('roof',0)|0)&&!first){toast('Domeček roste!');bursts.emit(Z.home.x,3.5,Z.home.z,24,[0xffe39a,0xc4f2cd],false,2.2);sound('light')}
  boy.root.visible=!!doneId('c5c');
  for(const r of['z','v'])ch[r].outfit(S.store.get('fit.'+r,0)|0);
  syncDecor();S.hudDirty=true}
function celebrateMemory(){toast('Nová vzpomínka v kronice',1);sound('chapter');const s=boyStage();if(s!==S.stage&&S.stage!=null)setTimeout(()=>toast('Chlapeček zase kousek povyrostl. 💚'),2600);S.stage=s}
const boyStage=()=>{const m=S.store?.mem||0;return m<2?0:m<6?1:m<14?2:3};

function buildQuest(q){const g=new THREE.Group();grp.add(g);const o={g,q,items:[]},own=m=>{m.userData.own=true;return m};
  const G=(m,x,z,dy=0)=>{m.position.set(x,ground(x,z)+dy,z);g.add(m);return m};
  if(q.type==='collect')q.at().forEach(([x,z],i)=>{const it=new THREE.Group(),m=itemMesh(q.item);it.add(m);const s=glow(COL[q.who],1.5);it.add(s);const r=own(ring(.6,COL[q.who]));r.position.y=-.62;it.add(r);if(q.who===S.me||S.mode==='local'){const b=own(beam(COL[q.who],4.5,.22));b.position.y=-.6;it.add(b)}G(it,x,z,.75);o.items.push({x,z,i,it,m})});
  if(q.type==='meet'||q.type==='hug'||q.type==='sit'){G(own(ring(q.r,COL.both)),...q.pos,.06);G(own(beam(COL.both,12,1)),...q.pos)}
  if(q.type==='plates'){o.pl=[-1,1].map((s,i)=>{const x=q.pos[0]+s*q.gap/2,z=q.pos[1],r=own(ring(.85,i?COL.v:COL.z));G(r,x,z,.09);const b=own(beam(i?COL.v:COL.z,7,.5));G(b,x,z);return{x,z,r,b}})}
  if(q.type==='dance'){o.r=G(own(ring(q.r,COL.both)),...q.pos,.08);G(own(beam(COL.both,9,.8)),...q.pos)}
  if(q.type==='lights'){o.l=q.at().map(([x,z],i)=>{const l=lantern(i%2?0xff9a4d:0x74ec92);G(l,x,z);return{x,z,l}});o.b=own(beam(COL.both,7,.4));g.add(o.b)}
  if(q.type==='carry'){o.obj=q.table?table():log();g.add(o.obj);o.r=G(own(ring(1.6,COL.both)),...q.to,.08);G(own(beam(COL.both,12,.9)),...q.to);const p=S.store.get('o.'+q.id,null);o.p=p&&isFinite(p.x)&&isFinite(p.z)?{x:p.x,z:p.z}:{x:q.from[0],z:q.from[1]};o.ry=.6;o.halo=own(ring(1.9,COL.both));g.add(o.halo)}
  if(q.type==='together'){o.pts=q.pts.map(([x,z])=>{const r=G(own(ring(q.r,COL.both)),x,z,.1),b=G(own(beam(COL.both,14,1)),x,z);return{x,z,r,b}})}
  if(q.type==='find'){const[x,z]=q.at()[0];o.h={x,z};o.gt=1}
  return o}

let plateT=0,beatN=-1,beatHit=-1,carrying=null;
const me=()=>body[S.me];
function grab(v,o){if(carrying&&!v&&carrying.both)S.store?.set('o.'+carrying.q.id,{x:+carrying.p.x.toFixed(2),z:+carrying.p.z.toFixed(2)});carrying=v?o:null;if(ch[S.me])ch[S.me].hold=!!v;netDirty=true}
const hint={t:0};function nag(k,m,every=6){if(hint.k===k&&time-hint.t<every)return;hint.k=k;hint.t=time;toast(m)}
let act=null; // {label, fn}
function updateQuests(dt){
  act=null;const A=me(),B=body[other()],here=partnerHere(),ot=other(),bothIn=(x,z,r)=>dist(A,{x,z})<r&&here&&dist(B,{x,z})<r;let beatOn=false;S.wind=1;
  for(const o of[...objs.values()]){const q=o.q;
    if(q.type==='collect'){for(const it of o.items){const got=S.store.has(q.id+':'+it.i);it.it.visible=!got;if(got)continue;it.m.rotation.y=time*1.3+it.i;it.m.position.y=Math.sin(time*2+it.i)*.1;
        const tryBy=(r,p)=>{if(Math.hypot(p.x-it.x,p.z-it.z)<1.15&&p.air<1.4){if(q.who===r){S.store.add(q.id+':'+it.i);sound('collect');bursts.emit(it.x,ground(it.x,it.z)+.9,it.z,10,COL[q.who],false);return true}if(r===S.me)nag('own'+q.id,'Tohle může sebrat jen '+NAMES[q.who]+'.')}};
        tryBy(S.me,A)||(S.mode==='local'&&tryBy(ot,B))}}
    else if(q.type==='meet'){if(bothIn(...q.pos,q.r)&&dist(A,B)<3.2)S.store.add(q.id+':0');else if(dist(A,{x:q.pos[0],z:q.pos[1]})<q.r)nag('m'+q.id,here?'Teď ještě '+NAMES[ot]+'.':'Tady počkej na svůj protějšek.',14)}
    else if(q.type==='hug'){if(bothIn(...q.pos,q.r)){if(dist(A,B)<2.3&&(ch[S.me].emote==='hug'||ch[ot].emote==='hug'))S.store.add(q.id+':0')}else if(dist(A,{x:q.pos[0],z:q.pos[1]})<q.r)nag('h'+q.id,here?'Teď ještě '+NAMES[ot]+'.':'Tohle je místo pro dva.',14)}
    else if(q.type==='sit'){const inP=bothIn(...q.pos,q.r);if(dist(A,{x:q.pos[0],z:q.pos[1]})<q.r&&ch[S.me].emote!=='sit')act={label:'Sednout si',fn:()=>emote('sit')};if(inP&&ch[S.me].emote==='sit'&&(ch[ot].emote==='sit'||S.mode==='local')){if(S.mode==='local'&&ch[ot].emote!=='sit')ch[ot].play('sit',time);S.sitT=(S.sitT||0)+dt;if(S.sitT>q.time)S.store.add(q.id+':0')}else S.sitT=0}
    else if(q.type==='plates'){const on=o.pl.map(p=>[dist(A,p)<.95,here&&dist(B,p)<.95]),ok=(on[0][0]&&on[1][1])||(on[1][0]&&on[0][1]);plateT=clamp(plateT+(ok?dt:-dt*2),0,q.time);
      o.pl.forEach((p,i)=>{const s=on[i][0]||on[i][1];p.r.scale.setScalar(damp(p.r.scale.x,s?1.25:1+.06*Math.sin(time*3),8,dt));p.b.material.uniforms.a.value=(s?1.6:.8)+plateT/q.time*1.6;p.b.scale.y=1+plateT/q.time});
      if(ok&&Math.random()<dt*9)bursts.emit(q.pos[0],ground(...q.pos)+1,q.pos[1],1,[0xff8fa8,0xffe39a],true);
      if(plateT>=q.time){plateT=0;S.store.add(q.id+':0');bursts.emit(q.pos[0],ground(...q.pos)+1.5,q.pos[1],34,[0xff8fa8,0x8fe3a4,0xffe39a,0xffffff],true,2.4);if(q.baby){bp.x=q.pos[0];bp.z=q.pos[1]+.3}return}
      if((on[0][0]||on[1][0])&&!ok)nag('p'+q.id,here?'Na druhé místo patří '+NAMES[ot]+'.':'Druhé místo čeká na tvůj protějšek.',12)}
    else if(q.type==='lights'){const n=cnt(q);o.l.forEach((l,i)=>l.l.userData.set(i<n));const l=o.l[n];if(l){o.b.position.set(l.x,ground(l.x,l.z),l.z);o.b.material.uniforms.c.value.set(n%2?COL.v:COL.z);const r=n%2?'v':'z';
        if(dist(A,l)<2)if(r===S.me)act={label:'Rozsvítit',fn:()=>{S.store.add(q.id+':'+n);sound('light');bursts.emit(l.x,ground(l.x,l.z)+1,l.z,14,COL[r],false)}};else nag('l'+n,'Tuhle rozsvítí '+NAMES[r]+'.',9)}}
    else if(q.type==='carry')updateCarry(o,q,A,B,here,ot,dt);
    else if(q.type==='together'){const n=cnt(q);o.pts.forEach((p,i)=>{p.r.visible=p.b.visible=i===n});const p=o.pts[n];if(here){if(dist(A,B)>7.5){S.wind=.38;nag('w','Vítr je pro jednoho moc silný. Držte se u sebe.',8)}if(p&&bothIn(p.x,p.z,q.r)){S.store.add(q.id+':'+n);sound('light');bursts.emit(p.x,ground(p.x,p.z)+1.4,p.z,20,COL.both,false,2)}}else if(p&&dist(A,p)<9){S.wind=.38;nag('w2','Sám bouří neprojdeš. Počkej na svůj protějšek.',12)}}
    else if(q.type==='find'){if((o.gt-=dt)<0){const d=dist(A,o.h);o.gt=clamp(d/9,1.3,5);if(d<26)sound('giggle')}const f=dist(A,o.h)<1.7||(here&&dist(B,o.h)<1.7&&S.mode==='online');if(f){S.store.add(q.id+':0');boy.play('cheer',time)}}
    else if(q.type==='dance'){const near=dist(A,{x:q.pos[0],z:q.pos[1]})<q.r;if(bothIn(...q.pos,q.r)){beatOn=true;S.dance=q;const P=1.15,f=(time%P)/P,n=Math.floor(time/P),ph=f;const b=$('#beat');b.firstElementChild.style.transform=`scale(${(2.1-1.1*ph).toFixed(3)})`;b.lastElementChild.textContent=dc(q,S.me)+' / '+q.n;if(n!==beatN){beatN=n;sound('step');b.classList.remove('hit')}}else if(near)nag('d'+q.id,here?'K tanci chybí '+NAMES[ot]+'.':'K tanci musí být dva.',12)}
  }
  const b=$('#beat');if(b.hidden===beatOn)b.hidden=!beatOn;if(!beatOn)S.dance=null}
const dc=(q,r)=>S.store.count(q.id+':'+r);
function beatTap(){const q=S.dance;if(!q)return;const P=1.15,f=(time%P)/P,err=Math.min(f,1-f),n=Math.round(time/P),b=$('#beat');if(n===beatHit)return;
  if(err<.2){beatHit=n;b.classList.add('hit');const k=dc(q,S.me);if(k<q.n)S.store.add(q.id+':'+S.me+k);else nag('dd','Ještě pár kroků pro druhého.',5);if(S.mode==='local'){const o=other(),j=dc(q,o);if(j<q.n)S.store.add(q.id+':'+o+j);ch[o].play('dance',time)}if(ch[S.me].emote!=='dance')emote('dance');else ch[S.me].emoteAt=Math.max(ch[S.me].emoteAt,time-1.2);bursts.emit(me().x,me().y+1.8,me().z,3,[0xff8fa8,0xffe39a],true)}else sound('miss')}
function updateCarry(o,q,A,B,here,ot,dt){const p=o.p,iHold=carrying===o,bHold=here&&(S.mode==='local'?iHold:S.peer.grab);const both=iHold&&bHold&&dist(A,B)<7;
  if(both){if(!o.both){o.both=true;sound('grab')}p.x=(A.x+B.x)/2;p.z=(A.z+B.z)/2;o.ry=dampAng(o.ry,Math.atan2(-(B.z-A.z),B.x-A.x),10,dt)}
  else{if(o.both){o.both=false;S.store.set('o.'+q.id,{x:+p.x.toFixed(2),z:+p.z.toFixed(2)})}const r=S.store.get('o.'+q.id,null);if(r&&isFinite(r.x)&&isFinite(r.z)&&!iHold){p.x=damp(p.x,r.x,6,dt);p.z=damp(p.z,r.z,6,dt)}if(iHold){nag('c',here?'Teď druhý konec: '+NAMES[ot]+'.':'Na tohle jsou potřeba dva.',10);if(dist(A,p)>3)grab(false)}}
  o.obj.position.set(p.x,damp(o.obj.position.y,(both?Math.max(A.y,B.y)+.85:height(p.x,p.z)+.3+(q.table?.25:0)),10,dt),p.z);o.obj.rotation.y=o.ry;o.halo.visible=!both;o.halo.position.set(p.x,height(p.x,p.z)+.07,p.z);
  if(iHold)act={label:'Pustit',fn:()=>grab(false)};else if(dist(A,p)<2.7)act={label:q.table?'Chytit stůl':'Chytit kládu',fn:()=>{grab(true,o);sound('grab')}};
  if(both&&Math.hypot(p.x-q.to[0],p.z-q.to[1])<1.9){grab(false);S.store.add(q.id+':0')}}

/* cíl pro ukazatel na kraji obrazovky */
function target(){const A=me();let best=null,bd=1e9;const c=(x,z)=>{const d=dist(A,{x,z});if(d<bd){bd=d;best={x,z}}};
  for(const o of objs.values()){const q=o.q;if(!mine(q))continue;
    if(q.type==='collect')o.items.forEach(i=>S.store.has(q.id+':'+i.i)||c(i.x,i.z));else if(q.type==='carry')o.both?c(...q.to):c(o.p.x,o.p.z);else if(q.type==='lights'){const l=o.l[cnt(q)];if(l)c(l.x,l.z)}else if(q.type==='together'){const p=o.pts[cnt(q)];if(p)c(p.x,p.z)}else if(q.pos)c(...q.pos)}
  return best&&{...best,d:bd}}

/* ---------- Domov: nábytek ---------- */
const decor=new Map;
function syncDecor(){if(!S.store)return;for(const k in S.store.reg){if(!k.startsWith('d.'))continue;const v=S.store.reg[k].v,has=decor.get(k);if(v&&DECOR[v.t]&&isFinite(v.x)&&isFinite(v.z)&&isFinite(v.r)){if(!has&&decor.size<40){const g=makeDecor(v.t);g.position.set(v.x,ground(v.x,v.z),v.z);g.rotation.y=v.r;scene.add(g);decor.set(k,{g,v,c:v.t==='fence'||v.t==='bench'||v.t==='swing'?null:addCol(v.x,v.z,.35)})}}else if(has){scene.remove(has.g);if(has.c)has.c.r=-9;decor.delete(k)}}}
const atHome=()=>cur.ch>=6&&dist(me(),Z.home)<16;
function placeDecor(t){const A=me(),x=A.x+Math.sin(A.ry)*1.7,z=A.z+Math.cos(A.ry)*1.7;$('#dDecor').close();if(!atHome())return toast('Věci se staví jen u domečku.');if(decor.size>=30)return toast('Zahrádka je plná. Nejdřív něco seber.');if(blocked(x,z)||dist({x,z},{x:Z.home.x,z:Z.home.z-4.6})<3.7)return toast('Sem se to nevejde. Popojdi kousek.');
  S.store.set('d.'+Date.now().toString(36)+S.me,{t,x:+x.toFixed(2),z:+z.toFixed(2),r:+(A.ry+Math.PI).toFixed(2)});syncDecor();sound('grab');bursts.emit(x,ground(x,z)+.6,z,10,0xffe39a,false)}
function extraActions(){if(act)return;const A=me();
  for(const[k,d]of decor)if(dist(A,{x:d.v.x,z:d.v.z})<1.2){act={label:'Sebrat: '+DECOR[d.v.t][0].toLowerCase(),fn:()=>{S.store.set(k,null);syncDecor();sound('grab')}};return}
  if(boy.root.visible&&dist(A,bp)<1.5&&!hiding()){act={label:'Pochovat',fn:()=>{boy.play('cheer',time);emote('heart');sound('giggle');bursts.emit(bp.x,bp.y+1.1,bp.z,8,[0xff8fa8,0x8fe3a4],true)}};return}
  if(partnerHere()&&dist(A,body[other()])<2){act={label:'Obejmout',fn:()=>emote('hug')};return}}

/* ---------- Gesta ---------- */
let emoteN=0;function emote(e){ch[S.me].play(e,time);emoteN++;S.lastE=e;netDirty=true;const A=me(),B=body[other()];
  if(e==='hug'&&partnerHere()&&dist(A,B)<2.6){A.ry=Math.atan2(B.x-A.x,B.z-A.z);if(S.mode==='local'){B.ry=A.ry+Math.PI;ch[other()].play('hug',time);const d=dist(A,B)||1;if(d>1)B.x=A.x+(B.x-A.x)/d*.95,B.z=A.z+(B.z-A.z)/d*.95}hugFx(A,B)}
  if(e==='heart')bursts.emit(A.x,A.y+2,A.z,8,[0xff8fa8,0x8fe3a4],true)}
function hugFx(A,B){sound('hug');bursts.emit((A.x+B.x)/2,A.y+1.7,(A.z+B.z)/2,14,[0xff8fa8,0xffb3c4,0x8fe3a4],true)}

/* ---------- Pohyb ---------- */
function step(p,dx,dz){const ox=p.x,oz=p.z;p.x+=dx;p.z+=dz;resolve(p);if(blocked(p.x,p.z)){const nx=p.x,nz=p.z;p.x=nx;p.z=oz;if(blocked(p.x,p.z)){p.x=ox;p.z=nz;if(blocked(p.x,p.z)){p.x=ox;p.z=oz}}}}
let vx=0,vz=0,safe={x:0,z:0},autoGo=null;
function moveMe(dt){const A=me(),free=input.enabled&&!S.film;let[ix,iy]=free?readMove():[0,0];
  const mag=Math.hypot(ix,iy),max=(carrying?.both?2.5:5.4)*S.wind,fx=-Math.sin(input.yaw),fz=-Math.cos(input.yaw),rx=Math.cos(input.yaw),rz=-Math.sin(input.yaw);
  let tx=(rx*ix+fx*iy)*max,tz=(rz*ix+fz*iy)*max;const k=1-Math.exp(-dt*(mag?11:14));vx+=(tx-vx)*k;vz+=(tz-vz)*k;
  const ox=A.x,oz=A.z;
  if(carrying?.both){const B=body[other()],d0=dist(A,B),n={x:A.x+vx*dt,z:A.z+vz*dt},d1=dist(n,B);if((d1>3.9&&d1>d0)||(d1<1.7&&d1<d0)){vx*=.12;vz*=.12}}
  step(A,vx*dt,vz*dt);const sp=dt?Math.hypot(A.x-ox,A.z-oz)/dt:0;A.sp=damp(A.sp,sp,14,dt);
  const pr=A.ry;if(mag>.08)A.ry=dampAng(A.ry,Math.atan2(vx,vz),12,dt);A.tr=damp(A.tr,dt?angDiff(pr,A.ry)/dt:0,8,dt);
  if(free&&mag>.1&&time&&performance.now()/1000-input.lastDrag>1.1&&!input.dragging)input.yaw-=ix*dt*1.25;
  if(free&&input.jump&&A.air<=0&&!carrying){A.vy=5.6;A.air=.001;sound('jump')}input.jump=false;gravity(A,dt,true)}
function gravity(A,dt,snd){const g=ground(A.x,A.z);if(A.vy||A.air>0){A.vy-=14.5*dt;A.air+=A.vy*dt;if(A.air<=0){A.air=0;A.vy=0;if(snd)sound('land')}}A.gy=A.gy==null||Math.abs(A.gy-g)>3?g:damp(A.gy,g,18,dt);A.y=A.gy+A.air}
function moveFollower(dt){const B=body[other()],A=me(),b=ch[other()];let tx=B.x,tz=B.z,stop=.15,go=false;
  if(carrying){const o=carrying,ang=o.fa??=Math.atan2(o.p.z-A.z,o.p.x-A.x);const d=Math.atan2(B.z-A.z,B.x-A.x);const a=dist(A,B)>.6&&dist(A,B)<5?d:ang;tx=A.x+Math.cos(a)*2.9;tz=A.z+Math.sin(a)*2.9;go=true;stop=.05;b.hold=true}else b.hold=false;
  const pq=[...objs.values()].find(o=>o.pl);if(!go&&pq&&S.follow){const i=pq.pl.findIndex(p=>dist(A,p)<.95);if(i>=0){tx=pq.pl[1-i].x;tz=pq.pl[1-i].z;go=true}}
  if(!go&&S.follow&&!b.emote&&(dist(A,B)>2.6||(A.sp>1&&dist(A,B)>1.2))){const c=Math.cos(A.ry),n=Math.sin(A.ry),s=(B.x-A.x)*c-(B.z-A.z)*n>0?1:-1;tx=A.x+c*1.85*s-n*.1;tz=A.z-n*1.85*s-c*.1;go=true}
  if(b.emote==='sit'&&dist(A,B)>3)b.emote='';
  const dx=tx-B.x,dz=tz-B.z,d=Math.hypot(dx,dz);const ox=B.x,oz=B.z;if(go&&d>stop){const s=Math.min(d*3,carrying?3.4:5.6)*Math.min(1,dt*60);step(B,dx/d*Math.min(d,s*dt),dz/d*Math.min(d,s*dt));B.ry=dampAng(B.ry,carrying?Math.atan2(A.x-B.x,A.z-B.z):Math.atan2(dx,dz),9,dt)}
  if(S.follow&&(dist(A,B)>18||(dist(A,B)>6&&(B.stuck=(B.stuck||0)+dt)>5))){B.x=A.x-Math.sin(A.ry)*1.6;B.z=A.z-Math.cos(A.ry)*1.6;if(blocked(B.x,B.z)){B.x=A.x+.1;B.z=A.z}B.gy=null;B.stuck=0;bursts.emit(B.x,A.y+1,B.z,10,0xc4f2cd,false)}else if(dist(A,B)<=6)B.stuck=0;
  B.sp=damp(B.sp,dt?Math.hypot(B.x-ox,B.z-oz)/dt:0,12,dt);gravity(B,dt)}
/* protějšek po síti: vyhlazení se zpožděním 160 ms */
function movePeer(dt){const B=body[other()],P=S.peer,b=ch[other()];if(!P.on)return;const t=performance.now()-160,u=P.buf;while(u.length>2&&u[1].t<=t)u.shift();
  if(u.length){let a=u[0],c=u[1],x=a.x,z=a.z,ry=a.ry,air=a.a;if(c&&c.t>a.t){const k=clamp((t-a.t)/(c.t-a.t),0,1.25);x=lerp(a.x,c.x,k);z=lerp(a.z,c.z,k);ry=a.ry+angDiff(a.ry,c.ry)*Math.min(1,k);air=lerp(a.a,c.a,Math.min(1,k))}
    if(Math.hypot(x-B.x,z-B.z)>9){B.x=x;B.z=z;B.gy=null}const ox=B.x,oz=B.z;B.x=damp(B.x,x,20,dt);B.z=damp(B.z,z,20,dt);const pr=B.ry;B.ry=dampAng(B.ry,ry,14,dt);B.tr=damp(B.tr,dt?angDiff(pr,B.ry)/dt:0,8,dt);B.sp=damp(B.sp,dt?Math.hypot(B.x-ox,B.z-oz)/dt:0,8,dt);const g=ground(B.x,B.z);B.gy=B.gy==null?g:damp(B.gy,g,18,dt);const pa=B.air;B.air=damp(B.air,air,22,dt);B.vy=B.air>.08?(B.air-pa)/Math.max(dt,.001):0;B.y=B.gy+B.air}b.hold=P.grab;if(P.sit&&!b.emote&&B.sp<.5)b.play('sit',time);if(!P.sit&&b.emote==='sit'&&time-b.emoteAt>1)b.emote=''}
/* chlapeček */
const bp={x:Z.home.x+2,y:0,z:Z.home.z+3,ry:0,sp:0,vy:0,air:0};
const hiding=()=>[...objs.values()].find(o=>o.q.type==='find');
function moveBoy(dt){if(!boy.root.visible)return;const h=hiding(),st=boyStage(),sc=[.42,.52,.64,.76][st];boy.root.scale.setScalar(damp(boy.root.scale.x,sc,3,dt));const A=me();const ox=bp.x,oz=bp.z;
  if(h){bp.x=h.h.x;bp.z=h.h.z;bp.ry=Math.atan2(A.x-bp.x,A.z-bp.z);boy.body.visible=dist(A,bp)<9}
  else{boy.body.visible=true;const B=partnerHere()?body[other()]:A,mx=(A.x+B.x)/2,mz=(A.z+B.z)/2,far=dist(A,B)>9,cx=far?A.x:mx,cz=far?A.z:mz,wx=cx+Math.sin(time*.23)*2,wz=cz+Math.cos(time*.19)*2,d=Math.hypot(wx-bp.x,wz-bp.z);
    if(d>24){bp.x=wx;bp.z=wz}else if(d>1.2){const s=Math.min(d*1.3,5.2)*dt;step(bp,(wx-bp.x)/d*s,(wz-bp.z)/d*s);if(d>1.6)bp.ry=dampAng(bp.ry,Math.atan2(wx-bp.x,wz-bp.z),5,dt)}}
  if(!h)for(const r of['z','v'])if(ch[r].root.visible){const o=body[r],d=dist(o,bp)||.01;if(d<.95){bp.x+=(bp.x-o.x)/d*(.95-d)*Math.min(1,dt*8);bp.z+=(bp.z-o.z)/d*(.95-d)*Math.min(1,dt*8)}}
  bp.sp=damp(bp.sp,dt?Math.hypot(bp.x-ox,bp.z-oz)/dt:0,8,dt);bp.y=damp(bp.y||0,ground(bp.x,bp.z)+(h?0:.22+.12*Math.sin(time*1.8)),12,dt);boy.root.position.set(bp.x,bp.y,bp.z);boy.root.rotation.y=bp.ry;boy.update(time,dt,Math.min(bp.sp,3))}

/* ---------- Kamera ---------- */
const cp=new THREE.Vector3,ct=new THREE.Vector3,v3=new THREE.Vector3;let camSnap=true;
let uPv;
function camera(dt){const w=innerWidth,h=innerHeight,port=w<h;cam.clearViewOffset();
  if(S.mode==='menu'){const a=.18*Math.sin(time*.12)+.05;ct.set(0,1.75,4.4);const r=port?6.9:6.3;cp.set(Math.sin(a)*r,2.25,4.8+Math.cos(a)*r);cam.position.copy(cp);cam.lookAt(ct);if(!port)cam.setViewOffset(w,h,-w*.2,0,w,h);else cam.setViewOffset(w,h,0,h*.02,w,h);return}
  if(S.film){const f=S.film,z=f.z,a=f.a+time*.045;const g=Math.max(height(z.x,z.z),0);ct.set(z.x,g+2.2,z.z);let x=z.x+Math.cos(a)*f.r,zz=z.z+Math.sin(a)*f.r;cp.set(x,Math.max(g+4.6,height(x,zz)+2.4),zz);cam.position.copy(cp);cam.lookAt(ct);cam.setViewOffset(w,h,0,h*.12,w,h);camSnap=true;return}
  const A=me(),d=input.dist*(port?1.08:1),p=input.pitch;v3.set(A.x,A.y-A.air*.45+1.45,A.z);if(carrying?.both){const B=body[other()];v3.x=(A.x+B.x)/2;v3.z=(A.z+B.z)/2}
  if(camSnap){ct.copy(v3)}else ct.lerp(v3,1-Math.exp(-dt*13));
  cp.set(ct.x+Math.sin(input.yaw)*Math.cos(p)*d,ct.y+Math.sin(p)*d,ct.z+Math.cos(input.yaw)*Math.cos(p)*d);const g=Math.max(height(cp.x,cp.z),-.7)+.45;if(cp.y<g)cp.y=g;
  if(camSnap)cam.position.copy(cp);else cam.position.lerp(cp,1-Math.exp(-dt*18));camSnap=false;cam.lookAt(ct)}

/* ---------- Síť ---------- */
let netDirty=false,lastP=0,lastS=0,sPend=false;const joinT=Date.now();
function sendPresence(force){if(!S.net?.online)return;const t=performance.now(),A=me(),mv=A.sp>.05||A.air>0,gap=netDirty||force?70:mv?105:1100;if(t-lastP<gap)return;lastP=t;netDirty=false;S.net.send('p',{r:S.me,x:+A.x.toFixed(2),z:+A.z.toFixed(2),y:+angDiff(0,A.ry).toFixed(2),a:+A.air.toFixed(2),e:S.lastE||'',en:emoteN,si:ch[S.me].emote==='sit'?1:0,h:carrying?1:0,j:joinT,f:S.film?1:0},S.me+'p')}
function sendState(now){if(!S.net)return;sPend=true;if(now)lastS=0}
function netTick(){if(S.mode!=='online'||!S.net)return;const si=ch[S.me].emote==='sit';if(si!==S.wasSit){S.wasSit=si;netDirty=true}sendPresence();const t=performance.now();if(sPend&&S.net.online&&t-lastS>700){lastS=t;sPend=false;S.net.send('s',{r:S.me,st:S.store.json()},S.me+'s',true)}
  if(S.peer.on&&t-S.peer.last>7500)peerGone()}
function peerGone(){S.peer.on=false;S.peer.buf=[];S.peer.grab=false;ch[other()].root.visible=false;toast(NAMES[other()]+' se na chvíli vzdálil'+(other()==='v'?'a':'')+'.');S.hudDirty=true}
const fin=(v,m=200)=>typeof v==='number'&&isFinite(v)&&Math.abs(v)<m;
function onNet(o){
  if(o.k==='s'){const n=S.store.merge(o.st);if(n.mem||n.items.length||n.regs.length){const f=n.items.filter(i=>/^(c\d|m)/.test(i));if(f.length&&S.peer.on)sound('collect');if(n.mem&&S.synced)celebrateMemory();refresh(!S.synced)}S.synced=true;
    for(const m of n.msgs)if(m.r!==S.me)gotMsg(m);if(n.msgs.length)renderLog();return}
  if(o.r!=='z'&&o.r!=='v')return;
  if(o.k==='bye'){if(S.peer.on&&S.peer.id===o.id)peerGone();return}
  if(o.k!=='p'||!fin(o.x)||!fin(o.z)||!fin(o.y,9)||!fin(o.a,9))return;
  if(o.r===S.me){if(o.j<joinT||(o.j===joinT&&o.id<S.net.id)){toast(NAMES[S.me]+' už v lese je. Hraješ za druhou postavu.');switchRole(other())}else{sendPresence(true)}return}
  const P=S.peer;if(!P.on||P.id!==o.id){const fresh=!P.on;P.on=true;P.id=o.id;P.buf=[];P.en=o.en;body[o.r].x=o.x;body[o.r].z=o.z;body[o.r].gy=null;ch[o.r].root.visible=true;if(fresh){toast(NAMES[o.r]+' je tady s tebou.',1);sound('hug')}sendState(true);sendPresence(true);S.hudDirty=true}
  P.last=performance.now();P.buf.push({t:P.last,x:o.x,z:o.z,ry:o.y,a:o.a});if(P.buf.length>12)P.buf.shift();P.grab=!!o.h;P.film=!!o.f;P.sit=!!o.si;
  if(o.en!==P.en){P.en=o.en;if(['wave','hug','heart','dance','sit','cheer'].includes(o.e)){ch[o.r].play(o.e,time);const A=me(),B=body[o.r];if(o.e==='hug'&&dist(A,B)<3.2){hugFx(A,B);if(A.sp<.5){A.ry=Math.atan2(B.x-A.x,B.z-A.z);ch[S.me].play('hug',time)}}if(o.e==='heart')bursts.emit(o.x,B.y+2,o.z,8,[0xff8fa8,0x8fe3a4],true)}}}
function switchRole(r){grab(false);const a=body[S.me];S.me=r;const w=LS.get('world',null);if(w&&S.mode==='online')LS.set('world',{...w,role:r});S.peer.on=false;S.peer.buf=[];ch.z.root.visible=ch.v.root.visible=true;if(S.mode==='online')ch[other()].root.visible=false;for(const o of objs.values())dispose(o.g);objs.clear();camSnap=false;refresh(true);sendPresence(true)}

/* ---------- Rozhraní ---------- */
function toast(x,big){const t=el('div','toast'+(big?' big':''),x);const b=$('#toasts');b.append(t);while(b.children.length>3)b.firstChild.remove();setTimeout(()=>t.remove(),big?4200:3400)}
function hudUpdate(){S.hudDirty=false;$('#qtitle').textContent=cur.title;const L=$('#qlist');L.replaceChildren();let shownLock=false;
  for(const q of cur.quests){const d=isDone(q),open=isOpen(q);if(!open){if(shownLock)continue;shownLock=true}if(d&&q.who==='both')continue;const li=el('li',[q.who,d?'ok':'',!mine(q)&&S.mode!=='local'?'other':'',!open?'lock':''].join(' '));li.append(el('i'));const t=el('div');t.append(el('b','',q.title));
    if(!d)t.append(el('small','',open?(mine(q)||S.mode==='local'?q.hint:'Tohle plní '+NAMES[q.who]+'.'):'Společně, až budete mít oba hotovo.'));li.append(t);const n=need(q);li.append(el('em','',d?'✓':n>1&&open?cnt(q)+'/'+n:''));L.append(li)}
  const p=$('#partner');if(S.mode==='local')p.hidden=true;else{p.hidden=false;p.className=S.peer.on?'on':S.net?.online?'wait':'';p.lastElementChild.textContent=S.peer.on?NAMES[other()]+' je tady':S.net?.online?'Čeká se na '+(other()==='v'?'Veverušku':'Zajíčka'):'Připojuji…'}
  $('#bHome').hidden=!atHome();const s=$('#bSwitch');s.hidden=S.mode!=='local';s.textContent='Hrát za '+(other()==='v'?'Veverušku':'Zajíčka')}
const nameEls={};
function label(k,pos,h,text,cls){let e=nameEls[k];if(!text){if(e)e.hidden=true;return}if(!e){e=nameEls[k]=el('div',cls);$('#labels').append(e)}v3.set(pos.x,pos.y+h,pos.z).project(cam);const on=v3.z<1&&Math.abs(v3.x)<1.1&&Math.abs(v3.y)<1.1;e.hidden=!on;if(!on)return;if(e._t!==text){e.textContent=text;e._t=text}e.className=cls;e.style.transform=`translate(${((v3.x+1)/2*innerWidth).toFixed(1)}px,${((1-v3.y)/2*innerHeight).toFixed(1)}px) translate(-50%,-100%)`}
const bub={z:null,v:null};
function labels(){const show=S.playing&&!S.film;for(const r of['z','v']){const vis=show&&ch[r].root.visible,b=bub[r];label('b'+r,body[r],2.45,vis&&b&&time<b.t?b.x:'','bubble');label('n'+r,body[r],2.2,vis&&r!==S.me&&!(b&&time<b.t)?NAMES[r]:'','name '+r)}
  const p=$('#pointer'),t=show?target():null;if(!t||t.d<4){p.hidden=true;return}p.hidden=false;v3.set(t.x,ground(t.x,t.z)+1.2,t.z).project(cam);let x=v3.x,y=v3.y;const back=v3.z>1;if(back){x=-x;y=-Math.abs(y)-1}const out=back||Math.abs(x)>.86||Math.abs(y)>.72;let a=0;if(out){const k=1/Math.max(Math.abs(x)/.86,Math.abs(y)/.6);x*=k;y*=k;a=Math.atan2(x*innerWidth,y*innerHeight)}else a=Math.PI;
  p.firstElementChild.style.transform=`rotate(${a}rad)`;p.style.transform=`translate(${(x+1)/2*innerWidth}px,${(1-y)/2*innerHeight-(out?0:34)}px)`;p.lastElementChild.style.top=out?'18px':'-38px';p.lastElementChild.textContent=Math.round(t.d)+' m'}
/* film */
function speak(x,r){if(!opt.voice||!('speechSynthesis'in window))return;speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(x);u.lang='cs-CZ';u.rate=.9;u.pitch=r==='v'?1.25:.85;const l=speechSynthesis.getVoices().filter(v=>v.lang.toLowerCase().startsWith('cs'));if(l.length)u.voice=l[r==='v'?l.length-1:0];speechSynthesis.speak(u)}
function playFilm(i,late){const c=CHAPTERS[i];const start=()=>{if(!S.playing)return;const z=Z[c.view];const pages=[...c.text];S.film={i,p:0,z,r:c.view==='home'||c.view==='lake'?14:10,a:c.view==='home'?1.1:c.view==='wedding'?1.2:c.view==='lake'?-1.9:.6,pages,t:i===6};
    if(i===6)pages.push('Pro mou milovanou Veverušku. Vytvořil jsem pro nás svět, ve kterém můžeme být navždy spolu.\nS láskou, tvůj Zajíček.','❤️ Jedno tělo\n❤️ Jedna duše\n❤️ Dvě srdce\n🍀 Jeden nekonečný příběh');
    $('#hud').hidden=true;$('#film').hidden=false;$('#film').className=c.who;input.enabled=false;input.reset();grab(false);duck(true);sound('chapter');showPage();$('#fnext').focus({preventScroll:true})};late?setTimeout(start,3400):start()}
function showPage(){const f=S.film,c=CHAPTERS[f.i],ded=f.i===6&&f.p>=2;$('#fwho').textContent=ded?(f.p===2?'Věnování':''):'Vypráví '+NAMES[c.who];$('#ftitle').textContent=c.title;$('#ftext').textContent=f.pages[f.p];$('#fnext').textContent=f.p<f.pages.length-1?'Dál':f.i===6?'Psát dál':'Začít kapitolu';if(!ded||f.p===2)speak(f.pages[f.p],ded?'z':c.who)}
function nextPage(){const f=S.film;if(!f)return;sound('ui');if(++f.p<f.pages.length)return showPage();endFilm()}
function endFilm(){const f=S.film;if(!f)return;const k='seen.'+S.store.slot,l=LS.get(k,[]);if(!l.includes(f.i)){l.push(f.i);LS.set(k,l)}S.film=null;$('#film').hidden=true;$('#hud').hidden=false;input.enabled=true;duck(false);if('speechSynthesis'in window)speechSynthesis.cancel();S.hudDirty=true}
/* zprávy */
let unread=0;const gotMsg=m=>{if(Date.now()-m.t<6e4&&S.peer.on)bub[m.r]={x:m.x,t:time+4+m.x.length*.06};if(!$('#dChat').open){unread++;$('#unread').hidden=false;$('#unread').textContent=unread;sound('msg')}};
function renderLog(){const L=$('#log');L.replaceChildren();if(!S.store.msgs.length)L.append(el('p','empty',S.mode==='local'?'Tady si můžete nechávat vzkazy.':'Zatím tu nic není. Zpráva počká, i když tu druhý zrovna není.'));for(const m of S.store.msgs){const p=el('p',m.r===S.me?'me':'',m.x);p.append(el('time','',new Date(m.t).toLocaleTimeString('cs-CZ',{hour:'2-digit',minute:'2-digit'})));L.append(p)}L.scrollTop=1e6}
/* kronika a fotky */
const photos=()=>LS.get('photos',[]);
function takePhoto(){renderFrame();const c=document.createElement('canvas'),w=canvas.width,h=canvas.height,r=4/3;let sw=w,sh=w/r;if(sh>h){sh=h;sw=h*r}c.width=640;c.height=480;c.getContext('2d').drawImage(canvas,(w-sw)/2,(h-sh)/2,sw,sh,0,0,640,480);const l=photos();l.unshift({d:c.toDataURL('image/jpeg',.72),t:Date.now(),c:cur.title});while(l.length>24)l.pop();while(l.length&&!LS.set('photos',l)){if(l.length===1)return toast('Na další fotku už není místo.');l.pop()}
  const f=el('div');f.style.cssText='position:fixed;inset:0;background:#fff;pointer-events:none;z-index:9';document.body.append(f);f.animate([{opacity:.85},{opacity:0}],350).onfinish=()=>f.remove();sound('light');toast('Fotka je v kronice.')}
function openBook(){const B=$('#book');B.replaceChildren();const c=chapterNow();CHAPTERS.forEach((x,i)=>{const d=i<c,a=el('article',d||i===c?'':'todo');a.append(el('h3','',(i+1)+'. '+(d||i===c?x.title:'Nenapsaná stránka')));a.append(el('p','',d||i===6&&c===6?x.memory:i===c?'Tuhle kapitolu právě píšete.':'Čeká na vás.'));if(d||i===c&&S.playing){const l=el('div','links'),b=el('button','','Přehrát vyprávění');b.onclick=()=>{$('#dBook').close();playFilm(i)};l.append(b);a.append(l)}B.append(a)});
  if(S.store.mem){const a=el('article');a.append(el('h3','','Společné vzpomínky: '+S.store.mem));const n=S.store.mem;const l=[];for(let i=n-1;i>=Math.max(0,n-8);i--)l.push(wish(i).title);a.append(el('p','','Naposledy: '+l.join(', ')+'.'));B.append(a)}
  const a=el('article');a.append(el('h3','','Fotky'));const ps=photos();if(!ps.length)a.append(el('p','','Vyfoť si vzpomínku tlačítkem s foťákem. Uloží se tady v tomhle zařízení.'));else{const g=el('div','photos');ps.forEach((p,i)=>{const f=el('figure'),m=el('img');m.src=p.d;m.alt='Fotka: '+p.c;f.append(m);const k=el('figcaption','',new Date(p.t).toLocaleDateString('cs-CZ'));const s=el('button','','Uložit');s.onclick=()=>{const x=el('a');x.href=p.d;x.download='nerozlucni-'+(i+1)+'.jpg';x.click()};k.append(s);f.append(k);g.append(f)});a.append(g)}B.append(a);$('#dBook').showModal()}
function openDecor(){const D=$('#decor');D.replaceChildren();for(const k in DECOR){const b=el('button');b.append(el('span','',DECOR[k][1]),DECOR[k][0]);b.onclick=()=>placeDecor(k);D.append(b)}const R=$('#roofs');R.replaceChildren();['Cihlová','Lesní','Fialková','Medová'].forEach((n,i)=>{const b=el('button',(S.store.get('roof',0)|0)===i?'sel':'');b.style.background='#'+ROOFS[i].toString(16).padStart(6,'0');b.setAttribute('aria-label',n+' střecha');b.onclick=()=>{S.store.set('roof',i);refresh();openDecor()};R.append(b)});if(!$('#dDecor').open)$('#dDecor').showModal()}
const inviteUrl=()=>{const u=new URL(location.href);u.hash='svet='+S.code+'&za='+other();return u.href};
async function share(){const u=inviteUrl();try{if(navigator.share&&touch){await navigator.share({title:'Nerozluční',text:'Čekám na tebe v našem lese. 🍀',url:u});return}}catch(e){if(e.name==='AbortError')return}try{await navigator.clipboard.writeText(u);toast('Odkaz je zkopírovaný.')}catch{prompt('Zkopíruj si odkaz:',u)}}
function openSettings(){const B=$('#settings');B.replaceChildren();const row=(t,opts,curV,fn)=>{const r=el('div','row');r.append(el('b','',t));const o=el('div','opts');opts.forEach(([v,n])=>{const b=el('button',v===curV?'sel':'',n);b.setAttribute('aria-pressed',v===curV);b.onclick=()=>{fn(v);openSettings()};o.append(b)});r.append(o);B.append(r)};
  if(S.mode==='online'){B.append(el('p','','Kód vašeho světa: '+S.code));const b=el('button','gold','Poslat odkaz protějšku');b.onclick=share;B.append(b)}
  else row('Druhá postava',[[true,'Chodí se mnou'],[false,'Čeká na místě']],S.follow,v=>S.follow=v);
  row('Zvuk',[[true,'Zapnutý'],[false,'Vypnutý']],opt.sound,v=>{opt.sound=v;setSound(v);saveOpt()});
  row('Vypravěč nahlas',[[true,'Ano'],[false,'Ne']],opt.voice,v=>{opt.voice=v;saveOpt()});
  row('Oblečení',OUTFITS.map((o,i)=>[i,o[2]]),S.store.get('fit.'+S.me,0)|0,v=>{S.store.set('fit.'+S.me,v);refresh()});
  row('Kvalita obrazu',[['auto','Sama'],['0','Úsporná'],['1','Střední'],['2','Vysoká']],String(opt.q),v=>{opt.q=v;saveOpt();dprK=1;setQuality(v==='auto'?(touch?1:2):+v)});
  const h=el('button','','Vrátit se k čtyřlístku');h.onclick=()=>{const A=me();grab(false);A.x=0;A.z=4.5;A.gy=null;camSnap=true;$('#dSet').close()};const x=el('button','','Odejít do hlavní nabídky');x.onclick=()=>{S.net?.send('bye',{r:S.me},S.me+'p');S.store.flush();setTimeout(()=>{history.replaceState(null,'',location.pathname+location.search);location.reload()},150)};B.append(h,x);
  B.append(el('p','','Na počítači: WASD nebo šipky, mezerník skok, E akce, myší se otáčí pohled.'));if(!$('#dSet').open)$('#dSet').showModal()}

/* ---------- Start hry ---------- */
function start(mode,role,code){initAudio();setSound(opt.sound);S.mode=mode;S.me=role;S.code=code||'';S.store=new Store(mode==='local'?'spolu':code);S.store.onChange=()=>{sendState();refresh()};
  if(mode==='online'){LS.set('world',{code,role});history.replaceState(null,'',location.pathname+location.search+'#svet='+code+'&za='+role);S.net=new Net(code,{msg:onNet,state:()=>{S.hudDirty=true;if(S.net.online){sendState(true);sendPresence(true)}}});sendState(true)}
  const c=chapterNow(),p={0:null,1:[0,5],2:[-17,-11],3:[2,-7],4:[37,-36],5:[-9,-36],6:[-9,-41]}[c];for(const r of['z','v']){const b=body[r],s=r==='z'?-1:1;const q=p||(mode==='local'?[role==='z'?-40+s:40+s,20]:r==='z'?[-40,20]:[40,20]);b.x=q[0]+(p?s:0);b.z=q[1];b.gy=null;b.ry=Math.atan2(-b.x,-b.z)}
  if(c===3||c===4)T.setBridge(true);ch[other()].root.visible=mode==='local';input.yaw=me().ry+Math.PI;camSnap=true;S.playing=true;S.stage=boyStage();
  document.body.classList.remove('in-menu');$('#menu').hidden=true;$('#hud').hidden=false;input.enabled=true;cur={key:'',ch:-1,quests:[]};refresh(true);renderLog();S.snapMood=true;
  if(mode==='local')setTimeout(()=>{if(!S.film)return},0);
  try{if(touch&&screen.orientation?.lock&&document.documentElement.requestFullscreen)document.documentElement.requestFullscreen({navigationUI:'hide'}).catch(()=>{})}catch{}
  navigator.wakeLock?.request('screen').catch(()=>{})}
let pend={kind:'new',code:''};
function menu(){const show=id=>{for(const s of['mHome','mRole','mInvite'])$('#'+s).hidden=s!==id};
  const w=LS.get('world',null),h=new URLSearchParams(location.hash.slice(1)),hc=cleanCode(h.get('svet')),hr=h.get('za');
  if(w&&cleanCode(w.code)){const b=$('#mCont');b.hidden=false;b.textContent='Pokračovat jako '+NAMES[w.role==='v'?'v':'z'];b.onclick=()=>start('online',w.role==='v'?'v':'z',cleanCode(w.code));$('#mNew').className=''}
  const role=(k,code='')=>{pend={kind:k,code};$('#codeRow').hidden=k!=='join';$('#codeErr').hidden=true;$('#codeIn').value=code;document.querySelectorAll('[data-role]').forEach(b=>b.classList.toggle('sel',!!code&&b.dataset.role===hr));show('mRole')};
  $('#mNew').onclick=()=>role('new');$('#mJoin').onclick=()=>role('join');$('#mLocal').onclick=()=>role('local');document.querySelectorAll('[data-back]').forEach(b=>b.onclick=()=>show('mHome'));
  document.querySelectorAll('[data-role]').forEach(b=>b.onclick=()=>{const r=b.dataset.role;if(pend.kind==='local')return start('local',r);if(pend.kind==='join'){const v=$('#codeIn').value,c=cleanCode((/svet=([\w-]+)/.exec(v)||[])[1]||v);if(!c){$('#codeErr').textContent='Kód má dvanáct znaků, třeba ABCD-EFGH-JKMN.';$('#codeErr').hidden=false;$('#codeIn').focus();return}return start('online',r,c)}
    S.code=newCode();S.me=r;$('#invCode').textContent=S.code;show('mInvite')});
  $('#invShare').onclick=share;$('#invGo').onclick=()=>start('online',S.me,S.code);
  if(hc&&!(w&&cleanCode(w.code)===hc))role('join',hc)}
function bind(){initInput(canvas,$('#stick'),$('#knob'));
  $('#bAct').onclick=()=>{input.act=true};$('#bJump').onpointerdown=e=>{e.preventDefault();input.jump=true};$('#bJump').onclick=e=>{if(e.detail===0)input.jump=true};$('#beat').onpointerdown=e=>{e.preventDefault();beatTap()};
  $('#bEmote').onclick=()=>{$('#emotes').hidden=!$('#emotes').hidden};document.querySelectorAll('[data-e]').forEach(b=>b.onclick=()=>{$('#emotes').hidden=true;emote(b.dataset.e)});
  $('#bSwitch').onclick=()=>switchRole(other());$('#fnext').onclick=nextPage;$('#bBook').onclick=openBook;$('#bPhoto').onclick=takePhoto;$('#bHome').onclick=openDecor;$('#bMenu').onclick=openSettings;
  $('#bChat').onclick=()=>{unread=0;$('#unread').hidden=true;renderLog();$('#dChat').showModal();$('#log').scrollTop=1e6};
  $('#chatForm').onsubmit=e=>{e.preventDefault();const i=$('#chatIn'),x=i.value.trim();if(!x)return;i.value='';S.store.say(S.me,x);bub[S.me]={x,t:time+4+x.length*.06};renderLog();sendState(true);if(!touch)return;$('#dChat').close()};
  document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());document.querySelectorAll('dialog').forEach(d=>{d.addEventListener('click',e=>{if(e.target===d)d.close()});d.addEventListener('close',()=>input.reset())});
  $('#qhead').onclick=()=>{const f=$('#quests').classList.toggle('fold');$('#qfold').textContent=f?'Ukázat':'Skrýt';$('#qhead').setAttribute('aria-expanded',!f)};
  addEventListener('pagehide',()=>{S.store?.flush();S.net?.send('bye',{r:S.me},S.me+'p')});document.addEventListener('visibilitychange',()=>{if(!document.hidden){S.net?.kick();last=performance.now();sendPresence(true);navigator.wakeLock?.request('screen').catch(()=>{})}else S.store?.flush()});
  setInterval(()=>{if(document.hidden)netTick()},900)}

/* ---------- Smyčka ---------- */
let last=0,acc=0,frames=0,slow=0,hudT=0;
function renderFrame(){if(Q>1&&composer)composer.render();else renderer.render(scene,cam)}
function frame(now){requestAnimationFrame(frame);const raw=(now-last)/1000;last=now;const dt=clamp(raw,0,.05);tick(dt);renderFrame();
  if(!document.hidden&&raw<.5){acc+=raw;if(++frames>=90){const fps=frames/acc;frames=0;acc=0;if(opt.q==='auto'){if(fps<38)slow++;else slow=0;if(slow>=2){slow=0;if(Q>0)setQuality(Q-1);else if(dprK>.6){dprK-=.15;setSize()}}}S.fps=fps}}}
function tick(dt){time+=dt;
  if(S.playing){moveMe(dt);if(S.mode==='local')moveFollower(dt);else movePeer(dt);if(!S.film||S.mode==='online')updateQuests(dt);extraActions();
    if(input.act){input.act=false;if(S.dance)beatTap();else if(act&&!S.film)act.fn()}
    netTick();const b=$('#bAct');const l=act&&!S.dance?act.label:'';if(b._l!==l){b._l=l;b.hidden=!l;if(l)b.textContent=l}
    if((hudT-=dt)<0||S.hudDirty){hudT=.4;hudUpdate()}}
  else{body.z.y=body.v.y=0;for(const r of['z','v']){const b=body[r];b.y=ground(b.x,b.z)}body.z.x=-.62;body.v.x=.68;body.z.z=body.v.z=4.6;body.z.ry=.28;body.v.ry=-.3}
  for(const r of['z','v']){const c=ch[r],b=body[r];c.root.position.set(b.x,b.y,b.z);c.root.rotation.y=b.ry;const o=body[OTHER[r]];if(!S.playing)c.look=(r==='z'?1:-1)*(.35+.2*Math.sin(time*.5));else c.look=ch[OTHER[r]].root.visible&&dist(b,o)<4.5&&b.sp<.6?angDiff(b.ry,Math.atan2(o.x-b.x,o.z-b.z))*.7:0;if(c.root.visible)c.update(time,dt,b.sp,b.air>.03?b.vy:0,b.tr)}
  moveBoy(dt);bursts.update(dt);for(const d of decor.values())if(d.g.userData.swing)d.g.userData.swing.rotation.x=.28*Math.sin(time*1.6);
  U.p1.value.set(body.z.x,0,body.z.z);U.p2.value.set(ch.v.root.visible?body.v.x:999,0,body.v.z);
  camera(dt);cam.updateMatrixWorld();uPv.value.copy(ct).applyMatrix4(cam.matrixWorldInverse).negate();T.leafMat.userData.on.value=S.playing&&!S.film?1:0;
  let a=MOODS.dusk,b=null,mx=0;if(S.playing){const m=CHAPTERS[S.film?S.film.i:cur.ch].mood;if(m==='cycle')[a,b,mx]=cycleAt(Date.now()/18e5%1);else a=MOODS[m];if(cur.ch===3&&!S.film){const n=S.store.count('c4d:');if(n){b=MOODS.gold;mx=n/3*.8}}}
  T.petals.uniforms.uA.value=damp(T.petals.uniforms.uA.value,S.playing?T.petalA||0:.7,1,dt);T.petalMesh.visible=T.petals.uniforms.uA.value>.02;
  T.update(time,dt,S.playing&&!S.film?ct:S.film?v3.set(S.film.z.x,1,S.film.z.z):ct,cam,a,b,mx,S.snapMood||time<.2);S.snapMood=false;if(S.playing)labels()}

(async()=>{await wait();T=buildWorld(scene,Q);uPv=T.leafMat.userData.PV;ch.z=makeGhost();ch.v=makeSquirrel();boy=makeGhost({child:true,color:0xa6efb0});boy.root.visible=false;boy.root.scale.setScalar(.4);scene.add(ch.z.root,ch.v.root,boy.root);bursts=new Bursts(scene);T.onFlash=()=>setTimeout(()=>sound('thunder'),500);
  composer=new EffectComposer(renderer,new THREE.WebGLRenderTarget(4,4,{type:THREE.HalfFloatType,samples:4}));composer.addPass(new RenderPass(scene,cam));bloom=new UnrealBloomPass(new THREE.Vector2(256,256),.34,.45,1);composer.addPass(bloom);composer.addPass(new OutputPass);
  setQuality(Q);T.setHome(0,0);bind();menu();$('#load').hidden=true;document.body.classList.remove('loading');last=performance.now();requestAnimationFrame(frame);
  if(/^(localhost|127\.0\.0\.1)$/.test(location.hostname))Object.assign(window,{__g:{S,body,input,start,T,tick,ch,get cur(){return cur},objs,isDone,cnt,need,refresh,endFilm,emote,setQuality,get act(){return act},dist,bp,beatTap,get time(){return time},cam,renderer}})})();
