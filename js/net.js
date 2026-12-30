// Spojení dvou telefonů přes veřejné MQTT servery. Obsah je zašifrovaný klíčem z kódu světa (AES-GCM),
// server tedy vidí jen nečitelná data. Nepotřebuje účet, vlastní server ani TURN.
export const BROKERS=['wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt','wss://mqtt.eclipseprojects.io:443/mqtt','wss://test.mosquitto.org:8081/mqtt'];
const te=new TextEncoder,td=new TextDecoder;
const len=n=>{const o=[];do{let b=n%128;n=n>>7;if(n)b|=128;o.push(b)}while(n);return o};
const str=s=>{const b=te.encode(s);return[b.length>>8,b.length&255,...b]};
class Mqtt{
  constructor(url,topic,onMsg,onState){Object.assign(this,{url,topic,onMsg,onState,ok:false,wait:1500,dead:false});this.open()}
  open(){if(this.dead)return;let ws;try{ws=new WebSocket(this.url,'mqtt')}catch{return this.retry()}
    this.ws=ws;ws.binaryType='arraybuffer';this.buf=new Uint8Array(0);
    this.guard=setTimeout(()=>{if(!this.ok)ws.close()},9000);
    ws.onopen=()=>{const v=[...str('MQTT'),4,2,0,30,...str('nz'+Math.random().toString(36).slice(2,14))];ws.send(new Uint8Array([0x10,...len(v.length),...v]))};
    ws.onmessage=e=>{this.last=Date.now();this.feed(new Uint8Array(e.data))};
    ws.onclose=()=>{if(this.ws!==ws)return;clearTimeout(this.guard);clearInterval(this.ping);const w=this.ok;this.ok=false;if(w)this.onState();this.retry()};ws.onerror=()=>{}}
  retry(){if(this.dead)return;clearTimeout(this.rt);this.rt=setTimeout(()=>this.open(),this.wait);this.wait=Math.min(this.wait*1.7,20000)}
  feed(d){const b=new Uint8Array(this.buf.length+d.length);b.set(this.buf);b.set(d,this.buf.length);let p=0;
    while(p+2<=b.length){let m=1,l=0,q=p+1,c;do{if(q>=b.length){this.buf=b.slice(p);return}c=b[q++];l+=(c&127)*m;m*=128}while(c&128);
      if(q+l>b.length)break;this.packet(b[p],b.subarray(q,q+l));p=q+l}this.buf=b.slice(p)}
  packet(h,b){const t=h>>4;
    if(t===2){if(b[1]!==0){this.ws.close();return}const s=[0,1,...str(this.topic+'/+'),0];this.ws.send(new Uint8Array([0x82,...len(s.length),...s]));
      this.ping=setInterval(()=>{if(Date.now()-this.last>45000||(this.asked&&!this.echo&&Date.now()-this.asked>12000))return this.ws.close();if(this.ws.readyState===1)this.ws.send(new Uint8Array([0xc0,0]))},15000)}
    if(t===9){if(b[2]===128){this.ws.close();return}this.ok=true;this.echo=0;this.asked=0;this.wait=1500;clearTimeout(this.guard);this.onState()}
    if(t===3){const n=b[0]<<8|b[1];let o=2+n;if(h&6)o+=2;this.onMsg(b.slice(o),this)}}
  pub(sub,data,retain){if(!this.ok||this.ws.readyState!==1||(this.ws.bufferedAmount>60000&&!retain))return;const t=str(this.topic+'/'+sub),n=t.length+data.length,l=len(n),o=new Uint8Array(1+l.length+n);o[0]=retain?0x31:0x30;o.set(l,1);o.set(t,1+l.length);o.set(data,1+l.length+t.length);this.ws.send(o);this.asked=this.asked||Date.now()}
  kick(){if(!this.ok&&this.ws?.readyState!==0){clearTimeout(this.rt);this.wait=1500;this.open()}}
  close(){this.dead=true;clearTimeout(this.rt);clearInterval(this.ping);this.ws?.close()}
}
// Kód světa: 9 znaků, které se nedají splést (bez 0 a O, 1 a I, 5 a S, 2 a Z, 8 a B…), a desátý je kontrolní.
// Starší světy mají dvanáct znaků bez kontroly a fungují dál.
const AB='ACDEFHJKMNPRTUVWXY3479';
// váhy nesoudělné s 22, takže jeden špatný znak pozná vždycky
const check=s=>AB[[...s].reduce((h,c,i)=>h+(AB.indexOf(c)+1)*[1,3,5,7,9,13,15,17,19][i],0)%AB.length];
const fmt=c=>c.length===10?c.slice(0,5)+'-'+c.slice(5):c.replace(/(.{4})(?=.)/g,'$1-');
export const newCode=()=>{const s=Array.from(crypto.getRandomValues(new Uint32Array(9)),b=>AB[b%AB.length]).join('');return fmt(s+check(s))};
export const cleanCode=s=>{const c=(s||'').toUpperCase().replace(/[^A-Z0-9]/g,'');return c.length===12||(c.length===10&&[...c].every(x=>AB.includes(x))&&check(c.slice(0,9))===c[9])?fmt(c):''};
export const codeError=s=>{const c=(s||'').toUpperCase().replace(/[^A-Z0-9]/g,'');return!c?'Napiš kód, který ti protějšek poslal.':c.length===10?'V kódu je překlep. Porovnej ho znak po znaku.':`Kód má deset znaků, třeba KET74-HRAYY. Napsal jsi ${c.length}.`};
export class Net{
  constructor(code,cb,only){this.cb=cb;this.only=only;this.id=Math.random().toString(36).slice(2,10);this.seq=0;this.seen={};this.start(code)}
  async start(code){const raw=await crypto.subtle.importKey('raw',te.encode(code),'PBKDF2',false,['deriveBits']);
    const bits=new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:te.encode('nerozlucni-3d-v2'),iterations:120000},raw,512));
    this.key=await crypto.subtle.importKey('raw',bits.slice(0,32),'AES-GCM',false,['encrypt','decrypt']);
    const topic='nerozlucni/'+[...bits.slice(32,48)].map(b=>b.toString(16).padStart(2,'0')).join('');
    if(this.closed)return;const b=new URLSearchParams(location.search).get('broker');
    this.c=(b&&/^wss?:\/\/(localhost|127\.0\.0\.1)[:/]/.test(b)?[b]:this.only||BROKERS).map(u=>new Mqtt(u,topic,(d,m)=>this.recv(d,m),()=>this.cb.state(this.online)))}
  get online(){return!!this.c?.some(x=>x.ok)}
  async recv(d,m){let o;try{const p=await crypto.subtle.decrypt({name:'AES-GCM',iv:d.slice(0,12)},this.key,d.slice(12));o=JSON.parse(td.decode(p))}catch{return}
    if(o.id===this.id){if(!m.echo){m.echo=Date.now();this.cb.state(this.online)}return}if(o.k!=='s'){if(o.n<=(this.seen[o.id]||0))return;this.seen[o.id]=o.n}this.cb.msg(o)}
  async send(k,data,sub,retain=false){if(!this.key||!this.online)return;const iv=crypto.getRandomValues(new Uint8Array(12)),e=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},this.key,te.encode(JSON.stringify({k,id:this.id,n:++this.seq,...data})))),o=new Uint8Array(12+e.length);o.set(iv);o.set(e,12);for(const c of this.c)c.pub(sub,o,retain)}
  // server je v pořádku, až když se od něj vrátí naše vlastní zpráva
  get info(){const c=this.c||[];return{ok:c.filter(x=>x.ok&&x.echo).length,all:c.length}}
  kick(){this.c?.forEach(c=>c.kick())}
  close(){this.closed=true;this.c?.forEach(c=>c.close())}
}
