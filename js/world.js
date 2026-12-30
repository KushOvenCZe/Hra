import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {rng,noise,fbm,lerp,smooth,clamp,damp} from './util.js';
import {height,ground,Z,R,WATER,pathD,riverD,lakeD,PATHS,addCol,isFree,world as W} from './terrain.js';
const C=h=>new THREE.Color(h), V=(x,y,z)=>new THREE.Vector3(x,y,z);
export const U={time:{value:0},wind:{value:1},fogColor:{value:C(0)},fogNear:{value:30},fogFar:{value:130},sunCol:{value:C(0xffffff)},amb:{value:C(0xffffff)},sunDir:{value:V(0,1,0)},
  center:{value:V(0,0,0)},p1:{value:V(0,-99,0)},p2:{value:V(0,-99,0)},par:{value:V(999,999,0)},top:{value:C(0)},hor:{value:C(0)},stars:{value:0},aurora:{value:0},cloud:{value:.3},hm:{value:null}};
export const lambert=(o={})=>new THREE.MeshLambertMaterial(o);
export const std=(color,o={})=>new THREE.MeshStandardMaterial({color,roughness:.8,metalness:0,...o});

/* ---------- Nálady: světlo a obloha podle kapitoly ---------- */
const mood=(top,hor,sun,sI,sky,gnd,hI,fog,near,far,stars,el,az,cloud=.35,aurora=0,storm=0)=>({top:C(top),hor:C(hor),sun:C(sun),sI,sky:C(sky),gnd:C(gnd),hI,fog:C(fog),near,far,stars,el,az,cloud,aurora,storm});
export const MOODS={
  dusk:  mood(0x24306b,0xe59fb0,0xffc9a0,2.0,0x9aa5ec,0x3d5a48,1.75,0x9a87b4,30,135,.55,.36,-2.3,.4),
  sunset:mood(0x4a78c4,0xffc68c,0xffc583,3.1,0xbcd0ff,0x64734a,1.7,0xf0bd9a,42,165,.05,.42,2.4,.5),
  day:   mood(0x3d8fd8,0xd2effa,0xfff0cf,3.3,0xc7e6ff,0x6d8a4c,1.9,0xc3e4ea,48,185,0,.85,2.0,.45),
  gold:  mood(0x5b9ad6,0xffe3b4,0xffdca0,3.3,0xd6e2ff,0x7c8450,1.85,0xf3dcb8,45,175,0,.55,-2.0,.5),
  storm: mood(0x242d3d,0x5c6b78,0xa9c0d8,1.0,0x8397b0,0x31403b,1.7,0x55646f,16,85,0,.7,1.2,1,0,1),
  night: mood(0x0c1640,0x3b5a92,0xb5ccff,1.55,0x7d98ea,0x24443f,1.6,0x2f4a78,30,130,1,.75,.8,.12,1),
  dawn:  mood(0x5b8fd0,0xffd2be,0xffd9b8,2.9,0xcfdcff,0x68805a,1.8,0xf2cdc0,38,160,.05,.38,-1.0,.45)
};
const CYCLE=['dawn','day','day','gold','sunset','dusk','night','night'];
export const cycleAt=t=>{const f=t*CYCLE.length,i=Math.floor(f)%CYCLE.length;return[MOODS[CYCLE[i]],MOODS[CYCLE[(i+1)%CYCLE.length]],smooth(.55,1,f%1)]};

/* ---------- Pomocné textury ---------- */
function canvasTex(w,h,fn){const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t}
export const glowTex=canvasTex(64,64,(g)=>{const r=g.createRadialGradient(32,32,0,32,32,32);r.addColorStop(0,'#fff');r.addColorStop(.25,'rgba(255,255,255,.55)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,64,64)});
export const heartTex=canvasTex(64,64,g=>{g.fillStyle='#fff';g.beginPath();g.moveTo(32,56);g.bezierCurveTo(-8,30,8,2,32,18);g.bezierCurveTo(56,2,72,30,32,56);g.fill()});
const leafTex=canvasTex(128,128,g=>{const q=rng(5);for(let i=0;i<26;i++){const a=q()*6.28,d=q()*42;g.save();g.translate(64+Math.cos(a)*d,64+Math.sin(a)*d);g.rotate(q()*6.28);const s=205+q()*50|0;g.fillStyle=`rgb(${s},${s},${s})`;g.beginPath();g.moveTo(-15,0);g.quadraticCurveTo(0,-13,16,0);g.quadraticCurveTo(0,13,-15,0);g.fill();g.restore()}});
const shadowTex=glowTex;

const WIND=`
 float wph=instOff.x*.35+instOff.z*.35; float wh=max(transformed.y-WH,0.);
 transformed.x+=sin(uTime*1.3+wph+transformed.y*.5)*.045*wh*uWind+sin(uTime*4.+position.x*3.)*.015*uWind;
 transformed.z+=cos(uTime*1.1+wph)*.035*wh*uWind;`;
function sway(m,key,wh='1.2',noFlip=false){m.onBeforeCompile=s=>{s.uniforms.uTime=U.time;s.uniforms.uWind=U.wind;
  s.vertexShader='uniform float uTime,uWind;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n#ifdef USE_INSTANCING\n vec3 instOff=instanceMatrix[3].xyz;\n#else\n vec3 instOff=vec3(0.);\n#endif\n'+WIND.replace('WH',wh));
  if(noFlip)s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>',THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;',''))};
  m.customProgramCacheKey=()=>key;return m}
function paint(g,fn){const p=g.attributes.position,n=g.attributes.normal,a=new Float32Array(p.count*3),c=C(0);for(let i=0;i<p.count;i++){fn(c,p.getX(i),p.getY(i),p.getZ(i),n?n.getY(i):0);a.set([c.r,c.g,c.b],i*3)}g.setAttribute('color',new THREE.BufferAttribute(a,3));return g}
const flat=g=>{const q=g.index?g.toNonIndexed():g;for(const k in q.attributes)if(!['position','normal','uv','color'].includes(k))q.deleteAttribute(k);return q};
export const merge=l=>mergeGeometries(l.map(flat));
const col=(g,h,v=.0)=>{const b=C(h);return paint(g,(c,x,y,z)=>{c.copy(b).multiplyScalar(1+(noise(x*3+9,y*3+z*3+9)-.5)*v)})};
const at=(g,x,y,z,rx=0,ry=0,rz=0,s=1)=>{g.applyMatrix4(new THREE.Matrix4().compose(V(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz)),typeof s==='number'?V(s,s,s):V(...s)));return g};
const tubeR=(pts,r0,r1,seg=10,rad=7)=>{const cu=new THREE.CatmullRomCurve3(pts.map(p=>V(...p))),g=new THREE.TubeGeometry(cu,seg,1,rad,false),p=g.attributes.position;
  for(let i=0;i<=seg;i++){const o=cu.getPointAt(i/seg),r=lerp(r0,r1,Math.pow(i/seg,.6));for(let j=0;j<=rad;j++){const k=i*(rad+1)+j;p.setXYZ(k,o.x+(p.getX(k)-o.x)*r,o.y+(p.getY(k)-o.y)*r,o.z+(p.getZ(k)-o.z)*r)}}return g};

/* ---------- Stromy s načechranými korunami ---------- */
function treeGeo(seed,blobs,trunkH,bark){const q=rng(seed),wood=[],leaves=[];
  const bend=(q()-.5)*.9;
  wood.push(tubeR([[0,-.4,0],[bend*.3,trunkH*.35,.1],[bend,trunkH*.75,-.1],[bend*.8,trunkH+1,0]],.44,.14,9,8));
  for(let i=0;i<4;i++){const a=i*1.57+q();wood.push(tubeR([[0,.35,0],[Math.cos(a)*.5,.08,Math.sin(a)*.5],[Math.cos(a)*1.05,-.3,Math.sin(a)*1.05]],.22,.06,4,5))}
  for(const b of blobs.slice(0,4))wood.push(tubeR([[bend*.8,trunkH*.7,0],[lerp(bend,b[0],.5),lerp(trunkH*.8,b[1],.45),b[2]*.5],[b[0],b[1],b[2]]],.14,.04,4,5));
  const pos=[],nor=[],uv=[],cl=[],c=C(0);
  const cy=blobs.reduce((s,b)=>s+b[1],0)/blobs.length,minY=Math.min(...blobs.map(b=>b[1]-b[3])),maxY=Math.max(...blobs.map(b=>b[1]+b[3]));
  for(const b of blobs){const n=Math.round(30*b[3]*b[3]/1.6);
    for(let i=0;i<n;i++){const u=1-2*(i+.5)/n,ph=i*2.39996+q()*.4,s=Math.sqrt(1-u*u),d=V(s*Math.cos(ph),u,s*Math.sin(ph)),rr=b[3]*(.78+q()*.26),o=V(b[0]+d.x*rr,b[1]+d.y*rr*.86,b[2]+d.z*rr);
      const m=new THREE.Matrix4().lookAt(V(0,0,0),d.clone().add(V(q()-.5,q()-.5,q()-.5).multiplyScalar(1.1)),V(q()-.5,1,q()-.5)),sz=.62+q()*.35;
      const wn=V(o.x-b[0]*.35,(o.y-cy)*.9+.9,o.z-b[2]*.35).normalize().lerp(d,.45).normalize();
      const k=clamp((o.y-minY)/(maxY-minY)),sh=.6+.5*k*k+q()*.1;
      const vs=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y])=>V(x*sz,y*sz,0).applyMatrix4(m).add(o));
      for(const j of [0,1,2,0,2,3]){pos.push(vs[j].x,vs[j].y,vs[j].z);nor.push(wn.x,wn.y,wn.z);uv.push(j==1||j==2?1:0,j>1?1:0);cl.push(sh*lerp(.86,1.06,k),sh,sh*lerp(1.12,.78,k))}}}
  const lg=new THREE.BufferGeometry();lg.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));lg.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));lg.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));lg.setAttribute('color',new THREE.Float32BufferAttribute(cl,3));
  const wg=merge(wood);paint(wg,(c,x,y,z)=>{c.set(bark).multiplyScalar(.7+.5*noise(x*6+9,y*1.6+9)+.12*y/trunkH);if(y<.7)c.lerp(C(0x5d8a4a),.45*(1-y/.7))});
  return[wg,lg]}
// Koruny mezi kamerou a postavou se rozplynou, aby nezakrývaly výhled
const PV={value:V(0,0,-5)},PVon={value:0};
// lampy a kmeny těsně před kamerou se taky rozplynou
const clearMat=m=>{m.onBeforeCompile=s=>{s.uniforms.uPv=PV;s.uniforms.uPo=PVon;s.fragmentShader='uniform vec3 uPv;uniform float uPo;\n'+s.fragmentShader.replace('#include <alphatest_fragment>',`#include <alphatest_fragment>
   if(uPo>.5){float dz=vViewPosition.z/uPv.z,hh=fract(sin(dot(floor(gl_FragCoord.xy),vec2(12.9898,78.233)))*43758.5);if(dz<.62+hh*.16&&length(vViewPosition.xy-uPv.xy*dz)<2.4+hh)discard;}`)};m.customProgramCacheKey=()=>'clear';return m};
const leafMat=()=>{const m=sway(lambert({map:leafTex,alphaTest:.45,side:THREE.DoubleSide,vertexColors:true}),'leaf','1.6',true),f=m.onBeforeCompile;
  m.onBeforeCompile=s=>{f(s);s.uniforms.uPv=PV;s.uniforms.uPo=PVon;s.fragmentShader='uniform vec3 uPv;uniform float uPo;\n'+s.fragmentShader.replace('#include <alphatest_fragment>',`#include <alphatest_fragment>
   if(uPo>.5){float dz=vViewPosition.z/uPv.z;if(dz<1.02){float ld=length(vViewPosition.xy-uPv.xy*dz);float hh=fract(sin(dot(floor(gl_FragCoord.xy),vec2(12.9898,78.233)))*43758.5);if(ld<1.1+hh*1.1||dz<.22+hh*.1)discard;}}`)};
  m.userData.on=PVon;m.userData.PV=PV;return m};

export function heartShape(s=1){const h=new THREE.Shape();h.moveTo(0,0);h.bezierCurveTo(-.25*s,.3*s,-.75*s,.55*s,-.62*s,.95*s);h.bezierCurveTo(-.5*s,1.25*s,-.1*s,1.2*s,0,.95*s);h.bezierCurveTo(.1*s,1.2*s,.5*s,1.25*s,.62*s,.95*s);h.bezierCurveTo(.75*s,.55*s,.25*s,.3*s,0,0);return h}
export function cloverGeo(s=1,d=.12){const l=[];for(let i=0;i<4;i++){const g=new THREE.ExtrudeGeometry(heartShape(s),{depth:d*s,bevelEnabled:true,bevelSize:.05*s,bevelThickness:.05*s,bevelSegments:2,curveSegments:8});g.translate(0,.04*s,-d*s/2);g.rotateX(-.22);g.rotateZ(i*Math.PI/2);l.push(g)}return merge(l)}

export function buildWorld(scene,quality){
  const T={anim:[],lamps:[]}, q=rng(77);
  /* terén */
  const N=quality>1?200:130,size=230,tg=new THREE.PlaneGeometry(size,size,N,N);tg.rotateX(-Math.PI/2);
  const tp=tg.attributes.position;for(let i=0;i<tp.count;i++)tp.setY(i,height(tp.getX(i),tp.getZ(i)));tg.computeVertexNormals();
  const cA=C(0x5da64c),cB=C(0x8fbf58),cC=C(0x3f8f56),dirt=C(0xd6b083),sand=C(0xd9c08c),rock=C(0x7d8791);
  const groundCol=(c,x,y,z,ny)=>{c.copy(cA).lerp(cB,smooth(.35,.7,fbm(x*.07,z*.07))).lerp(cC,smooth(.5,.8,noise(x*.05+40,z*.05))*.6);
    if(Math.hypot(x,z)<R+4)c.lerp(dirt,smooth(2,1,pathD(x,z))*.85);
    c.lerp(sand,smooth(.35,-.35,y));if(y<-.8)c.lerp(C(0x3f7d7a),.6);
    c.lerp(rock,smooth(.72,.5,ny)*.7)};
  paint(tg,groundCol);
  const tm=lambert({vertexColors:true});tm.onBeforeCompile=o=>{o.vertexShader='varying vec2 vGr;\n'+o.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvGr=position.xz;');
    o.fragmentShader='varying vec2 vGr;float gh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float gn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(gh(i),gh(i+vec2(1,0)),f.x),mix(gh(i+vec2(0,1)),gh(i+1.),f.x),f.y);}\n'+o.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb*=.86+.16*gn(vGr*1.7)+.13*gn(vGr*vec2(9.,7.))+.06*gn(vGr*23.);')};
  const terrain=new THREE.Mesh(tg,tm);terrain.receiveShadow=true;scene.add(terrain);
  /* mapa výšek pro trávu a vodu */
  const gd=new Uint16Array(256*256*4),gc=C(0);const HM=256,hd=new Uint16Array(HM*HM*4),half=THREE.DataUtils.toHalfFloat;
  const ST=170;for(let j=0;j<HM;j++)for(let i=0;i<HM;i++){const x=((i+.5)/HM-.5)*ST,z=((j+.5)/HM-.5)*ST,h=height(x,z),k=(j*HM+i)*4;
    let g=smooth(1.5,2.6,pathD(x,z))*smooth(0,.55,h)*smooth(R+8,R,Math.hypot(x,z));for(const zn of ['heart','wedding','home','hill']){const d=Math.hypot(x-Z[zn].x,z-Z[zn].z);g*=lerp(zn==='heart'?.25:.45,1,smooth(Z[zn].r*.5,Z[zn].r*1.05,d))}
    hd[k]=half(h);hd[k+1]=half(g);hd[k+2]=half(fbm(x*.07,z*.07));hd[k+3]=half(1);const e=.7,ny=1/Math.hypot((height(x+e,z)-height(x-e,z))/(2*e),1,(height(x,z+e)-height(x,z-e))/(2*e));groundCol(gc,x,h,z,ny);gd[k]=half(gc.r);gd[k+1]=half(gc.g);gd[k+2]=half(gc.b);gd[k+3]=half(1)}
  const gmTex=new THREE.DataTexture(gd,HM,HM,THREE.RGBAFormat,THREE.HalfFloatType);gmTex.magFilter=gmTex.minFilter=THREE.LinearFilter;gmTex.needsUpdate=true;
  const hm=new THREE.DataTexture(hd,HM,HM,THREE.RGBAFormat,THREE.HalfFloatType);hm.magFilter=hm.minFilter=THREE.LinearFilter;hm.needsUpdate=true;U.hm.value=hm;
  const FOGV='varying float vFogD;',FOGF='uniform vec3 uFogColor;uniform float uFogNear,uFogFar;varying float vFogD;';
  const common={uTime:U.time,uWind:U.wind,uFogColor:U.fogColor,uFogNear:U.fogNear,uFogFar:U.fogFar,uSun:U.sunCol,uAmb:U.amb,uSunDir:U.sunDir,uHM:U.hm,uTop:U.top,uHor:U.hor};
  /* tráva: krátký hustý trávník. Barvu, světlo i stín bere ze země pod sebou, takže nemá vidět žádný okraj. */
  const counts=[5000,15000,34000],SS=[20,27,36];const blade=[],bk=[];
  for(let b=0;b<5;b++){const a=b*2.4+.3,dx=Math.cos(a),dz=Math.sin(a),rr=b?.05+.045*b:0,ox=Math.sin(b*4.1)*rr,oz=Math.cos(b*2.7)*rr,w=.019,h=[1,.72,.86,.6,.78][b],ln=.1+.03*b;
    const p=(u,t)=>{const ww=w*(1-t*.75)*u;blade.push(ox+dx*ww+dz*ln*t*t,h*t,oz+dz*ww-dx*ln*t*t);bk.push(t)};
    p(-1,0);p(1,0);p(1,.55);p(-1,0);p(1,.55);p(-1,.55);p(-1,.55);p(1,.55);p(0,1)}
  const gg=new THREE.InstancedBufferGeometry();gg.setAttribute('position',new THREE.Float32BufferAttribute(blade,3));gg.setAttribute('k',new THREE.Float32BufferAttribute(bk,1));gg.setAttribute('normal',new THREE.Float32BufferAttribute(new Float32Array(blade.length).map((_,i)=>i%3===1?1:0),3));
  const off=new Float32Array(counts[2]*4);for(let i=0;i<off.length;i++)off[i]=q();
  gg.setAttribute('o',new THREE.InstancedBufferAttribute(off,4));const uS={value:SS[quality]};gg.instanceCount=counts[quality];
  const gm=lambert({side:THREE.DoubleSide});gm.onBeforeCompile=o=>{Object.assign(o.uniforms,{uTime:U.time,uWind:U.wind,uC:U.center,p1:U.p1,p2:U.p2,uPar:U.par,uHM:U.hm,uGM:{value:gmTex},uS,ST:{value:ST}});
    o.vertexShader='attribute float k;attribute vec4 o;uniform float uTime,uWind,uS,ST;uniform vec3 uC,p1,p2,uPar;uniform sampler2D uHM,uGM;varying float vK,vR;varying vec3 vAlb;\n'+o.vertexShader
     .replace('#include <beginnormal_vertex>',`vec2 oo=o.xy*uS;vec2 gw=oo+floor((uC.xz-uS*.5-oo)/uS+1.)*uS;vec4 gh4=texture2D(uHM,gw/ST+.5);
      float hx=texture2D(uHM,(gw+vec2(.9,0.))/ST+.5).r-texture2D(uHM,(gw-vec2(.9,0.))/ST+.5).r,hz=texture2D(uHM,(gw+vec2(0.,.9))/ST+.5).r-texture2D(uHM,(gw-vec2(0.,.9))/ST+.5).r;
      vec3 objectNormal=normalize(vec3(-hx/1.8,1.,-hz/1.8));`)
     .replace('#include <begin_vertex>',`float dd=distance(gw,uC.xz)/uS;float ed=1.-smoothstep(.24,.47,dd+(o.w-.5)*.12);float sc=(.55+o.w*.6)*smoothstep(.25,.95,gh4.g)*ed*smoothstep(.6,3.2,distance(cameraPosition,vec3(gw.x,gh4.r,gw.y)))*smoothstep(uPar.z,uPar.z+.35,distance(gw,uPar.xy)+(uPar.z>0.?0.:9.));
      float an=o.z*6.283,cs=cos(an),sn=sin(an);vec3 gp=position;gp.xz=mat2(cs,sn,-sn,cs)*gp.xz*(1.+dd*1.6);gp.y*=sc*.36;gp.xz*=.6+.5*sc;
      float gu=sin(gw.x*.22+uTime*1.2)*cos(gw.y*.18+uTime*.8);float bn=k*k*(.035+.06*gu)*uWind*sc;gp.x+=bn+sin(uTime*2.6+an*3.)*.008*k*uWind;gp.z+=bn*.6;
      vec3 transformed=vec3(gw.x,gh4.r-.015,gw.y)+gp;
      vec2 d1=transformed.xz-p1.xz,d2=transformed.xz-p2.xz;float f1=smoothstep(.75,.1,length(d1)),f2=smoothstep(.75,.1,length(d2));
      transformed.y-=(f1+f2)*k*sc*.27;transformed.xz+=(normalize(d1+.001)*f1+normalize(d2+.001)*f2)*k*.16;
      if(sc<.06)transformed.y-=40.;vK=k;vR=o.w;vAlb=texture2D(uGM,gw/ST+.5).rgb;`);
    o.fragmentShader='varying float vK,vR;varying vec3 vAlb;\n'+o.fragmentShader.replace('#include <color_fragment>','diffuseColor.rgb=vAlb*mix(.84,1.34,vK*vK)*mix(vec3(1.),vec3(1.1,1.03,.82),vR*vK*.8);')
     .replace('#include <normal_fragment_begin>',THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;',''))};
  gm.customProgramCacheKey=()=>'grass3';
  const grass=new THREE.Mesh(gg,gm);grass.frustumCulled=false;grass.receiveShadow=true;scene.add(grass);T.grassMesh=grass;T.grass=n=>{gg.instanceCount=counts[n];uS.value=SS[n]};
  /* voda */
  const wg=new THREE.PlaneGeometry(170,170,1,1);wg.rotateX(-Math.PI/2);
  const water=new THREE.Mesh(wg,new THREE.ShaderMaterial({transparent:true,uniforms:{...common,ST:{value:ST}},
    vertexShader:`varying vec3 vP;${FOGV}void main(){vP=(modelMatrix*vec4(position,1.)).xyz;vec4 mv=viewMatrix*vec4(vP,1.);vFogD=-mv.z;gl_Position=projectionMatrix*mv;}`,
    fragmentShader:`uniform float uTime,ST;uniform sampler2D uHM;uniform vec3 uTop,uHor,uSun,uSunDir;varying vec3 vP;${FOGF}
    float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
    float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}
    void main(){float d=${WATER.toFixed(2)}-texture2D(uHM,vP.xz/ST+.5).r;if(d<0.)discard;
     vec2 p=vP.xz;float a=n2(p*.9+uTime*.35)+.5*n2(p*2.3-uTime*.5),b=n2(p*.9+vec2(9.,3.)-uTime*.3)+.5*n2(p*2.1+uTime*.45);
     vec3 N=normalize(vec3((a-.75)*.34,1.,(b-.75)*.34)),E=normalize(cameraPosition-vP);
     float fr=pow(1.-max(dot(N,E),0.),3.);vec3 R=reflect(-E,N);
     vec3 sky=mix(uHor,uTop,clamp(R.y*1.2,0.,1.));
     vec3 deep=mix(vec3(.10,.42,.44),vec3(.02,.13,.22),smoothstep(.2,2.4,d))*(.35+.65*clamp(uHor,0.,1.));
     vec3 c=mix(deep,sky,.22+.7*fr);
     c+=uSun*pow(max(dot(R,uSunDir),0.),160.)*1.3;
     float fo=smoothstep(.34,.0,d+.16*sin(uTime*1.1+n2(p*1.4)*7.))*smoothstep(.35,.6,n2(p*3.+uTime*.3)+.25);
     c=mix(c,vec3(.93,.98,1.)*(.4+.6*uHor),fo*.75);
     gl_FragColor=vec4(mix(c,uFogColor,smoothstep(uFogNear,uFogFar,vFogD)),mix(.72,.96,smoothstep(0.,1.,d)));
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
    }`}));water.position.y=WATER;water.renderOrder=1;scene.add(water);
  /* obloha */
  const sky=new THREE.Mesh(new THREE.SphereGeometry(320,32,20),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{...common,uStars:U.stars,uAur:U.aurora,uCloud:U.cloud},
    vertexShader:`varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform vec3 uTop,uHor,uSun,uSunDir,uFogColor;uniform float uTime,uStars,uAur,uCloud;varying vec3 vD;
    float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
    float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}
    float fb(vec2 p){return n2(p)*.5+n2(p*2.1+3.)*.27+n2(p*4.3+7.)*.15+n2(p*8.7)*.08;}
    void main(){vec3 d=normalize(vD);float y=max(d.y,0.);vec3 c=mix(uHor,uTop,pow(y+.0001,.55));
     c=mix(c,uFogColor,smoothstep(.12,-.02,d.y)*.8);
     float s=max(dot(d,uSunDir),0.);c+=uSun*(pow(s,6.)*.07+pow(s,60.)*.16);
     float disc=smoothstep(.9990,.9994,s);vec3 dc=uStars>.5?vec3(1.5,1.55,1.7)*(.78+.3*n2(d.xy*70.)):uSun*2.;c=mix(c,dc,disc*(1.-smoothstep(.8,1.,uCloud)));
     if(uStars>.01&&d.y>.0){vec2 g=vec2(atan(d.z,d.x)*30.,asin(d.y)*38.);vec2 i=floor(g),f=fract(g)-.5;float r=h2(i);vec2 o=vec2(h2(i+3.),h2(i+7.))-.5;
       float t=.6+.4*sin(uTime*(1.+r*3.)+r*40.);c+=vec3(1.,.95,.88)*smoothstep(.075*r+.02,0.,length((f-o*.7)*vec2(cos(asin(d.y)),1.)))*step(.72,r)*t*uStars*1.6*smoothstep(0.,.2,d.y);
       c+=vec3(.25,.3,.5)*fb(d.xz*2.5+4.)*smoothstep(.35,.0,abs(d.x*.7+d.z*.5-.1))*uStars*.35*smoothstep(.1,.5,d.y);}
     if(uAur>.01&&d.y>.05){float x=d.x*2.2+fb(vec2(d.x*2.,uTime*.05))*1.4;float bnd=smoothstep(.5,.0,abs(d.y-.42-.16*sin(x*2.+uTime*.12)))*(.5+.5*n2(vec2(x*14.,uTime*.25)));
       c+=mix(vec3(.1,.8,.5),vec3(.45,.3,.9),smoothstep(.3,.75,d.y))*bnd*bnd*uAur*.42*smoothstep(.3,-.5,d.z);}
     if(d.y>.02){vec2 p=d.xz/(d.y+.18)*1.1+uTime*.006;float cl=smoothstep(1.-uCloud*.78,1.28-uCloud*.5,fb(p)*1.55);
       vec3 cc=mix(uHor*1.05+uSun*.05,vec3(1.)*(.35+dot(uHor,vec3(.25))),.35);c=mix(c,cc,cl*.8*smoothstep(.02,.2,d.y));}
     gl_FragColor=vec4(c,1.);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
    }`}));sky.frustumCulled=false;sky.renderOrder=-10;scene.add(sky);T.sky=sky;
  /* vzdálené hory */
  for(const[r,h,sd,k]of[[150,34,3,.5],[190,56,8,.75]]){const g=new THREE.CylinderGeometry(r,r,1,140,1,true),p=g.attributes.position;for(let i=0;i<p.count;i++){const a=Math.atan2(p.getZ(i),p.getX(i));p.setY(i,p.getY(i)>0?h*(.35+.9*fbm(Math.cos(a)*4+sd+9,Math.sin(a)*4+9))-3:-12)}
    const m=new THREE.MeshBasicMaterial({color:0x335577,side:THREE.BackSide,fog:false}),o=new THREE.Mesh(g,m);scene.add(o);T.anim.push(()=>m.color.copy(U.fogColor.value).lerp(U.top.value,.55-k*.35))}
  /* stromy */
  const kinds=[
    treeGeo(1,[[0,4.6,0,1.75],[1.3,3.8,.3,1.25],[-1.2,3.9,-.4,1.3],[.2,3.7,1.25,1.15],[-.1,3.8,-1.3,1.15],[.1,5.9,.1,1.15]],2.9,0x7a5a45),
    treeGeo(2,[[0,5.7,0,1.5],[.9,4.5,.6,1.2],[-.9,4.6,.4,1.2],[0,4.4,-1,1.2],[.1,7,0,1.05]],3.6,0x6b5248),
    treeGeo(3,[[0,3.6,0,1.55],[1.1,3.1,.2,1.05],[-1,3.1,.5,1.1],[0,3,-1.1,1]],2.2,0x86644a)];
  const spots=[],zones=Object.values(Z);let tr=0;
  while(spots.length<215&&tr++<5000){const a=q()*6.283,d=8+Math.sqrt(q())*84,x=Math.cos(a)*d,z=Math.sin(a)*d;
    if(d<R&&(zones.some(n=>Math.hypot(x-n.x,z-n.z)<n.r+2.5)||pathD(x,z)<3.2||Math.abs(riverD(x,z))<6.5||lakeD(x,z)<21))continue;if(height(x,z)<.2)continue;
    const den=d>R-8?3.6:5.2;if(spots.some(s=>Math.hypot(s[0]-x,s[1]-z)<den))continue;if(d<R-8&&noise(x*.06+3,z*.06+8)<.32)continue;spots.push([x,z,d])}
  T.trees=spots.filter(s=>s[2]<R+1);
  const tint=[0xa9d98a,0x7fc67d,0xc7e07f,0x6db98a,0x8fd3a6,0xe3d77c],dm=new THREE.Object3D();
  const lm=leafMat(),bm=clearMat(lambert({vertexColors:true}));T.leafMat=lm;
  kinds.forEach(([wg,lg],k)=>{const l=spots.filter((s,i)=>i%3===k),a=new THREE.InstancedMesh(wg,bm,l.length),b=new THREE.InstancedMesh(lg,lm,l.length);
    l.forEach(([x,z,d],i)=>{const s=.85+q()*.55+(d>R?.35:0);dm.position.set(x,height(x,z)-.1,z);dm.rotation.set(0,q()*6.28,0);dm.scale.set(s,s*(.92+q()*.2),s);dm.updateMatrix();a.setMatrixAt(i,dm.matrix);b.setMatrixAt(i,dm.matrix);b.setColorAt(i,C(tint[q()*tint.length|0]));if(d<R+1)addCol(x,z,.5*s)});
    a.castShadow=b.castShadow=true;a.receiveShadow=true;a.frustumCulled=b.frustumCulled=false;scene.add(a,b)});
  /* kameny, houby, květiny, kapradí */
  const inst=(g,m,list,sh=true)=>{const o=new THREE.InstancedMesh(g,m,list.length);list.forEach((s,i)=>{dm.position.set(s.x,s.y??height(s.x,s.z),s.z);dm.rotation.set(s.rx||0,s.ry||0,s.rz||0);dm.scale.setScalar(Math.hypot(s.x-Z.wedding.x,s.z-Z.wedding.z-9.5)<4.7?.0001:s.s||1);if(s.sy)dm.scale.y=s.sy;dm.updateMatrix();o.setMatrixAt(i,dm.matrix);if(s.c)o.setColorAt(i,C(s.c))});o.castShadow=sh;o.receiveShadow=true;o.frustumCulled=false;scene.add(o);return o};
  const place=(n,f)=>{const l=[];let t=0;while(l.length<n&&t++<n*12){const a=q()*6.283,d=Math.sqrt(q())*(R+2),x=Math.cos(a)*d,z=Math.sin(a)*d;if(height(x,z)<.05)continue;const s=f(x,z);if(s)l.push({x,z,...s})}return l};
  const rk=new THREE.IcosahedronGeometry(1,2),rp=rk.attributes.position;for(let i=0;i<rp.count;i++){const x=rp.getX(i),y=rp.getY(i),z=rp.getZ(i),f=.72+.5*fbm(x*1.3+5,y*1.3+z*1.7+5);rp.setXYZ(i,x*f*1.15,y*f*.8,z*f)}rk.computeVertexNormals();
  paint(rk,(c,x,y,z,ny)=>c.set(0x8d95a0).multiplyScalar(.75+.4*noise(x*4+9,z*4+y*4+9)).lerp(C(0x6fa654),smooth(.45,.85,ny)*.8));
  const rocks=place(85,(x,z)=>pathD(x,z)>2.4&&!zones.some(n=>Math.hypot(x-n.x,z-n.z)<n.r)?{s:.25+Math.pow(q(),3)*1.3,ry:q()*6}:0);rocks.forEach(r=>{if(r.s>.55)addCol(r.x,r.z,r.s*.9)});inst(rk,lambert({vertexColors:true}),rocks);
  const shore=[];for(let i=0;i<70;i++){const a=i/70*6.283,rr=17.6+q()*1.6-1.6*Math.sin(a*3),x=Math.cos(a)*rr,z=49+Math.sin(a)*rr/1.05;if(Math.abs(x)>3)shore.push({x,z,s:.18+q()*.4,ry:q()*6})}inst(rk,lambert({vertexColors:true}),shore);
  const mush=merge([col(at(new THREE.LatheGeometry([[0,0],[.09,0],[.07,.15],[.06,.3],[0,.32]].map(p=>new THREE.Vector2(...p)),8),0,0,0),0xfff1d8),col(at(new THREE.SphereGeometry(.2,12,7,0,6.3,0,1.65),0,.25,0,0,0,0,[1,.85,1]),0xffffff)]);
  const mm=std(0xffffff,{vertexColors:true,emissive:0x5ad6c0,emissiveIntensity:.0});inst(mush,mm,place(130,(x,z)=>noise(x*.2,z*.2)>.55&&pathD(x,z)>1.8?{s:.6+q()*1.1,ry:q()*6,rz:(q()-.5)*.3,c:[0xe8735a,0xf2b8c6,0x7fd9cc,0xffd58a][q()*4|0]}:0));T.anim.push(()=>mm.emissiveIntensity=.05+.35*U.stars.value);
  const pet=[];for(let i=0;i<6;i++)pet.push(col(at(new THREE.SphereGeometry(.075,5,3),Math.cos(i*1.047)*.085,.32,Math.sin(i*1.047)*.085,0,0,0,[1,.35,1]),0xffffff));
  const flowerG=merge([col(new THREE.CylinderGeometry(.012,.018,.32,4).translate(0,.16,0),0x5c9a48),...pet,col(new THREE.SphereGeometry(.05,5,3).translate(0,.345,0),0xffd35a)]);T.flowerG=flowerG;
  const fc=[0xfff3f7,0xf7a9c4,0xb7a4f2,0xffd884,0x8fc7ff,0xff9b8a];
  inst(flowerG,sway(lambert({vertexColors:true}),'fl','0.'),place(quality>1?900:quality?520:300,(x,z)=>{const n=noise(x*.13+50,z*.13+50);return n>.5&&pathD(x,z)>1.7?{s:.45+q()*.4,ry:q()*6,c:fc[(noise(x*.05,z*.05+80)*9+q()*1.4|0)%6]}:0}),false);
  const cg=merge([0,1,2,3].map(i=>at(new THREE.ShapeGeometry(heartShape(.15),3),0,0,0,-.25,0,0).rotateZ(i*Math.PI/2)));cg.rotateX(-Math.PI/2);cg.scale(.62,.62,.62);cg.translate(0,.13,0);const cg2=merge([col(cg,0xffffff),col(new THREE.CylinderGeometry(.008,.01,.13,4).translate(0,.065,0),0x9fd08a)]);
  inst(cg2,sway(lambert({vertexColors:true,side:THREE.DoubleSide}),'fl2','0.'),place(quality?500:220,(x,z)=>{const d=Math.hypot(x,z);return (d<16&&d>2.5||noise(x*.15+9,z*.15)>.72)&&pathD(x,z)>1.4?{s:.8+q()*.9,ry:q()*6,c:[0x6fce6d,0x8fe07c,0x55b56b][q()*3|0]}:0}),false);

  /* lucerny podél cest */
  const lampG=merge([col(tubeR([[0,0,0],[.03,1,0],[0,1.9,0],[.28,2.25,0],[.5,2.1,0]],.075,.04,12,6),0x5a4538),col(new THREE.ConeGeometry(.2,.16,6).translate(.5,2.06,0),0x4a3a33),col(new THREE.CylinderGeometry(.11,.09,.04,6).translate(.5,1.7,0),0x4a3a33)]);
  const bulbG=new THREE.SphereGeometry(.12,10,8).translate(.5,1.86,0),bulbM=new THREE.MeshStandardMaterial({color:0xffe2a0,emissive:0xffb74a,emissiveIntensity:2});
  const lamps=[];PATHS.forEach(([a,b],i)=>{const L=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.round(L/11));for(let k=0;k<n;k++){const t=(k+.5)/n,s=(k+i)%2?1:-1,nx=-(b[1]-a[1])/L*s,nz=(b[0]-a[0])/L*s,x=lerp(a[0],b[0],t)+nx*2.3,z=lerp(a[1],b[1],t)+nz*2.3;if(height(x,z)>.1&&Math.abs(riverD(x,z))>5)lamps.push({x,z,ry:Math.atan2(nz,-nx)})}});
  inst(lampG,clearMat(lambert({vertexColors:true})),lamps);inst(bulbG,clearMat(bulbM),lamps,false);lamps.forEach(l=>{addCol(l.x,l.z,.12);T.lamps.push(V(l.x+Math.cos(l.ry)*.5,height(l.x,l.z)+1.86,l.z-Math.sin(l.ry)*.5))});
  T.anim.push(()=>bulbM.emissiveIntensity=1.1+2.2*Math.max(U.stars.value,1-T.bright));T.bright=1;

  /* obří čtyřlístek uprostřed */
  {const g=new THREE.Group(),m=std(0x67d071,{emissive:0x2fae58,emissiveIntensity:.35,roughness:.45}),cl=new THREE.Mesh(cloverGeo(1.35,.16),m);cl.position.y=3.35;cl.rotation.x=-.25;cl.castShadow=true;
    const st=new THREE.Mesh(tubeR([[0,-.2,0],[.25,1,.1],[-.1,2.2,0],[0,3.3,0]],.17,.08,14,8),std(0x4fa65a));st.castShadow=true;g.add(cl,st);
    const ring=[];for(let i=0;i<12;i++){const a=i/12*6.283;ring.push({x:Math.cos(a)*2.5,z:Math.sin(a)*2.5,s:.32+q()*.12,ry:q()*6})}inst(rk,lambert({vertexColors:true}),ring);
    g.position.y=Z.heart.h;scene.add(g);addCol(0,0,2.4);T.clover=m;T.anim.push(t=>{cl.rotation.y=Math.sin(t*.4)*.5;cl.rotation.z=Math.sin(t*.7)*.05;m.emissiveIntensity=.35+.5*U.stars.value+.12*Math.sin(t*1.5)})}

  /* molo a most */
  const plank=(w,h,d,c)=>col(new THREE.BoxGeometry(w,h,d,2,1,1),c,.5);
  {const l=[];for(let i=0;i<24;i++)l.push(at(plank(2.8,.1,.46,i%3?0xa67c52:0x946c47),(q()-.5)*.08,.34,28+i*.5,0,(q()-.5)*.05));for(const z of[29,32.5,36,39.6])for(const x of[-1.45,1.45])l.push(col(new THREE.CylinderGeometry(.1,.12,3.8,7).translate(x,-.9,z),0x6e5140));
    const o=new THREE.Mesh(merge(l),lambert({vertexColors:true}));o.castShadow=o.receiveShadow=true;scene.add(o)}
  const bridge=new THREE.Group();bridge.position.set(Z.bridge.x,0,Z.bridge.z);bridge.rotation.y=Math.PI/4;scene.add(bridge);
  {const mk=(from,to)=>{const l=[];for(let i=from;i<to;i++){const u=-6.2+i*.52,y=.82+.75*Math.cos(Math.min(1,Math.abs(u)/6.4)*Math.PI/2);l.push(at(plank(.47,.12,3,i%2?0xb08558:0x9c744b),u,y-.06,0,0,0,-.18*Math.sin(u/6.4*Math.PI/2)))}
      for(const s of[-1,1])for(let i=from;i<to;i+=4){const u=-6.2+i*.52,y=.82+.75*Math.cos(Math.min(1,Math.abs(u)/6.4)*Math.PI/2);l.push(col(new THREE.CylinderGeometry(.07,.08,1.1,6).translate(u,y+.45,s*1.5),0x6e5140))}return l};
    const m=lambert({vertexColors:true}),sides=new THREE.Mesh(merge([...mk(0,7),...mk(18,25)]),m),mid=new THREE.Mesh(merge([...mk(7,18),...[-1,1].map(s=>col(tubeR([-6,-3,0,3,6].map(u=>[u,1.85+.7*Math.cos(u/6.4*Math.PI/2)-(Math.abs(u)==3?.14:0),s*1.5]),.045,.045,20,5),0xcaa878))]),m);
    for(const o of[sides,mid]){o.castShadow=o.receiveShadow=true;bridge.add(o)}mid.visible=false;T.setBridge=v=>{mid.visible=v;W.bridgeOpen=v}}

  /* svatební oblouk */
  {const g=new THREE.Group();g.position.set(Z.wedding.x,Z.wedding.h,Z.wedding.z-4);const arch=[];for(const s of[-.14,.14])arch.push(col(tubeR([[-1.9,-.1,s],[-1.8,1.6,s],[-1.1,2.9,s],[0,3.35,s],[1.1,2.9,s],[1.8,1.6,s],[1.9,-.1,s]],.08,.08,40,6),0xf3e6d2));
    const a=new THREE.Mesh(merge(arch),lambert({vertexColors:true}));a.castShadow=true;g.add(a);const fl=[];const cu=new THREE.CatmullRomCurve3([[-1.8,1.2,0],[-1.6,2.1,0],[-1.05,2.9,0],[0,3.35,0],[1.05,2.9,0],[1.6,2.1,0],[1.8,1.2,0]].map(p=>V(...p)));
    for(let i=0;i<90;i++){const p=cu.getPointAt(q()),r=.09+q()*.12;fl.push(col(at(new THREE.IcosahedronGeometry(r,1),p.x+(q()-.5)*.35,p.y+(q()-.5)*.35,(q()-.5)*.6),[0xfff4f2,0xf6b5c8,0xf08aa7,0x6fae62,0x8cc57a,0xffd9a8][q()*6|0]))}
    const f=new THREE.Mesh(merge(fl),lambert({vertexColors:true}));f.castShadow=true;g.add(f);
    const rug=new THREE.Mesh(new THREE.PlaneGeometry(1.7,9.5,1,1).rotateX(-Math.PI/2).translate(0,.05,4.9),lambert({color:0xc9a3ad}));rug.receiveShadow=true;g.add(rug);
    const seats=[];for(const s of[-1,1])for(let i=0;i<3;i++){const x=s*2.7,z=3.2+i*1.9,B=(w,h,d,dx,dy,dz,c)=>seats.push(col(new THREE.BoxGeometry(w,h,d).translate(x+dx,dy,z+dz),c,.12));
      B(2.3,.08,.5,0,.42,0,0xfdf6ea);B(2.3,.16,.07,0,.95,.25,0xfdf6ea);B(2.3,.1,.06,0,.7,.25,0xfdf6ea);for(const e of[-1,1]){B(.09,.42,.44,e*1.05,.21,0,0xefe3d0);B(.08,1.05,.08,e*1.05,.52,.26,0xefe3d0)}
      const e=-s*1.12;for(let k=0;k<7;k++)seats.push(col(new THREE.IcosahedronGeometry(.09+.02*(k%3),1).translate(x+e+Math.sin(k*2.4)*.09,.92+Math.cos(k*2.4)*.1,z+.2+Math.sin(k)*.05),[0xf6b5c8,0xffffff,0x86c977][k%3]));B(.03,.5,.09,e,.62,.22,0xf6b5c8);
      addCol(Z.wedding.x+x-.65,Z.wedding.z-4+z,.42);addCol(Z.wedding.x+x+.65,Z.wedding.z-4+z,.42)}
    for(const s of[-1,1])for(let i=0;i<4;i++){const z=1.4+i*2;seats.push(col(new THREE.CylinderGeometry(.13,.09,.34,10).translate(s*1.25,.17,z),0xfdf6ea));for(let k=0;k<7;k++)seats.push(col(new THREE.IcosahedronGeometry(.085,1).translate(s*1.25+Math.sin(k*2.4)*.1,.42+(k%3)*.05,z+Math.cos(k*2.4)*.1),[0xf08aa7,0xfff4f2,0x7cc36a][k%3]))}
    // oltář
    seats.push(col(new THREE.CylinderGeometry(.42,.5,.85,14).translate(0,.42,-.55),0xfdf6ea),col(new THREE.CylinderGeometry(.58,.58,.07,18).translate(0,.88,-.55),0xe9d3a6),col(at(cloverGeo(.13,.12),0,1.18,-.55),0x74d67c));for(const e of[-.36,.36])seats.push(col(new THREE.CylinderGeometry(.045,.045,.3,8).translate(e,1.06,-.55),0xfff4e0));addCol(Z.wedding.x,Z.wedding.z-4.55,.55);
    const se=new THREE.Mesh(merge(seats),lambert({vertexColors:true}));se.castShadow=true;g.add(se);scene.add(g);addCol(Z.wedding.x-1.9,Z.wedding.z-4,.2);addCol(Z.wedding.x+1.9,Z.wedding.z-4,.2);T.lamps.push(V(Z.wedding.x,Z.wedding.h+3,Z.wedding.z-3))}

  /* hvězdný vrch: kruh kamenů s runami */
  {const mr=std(0x9aa6b8,{emissive:0x7ab8ff,emissiveIntensity:.15,roughness:.9});for(let i=0;i<7;i++){const a=i/7*6.283+.45,x=Z.hill.x+Math.cos(a)*5.4,z=Z.hill.z+Math.sin(a)*5.4;if(Math.abs(Math.atan2(Math.sin(a-2.356),Math.cos(a-2.356)))<.4)continue;const s=new THREE.Mesh(rk,mr);s.position.set(x,height(x,z)+.7,z);s.scale.set(.42,1.5+.4*q(),.34);s.rotation.set((q()-.5)*.2,q()*3,(q()-.5)*.2);s.castShadow=true;scene.add(s);addCol(x,z,.5)}T.anim.push(t=>mr.emissiveIntensity=.1+U.stars.value*(.4+.2*Math.sin(t)))}

  /* domeček v kouzelném stromě */
  buildHome(scene,T,q,rk,lm);

  /* světlušky, okvětní lístky, déšť */
  const pts=(n,fn,size,colr,blend=THREE.AdditiveBlending)=>{const p=new Float32Array(n*3),s=new Float32Array(n);for(let i=0;i<n;i++){const v=fn();p.set(v,i*3);s[i]=q()}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('s',new THREE.BufferAttribute(s,1));return[g,size,colr,blend]};
  {const[g]=pts(260,()=>{const a=q()*6.28,d=Math.sqrt(q())*R,x=Math.cos(a)*d,z=Math.sin(a)*d;return[x,Math.max(height(x,z),WATER)+.4+q()*2.4,z]});
    const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{uTime:U.time,uA:{value:1},uT:{value:glowTex},uS:{value:1}},
      vertexShader:`attribute float s;uniform float uTime,uS;varying float vA;void main(){vec3 p=position;p.x+=sin(uTime*.5+s*40.)*1.4;p.y+=sin(uTime*.8+s*70.)*.5;p.z+=cos(uTime*.4+s*90.)*1.4;vec4 mv=viewMatrix*vec4(p,1.);vA=pow(.5+.5*sin(uTime*(1.+s)+s*60.),2.);gl_PointSize=uS*(.22+.12*s)/-mv.z;gl_Position=projectionMatrix*mv;}`,
      fragmentShader:`uniform sampler2D uT;uniform float uA;varying float vA;void main(){float a=texture2D(uT,gl_PointCoord).a;gl_FragColor=vec4(vec3(1.5,1.35,.6)*a*vA*uA,a*vA*uA);}`});
    const o=new THREE.Points(g,m);o.frustumCulled=false;scene.add(o);T.flies=m;T.anim.push(()=>{m.uniforms.uS.value=innerHeight*Math.min(devicePixelRatio,2);m.uniforms.uA.value=.25+.9*U.stars.value+.4*(1-T.bright)})}
  {const n=140,g=new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(.075,.05)),o=new Float32Array(n*4);for(let i=0;i<o.length;i++)o[i]=q();g.setAttribute('o',new THREE.InstancedBufferAttribute(o,4));g.instanceCount=n;
    const m=new THREE.ShaderMaterial({side:THREE.DoubleSide,transparent:true,uniforms:{...common,uC:U.center,uA:{value:0},uCol:{value:C(0xffc4d4)}},vertexShader:`attribute vec4 o;uniform float uTime,uWind;uniform vec3 uC;varying float vS;void main(){float S=26.;vec3 b=o.xyz*vec3(S,9.,S);b.x+=uTime*uWind*.8;b.y-=uTime*(.5+o.w*.4);b.z+=sin(uTime*.6+o.w*20.);vec3 c=uC-vec3(S*.5,1.,S*.5);vec3 w=c+mod(b-c,vec3(S,9.,S));float a=uTime*(1.+o.w*2.)+o.w*30.;vec3 p=position;p.yz=mat2(cos(a),sin(a),-sin(a),cos(a))*p.yz;p.xz=mat2(cos(a*.6),sin(a*.6),-sin(a*.6),cos(a*.6))*p.xz;vS=.75+.25*sin(a);gl_Position=projectionMatrix*viewMatrix*vec4(w+p,1.);}`,
      fragmentShader:`uniform vec3 uCol,uAmb,uSun;uniform float uA;varying float vS;void main(){gl_FragColor=vec4(uCol*vS*(uAmb*.5+uSun*.25),uA);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`});const p=new THREE.Mesh(g,m);p.frustumCulled=false;scene.add(p);T.petals=m;T.petalMesh=p}
  {const n=900,g=new THREE.BufferGeometry(),p=new Float32Array(n*6),e=new Float32Array(n*2);for(let i=0;i<n;i++){const a=[q()*30,q()*14,q()*30];p.set([...a,...a],i*6);e[i*2+1]=1}g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('e',new THREE.BufferAttribute(e,1));
    const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uTime:U.time,uC:U.center,uA:{value:0}},vertexShader:`attribute float e;uniform float uTime;uniform vec3 uC;varying float vE;void main(){vec3 S=vec3(30.,14.,30.),b=position;b.y-=uTime*17.;b.x-=uTime*4.;vec3 c=uC-vec3(15.,2.,15.);vec3 w=c+mod(b-c,S);w+=vec3(.12,.5,0.)*e;vE=e;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,fragmentShader:`uniform float uA;varying float vE;void main(){gl_FragColor=vec4(.72,.84,.95,uA*vE*.45);}`});
    const o=new THREE.LineSegments(g,m);o.frustumCulled=false;o.visible=false;scene.add(o);T.rain=o}

  /* světla */
  const sun=new THREE.DirectionalLight(0xffffff,2);sun.castShadow=true;sun.shadow.camera.left=sun.shadow.camera.bottom=-24;sun.shadow.camera.right=sun.shadow.camera.top=24;sun.shadow.camera.far=120;sun.shadow.bias=-.0006;sun.shadow.normalBias=.05;sun.shadow.mapSize.setScalar(quality>1?2048:1024);
  const hemi=new THREE.HemisphereLight(0xffffff,0x334433,1.5);scene.add(sun,sun.target,hemi);scene.fog=new THREE.Fog(0,30,130);
  const pl=[0,1,2].map(()=>{const l=new THREE.PointLight(0xffb45e,0,9,1.6);scene.add(l);return l});
  const cur={};for(const k in MOODS.dusk){const v=MOODS.dusk[k];cur[k]=v.isColor?v.clone():v}T.cur=cur;let flash=0,flashT=5;
  T.update=(t,dt,focus,cam,A,B,mix,snap)=>{
    const k=snap?1:1-Math.exp(-dt*.7);for(const n in cur){const a=A[n],b=B?B[n]:a;if(cur[n].isColor)cur[n].lerp(b.isColor&&mix?tmp.copy(a).lerp(b,mix):a,k);else cur[n]+=((mix?lerp(a,b,mix):a)-cur[n])*k}
    U.time.value=t;U.wind.value=1+2.2*cur.storm;U.top.value.copy(cur.top);U.hor.value.copy(cur.hor);U.stars.value=cur.stars;U.aurora.value=cur.aurora;U.cloud.value=cur.cloud;
    if(cur.storm>.5&&(flashT-=dt)<0){flash=1;flashT=5+q()*8;T.onFlash?.()}flash*=Math.exp(-dt*5);
    if(flash>.02){U.top.value.addScalar(flash*.35);U.hor.value.addScalar(flash*.35)}
    scene.fog.color.copy(cur.fog);scene.fog.near=cur.near;scene.fog.far=cur.far;U.fogColor.value.copy(cur.fog);U.fogNear.value=cur.near;U.fogFar.value=cur.far;
    sun.color.copy(cur.sun);sun.intensity=cur.sI+flash*2;hemi.color.copy(cur.sky);hemi.groundColor.copy(cur.gnd);hemi.intensity=cur.hI+flash;
    U.sunCol.value.copy(cur.sun).multiplyScalar(sun.intensity);U.amb.value.copy(cur.sky).multiplyScalar(cur.hI);
    const sd=U.sunDir.value.set(Math.cos(cur.az)*Math.cos(cur.el),Math.sin(cur.el),Math.sin(cur.az)*Math.cos(cur.el)).normalize();
    const g=48/sun.shadow.mapSize.x;sun.target.position.set(Math.round(focus.x/g)*g,focus.y,Math.round(focus.z/g)*g);sun.position.copy(sun.target.position).addScaledVector(sd,55);
    T.bright=clamp(cur.sI/3);U.center.value.copy(focus);sky.position.copy(cam.position);
    T.rain.visible=cur.storm>.05;T.rain.material.uniforms.uA.value=cur.storm;
    if(((T.fr=(T.fr||0)+1)%20)===1){const s=T.lamps.map(p=>[p.distanceToSquared(focus),p]).sort((a,b)=>a[0]-b[0]);pl.forEach((l,i)=>{if(s[i])l.position.copy(s[i][1])})}
    const li=9*Math.max(cur.stars,(1-T.bright)*.9);pl.forEach(l=>l.intensity=li);
    for(const f of T.anim)f(t,dt)};
  const tmp=C(0);T.sun=sun;T.hemi=hemi;return T}

/* ---------- Domov ---------- */
export const ROOFS=[0xc8553d,0x4f8f6a,0x6d6bb5,0xd99a3a];
function buildHome(scene,T,q,rk,lm){
  const g=new THREE.Group(),rc=new THREE.Raycaster();g.position.set(Z.home.x,Z.home.h,Z.home.z-4);scene.add(g);addCol(Z.home.x,Z.home.z-4.6,3.1);
  const L=o=>lambert({vertexColors:true,...o}),mesh=(geo,m=L())=>{const o=new THREE.Mesh(geo,m);o.castShadow=o.receiveShadow=true;return o};
  const trunk=new THREE.CylinderGeometry(1.9,2.75,7.5,44,26),p=trunk.attributes.position;for(let i=0;i<p.count;i++){const a=Math.atan2(p.getZ(i),p.getX(i)),y=p.getY(i)+3.75,r=Math.hypot(p.getX(i),p.getZ(i))*(1+.06*Math.sin(a*7+y*.4)+.07*noise(a*3+9,y*.8)+.5*Math.exp(-y*1.5)*(.4+.6*Math.max(0,Math.sin(a*5+1))));const X=Math.cos(a)*r+Math.sin(y*.45)*.25;let Zz=Math.sin(a)*r;
    // kolem dveří je kmen rovný, jinak by se spodek dveří schoval pod kořeny
    if(Zz>0&&y<3.1){const k=(1-smooth(.95,1.75,Math.abs(X)))*(1-smooth(2.3,3.1,y));Zz=lerp(Zz,Math.min(Zz,2.5),k)}p.setXYZ(i,X,y-.2,Zz)}trunk.computeVertexNormals();
  paint(trunk,(c,x,y,z)=>{const a=Math.atan2(z,x);c.set(0x87644a).multiplyScalar(.7+.45*noise(a*9+30,y*.7))});g.add(mesh(trunk));
  const[,crown]=treeGeo(31,[[0,9.6,0,3.1],[3,8.4,.8,2.2],[-3,8.5,.6,2.3],[.6,8.2,-2.9,2.2],[-.2,8.9,2.5,1.9],[1.7,10.9,-.6,2],[-1.9,10.8,-.6,1.9]],7,0x7a5a45);
  const cr=mesh(crown,lm.clone());cr.material.onBeforeCompile=lm.onBeforeCompile;cr.material.customProgramCacheKey=lm.customProgramCacheKey;cr.material.color.set(0x9fdc92);g.add(cr);
  const parts=[];const stage=(n,...o)=>o.forEach(x=>{x.visible=false;g.add(x);parts.push([n,x])});
  const F=2.62; // čelo kmene směřuje k +z
  // 1 základy a schůdky
  const st=[];for(let i=0;i<11;i++){const a=.35+i*.24;st.push(at(rk.clone(),Math.cos(a)*3.05,.12,Math.sin(a)*3.05,0,q()*6,0,.34+q()*.12))}stage(1,mesh(merge(st)));
  stage(1,mesh(merge([0,1,2].map(i=>col(at(new THREE.CylinderGeometry(.95-i*.13,1-i*.13,.16,18),0,.02+i*.13,F+.95-i*.22,0,0,0,[1,1,.75]),0xb7b2a8,.3)))));
  // 2 dveře
  const door=[];const ds=new THREE.Shape();ds.moveTo(-.58,0);ds.lineTo(-.58,1.05);ds.absarc(0,1.05,.58,Math.PI,0,true);ds.lineTo(.58,0);door.push(col(new THREE.ExtrudeGeometry(ds,{depth:.12,bevelEnabled:false,curveSegments:14}).translate(0,.32,F-.02),0x3f8763));
  const fr=new THREE.TorusGeometry(.66,.1,8,20,Math.PI);door.push(col(at(fr,0,1.37,F+.08),0x6b4b36),col(new THREE.CylinderGeometry(.1,.1,1.1,8).translate(-.66,.84,F+.08),0x6b4b36),col(new THREE.CylinderGeometry(.1,.1,1.1,8).translate(.66,.84,F+.08),0x6b4b36),col(new THREE.SphereGeometry(.06,8,6).translate(.36,.95,F+.16),0xf0c65a));
  const hs=new THREE.ExtrudeGeometry(heartShape(.26),{depth:.03,bevelEnabled:false});door.push(col(hs.translate(0,1.25,F+.11),0xffd9a0));stage(2,mesh(merge(door)));
  // 3 okna
  const glow=new THREE.MeshStandardMaterial({color:0xffdf9a,emissive:0xffb347,emissiveIntensity:1.2});T.homeGlow=glow;const wf=[],wp=[];
  for(const[a,y,r]of[[1.05,2.6,.44],[2.12,2.9,.4],[1.57,4.35,.52],[.35,3.7,.36],[2.85,4.2,.36]]){const o0=new THREE.Mesh(trunk,new THREE.MeshBasicMaterial());let rr=0;for(const[da,dy]of[[0,0],[.16,0],[-.16,0],[0,.35],[0,-.35]]){const ca=Math.cos(a+da),sa=Math.sin(a+da);rc.set(V(ca*8,y+dy,sa*8),V(-ca,0,-sa));rr=Math.max(rr,8-(rc.intersectObject(o0)[0]?.distance??6))}rr+=.03;const x=Math.cos(a)*rr,z=Math.sin(a)*rr,ry=Math.PI/2-a;wp.push(at(new THREE.CircleGeometry(r,18),x,y,z,0,ry));wf.push(col(at(new THREE.TorusGeometry(r,.085,8,20),x,y,z,0,ry),0x6b4b36),col(at(new THREE.BoxGeometry(r*2,.05,.05),x*1.01,y,z*1.01,0,ry),0x6b4b36),col(at(new THREE.BoxGeometry(.05,r*2,.05),x*1.01,y,z*1.01,0,ry),0x6b4b36));
    wf.push(col(at(new THREE.BoxGeometry(r*2,.14,.24),x*1.08,y-r-.1,z*1.08,0,ry),0x8f6a4b));for(let i=0;i<5;i++)wf.push(col(at(new THREE.IcosahedronGeometry(.09,1),x*1.1+(i-2)*r*.38*Math.cos(ry),y-r+.04,z*1.1-(i-2)*r*.38*Math.sin(ry)),[0xf58fa8,0xffe08a,0xffffff,0x7cc36a,0xb39af0][i]))}
  stage(3,mesh(merge(wf)),new THREE.Mesh(merge(wp),glow));T.anim.push(t=>glow.emissiveIntensity=.7+1.5*Math.max(U.stars.value,1-T.bright)+.08*Math.sin(t*7));
  // 4 stříška, balkon, komín
  const roofM=lambert({color:ROOFS[0]});const rf=[];for(let k=0;k<4;k++)for(let i=0;i<9;i++){const a=-1.25+i*.3125+(k%2)*.15,r=1.25-k*.29;rf.push(at(new THREE.SphereGeometry(.27,7,5),Math.sin(a)*r,2.2+k*.17,F-.15+Math.cos(a)*r*.72,.5,a,0,[1,.35,1.1]))}
  const cap=at(new THREE.ConeGeometry(.75,.95,12),2.05,5.75,1.2);stage(4,mesh(merge(rf),roofM),mesh(merge([cap]),roofM),mesh(merge([col(new THREE.CylinderGeometry(.42,.5,1.1,12).translate(2.05,4.9,1.2),0xe9d9bd)])));
  const bal=[];for(let i=0;i<13;i++){const a=.95+i*.104;bal.push(col(at(new THREE.CylinderGeometry(.04,.05,.62,6),Math.cos(a)*3.05,3.65,Math.sin(a)*3.05),0x8f6a4b))}bal.push(col(at(new THREE.TorusGeometry(3.05,.07,6,20,1.25),0,3.96,0,Math.PI/2,0,.95),0x8f6a4b),col(at(new THREE.RingGeometry(1.9,3.15,24,1,.92,1.3),0,3.36,0,Math.PI/2),0xa67c52));stage(4,mesh(merge(bal),L({side:THREE.DoubleSide})));
  // 5 světýlka a srdce domova
  const lp=[],lc=new THREE.CatmullRomCurve3([[-3.4,4.9,1.6],[-1.8,3.9,3.2],[0,4.9,2.9],[1.9,3.9,3.2],[3.5,5,1.5]].map(p=>V(...p)));for(let i=0;i<=16;i++)lp.push(new THREE.SphereGeometry(.09,8,6).translate(...lc.getPoint(i/16).add(V(0,-.12,0)).toArray()));
  const lightM=new THREE.MeshStandardMaterial({color:0xfff0c0,emissive:0xffc45a,emissiveIntensity:2.6});stage(5,mesh(merge([col(new THREE.TubeGeometry(lc,40,.018,4),0x4a3a33)])),new THREE.Mesh(merge(lp),lightM));
  let sv=-1;T.setHome=(n,roof)=>{roofM.color.set(ROOFS[roof%ROOFS.length]);if(n===sv)return false;const up=n>sv&&sv>=0;sv=n;for(const[k,o]of parts){o.visible=k<=n}return up};
  T.lamps.push(V(Z.home.x,Z.home.h+2.4,Z.home.z+.2))}

/* ---------- Předměty, které si dvojice staví u domova ---------- */
export const DECOR={bench:['Lavička','🪑'],lamp:['Lampička','🏮'],pot:['Květináč','🪴'],table:['Stolek','☕'],swing:['Houpačka','🎠'],mush:['Hříbek','🍄'],fence:['Plůtek','🪵'],pumpkin:['Dýně','🎃'],bird:['Ptačí budka','🐦',5],bed:['Květinový záhon','🌷',10],fire:['Ohniště','🔥',15],arch:['Květinový oblouk','🌸',20]};
export function makeDecor(t){const w=0x9b7452,d=0x75573f,g=new THREE.Group(),cy=(r,R2,h,x,y,z,c,rx=0,rz=0)=>col(at(new THREE.CylinderGeometry(r,R2,h,10),x,y,z,rx,0,rz),c);let l=[];
  if(t==='bench')l=[cy(.2,.2,1.7,0,.45,0,w,0,Math.PI/2),cy(.1,.12,.45,-.55,.2,0,d),cy(.1,.12,.45,.55,.2,0,d),cy(.07,.07,1.7,0,.95,-.25,w,0,Math.PI/2),cy(.05,.05,.6,-.7,.7,-.22,d),cy(.05,.05,.6,.7,.7,-.22,d)];
  if(t==='lamp'){l=[cy(.05,.07,1.2,0,.6,0,d),cy(.02,.22,.18,0,1.52,0,d),cy(.13,.1,.05,0,1.2,0,d)];const b=new THREE.Mesh(new THREE.SphereGeometry(.15,10,8),new THREE.MeshStandardMaterial({color:0xffe0a0,emissive:0xffb040,emissiveIntensity:2.2}));b.position.y=1.35;g.add(b)}
  if(t==='pot'){l=[cy(.3,.2,.42,0,.21,0,0xc77750),cy(.33,.33,.08,0,.42,0,0xb5663f)];for(let i=0;i<9;i++){const a=i*2.4,r=.05+i*.025;l.push(col(at(new THREE.IcosahedronGeometry(.13,1),Math.cos(a)*r,.58+((i*7)%4)*.07,Math.sin(a)*r),[0xf58fa8,0x74b862,0xffe08a,0x74b862,0xb39af0][i%5]))}}
  if(t==='table')l=[cy(.6,.6,.09,0,.62,0,w),cy(.1,.2,.6,0,.3,0,d),cy(.1,.08,.14,.2,.73,.1,0xfff4e0),cy(.1,.08,.14,-.2,.73,-.05,0x9fd0a8)];
  if(t==='swing'){l=[cy(.07,.09,2.5,-1,1.2,.35,d,.28),cy(.07,.09,2.5,-1,1.2,-.35,d,-.28),cy(.07,.09,2.5,1,1.2,.35,d,.28),cy(.07,.09,2.5,1,1.2,-.35,d,-.28),cy(.06,.06,2.3,0,2.38,0,w,0,Math.PI/2)];const s=new THREE.Group();s.position.y=2.36;const m=new THREE.Mesh(merge([cy(.015,.015,1.8,-.4,-.9,0,0xe8d6b0),cy(.015,.015,1.8,.4,-.9,0,0xe8d6b0),col(at(new THREE.BoxGeometry(1,.07,.34),0,-1.8,0),0xc8553d)]),lambert({vertexColors:true}));m.castShadow=true;s.add(m);g.add(s);g.userData.swing=s}
  if(t==='mush')l=[cy(.16,.24,.6,0,.3,0,0xfff1d8),col(at(new THREE.SphereGeometry(.55,14,8,0,6.3,0,1.6),0,.5,0,0,0,0,[1,.75,1]),0xe0604c),...[[.2,.85,.2],[-.25,.8,.15],[0,.9,-.2],[.05,.72,.45]].map(p=>col(new THREE.SphereGeometry(.07,7,5).translate(...p),0xfff6ea))];
  if(t==='fence')l=[...[-.8,-.4,0,.4,.8].map(x=>cy(.06,.08,.8,x,.4,0,w)),cy(.045,.045,1.9,0,.55,0,d,0,Math.PI/2),cy(.045,.045,1.9,0,.3,0,d,0,Math.PI/2)];
  if(t==='pumpkin'){for(let i=0;i<8;i++){const a=i*.785;l.push(col(at(new THREE.SphereGeometry(.22,8,7),Math.cos(a)*.17,.25,Math.sin(a)*.17,0,0,0,[1,1.1,1]),i%2?0xf0913a:0xe5812f))}l.push(cy(.03,.06,.2,0,.55,0,0x5f8a45,0,.2))}
  if(t==='bird')l=[cy(.05,.07,1.5,0,.75,0,d),col(new THREE.BoxGeometry(.36,.36,.36).translate(0,1.65,0),0x9fd0c8),col(at(new THREE.ConeGeometry(.36,.26,4),0,1.96,0,0,.785),0xc8553d),col(new THREE.SphereGeometry(.075,10,8).scale(1,1,.3).translate(0,1.68,.18),0x3a2a20),cy(.018,.018,.12,0,1.56,.22,d,1.57)];
  if(t==='bed'){l=[];for(let i=0;i<14;i++){const a=i/14*6.283;l.push(col(at(new THREE.IcosahedronGeometry(.14,1),Math.cos(a)*.95,.06,Math.sin(a)*.6),0xa9b0b8))}l.push(col(new THREE.CylinderGeometry(.92,.92,.1,18).scale(1,1,.62).translate(0,.05,0),0x6d4a35));for(let i=0;i<22;i++){const a=i*2.4,r=Math.sqrt(i/22);l.push(cy(.012,.015,.3,Math.cos(a)*r*.75,.22,Math.sin(a)*r*.45,0x5fa04c),col(new THREE.SphereGeometry(.085,7,6).scale(1,1.15,1).translate(Math.cos(a)*r*.75,.4+(i%3)*.04,Math.sin(a)*r*.45),[0xf25f7a,0xffd35a,0xf7a3c4,0xb39af0][i%4]))}}
  if(t==='fire'){l=[];for(let i=0;i<9;i++){const a=i/9*6.283;l.push(col(at(new THREE.IcosahedronGeometry(.16,1),Math.cos(a)*.5,.07,Math.sin(a)*.5),0x949ca6))}for(let i=0;i<3;i++)l.push(cy(.07,.07,.7,0,.14,0,d,1.3,i*1.05));const f=new THREE.Mesh(new THREE.ConeGeometry(.24,.75,9).translate(0,.45,0),new THREE.MeshStandardMaterial({color:0xffc04a,emissive:0xff8a2a,emissiveIntensity:2.6,transparent:true,opacity:.9}));g.add(f);g.userData.fire=f}
  if(t==='arch'){l=[col(tubeR([[-1.1,-.1,0],[-1.05,1.3,0],[-.6,2.1,0],[0,2.35,0],[.6,2.1,0],[1.05,1.3,0],[1.1,-.1,0]],.06,.06,30,6),w)];for(let i=0;i<46;i++){const u=.08+i/46*.84,a=Math.PI*(1-u);l.push(col(new THREE.IcosahedronGeometry(.1+.03*(i%3),1).translate(Math.cos(a)*1.1,Math.sin(a)*2.3+(i%2)*.06,((i*7)%5-2)*.05),[0xf7a3c4,0xffffff,0x7cc36a,0xffd98a][i%4]))}}
  const m=new THREE.Mesh(merge(l),lambert({vertexColors:true}));m.castShadow=m.receiveShadow=true;g.add(m);return g}
export {tubeR,col,at};
