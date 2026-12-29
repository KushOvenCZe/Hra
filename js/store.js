// Společný postup. Slučuje se jako množina, takže nezáleží na pořadí zpráv ani na tom, kdo byl offline.
export class Store{
  constructor(slot){this.slot='nerozlucni3d.'+slot;this.items=new Set;this.mem=0;this.reg={};this.msgs=[];this.onChange=()=>{};
    try{this.merge(JSON.parse(localStorage.getItem(this.slot))||{},true)}catch{}}
  has(i){return this.items.has(i)}
  add(i){if(this.items.has(i))return false;this.items.add(i);this.touch();return true}
  count(p){let n=0;for(const i of this.items)if(i.startsWith(p))n++;return n}
  get(k,d){return this.reg[k]?this.reg[k].v:d}
  set(k,v,quiet){this.reg[k]={v,t:Math.max(Date.now(),(this.reg[k]?.t||0)+1)};this.touch(quiet)}
  setMem(n){if(n<=this.mem)return;this.mem=n;this.trim();this.touch()}
  trim(){for(const i of this.items){const m=/^m(\d+)\./.exec(i);if(m&&+m[1]<this.mem)this.items.delete(i)}}
  say(r,x){const m={i:Date.now().toString(36)+Math.random().toString(36).slice(2,6),r,t:Date.now(),x:String(x).slice(0,300)};this.msgs.push(m);this.msgs=this.msgs.slice(-60);this.touch();return m}
  json(){return{i:[...this.items],m:this.mem,g:this.reg,c:this.msgs.slice(-40)}}
  // vrací nově přijaté věci, aby je hra mohla oslavit
  merge(o,quiet){const neu={items:[],msgs:[],regs:[],mem:false};if(!o||typeof o!=='object')return neu;
    if(Number.isInteger(o.m)&&o.m>this.mem&&o.m<1e6){this.mem=o.m;neu.mem=true}
    if(Array.isArray(o.i))for(const i of o.i.slice(0,2000))if(typeof i==='string'&&i.length<40&&!this.items.has(i)){this.items.add(i);neu.items.push(i)}
    this.trim();
    if(o.g&&typeof o.g==='object')for(const k of Object.keys(o.g).slice(0,200)){const r=o.g[k];if(r&&typeof r.t==='number'&&r.t<Date.now()+864e5&&(!Object.hasOwn(this.reg,k)||r.t>this.reg[k].t)){this.reg[k]={v:r.v,t:r.t};neu.regs.push(k)}}
    if(Array.isArray(o.c)){const s=new Set(this.msgs.map(m=>m.i));for(const m of o.c)if(m&&typeof m.x==='string'&&typeof m.i==='string'&&(m.r==='z'||m.r==='v')&&!s.has(m.i)){const n={i:m.i,r:m.r,t:+m.t||0,x:m.x.slice(0,300)};this.msgs.push(n);neu.msgs.push(n)}
      this.msgs.sort((a,b)=>a.t-b.t);this.msgs=this.msgs.slice(-60)}
    if(!quiet&&(neu.mem||neu.items.length||neu.msgs.length||neu.regs.length))this.save();return neu}
  // krátký otisk stavu: když ho má protějšek jiný, stav se pošle znovu
  digest(){let t=0;for(const k in this.reg)t=(t+this.reg[k].t)%1e9;return this.items.size+'.'+this.mem+'.'+t+'.'+(this.msgs.length?this.msgs[this.msgs.length-1].i:'')}
  touch(quiet){this.save();if(!quiet)this.onChange()}
  save(){clearTimeout(this.t);this.t=setTimeout(()=>this.flush(),250)}
  flush(){try{localStorage.setItem(this.slot,JSON.stringify(this.json()))}catch{}}
}
