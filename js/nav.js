// Hledání cesty (A*) pro chůzi ťuknutím, psa Toma a druhou postavu
import {blocked,world,inside,height} from './terrain.js';
const S=1.1,N=132,O=-N*S/2;let grid=null,ver=null;
const wx=i=>O+(i+.5)*S;
function build(){const g=new Uint8Array(N*N);for(let j=0;j<N;j++)for(let i=0;i<N;i++){const x=wx(i),z=wx(j);if(blocked(x,z))g[j*N+i]=1}
  for(const c of world.cols){if(c.r<=0||inside(c.z))continue;const r=c.r+.7,a=Math.floor((c.x-r-O)/S),b=Math.floor((c.x+r-O)/S),d=Math.floor((c.z-r-O)/S),e=Math.floor((c.z+r-O)/S);for(let j=d;j<=e;j++)for(let i=a;i<=b;i++)if(i>=0&&j>=0&&i<N&&j<N&&Math.hypot(wx(i)-c.x,wx(j)-c.z)<r)g[j*N+i]=1}
  grid=g;ver=world.bridgeOpen+':'+world.cols.length+':'+world.rev}
const cell=(x,z)=>{const i=Math.floor((x-O)/S),j=Math.floor((z-O)/S);return i<0||j<0||i>=N||j>=N?-1:j*N+i};
function free(c){if(c<0)return-1;if(!grid[c])return c;const ci=c%N,cj=c/N|0;for(let r=1;r<7;r++)for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){if(Math.max(Math.abs(i),Math.abs(j))!==r)continue;const a=ci+i,b=cj+j;if(a>=0&&b>=0&&a<N&&b<N&&!grid[b*N+a])return b*N+a}return-1}
// přímý průchod: hrubá mřížka kvůli stromům a jemná kontrola vody na šířku postavy, ať se cesta nezkrátí přes břeh
const los=(x0,z0,x1,z1)=>{const d=Math.hypot(x1-x0,z1-z0)||1,n=Math.ceil(d/.22),px=-(z1-z0)/d*.3,pz=(x1-x0)/d*.3;for(let k=0;k<=n;k++){const x=x0+(x1-x0)*k/n,z=z0+(z1-z0)*k/n,c=cell(x,z);if(c<0||grid[c]||blocked(x,z)||(k>2&&k<n-2&&(blocked(x+px,z+pz)||blocked(x-px,z-pz))))return false}return true};
export function path(x0,z0,x1,z1){
  if(inside(z0)||inside(z1))return inside(z0)===inside(z1)?[[x1,z1]]:null;
  if(!grid||ver!==world.bridgeOpen+':'+world.cols.length+':'+world.rev)build();
  const s=free(cell(x0,z0)),t=free(cell(x1,z1));if(s<0||t<0)return null;if(los(x0,z0,x1,z1))return[[x1,z1]];
  const G=new Float32Array(N*N).fill(1e9),P=new Int32Array(N*N).fill(-1),D=new Uint8Array(N*N),H=[];const ti=t%N,tj=t/N|0,h=c=>Math.hypot(c%N-ti,(c/N|0)-tj);
  const push=(c,f)=>{H.push([f,c]);let i=H.length-1;while(i){const p=i-1>>1;if(H[p][0]<=H[i][0])break;[H[p],H[i]]=[H[i],H[p]];i=p}},pop=()=>{const r=H[0],l=H.pop();if(H.length){H[0]=l;let i=0;for(;;){let m=i,a=2*i+1;if(a<H.length&&H[a][0]<H[m][0])m=a;if(a+1<H.length&&H[a+1][0]<H[m][0])m=a+1;if(m===i)break;[H[m],H[i]]=[H[i],H[m]];i=m}}return r};
  G[s]=0;push(s,h(s));let ok=false;while(H.length){const c=pop()[1];if(D[c])continue;D[c]=1;if(c===t){ok=true;break}const ci=c%N,cj=c/N|0;
    for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){if(!i&&!j)continue;const a=ci+i,b=cj+j;if(a<0||b<0||a>=N||b>=N)continue;const n=b*N+a;if(grid[n]||D[n]||(i&&j&&(grid[cj*N+a]||grid[b*N+ci])))continue;const g=G[c]+Math.hypot(i,j);if(g<G[n]){G[n]=g;P[n]=c;push(n,g+h(n))}}}
  if(!ok)return null;const l=[];for(let c=t;c!==s&&c>=0;c=P[c])l.push([wx(c%N),wx(c/N|0)]);l.reverse();if(!l.length)return[[x1,z1]];
  // vyhlazení: vynechat body, které jdou obejít přímo
  const o=[];let cx=x0,cz=z0,i=0;while(i<l.length){let k=Math.min(l.length-1,i+14);while(k>i&&!los(cx,cz,...l[k]))k--;o.push(l[k]);[cx,cz]=l[k];i=k+1}
  if(!grid[cell(x1,z1)])o[o.length-1]=[x1,z1];return o}
export const navReset=()=>{grid=null};
