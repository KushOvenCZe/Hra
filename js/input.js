export const input={x:0,y:0,jump:false,act:false,yaw:0,pitch:.2,sens:1,onTap:null,dist:6.4,dragging:0,lastDrag:-9,enabled:false};
const keys=new Set;
export function initInput(stage,stick,knob){
  const typing=()=>/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName||'');
  addEventListener('keydown',e=>{if(typing()||!input.enabled)return;const k=e.code;if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(k)&&!(k==='Space'&&document.activeElement?.tagName==='BUTTON'))e.preventDefault();if(!e.repeat){if(k==='Space')input.jump=true;if(k==='KeyE'||k==='Enter'&&document.activeElement===document.body)input.act=true}keys.add(k)});
  addEventListener('keyup',e=>keys.delete(e.code));
  let tp=null,sp=null,sx=0,sy=0,lp=null,lx=0,ly=0,pinch=new Map;
  const reset=()=>{sp=lp=null;pinch.clear();input.tx=input.ty=0;stick.classList.remove('on');stick.style.left=stick.style.top='';knob.style.transform='';input.dragging=0};
  input.reset=()=>{keys.clear();reset()};input.tx=input.ty=0;
  addEventListener('blur',input.reset);document.addEventListener('visibilitychange',input.reset);
  stage.addEventListener('pointerdown',e=>{if(!input.enabled)return;if(document.activeElement!==document.body)document.activeElement?.blur?.();
    const touch=e.pointerType!=='mouse';tp=pinch.size||sp!==null?null:{id:e.pointerId,x:e.clientX,y:e.clientY,t:e.timeStamp};
    if(touch&&sp===null&&e.clientX<innerWidth*.5&&e.clientY>innerHeight*.28){sp=e.pointerId;sx=e.clientX;sy=e.clientY;}
    else{pinch.set(e.pointerId,[e.clientX,e.clientY]);if(lp===null){lp=e.pointerId;lx=e.clientX;ly=e.clientY;input.dragging=1}}
    try{stage.setPointerCapture(e.pointerId)}catch{}});
  stage.addEventListener('pointermove',e=>{
    if(e.pointerId===sp){let dx=e.clientX-sx,dy=e.clientY-sy;const d=Math.hypot(dx,dy),m=50;if(d>9&&!stick.classList.contains('on'))stick.classList.add('on');if(d>m){dx*=m/d;dy*=m/d;if(d>m*1.35){sx=e.clientX-dx*1.35;sy=e.clientY-dy*1.35}}stick.style.left=sx+'px';stick.style.top=sy+'px';knob.style.transform=`translate(${dx}px,${dy}px)`;const r=Math.min(1,d/m),k=d<9?0:(r<.35?.45:r<.75?.75:1)/Math.max(1,Math.hypot(dx,dy));input.tx=dx*k;input.ty=-dy*k;return}
    if(pinch.has(e.pointerId)){if(pinch.size===2){const a=[...pinch.values()],d0=Math.hypot(a[0][0]-a[1][0],a[0][1]-a[1][1]);pinch.set(e.pointerId,[e.clientX,e.clientY]);const b=[...pinch.values()],d1=Math.hypot(b[0][0]-b[1][0],b[0][1]-b[1][1]);input.dist=Math.min(11,Math.max(3.4,input.dist-(d1-d0)*.02));lx=e.clientX;ly=e.clientY;return}pinch.set(e.pointerId,[e.clientX,e.clientY])}
    if(e.pointerId===lp){const s=(e.pointerType==='mouse'?.0052:.0078)*input.sens;input.yaw-=(e.clientX-lx)*s;input.pitch=Math.min(1.15,Math.max(-.12,input.pitch+(e.clientY-ly)*s*.7));lx=e.clientX;ly=e.clientY;input.lastDrag=performance.now()/1000}});
  const up=e=>{if(tp&&tp.id===e.pointerId&&e.type==='pointerup'){if(e.timeStamp-tp.t<300&&Math.hypot(e.clientX-tp.x,e.clientY-tp.y)<12)input.onTap?.(e.clientX,e.clientY);tp=null}pinch.delete(e.pointerId);if(e.pointerId===sp){sp=null;input.tx=input.ty=0;stick.classList.remove('on');stick.style.left=stick.style.top='';knob.style.transform=''}if(e.pointerId===lp){lp=null;input.dragging=0}};
  for(const n of['pointerup','pointercancel','lostpointercapture'])stage.addEventListener(n,up);
  stage.addEventListener('wheel',e=>{e.preventDefault();input.dist=Math.min(11,Math.max(3.4,input.dist+e.deltaY*.005))},{passive:false});
  stage.addEventListener('contextmenu',e=>e.preventDefault())}
export function readMove(){let x=input.tx,y=input.ty;const h=(...k)=>k.some(c=>keys.has(c));
  if(h('KeyA','ArrowLeft'))x-=1;if(h('KeyD','ArrowRight'))x+=1;if(h('KeyW','ArrowUp'))y+=1;if(h('KeyS','ArrowDown'))y-=1;
  const l=Math.hypot(x,y);if(l>1){x/=l;y/=l}if(keys.has('ShiftLeft')){x*=.5;y*=.5}return[x,y]}
