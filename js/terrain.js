// Tvar krajiny. Výšky se počítají stejně na obou telefonech, takže se nemusí posílat po síti.
import {smooth,lerp,fbm,noise,segDist,rng} from './util.js';
export const WATER=-.75, R=70;
export const Z={
  heart:{x:0,z:0,r:9,h:.8}, zajic:{x:-40,z:22,r:7,h:.9}, veve:{x:40,z:22,r:7,h:.9},
  lake:{x:0,z:28,r:6,h:.25}, wedding:{x:-42,z:-22,r:11,h:1}, bridge:{x:25.5,z:-25.5,r:10,h:.8},
  home:{x:-9,z:-47,r:12,h:1.1}, hill:{x:45,z:-45,r:7,h:6.4}
};
export const PATHS=[
  [[0,0],[-22,14]],[[-22,14],[-40,22]],[[0,0],[22,13]],[[22,13],[40,22]],[[0,0],[2,16]],[[2,16],[0,30]],
  [[0,0],[-20,-14]],[[-20,-14],[-42,-22]],[[0,0],[-5,-22]],[[-5,-22],[-9,-47]],[[0,0],[14,-10]],[[14,-10],[25.5,-25.5]],[[25.5,-25.5],[45,-45]],[[-42,-22],[-26,-40]],[[-26,-40],[-9,-47]]
];
const S2=Math.SQRT1_2;
export const riverD=(x,z)=>(x-z)*S2-36+2.2*Math.sin((x+z)*.07);
export const lakeD=(x,z)=>Math.hypot(x,(z-49)*1.05)+1.6*Math.sin(Math.atan2(z-49,x)*3);
export const pathD=(x,z)=>{let d=1e9;for(const p of PATHS)d=Math.min(d,segDist(x,z,p[0],p[1]));return d+(noise(x*.35,z*.35)-.5)*1.4};
export function height(x,z){
  let h=.35+fbm(x*.045+20,z*.045+20)*2.6;
  h+=8*smooth(24,5,Math.hypot(x-45,z+45))*.8;
  for(const k in Z){const q=Z[k],d=Math.hypot(x-q.x,z-q.z);if(d<q.r*1.7)h=lerp(q.h,h,smooth(q.r*.75,q.r*1.7,d))}
  const rd=Math.hypot(x,z);
  h=lerp(-2.7,h,smooth(1.6,5.2,Math.abs(riverD(x,z))));
  h=lerp(-3.4,h,smooth(11,20.5,lakeD(x,z)));
  return h+smooth(R-3,R+26,rd)*(15+9*noise(x*.05,z*.05));
}
export const onBridge=(x,z)=>{const u=(x-z)*S2-36,w=(x+z)*S2;return Math.abs(w)<1.5&&Math.abs(u)<6.4};
export const onPier=(x,z)=>Math.abs(x)<1.5&&z>27&&z<40;
export const bridgeY=(x,z)=>{const u=(x-z)*S2-36;return .82+.75*Math.cos(Math.min(1,Math.abs(u)/6.4)*Math.PI/2)};
// Vnitřek domečku stojí stranou krajiny, chodí se do něj dveřmi
export const ROOM={x:0,z:170,hx:4,hz:3.2,door:[0,172.2],bed:[-2.65,168.6],out:[-9,-46.9]};
export const inside=z=>z>150;
export const world={bridgeOpen:false,cols:[],rev:0};
export function ground(x,z){if(inside(z))return 0;if(onBridge(x,z)&&world.bridgeOpen)return Math.max(height(x,z),bridgeY(x,z));if(onPier(x,z))return Math.max(height(x,z),.42);return height(x,z)}
export function blocked(x,z){
  if(inside(z))return Math.abs(x-ROOM.x)>ROOM.hx-.35||Math.abs(z-ROOM.z)>ROOM.hz-.35;
  if(Math.hypot(x,z)>R)return true;
  if(onBridge(x,z)&&world.bridgeOpen)return false;
  if(onPier(x,z))return false;
  return height(x,z)<WATER+.4;
}
export const addCol=(x,z,r)=>{const c={x,z,r};world.cols.push(c);return c};
export function resolve(p,r=.4){for(const c of world.cols){if(c.r<=0)continue;const dx=p.x-c.x,dz=p.z-c.z,m=c.r+r,d2=dx*dx+dz*dz;if(d2<m*m&&d2>1e-6){const d=Math.sqrt(d2);p.x=c.x+dx/d*m;p.z=c.z+dz/d*m}}}
export const isFree=(x,z,m=1)=>!blocked(x,z)&&height(x,z)>-.2&&Math.hypot(x,z)<R-3&&!world.cols.some(c=>!c.soft&&Math.hypot(c.x-x,c.z-z)<c.r+m);
// Opakovatelně náhodné body – oba hráči vidí předměty na stejných místech
export function scatter(seed,cx,cz,r0,r1,n,gap=4,both){const q=rng(seed),out=[],sd=Math.sign(riverD(cx,cz));let t=0;
  while(out.length<n&&t++<900){const a=q()*6.283,d=r0+(r1-r0)*Math.sqrt(q()),x=cx+Math.cos(a)*d,z=cz+Math.sin(a)*d,g=t>500?1.5:gap;
    if(isFree(x,z,1.25)&&Math.hypot(x,z)<63&&(both||riverD(x,z)*sd>5.5)&&!out.some(o=>Math.hypot(o[0]-x,o[1]-z)<g))out.push([x,z])}
  return out}
