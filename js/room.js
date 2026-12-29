// Vnitřek domečku: pokojíček ve stromě. Stěny jsou vidět jen zevnitř, takže kamera nikdy nenarazí.
import * as THREE from 'three';
import {merge,col,at,tubeR,cloverGeo,lambert,heartShape} from './world.js';
import {ROOM,addCol} from './terrain.js';
import {rng} from './util.js';
export function buildRoom(scene,T){const g=new THREE.Group();g.position.set(ROOM.x,0,ROOM.z);scene.add(g);const {hx,hz}=ROOM,H=3.1,q=rng(12);
  const L=o=>lambert({vertexColors:true,...o}),add=(l,m=L(),sh=true)=>{const o=new THREE.Mesh(merge(l),m);o.castShadow=sh;o.receiveShadow=true;g.add(o);return o};
  const B=(w,h,d,x,y,z,c,v=.1,ry=0)=>col(at(new THREE.BoxGeometry(w,h,d),x,y,z,0,ry),c,v),K=(a,b,h,x,y,z,c,rx=0,rz=0)=>col(at(new THREE.CylinderGeometry(a,b,h,14),x,y,z,rx,0,rz),c,.1);
  // podlaha z prken
  const fl=[];for(let i=0;i<14;i++)fl.push(B(hx*2/14-.02,.1,hz*2,-hx+(i+.5)*hx*2/14,-.05,0,i%2?0xb98a5c:0xa97b50,.25));fl.push(B(hx*2,.06,hz*2,0,-.09,0,0x6e4d33));const f=add(fl,L(),false);
  // stěny: viditelné jen zevnitř
  const wall=new THREE.Mesh(new THREE.BoxGeometry(hx*2,H,hz*2).translate(0,H/2,0),[0,1,2,3,4,5].map(i=>i===3?new THREE.MeshBasicMaterial({visible:false}):i===2?lambert({color:0x9b7350,side:THREE.BackSide}):lambert({color:i<2?0xe6cfa4:0xeed9b2,side:THREE.BackSide})));wall.receiveShadow=true;g.add(wall);
  const face=(l,rot)=>{const o=new THREE.Mesh(merge(l),L());o.userData.wall=rot;g.add(o);return o};
  T.roomWalls=[];const back=[],left=[],right=[];
  for(let i=0;i<5;i++)back.push(B(.12,H,.1,-hx+i*hx/2,H/2,-hz+.05,0x8d6546,.3));back.push(B(hx*2,.14,.12,0,.07,-hz+.06,0x8d6546),B(hx*2,.12,.12,0,1.0,-hz+.05,0xa57a55));
  // kulaté okno s hvězdami
  back.push(col(at(new THREE.TorusGeometry(.72,.1,10,30),-.35,1.85,-hz+.08),0x7a5438),B(1.4,.06,.06,-.35,1.85,-hz+.1,0x7a5438),B(.06,1.4,.06,-.35,1.85,-hz+.1,0x7a5438));
  const win=new THREE.Mesh(new THREE.CircleGeometry(.72,28).translate(-.35,1.85,-hz+.05),new THREE.MeshBasicMaterial({color:0x9ec9ff}));
  // krb
  back.push(B(1.5,1.25,.5,2.35,.62,-hz+.25,0xa8a29a,.35),B(1.7,.12,.62,2.35,1.3,-hz+.3,0x7a5438),B(.9,H-1.3,.36,2.35,1.3+(H-1.3)/2,-hz+.18,0xb5aea4,.3));
  const hole=new THREE.Mesh(new THREE.BoxGeometry(.86,.74,.06).translate(2.35,.47,-hz+.5),new THREE.MeshBasicMaterial({color:0x2a1610}));
  const fire=new THREE.Mesh(merge([0,1,2].map(i=>new THREE.ConeGeometry(.14,.5-.08*i,8).translate(2.2+i*.15,.38,-hz+.56))),new THREE.MeshStandardMaterial({color:0xffb13a,emissive:0xff7a1f,emissiveIntensity:2.8,transparent:true,opacity:.92}));
  for(const x of[1.8,2.35,2.9])back.push(K(.05,.05,.22,x,1.47,-hz+.3,0xfff1d6));back.push(col(at(new THREE.ExtrudeGeometry(heartShape(.22),{depth:.03,bevelEnabled:false}),2.35,1.75,-hz+.4),0xd96f5e));
  const bk=face(back);bk.add(win,hole,fire);T.roomWalls.push([bk,0,-1]);
  left.push(B(.1,.12,hz*2,-hx+.05,1,0,0xa57a55),B(.1,.14,hz*2,-hx+.06,.07,0,0x8d6546));for(let i=0;i<4;i++)left.push(B(.1,H,.12,-hx+.05,H/2,-hz+(i+.0)*hz*2/3,0x8d6546,.3));
  right.push(B(.1,.12,hz*2,hx-.05,1,0,0xa57a55),B(.1,.14,hz*2,hx-.06,.07,0,0x8d6546),B(.34,.07,1.9,hx-.2,1.75,-.2,0x8f6a4b));for(let i=0;i<9;i++)right.push(B(.24,.34+.05*(i%3),.11,hx-.18,1.97,-1+i*.13,[0xc8553d,0x4f8f6a,0x6d6bb5,0xd99a3a,0xe9d9bd][i%5],0));right.push(K(.13,.1,.2,hx-.18,1.88,.5,0xc77750),...[0,1,2,3].map(i=>col(new THREE.IcosahedronGeometry(.12,1).translate(hx-.18+Math.sin(i*2)*.09,2.06+(i%2)*.08,.5+Math.cos(i*2)*.09),0x74b862)));
  const lf=face(left),rt=face(right);T.roomWalls.push([lf,-1,0],[rt,1,0]);
  // rámečky na fotky z kroniky
  T.frames=[-1.9,-.55,.85].map((z,i)=>{const fr=new THREE.Group(),p=new THREE.Mesh(new THREE.PlaneGeometry(.92,.69),new THREE.MeshBasicMaterial({color:0xd9c9a6}));fr.add(new THREE.Mesh(col(new THREE.BoxGeometry(1.06,.83,.05).translate(0,0,-.035),0x7a5438),L()),p);fr.position.set(-hx+.12,1.95+(i%2)*.14,z);fr.rotation.y=Math.PI/2;lf.add(fr);return p});
  // přední stěna s dveřmi
  const fs=new THREE.Shape();fs.moveTo(-.6,0);fs.lineTo(-.6,1.25);fs.absarc(0,1.25,.6,Math.PI,0,true);fs.lineTo(.6,0);
  const fr=face([col(new THREE.ExtrudeGeometry(fs,{depth:.08,bevelEnabled:false}).translate(0,0,hz-.1),0x3f8763),col(at(new THREE.TorusGeometry(.68,.09,8,20,Math.PI),0,1.25,hz-.06),0x7a5438),B(.18,1.25,.12,-.68,.62,hz-.06,0x7a5438),B(.18,1.25,.12,.68,.62,hz-.06,0x7a5438),col(new THREE.SphereGeometry(.06,8,6).translate(.38,.95,hz-.14),0xf0c65a)]);T.roomWalls.push([fr,0,1]);
  // postel pro dva
  const bx=ROOM.bed[0],bz=ROOM.bed[1]-ROOM.z,bed=new THREE.Group();g.add(bed);const bl=[];
  bl.push(B(2,.3,2.5,bx,.2,bz,0x8f6a4b),B(1.86,.24,2.36,bx,.45,bz,0xfff6e6,0),B(2.1,1.15,.14,bx,.6,bz-1.27,0x7a5438),B(2.1,.62,.12,bx,.32,bz+1.27,0x7a5438));
  for(const s of[-1,1])bl.push(col(at(new THREE.SphereGeometry(.42,16,10),bx+s*.46,.64,bz-.85,0,0,0,[1,.36,.62]),s<0?0xdff3c4:0xffd9bd),col(at(new THREE.SphereGeometry(.1,10,8),bx+s*1.05,1.2,bz-1.27),0xe0b64a));
  const cc=[0x5fae68,0xf3e2b6,0xc9713f,0x86c58c];for(let i=0;i<6;i++)for(let j=0;j<5;j++)bl.push(B(.325,.1,.33,bx-.82+i*.328,.59,bz-.28+j*.325,cc[(i+j*2)%4],0));
  const bo=new THREE.Mesh(merge(bl),L());bo.castShadow=bo.receiveShadow=true;bed.add(bo);addCol(ROOM.x+bx,ROOM.z+bz-.55,1.0);addCol(ROOM.x+bx,ROOM.z+bz+.5,1.0);T.bed=bed;
  // peřina, která je přikryje
  {const q2=new THREE.SphereGeometry(1,40,24,0,6.2832,0,1.75),p=q2.attributes.position,n=4;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),f=v=>Math.sign(v)*Math.pow(Math.abs(v),.55);p.setXYZ(i,f(x)*1.02,Math.pow(Math.max(0,y),.6)*.74+(y<0?-.06:0)+.03*Math.sin(x*9)*Math.cos(z*7),f(z)*.92)}q2.computeVertexNormals();
   const c=document.createElement('canvas');c.width=c.height=256;const g2=c.getContext('2d');for(let i=0;i<6;i++)for(let j=0;j<6;j++){g2.fillStyle=['#5fae68','#f3e2b6','#c9713f','#86c58c'][(i+j*2)%4];g2.fillRect(i*43,j*43,43,43)}const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const u=q2.attributes.uv;for(let i=0;i<p.count;i++)u.setXY(i,p.getX(i)*.48+.5,p.getZ(i)*.48+.5);
   T.quilt=new THREE.Mesh(q2,lambert({map:t}));T.quilt.position.set(bx,.6,bz+.42);T.quilt.castShadow=T.quilt.receiveShadow=true;T.quilt.visible=false;g.add(T.quilt)}
  // koberec, stolek, křesílka, lampička, girlanda
  const rug=[];for(let i=5;i>0;i--)rug.push(col(new THREE.CylinderGeometry(i*.27,i*.27,.012+.006*(5-i),30).translate(.75,.012+.004*(5-i),.35),[0x3f8763,0xf3e2b6,0xc9713f,0xf3e2b6,0x5fae68][i-1]));add(rug,L(),false);
  const tb=[K(.62,.62,.08,2.6,.62,.95,0xb08558),K(.09,.2,.6,2.6,.3,.95,0x75573f),K(.08,.06,.12,2.4,.72,.85,0xfff4e0),K(.08,.06,.12,2.8,.72,1.05,0x9fd0a8),col(at(new THREE.SphereGeometry(.13,10,8),2.6,.72,1.2,0,0,0,[1,.6,1]),0xd9a45a)];for(const[x,z]of[[1.75,1.05],[3.35,.7]])tb.push(K(.27,.24,.4,x,.2,z,0x9b7452),K(.29,.29,.07,x,.42,z,0xc9713f));add(tb);addCol(ROOM.x+2.6,ROOM.z+.95,.6);addCol(ROOM.x+2.35,ROOM.z-hz+.3,.75);
  const gl=[],cu=new THREE.CatmullRomCurve3([[-hx+.2,2.8,-hz+.2],[-2,2.45,-hz+.3],[0,2.8,-hz+.25],[1.6,2.45,-hz+.35],[hx-.2,2.8,-hz+.2]].map(p=>new THREE.Vector3(...p)));for(let i=0;i<=18;i++)gl.push(new THREE.SphereGeometry(.05,7,5).translate(...cu.getPoint(i/18).toArray()));
  const gm=new THREE.MeshStandardMaterial({color:0xfff0c0,emissive:0xffc45a,emissiveIntensity:2.4}),go=new THREE.Mesh(merge(gl),gm);bk.add(go);
  // kolébka
  const cr=[];const cg=new THREE.CylinderGeometry(.36,.36,1,18,1,true,0,Math.PI);cr.push(col(at(cg,0,.62,0,Math.PI/2,0,Math.PI/2),0xa67c52,.2));for(const s of[-.5,.5])cr.push(col(at(new THREE.CircleGeometry(.36,18,Math.PI,Math.PI),0,.62,s),0x8f6a4b),col(at(new THREE.TorusGeometry(.42,.035,6,16,1.9),0,.52,s,0,0,-2.52),0x75573f));cr.push(col(at(new THREE.SphereGeometry(.3,14,8),0,.55,0,0,0,0,[1,.4,1.5]),0xcdeccb),col(at(cloverGeo(.09,.1),0,.75,.53),0x74d67c));
  const cradle=new THREE.Group();cradle.add(new THREE.Mesh(merge(cr),L({side:THREE.DoubleSide})));cradle.children[0].castShadow=true;cradle.position.set(-.55,0,-1.95);cradle.visible=false;g.add(cradle);T.cradle=cradle;
  T.lamps.push(new THREE.Vector3(ROOM.x+2.3,.9,ROOM.z-hz+1.1),new THREE.Vector3(ROOM.x-.4,2.3,ROOM.z));
  const sky=new THREE.Color();T.anim.push(t=>{if(!T.inRoom){g.visible=false;return}g.visible=true;fire.scale.set(1,1+.12*Math.sin(t*9)+.08*Math.sin(t*23),1);fire.position.y=0;cradle.rotation.z=.09*Math.sin(t*1.3);win.material.color.copy(T.cur.top).lerp(T.cur.hor,.45)});
  T.roomCam=yaw=>{const x=Math.sin(yaw),z=Math.cos(yaw);for(const[o,nx,nz]of T.roomWalls)o.visible=nx*x+nz*z<.35}}
