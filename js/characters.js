import * as THREE from 'three';
import {merge,col,at,tubeR,U,cloverGeo,glowTex} from './world.js';
import {rng,noise,lerp,damp,clamp} from './util.js';
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
export const OUTFITS=[[0x2b2d33,0xe0b64a,'Černá mikina'],[0x2f6b4c,0xf2e3b8,'Lesní zelená'],[0x7a3f63,0xf6c1cf,'Malinová'],[0x35598f,0xffd98a,'Noční modrá']];
/* obličej kreslený na plátno a promítnutý na hlavu */
function face(kind,mood){const c=document.createElement('canvas');c.width=512;c.height=448;const g=c.getContext('2d'),sq=kind==='v';
  const iris=sq?['#8fe08a','#3f9a55','#1c4a2c']:['#9adcff','#3f8fe0','#1b3f86'];
  if(sq){const m=g.createRadialGradient(256,330,20,256,330,130);m.addColorStop(0,'#ffeeda');m.addColorStop(.75,'#ffe6cb');m.addColorStop(1,'rgba(255,230,203,0)');g.fillStyle=m;g.beginPath();g.ellipse(256,325,140,88,0,0,7);g.fill()}
  for(const s of[-1,1]){const x=256+s*108,y=205;
    const b=g.createRadialGradient(256+s*172,300,4,256+s*172,300,44);b.addColorStop(0,'rgba(255,120,130,.55)');b.addColorStop(1,'rgba(255,120,130,0)');g.fillStyle=b;g.fillRect(256+s*172-50,250,100,100);
    g.lineCap='round';
    if(mood==='open'){
      g.fillStyle='#fff';g.beginPath();g.ellipse(x,y,56,74,0,0,7);g.fill();
      g.fillStyle=iris[2];g.beginPath();g.ellipse(x-s*4,y+4,48,65,0,0,7);g.fill();
      const i=g.createLinearGradient(0,y-55,0,y+68);i.addColorStop(0,iris[2]);i.addColorStop(.5,iris[1]);i.addColorStop(1,iris[0]);g.fillStyle=i;g.beginPath();g.ellipse(x-s*4,y+5,42,59,0,0,7);g.fill();
      g.fillStyle='#10151f';g.beginPath();g.ellipse(x-s*4,y,22,33,0,0,7);g.fill();
      g.fillStyle='#fff';g.beginPath();g.ellipse(x-18,y-28,15,19,.3,0,7);g.fill();g.beginPath();g.arc(x+15,y+30,8,0,7);g.fill();
      g.strokeStyle=sq?'#3a2016':'#1d4a3c';g.lineWidth=11;g.beginPath();g.ellipse(x,y+4,57,76,0,Math.PI*1.08,Math.PI*1.92);g.stroke();
      if(sq){g.lineWidth=8;for(const[a,l]of[[0,26],[.25,24],[.5,18]]){const an=(s>0?-.42+a*-.9:Math.PI+.42+a*.9),x0=x+Math.cos(an)*56,y0=y+4+Math.sin(an)*74;g.beginPath();g.moveTo(x0,y0);g.lineTo(x0+s*l,y0-l*.55);g.stroke()}}
    }else{g.strokeStyle=sq?'#3a2016':'#1d4a3c';g.lineWidth=13;g.beginPath();if(mood==='happy')g.arc(x,y+30,42,Math.PI*1.12,Math.PI*1.88);else g.arc(x,y-14,42,Math.PI*.12,Math.PI*.88);g.stroke()}
    g.strokeStyle=sq?'#5a3322':'#4c9a72';g.lineWidth=9;g.beginPath();g.arc(x,y-60,46,Math.PI*1.28,Math.PI*1.72);g.stroke()}
  g.fillStyle=sq?'#5b2f22':'#2f7f5f';g.beginPath();g.ellipse(256,286,sq?20:15,sq?14:11,0,0,7);g.fill();g.fillStyle='rgba(255,255,255,.5)';g.beginPath();g.ellipse(250,281,5,3,0,0,7);g.fill();
  g.strokeStyle=sq?'#5b2f22':'#2f7f5f';g.lineWidth=8;g.lineCap='round';
  if(mood==='happy'){g.fillStyle='#8c3040';g.beginPath();g.moveTo(222,316);g.quadraticCurveTo(256,322,290,316);g.quadraticCurveTo(284,362,256,362);g.quadraticCurveTo(228,362,222,316);g.fill();g.fillStyle='#ff8f9c';g.beginPath();g.ellipse(256,352,17,9,0,0,7);g.fill()}
  else{g.beginPath();g.moveTo(222,316);g.quadraticCurveTo(239,338,256,316);g.quadraticCurveTo(273,338,290,316);g.stroke()}
  if(!sq){g.fillStyle='#fff';g.beginPath();g.roundRect(247,325,18,mood==='happy'?14:17,5);if(mood!=='happy'||1)g.fill()}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t}
const faces={};const getFace=(k,m)=>faces[k+m]??=face(k,m);
function faceMesh(kind,r,w){const h=w*.875,g=new THREE.PlaneGeometry(w,h,20,18),p=g.attributes.position,n=g.attributes.normal,q=V(0,0,0);
  for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i)+r.fy,k=Math.max(.05,1-(x/r.x)**2-(y/r.y)**2),z=r.z*Math.sqrt(k);q.set(x/r.x**2,y/r.y**2,z/r.z**2).normalize();p.setXYZ(i,x+q.x*.008,y+q.y*.008,z+q.z*.008);n.setXYZ(i,q.x,q.y,q.z)}
  const m=new THREE.MeshStandardMaterial({map:getFace(kind,'open'),transparent:true,roughness:.35,depthWrite:false,emissive:0xffffff,emissiveMap:getFace(kind,'open'),emissiveIntensity:.16,polygonOffset:true,polygonOffsetFactor:-2});
  const o=new THREE.Mesh(g,m);o.renderOrder=4;return o}
function rim(m,color,pow,str,extraV='',extraF=''){m.onBeforeCompile=s=>{s.uniforms.uTime=U.time;s.uniforms.uRim={value:new THREE.Color(color)};
  s.vertexShader='uniform float uTime;varying float vHem;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvHem=position.y;\n'+extraV);
  s.fragmentShader='uniform vec3 uRim;varying float vHem;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>\n float fr=pow(max(.0001,1.-saturate(dot(normalize(vNormal+1e-5),normalize(vViewPosition+1e-5)))),${pow.toFixed(1)});totalEmissiveRadiance+=uRim*fr*${str.toFixed(2)};${extraF}`)};
  m.customProgramCacheKey=()=>'rim'+pow+str+extraV+extraF;return m}
const shadowBlob=r=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(r*2,r*2).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({map:glowTex,color:0x06140f,transparent:true,opacity:.5,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3}));m.position.y=.05;m.renderOrder=2;return m};
const lathe=(pts,seg=32)=>new THREE.LatheGeometry(new THREE.SplineCurve(pts.map(p=>new THREE.Vector2(...p))).getPoints(28),seg);
const cast=o=>{o.castShadow=true;return o};

function hoodie(parts,ghost){const fab=new THREE.MeshStandardMaterial({roughness:.95}),trim=new THREE.MeshStandardMaterial({roughness:.9}),b=new THREE.Group();
  b.add(cast(new THREE.Mesh(lathe(ghost?[[.41,.36],[.445,.42],[.43,.56],[.39,.74],[.31,.9],[.2,.98]]:[[.3,.33],[.385,.37],[.4,.5],[.37,.7],[.3,.88],[.2,.97]]),fab)));
  b.add(cast(new THREE.Mesh(new THREE.TorusGeometry(ghost?.425:.36,.045,10,32).rotateX(Math.PI/2).translate(0,.385,0),trim)));
  const hood=new THREE.Mesh(new THREE.TorusGeometry(.265,.105,12,28).rotateX(Math.PI/2-.28).scale(1.08,.9,1.05).translate(0,.93,-.03),trim);b.add(cast(hood));
  for(const s of[-1,1]){b.add(new THREE.Mesh(tubeR([[s*.09,.9,.31],[s*.1,.78,.36],[s*.095,.66,.4]],.016,.016,6,5),trim))}
  const em=new THREE.Mesh(cloverGeo(.075,.05),new THREE.MeshStandardMaterial({color:0x7fe07a,emissive:0x3fae52,emissiveIntensity:.5}));em.position.set(.17,.68,ghost?.405:.375);em.rotation.set(-.2,.4,0);em.scale.z=.6;b.add(em);
  parts.fab=fab;parts.trim=trim;return b}
function arm(parts,paw,x,y){const g=new THREE.Group();g.position.set(x,y,0);const s=Math.sign(x);
  g.add(cast(new THREE.Mesh(new THREE.CapsuleGeometry(.095,.2,6,12).translate(0,-.15,0),parts.fab)),new THREE.Mesh(new THREE.TorusGeometry(.085,.03,8,16).rotateX(Math.PI/2).translate(0,-.29,0),parts.trim),cast(new THREE.Mesh(new THREE.SphereGeometry(.092,14,10).scale(1,1.05,1).translate(0,-.36,0),paw)));g.rotation.z=s*.35;return g}

export function makeGhost(o={}){const root=new THREE.Group(),body=new THREE.Group(),head=new THREE.Group(),P={};root.add(shadowBlob(.62),body);
  const cA=o.color??0x8fe3a4;
  const gm=rim(new THREE.MeshStandardMaterial({color:cA,roughness:.35,emissive:0x2f9a62,emissiveIntensity:.22,transparent:true,opacity:.93}),0xc9ffd9,2.2,.55);
  const hem=rim(new THREE.MeshStandardMaterial({color:cA,roughness:.35,emissive:0x2f9a62,emissiveIntensity:.3,transparent:true,opacity:.9,side:THREE.DoubleSide}),0xc9ffd9,2.0,.6,
    'float ha=atan(position.z,position.x);float hk=smoothstep(.55,.0,position.y);transformed.y+=sin(ha*6.+uTime*2.6)*.065*hk;transformed.xz*=1.+.07*hk*sin(ha*3.-uTime*2.);',' diffuseColor.a*=smoothstep(-.06,.3,vHem);');
  body.add(cast(new THREE.Mesh(lathe([[.5,.02],[.47,.12],[.43,.3],[.4,.5],[.36,.7],[.28,.92]],40),hem)));
  head.position.y=1.0;body.add(head);
  const R={x:.5,y:.445,z:.47,fy:-.01};
  head.add(cast(new THREE.Mesh(new THREE.SphereGeometry(1,40,30).scale(R.x,R.y,R.z).translate(0,.3,0),gm)));
  const f=faceMesh('z',R,.72);f.position.y=.3;head.add(f);
  const inner=new THREE.MeshStandardMaterial({color:0xd5f8d6,roughness:.6,emissive:0x6fd08f,emissiveIntensity:.2});P.ears=[];
  for(const s of[-1,1]){const e=new THREE.Group();e.position.set(s*.2,.66,-.03);e.rotation.z=-s*.16;const mk=(w,d,mat,z,k)=>{const g=new THREE.SphereGeometry(1,18,18),p=g.attributes.position;for(let i=0;i<p.count;i++){const y=(p.getY(i)+1)/2,wd=w*(.62+.55*Math.sin(Math.min(1,y*1.05)*Math.PI*.62));p.setXYZ(i,p.getX(i)*wd+s*.09*y*y,y*k-.05,p.getZ(i)*d+z-.1*y*y)}g.computeVertexNormals();return new THREE.Mesh(g,mat)};
    e.add(cast(mk(.125,.075,gm,0,.86)),mk(.072,.035,inner,.05,.72));head.add(e);P.ears.push(e)}
  if(!o.child){body.add(hoodie(P,true));const pw=gm;P.arms=[arm(P,pw,-.4,.82),arm(P,pw,.4,.82)];body.add(...P.arms);
    const bow=new THREE.Group();for(const s of[-1,1])bow.add(new THREE.Mesh(new THREE.ConeGeometry(.1,.19,14).rotateZ(s*Math.PI/2).scale(1,1,.55).translate(s*.1,0,0),new THREE.MeshStandardMaterial({color:0xf7f0e4,roughness:.5})));bow.add(new THREE.Mesh(new THREE.SphereGeometry(.05,10,8),new THREE.MeshStandardMaterial({color:0xe8c35e,roughness:.3,metalness:.4})));bow.position.set(0,.86,.36);body.add(bow);P.wed=[bow]}
  else{P.arms=[-1,1].map(s=>{const g=new THREE.Group();g.position.set(s*.36,.72,.05);g.add(cast(new THREE.Mesh(new THREE.CapsuleGeometry(.075,.14,6,10).translate(0,-.1,0),gm)));g.rotation.z=s*.5;return g});body.add(...P.arms);
    P.tail=tail(.55);P.tail.g.position.set(0,.22,-.3);body.add(P.tail.g);
    const t=new THREE.Mesh(cloverGeo(.1,.05),new THREE.MeshStandardMaterial({color:0x5fcf6a,emissive:0x2fae58,emissiveIntensity:.5}));t.position.set(0,.62,.37);t.rotation.x=-.2;body.add(t)}
  return finish(root,body,head,f,P,'z')}

function tail(s=1){const g=new THREE.Group(),segs=[],mat=rim(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95}),0xffc090,2.8,.15);
  // chocholatý ocas ze čtyř kloubů, chomáče srsti dělají měkkou siluetu
  const q=rng(9),pts=[[0,0,0],[0,.1,-.3],[0,.45,-.55],[0,.86,-.55],[0,1.16,-.62],[0,1.24,-.92]],rad=[.12,.24,.33,.36,.29,.1],cu=new THREE.CatmullRomCurve3(pts.map(p=>V(...p))),rAt=t=>{const f=t*(rad.length-1),i=Math.min(rad.length-2,f|0);return lerp(rad[i],rad[i+1],f-i)};
  const N=4,geos=Array.from({length:N},()=>[]),c1=new THREE.Color(0xc0622e),c2=new THREE.Color(0xf2b27a),c=new THREE.Color();
  for(let i=0;i<420;i++){const t=Math.pow(i/419,.85),o=cu.getPointAt(t),tg=cu.getTangentAt(t),a=i*2.39996,n=V(1,0,0),b=V(0,0,0).crossVectors(tg,n).normalize(),d=n.multiplyScalar(Math.cos(a)).addScaledVector(b,Math.sin(a)),r=rAt(t),p=o.clone().addScaledVector(d,r*.78);
    const k=.12+q()*.05,cg=new THREE.ConeGeometry(k*.72,k*2.6,5,1);cg.translate(0,k*.55,0);const dir=d.clone().multiplyScalar(.5).addScaledVector(tg,1).normalize();cg.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0,1,0),dir));cg.translate(p.x,p.y,p.z);
    // normály od osy ocasu = měkké stínování
    const pp=cg.attributes.position,nn=cg.attributes.normal;for(let j=0;j<pp.count;j++){const v=V(pp.getX(j),pp.getY(j),pp.getZ(j)).sub(o).normalize();nn.setXYZ(j,v.x,v.y,v.z)}
    c.copy(c1).lerp(c2,clamp(t*1.05-.25+.35*Math.max(0,d.dot(V(0,.2,1)))+q()*.12));geos[Math.min(N-1,t*N|0)].push(col(cg,c.getHex()))}
  let par=g,prev=V(0,0,0);for(let i=0;i<N;i++){const o=cu.getPointAt(i/N),j=new THREE.Group();j.position.copy(o).sub(prev);const m=cast(new THREE.Mesh(merge(geos[i]).translate(-o.x,-o.y,-o.z),mat));j.add(m);par.add(j);segs.push(j);par=j;prev=o}
  g.scale.setScalar(s);return{g,segs}}

export function makeSquirrel(){const root=new THREE.Group(),body=new THREE.Group(),head=new THREE.Group(),P={};root.add(shadowBlob(.6),body);
  const fur=rim(new THREE.MeshStandardMaterial({color:0xd98448,roughness:.85}),0xffc08a,2.6,.3),cream=new THREE.MeshStandardMaterial({color:0xffe9cf,roughness:.9}),hair=rim(new THREE.MeshStandardMaterial({color:0x7d4828,roughness:.6,side:THREE.DoubleSide}),0xe0a06a,2.8,.3);
  body.add(hoodie(P,false));
  P.legs=[-1,1].map(s=>{const g=new THREE.Group();g.position.set(s*.17,.4,0);g.add(cast(new THREE.Mesh(new THREE.CapsuleGeometry(.105,.16,6,12).translate(0,-.14,0),fur)),cast(new THREE.Mesh(new THREE.SphereGeometry(.13,16,12).scale(.95,.62,1.4).translate(0,-.32,.06),fur)));root.add(g);return g});
  P.arms=[arm(P,fur,-.37,.8),arm(P,fur,.37,.8)];body.add(...P.arms);
  P.tail=tail(1);P.tail.g.position.set(0,.42,-.26);body.add(P.tail.g);
  head.position.y=.98;body.add(head);const R={x:.485,y:.435,z:.45,fy:-.02};
  head.add(cast(new THREE.Mesh(new THREE.SphereGeometry(1,40,30).scale(R.x,R.y,R.z).translate(0,.3,0),fur)));
  const f=faceMesh('v',R,.7);f.position.y=.3;head.add(f);
  P.ears=[-1,1].map(s=>{const e=new THREE.Group();e.position.set(s*.29,.7,-.0);e.rotation.z=-s*.3;e.add(cast(new THREE.Mesh(new THREE.SphereGeometry(.14,16,12).scale(.95,1.35,.6).translate(0,.1,0),fur)),new THREE.Mesh(new THREE.SphereGeometry(.09,12,10).scale(.9,1.35,.4).translate(0,.09,.055),cream));
    for(let i=0;i<5;i++)e.add(new THREE.Mesh(new THREE.ConeGeometry(.03,.2,6).translate(0,.1,0).rotateZ((i-2)*.22).translate((i-2)*.014,.23,0),fur));head.add(e);return e});
  // dlouhé vlnité vlasy: jeden objem s prameny, ofina a dva lokny vpředu
  const hg=[],sheet=(A0,A1,len,NA,NT,r0,r1,ph)=>{const P2=[],ix=[];for(let i=0;i<=NT;i++)for(let j=0;j<=NA;j++){const t=i/NT,u=j/NA,a=lerp(A0,A1,u),end=Math.min(1,Math.sin(u*Math.PI)*3.2),wv=.16*Math.sin(t*8.5+ph)*Math.min(1,t*1.6),rg=Math.abs(Math.sin((a+wv)*5.5+ph)),L=len*(.86+.14*end)*(1-.1*(1-rg));
      let r,y;if(t<.3){const k=t/.3*Math.PI/2;r=r0*Math.sin(k);y=.33+.46*Math.cos(k)}else{const k=(t-.3)/.7;r=lerp(r0,r1,Math.sin(k*Math.PI*.62))+.028*Math.sin(k*9+ph);y=.33-k*L;}
      r+=(.055*rg-.015)*Math.min(1,t*3);P2.push(Math.cos(a+wv*.35)*r,y,Math.sin(a+wv*.35)*r*.95-.03);if(i<NT&&j<NA){const q=i*(NA+1)+j;ix.push(q,q+NA+1,q+1,q+1,q+NA+1,q+NA+2)}}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P2,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(P2.length/3*2),2));g.setIndex(ix);g.computeVertexNormals();return g};
  hg.push(sheet(.12,-Math.PI-.12,.9,110,44,.515,.57,0));
  const curl=(s,x,z,len,r)=>{const pts=[];for(let i=0;i<=7;i++){const t=i/7;pts.push([s*(x+.05*Math.sin(t*8)+.05*Math.sin(t*3.1)),.5-t*len,z+.05*Math.cos(t*8)-.02+.06*Math.sin(t*3)])}const g=tubeR(pts,.06,.02,30,12),p=g.attributes.position;return curlFat(g,pts,r)};
  const curlFat=(g,pts,r)=>{const cu=new THREE.CatmullRomCurve3(pts.map(p=>V(...p))),p=g.attributes.position,R1=13;for(let i=0;i<=30;i++){const o=cu.getPointAt(i/30),k=Math.sin(Math.PI*Math.min(1,.18+i/30*.82))*r,b=lerp(.06,.02,Math.pow(i/30,.6));for(let j=0;j<R1;j++){const n=i*R1+j,f=k/b;p.setXYZ(n,o.x+(p.getX(n)-o.x)*f,o.y+(p.getY(n)-o.y)*f,o.z+(p.getZ(n)-o.z)*f)}}g.computeVertexNormals();return g};
  for(const s of[-1,1])hg.push(curl(s,.47,.13,.98,.105),curl(s,.42,.27,.72,.075));
  for(const[x0,x1,y1,w]of[[.04,-.36,.42,.13],[.05,-.22,.5,.12],[.06,-.06,.56,.1],[.05,.14,.55,.1],[.04,.28,.49,.12],[.03,.38,.4,.13]]){const zz=(x,y)=>.45*Math.sqrt(Math.max(.02,1-(x/.485)**2-((y-.3)/.435)**2))+.03,pts=[[x0,.77,.04],[lerp(x0,x1,.35),.735,.2],[lerp(x0,x1,.7),lerp(.68,y1,.45),zz(lerp(x0,x1,.7),lerp(.68,y1,.45))],[x1,y1,zz(x1,y1)]];hg.push(curlFat(tubeR(pts,.06,.02,30,12),pts,w))}
  head.add(cast(new THREE.Mesh(merge(hg),hair)));
  // svatební závoj a věneček
  const wreath=[];for(let i=0;i<16;i++){const a=i/16*6.283;wreath.push(col(at(new THREE.IcosahedronGeometry(.062+(i%3)*.012,1),Math.cos(a)*.4,.665+.02*(i%2),Math.sin(a)*.37-.03),[0xfff6f2,0xf7b4c6,0x86c977,0xffe0a0][i%4]))}
  const w=new THREE.Mesh(merge(wreath),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.8}));
  const vg=new THREE.CylinderGeometry(.42,.74,1.35,30,10,true,Math.PI*.62,Math.PI*.76),vp=vg.attributes.position;for(let i=0;i<vp.count;i++){const a=Math.atan2(vp.getZ(i),vp.getX(i)),k=.5-vp.getY(i)/1.35;vp.setZ(i,vp.getZ(i)-.05-.28*k+Math.sin(a*16)*.03*k);vp.setX(i,vp.getX(i)*(1+Math.sin(a*16+1)*.03*k))}vg.computeVertexNormals();vg.translate(0,.02,-.06);
  const veil=new THREE.Mesh(vg,new THREE.MeshStandardMaterial({color:0xffffff,transparent:true,opacity:.5,side:THREE.DoubleSide,depthWrite:false,emissive:0xffffff,emissiveIntensity:.15}));veil.renderOrder=5;head.add(w,veil);P.wed=[w,veil];
  return finish(root,body,head,f,P,'v')}

function finish(root,body,head,f,P,kind){
  P.wed?.forEach(o=>o.visible=false);let blink=2,cur='open',spd=0,ph=Math.random()*6,tw=0,lx=0;const r=Math.random;
  const setF=m=>{if(m===cur)return;cur=m;f.material.map=f.material.emissiveMap=getFace(kind,m)};
  const A={root,body,head,P,kind,emote:'',emoteAt:0,hold:false,
    outfit(i){const o=OUTFITS[i%OUTFITS.length];P.fab?.color.set(o[0]);P.trim?.color.set(o[1])},wedding(v){P.wed?.forEach(o=>o.visible=v)},
    play(e,t){A.emote=e;A.emoteAt=t},
    update(t,dt,speed,vy=0,turn=0){
      spd=damp(spd,speed,10,dt);const mv=clamp(spd/3),run=clamp((spd-3.2)/2.5),e=t-A.emoteAt,durs={wave:2.2,hug:2.8,heart:2,dance:3.2,sit:1e9,cheer:1.6};
      if(A.emote&&(e>durs[A.emote]||(speed>.6&&A.emote!=='hug')))A.emote='';const em=A.emote;ph+=dt*(4+spd*1.75);
      let by=0,lean=.1*mv+.12*run,rz=0,al=[.12,0,-.35],ar=[.12,0,.35],hx=0,hz=0,sq=1,ry=0;
      const sw=Math.sin(ph);
      if(kind==='z'){by=.1+.045*Math.sin(t*2.2)+.05*mv*Math.sin(ph*.8);al[0]+=mv*.7+sw*.12*mv;ar[0]+=mv*.7-sw*.12*mv;rz=.04*Math.sin(t*1.3)}
      else{by=mv*Math.abs(Math.sin(ph))*(.09+.1*run)+.012*Math.sin(t*2.4);sq=1+.012*Math.sin(t*2.4)-mv*.04*Math.cos(ph*2);al[0]+=-sw*.85*mv;ar[0]+=sw*.85*mv;
        P.legs.forEach((l,i)=>{const s=i?1:-1;l.rotation.x=damp(l.rotation.x,(em==='sit'?-1.45:s*-sw*(.75+.35*run)*mv+(vy?-.5:0)),18,dt);l.position.y=.4+(em==='sit'?-.24:Math.max(0,s*sw)*.1*mv+by*.6)})}
      if(vy){al=[-.4,0,-1.7];ar=[-.4,0,1.7];lean=-vy*.02;sq=1+clamp(vy*.018,-.08,.1)}
      if(A.hold){al=[-1.35,0,.1];ar=[-1.35,0,-.1];lean=.12}
      if(em==='wave'){ar=[0,0,2.55+.35*Math.sin(e*12)];hz=.12}
      if(em==='hug'){const k=Math.sin(clamp(e/2.8)*Math.PI);al=[-1.5*k,.5*k,.45*k-.35*(1-k)];ar=[-1.5*k,-.5*k,-.45*k+.35*(1-k)];lean=.2*k;hz=.16*k*(kind==='z'?1:-1);rz+=.06*Math.sin(e*3)*k}
      if(em==='heart'){al=[-.3,0,-2.5];ar=[-.3,0,2.5];by+=.12*Math.abs(Math.sin(e*5))}
      if(em==='cheer'){al=[0,0,-2.6];ar=[0,0,2.6];by+=.28*Math.abs(Math.sin(e*6))}
      if(em==='dance'){rz=.2*Math.sin(e*5);by+=.13*Math.abs(Math.sin(e*5));ry=Math.sin(e*2.5)*.7;al=[-.6,0,-1.2-.6*Math.sin(e*5)];ar=[-.6,0,1.2-.6*Math.sin(e*5)]}
      if(em==='sit'){by=kind==='z'?-.02+.02*Math.sin(t*2):-.24}
      body.position.y=damp(body.position.y,by,16,dt);body.rotation.x=damp(body.rotation.x,lean,9,dt);body.rotation.z=damp(body.rotation.z,rz-clamp(turn,-2,2)*.05,8,dt);body.rotation.y=damp(body.rotation.y,ry,8,dt);body.scale.set(1/Math.sqrt(sq),sq,1/Math.sqrt(sq));
      [al,ar].forEach((a,i)=>{const o=P.arms[i].rotation;o.x=damp(o.x,a[0],12,dt);o.y=damp(o.y,a[1],12,dt);o.z=damp(o.z,a[2],12,dt)});
      if(A.look!=null)lx=damp(lx,clamp(A.look,-.9,.9),5,dt);head.rotation.set(damp(head.rotation.x,hx-lean*.6+.02*Math.sin(t*1.7),8,dt),lx,damp(head.rotation.z,hz+.03*Math.sin(t*.9),6,dt));
      P.ears.forEach((o,i)=>{const s=i?1:-1;o.rotation.x=damp(o.rotation.x,-.12-.55*run-.2*mv+.07*Math.sin(t*2.1+i)+(vy?-vy*.05:0),6,dt);if(kind==='z')o.rotation.z=-s*(.16+.05*Math.sin(t*1.4+i*2))});
      P.tail?.segs.forEach((s,i)=>{s.rotation.z=.07*Math.sin(t*1.8-i*.7)*(1+mv)+.03*sw*mv-clamp(turn,-2,2)*.03;s.rotation.x=.05*Math.sin(t*1.5-i*.6)-(.1*mv+.08*run)*(i?1:.6)});
      blink-=dt;if(blink<0)blink=2+r()*3.5;setF(em==='hug'||em==='heart'||em==='dance'||em==='cheer'?'happy':blink<.13||A.sleep?'blink':'open')}};
  A.outfit(0);return A}
