// Compasso — análise musical: andamento, tempo 1, tom, acordes e seções. Roda num trabalhador à parte ou no Node.
export const NOMES=['C','C#','D','Eb','E','F','F#','G','Ab','A','Bb','B'];
// escrita dos acidentes conforme o tom: sol sustenido em mi maior, lá bemol em mi bemol
const SUS=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'],BEM=['C','Db','D','Eb','E','F','Gb','G','Ab','A','Bb','B'];
export const escala=t=>{if(!t)return NOMES;const m=((t.r+(t.m?3:0))%12+12)%12;return[2,4,6,7,9,11].includes(m)?SUS:[1,3,5,8,10].includes(m)?BEM:NOMES};
const SR=22050;
// ---------- FFT real simples ----------
function criarFFT(N){const n=N/2,h=n/2,c=new Float32Array(h),s=new Float32Array(h),rev=new Uint16Array(n);const b=Math.round(Math.log2(n));for(let i=0;i<h;i++){c[i]=Math.cos(2*Math.PI*i/n);s[i]=-Math.sin(2*Math.PI*i/n)}for(let i=0;i<n;i++){let r=0;for(let k=0;k<b;k++)if(i>>k&1)r|=1<<(b-1-k);rev[i]=r}
  const re=new Float32Array(n),im=new Float32Array(n),C=new Float32Array(n+1),S=new Float32Array(n+1);for(let i=0;i<=n;i++){C[i]=Math.cos(Math.PI*i/n);S[i]=-Math.sin(Math.PI*i/n)}
  return(x,o,win,mag)=>{for(let i=0;i<n;i++){const j=rev[i],a=o+2*i;re[j]=a>=0&&a<x.length?x[a]*win[2*i]:0;im[j]=a+1>=0&&a+1<x.length?x[a+1]*win[2*i+1]:0}
    for(let m=2;m<=n;m<<=1){const q=m>>1,st=n/m;for(let k=0;k<n;k+=m)for(let j=0,t=0;j<q;j++,t+=st){const a=k+j,d=a+q,wr=c[t],wi=s[t],xr=re[d]*wr-im[d]*wi,xi=re[d]*wi+im[d]*wr;re[d]=re[a]-xr;im[d]=im[a]-xi;re[a]+=xr;im[a]+=xi}}
    for(let k=0;k<=n;k++){const a=k&(n-1),b2=(n-k)&(n-1),er=.5*(re[a]+re[b2]),ei=.5*(im[a]-im[b2]),or=.5*(im[a]+im[b2]),oi=.5*(re[b2]-re[a]),xr=er+or*C[k]-oi*S[k],xi=ei+or*S[k]+oi*C[k];mag[k]=Math.sqrt(xr*xr+xi*xi)}}}
const hann=n=>Float32Array.from({length:n},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/n));
// 44,1 kHz estéreo -> 22,05 kHz mono
export function reduzir(E,D){const n=E.length>>1,y=new Float32Array(n);const c=[.0,.03125,.0,-.28125*0,.0];for(let i=0;i<n;i++){const j=i*2,g=k=>(E[k]||0)+(D[k]||0);y[i]=.25*g(j)+.125*(g(j-1)+g(j+1))}return y}
// ---------- ataques ----------
export function ataques(x,hop=128,n=1024){if(hop==256){const r=ataques(x,-256,n),d=k=>{const a=r[k],o=new Float32Array(a.length*2);for(let i=0;i<a.length;i++){o[2*i]=a[i];o[2*i+1]=.5*(a[i]+(a[i+1]||0))}return o};return{env:d('env'),low:d('low'),hi:d('hi'),fr:r.fr*2,T:r.T*2}}hop=Math.abs(hop);const F=criarFFT(n),w=hann(n),h=n/2,m=new Float32Array(h+1),T=Math.floor(x.length/hop),B=[[1,7],[7,40],[40,140],[140,h]],env=new Float32Array(T),low=new Float32Array(T),hi=new Float32Array(T);let ant=null;
  const cel=[];for(let b=1;b<h;){const p=Math.max(1,Math.round(b*.06));cel.push([b,Math.min(h,b+p)]);b+=p}
  for(let t=0;t<T;t++){F(x,t*hop-n/2,w,m);const v=new Float32Array(cel.length);cel.forEach(([a,b],k)=>{let s=0;for(let i=a;i<b;i++)s+=m[i];v[k]=Math.log1p(40*s/(b-a))});
    if(ant){let e=0,l=0,q=0;for(let k=0;k<v.length;k++){const d=v[k]-ant[0][k];if(d>0){e+=d;const f=cel[k][0]*SR/n;if(f<140)l+=d;if(f>1500)q+=d}}env[t]=e;low[t]=l;hi[t]=q}
    if(!ant)ant=[v,v,v];else{ant.push(v);ant.shift()}}
  // tira a média local e deixa só o que sobe
  const lim=(a)=>{const W=Math.round(.35*SR/hop),o=new Float32Array(T);let s=0;for(let i=0;i<T;i++){s+=a[i];if(i>=2*W)s-=a[i-2*W];const c=i-W;if(c>=0)o[c]=Math.max(0,a[c]-s/Math.min(i+1,2*W))}let mx=0,q=0;for(const v of o)q+=v*v;q=Math.sqrt(q/T)||1;for(let i=0;i<T;i++)o[i]/=q;return o};
  return{env:lim(env),low:lim(low),hi:lim(hi),fr:SR/hop,T}}
// ---------- andamento e batidas ----------
function andamento(env,fr){const L=Math.ceil(fr*2.2),ac=new Float64Array(L*4+2),T=env.length;for(let l=1;l<ac.length;l++){let s=0;for(let i=l;i<T;i+=2)s+=env[i]*env[i-l];ac[l]=s/Math.max(1,(T-l)/2)}
  const pega=x=>{const i=x|0,f=x-i;return i+1<ac.length?ac[i]*(1-f)+ac[i+1]*f:0};const c=[];
  for(let bpm=45;bpm<=200;bpm*=1.004){const p=60/bpm*fr;let s=0;for(let k=1;k<=4;k++)s+=pega(p*k)/k;const pr=Math.exp(-.5*(Math.log2(bpm/92)/.75)**2);c.push([s*pr,bpm])}
  c.sort((a,b)=>b[0]-a[0]);const o=[];for(const[v,b]of c){if(o.length>=5||v<c[0][0]*.35)break;if(o.every(x=>Math.abs(Math.log2(x/b))>.06))o.push(b)}return o}
function batidas(env,fr,bpm){const P=60/bpm*fr,T=env.length,D=new Float64Array(T),B=new Int32Array(T).fill(-1),a=90,mn=Math.round(P*.55),mx=Math.round(P*1.9);const pen=new Float64Array(mx+1);for(let d=mn;d<=mx;d++)pen[d]=a*Math.log(d/P)**2*.12;
  for(let t=0;t<T;t++){let m=0,q=-1;for(let d=mn;d<=mx&&d<=t;d++){const v=D[t-d]-pen[d];if(v>m){m=v;q=t-d}}D[t]=env[t]+m;B[t]=q}
  let t=T-1,b=-1;for(let i=Math.max(0,T-Math.round(P*1.5));i<T;i++)if(b<0||D[i]>D[b])b=i;const o=[];while(b>=0){o.push(b/fr);b=B[b]}return o.reverse()}
// tenta casar uma grade de andamento fixo; devolve também o desvio
function grade(bt,env,fr){if(bt.length<8)return null;const w=bt.map(t=>.2+Math.min(3,env[Math.round(t*fr)]||0));let per=bt.slice(1).map((t,i)=>t-bt[i]).sort((a,b)=>a-b)[bt.length>>1],a0=bt[0],fora=0;
  for(let it=0;it<8;it++){const idx=[0];for(let i=1;i<bt.length;i++)idx.push(idx[i-1]+Math.max(1,Math.round((bt[i]-bt[i-1])/per)));
    // reancora pelos vizinhos com regressão robusta
    let use=bt.map((_,i)=>i);for(let r=0;r<4;r++){let S=0,X=0,Y=0,XX=0,XY=0;for(const i of use){S+=w[i];X+=w[i]*idx[i];Y+=w[i]*bt[i];XX+=w[i]*idx[i]*idx[i];XY+=w[i]*idx[i]*bt[i]}const d=S*XX-X*X;if(!d)break;per=(S*XY-X*Y)/d;a0=(Y-per*X)/S;const res=bt.map((t,i)=>Math.abs(t-a0-per*idx[i]));const med=[...res].sort((x,y)=>x-y)[res.length>>1];use=use.filter(i=>res[i]<Math.max(.03,med*3));fora=1-res.filter(x=>x<.045).length/res.length}}
  // ajuste fino: maximiza a energia dos ataques sobre a grade
  const nota=(p,a)=>{let s=0;for(let t=a-Math.floor(a/p)*p;t<env.length/fr;t+=p){const x=t*fr,i=x|0,f=x-i;s+=(env[i]||0)*(1-f)+(env[i+1]||0)*f}return s*p};
  let best=[nota(per,a0),per,a0];const meio=env.length/fr/2,k0=Math.round((meio-a0)/per);
  for(const[dp,da]of[[.0016,.012],[.0004,.005],[.0001,.0025]]){const[,p1,a1]=best;const c=a1+k0*p1;for(let i=-6;i<=6;i++)for(let j=-6;j<=6;j++){const p=p1*(1+i*dp/3),a=c+j*da/2-k0*p,s=nota(p,a);if(s>best[0])best=[s,p,a]}}
  {const[,p,a]=best;fora=bt.filter(t=>{const x=(t-a)/p;return Math.abs(x-Math.round(x))*p>.05}).length/bt.length}
  return{per:best[1],a:best[2],fora,nota:best[0]/(env.length/fr)}}
// ---------- cromas por batida ----------
export function cromas(x,bt,fmin,fmax){const n=8192,hop=2048,F=criarFFT(n),w=hann(n),m=new Float32Array(n/2+1),T=Math.ceil(x.length/hop),C=[];const mapa=[];for(let i=1;i<=n/2;i++){const f=i*SR/n;if(f<fmin||f>fmax)continue;const p=69+12*Math.log2(f/440),r=Math.round(p);mapa.push([i,((r%12)+12)%12,Math.exp(-.5*((p-r)/.22)**2)/Math.sqrt(f/fmin)])}
  for(let t=0;t<T;t++){F(x,t*hop-n/2,w,m);const c=new Float32Array(12);for(const[i,k,g]of mapa)if(m[i]>m[i-1]&&m[i]>=m[i+1]||m[i]>.6*Math.max(m[i-1],m[i+1]))c[k]+=Math.sqrt(m[i])*g;C.push(c)}
  return bt.map((t,i)=>{const f=bt[i+1]??t+.6,a=Math.round((t+.06)*SR/hop),b=Math.max(a+1,Math.round((f-.02)*SR/hop)),o=new Float32Array(12);for(let j=a;j<b;j++)if(C[j])for(let k=0;k<12;k++)o[k]+=C[j][k];const s=Math.hypot(...o)||1;return{c:o.map(v=>v/s),e:s/(b-a)}})}
// ---------- acordes ----------
const MOLDES=[];for(let r=0;r<12;r++)for(const m of[0,1]){const v=new Float32Array(12);v[r]=1;v[(r+(m?3:4))%12]=.85;v[(r+7)%12]=.9;v[(r+(m?10:11))%12]=.12;const s=Math.hypot(...v);MOLDES.push({r,m,v:v.map(x=>x/s)})}
const pts=(a,b)=>{let s=0;for(let k=0;k<12;k++)s+=a[k]*b[k];return s};
function acordes(H,B,posBar,comp,tom){const T=H.length,N=MOLDES.length,E=H.map((h,t)=>MOLDES.map(o=>pts(h.c,o.v)+(B?.38*B[t].c[o.r]:0)+(tom?(diat(o,tom)?.05:0):0)));let D=E[0].slice();const Q=[];
  for(let t=1;t<T;t++){const p=posBar(t),mud=p==0?.16:p*2==comp?.24:.42;let bi=0;for(let k=1;k<N;k++)if(D[k]>D[bi])bi=k;const n=new Array(N),q=new Array(N);for(let k=0;k<N;k++){const tro=D[bi]-mud;if(D[k]>=tro){n[k]=D[k]+E[t][k];q[k]=k}else{n[k]=tro+E[t][k];q[k]=bi}}D=n;Q.push(q)}
  let k=D.indexOf(Math.max(...D));const o=[k];for(let t=T-2;t>=0;t--){k=Q[t][k];o.push(k)}return o.reverse().map(i=>MOLDES[i])}
const ESC=[[0,2,4,5,7,9,11],[0,2,3,5,7,8,10]];
function diat(o,tom){const d=((o.r-tom.r)%12+12)%12;return tom.m?({0:1,2:0,3:0,5:1,7:1,8:0,10:0}[d]===o.m||(d==7&&!o.m)):({0:0,2:1,4:1,5:0,7:0,9:1}[d]===o.m)}
const KS=[[6.35,2.23,3.48,2.33,4.38,4.09,2.52,5.19,2.39,3.66,2.29,2.88],[6.33,2.68,3.52,5.38,2.6,3.53,2.54,4.75,3.98,2.69,3.34,3.17]];
function acharTom(H,B,ac){const c=new Float32Array(12);H.forEach((h,i)=>{for(let k=0;k<12;k++)c[k]+=h.c[k]+(B?.5*B[i].c[k]:0)});const md=c.reduce((a,b)=>a+b)/12;let best=null;const cont={};ac.forEach(a=>{const k=a.r*2+a.m;cont[k]=(cont[k]||0)+1});const T=ac.length;
  for(let r=0;r<12;r++)for(const m of[0,1]){const q=KS[m],mq=q.reduce((a,b)=>a+b)/12;let s=0,x=0,y=0;for(let k=0;k<12;k++){const a=c[(k+r)%12]-md,b=q[k]-mq;s+=a*b;x+=a*a;y+=b*b}let n=s/Math.sqrt(x*y);let d=0;for(const k in cont){const o={r:k>>1,m:k&1};if(diat(o,{r,m}))d+=cont[k]/T}n=.45*n+d+.25*((cont[r*2+m]||0)/T);const ult=ac[ac.length-3];if(ult&&ult.r==r&&ult.m==m)n+=.08;if(!best||n>best.n)best={r,m,n}}return best}
// ---------- seções ----------
export function energia(x,bt){return bt.map((t,i)=>{const f=bt[i+1]??t+.6;let s=0,n=0;for(let j=t*SR|0;j<f*SR;j+=3){const v=x[j]||0;s+=v*v;n++}return Math.sqrt(s/(n||1))})}
export function dividir(V,lam=1){const n=V.length,d=V[0].length,S=[new Float64Array(d)],Q=[0];V.forEach((v,i)=>{const s=S[i].slice();let q=0;v.forEach((x,k)=>{s[k]+=x;q+=x*x});S.push(s);Q.push(Q[i]+q)});
  const cu=(a,b)=>{let q=Q[b]-Q[a],m=b-a,s=0;for(let k=0;k<d;k++){const x=S[b][k]-S[a][k];s+=x*x}return q-s/m};const C=new Float64Array(n+1).fill(1e18),P=new Int32Array(n+1);C[0]=0;
  for(let j=1;j<=n;j++)for(let l=1;l<=Math.min(16,j);l++){const pen=lam*(1+(l%4==0?(l==12?.25:0):l%2==0?.55:1.1)+(l<4?.9:0)+(l>8?.25:0));const c=C[j-l]+cu(j-l,j)+pen;if(c<C[j]){C[j]=c;P[j]=j-l}}
  const o=[];let j=n;while(j>0){o.push(P[j]);j=P[j]}return o.reverse()}
function rotular(segs){ // segs: {n, voz, en, ac:[...], c:croma}
  const sim=(a,b)=>{const m=Math.min(a.ac.length,b.ac.length);let ig=0;for(let i=0;i<m;i++)if(a.ac[i]==b.ac[i])ig++;const e=Math.abs(a.en-b.en),v=Math.abs(a.voz-b.voz);return .55*(ig/m)+.45*pts(a.c,b.c)-.55*e-.35*v};
  const G=[];segs.forEach((s,i)=>{let b=-1,bs=.62;G.forEach((g,k)=>{const x=sim(segs[g[0]],s);if(x>bs){bs=x;b=k}});if(b<0){G.push([i]);s.g=G.length-1}else{G[b].push(i);s.g=b}});
  const comVoz=segs.filter(s=>s.voz>.45),nm=new Array(segs.length);if(!comVoz.length)return segs.map((s,i)=>i==0?'introducao':i==segs.length-1?'final':'instrumental');
  const pv=segs.indexOf(comVoz[0]),uv=segs.indexOf(comVoz[comVoz.length-1]);let ref=-1,mx=-1;G.forEach((g,k)=>{const s=g.map(i=>segs[i]);if(s[0].voz<=.45)return;const e=s.reduce((a,b)=>a+b.en,0)/s.length,x=e+.22*Math.min(3,s.length)+(g[0]==pv?-.35:0);if(x>mx){mx=x;ref=k}});
  let v=0,rj=false;segs.forEach((s,i)=>{if(s.voz<=.45){nm[i]=i<pv?'introducao':i>uv?'final':'instrumental';return}if(s.g==ref){nm[i]='refrao';rj=true;return}
    const prox=segs[i+1];if(prox&&prox.g==ref&&s.n<=4&&i>pv){nm[i]='prerefrao';return}
    if(rj&&i>segs.length*.5&&(G[s.g].every(k=>k>segs.length*.42))){nm[i]='ponte';return}nm[i]='verso'});
  let u='';nm.forEach((x,i)=>{if(x=='verso'){if(u!='verso')v++;nm[i]='verso'+Math.min(4,v)}u=x});return nm}
// ---------- entrada principal ----------
// f: {bateria,baixo,harmonia,voz} mono 22,05 kHz (ou {mix}); devolve tudo em segundos
export function analisar(f,op={},prog=()=>{}){
  const mix=f.mix,bat=f.bateria,har=f.harmonia||mix,bx=f.baixo,dur=(mix||har).length/SR;prog(.03);
  let rb=0,rh=0;if(bat){for(let i=0;i<bat.length;i+=7)rb+=bat[i]*bat[i];for(let i=0;i<har.length;i+=7)rh+=har[i]*har[i]}
  const temBat=bat&&rb>rh*.004&&rb/bat.length*7>1e-7;let A=ataques(temBat?bat:(mix||har));prog(.2);
  const envB=temBat?A.env.slice():null;if(temBat){const h=ataques(har,256);prog(.32);for(let i=0;i<A.T;i++)A.env[i]=.8*A.env[i]+.35*(h.env[i]||0);if(bx){const b=ataques(bx,256);for(let i=0;i<A.T;i++)A.low[i]=.7*A.low[i]+.6*(b.env[i]||0)}}prog(.42);
  const env=A.env,fr=A.fr;let bpm,bt,g,fixa=true,mx=-1;for(const b of op.bpm?[op.bpm]:andamento(env,fr)){const t=batidas(env,fr,b),q=grade(t,env,fr);if(!q){bpm??=b;bt??=t;continue}const r=60/q.per,v=q.nota*Math.exp(-.5*(Math.log2(r/92)/.9)**2)*(1-.8*q.fora);if(v>mx){mx=v;bpm=b;bt=t;g=q}}
  // caixa caindo no meio da batida indica andamento contado pela metade
  if(!op.bpm&&temBat&&g){let n1=0,n2=0;for(let t=g.a;t<dur;t+=g.per){n1+=A.hi[Math.round(t*fr)]||0;n2+=A.hi[Math.round((t+g.per/2)*fr)]||0}let c1=0,c2=0,k=0;for(let t=g.a-Math.floor(g.a/g.per)*g.per;t<dur-g.per;t+=g.per){const p=v=>Math.max(...[-2,-1,0,1,2].map(j=>A.hi[Math.round(v*fr)+j]||0));c1+=p(t);c2+=p(t+g.per/2);k++}
    if(c2>c1*1.18&&60/g.per*2<=176){const b=120/g.per,t=batidas(env,fr,b),q=grade(t,env,fr);if(q&&Math.abs(q.per*2/g.per-1)<.03){bpm=b;bt=t;g=q}}}
  if(g&&g.fora<.34){let b=60/g.per;const r=Math.round(b),mei=Math.round(b*2)/2,meio=dur/2,k=Math.round((meio-g.a)/g.per),c=g.a+k*g.per;const enc=Math.abs(b-r)*dur/60*g.per<.05?r:Math.abs(b-mei)*dur/60*g.per<.03?mei:null;if(enc){const p=60/enc;g={...g,per:p,a:c-k*p};b=enc}bpm=b;let a=g.a%g.per;if(a<0)a+=g.per;bt=[];for(let t=a;t<dur;t+=g.per)bt.push(t)}else{fixa=false;const s=bt.slice();bt=s.map((t,i)=>{if(i<2||i>s.length-3)return t;return(s[i-2]+s[i-1]+s[i]+s[i+1]+s[i+2])/5});bpm=60/((bt[bt.length-1]-bt[0])/(bt.length-1))}
  prog(.5);const em=(a,t,j=2)=>{const i=Math.round(t*fr);let m=0;for(let k=-j;k<=j;k++)m=Math.max(m,a[i+k]||0);return m};
  // subdivisão em três (6/8) ou em dois
  let d2=0,d3=0;bt.forEach((t,i)=>{const p=(bt[i+1]??t+60/bpm)-t,q=envB||env;d2+=em(q,t+p/2)+.5*(em(q,t+p/4)+em(q,t+.75*p));d3+=em(q,t+p/3)+em(q,t+2*p/3)});const terno=d3>d2*1.25&&bpm<100;
  const H=cromas(har,bt,60,2100),B=bx?cromas(bx,bt,38,330):null;prog(.68);
  // tempo 1: mudança de acorde + grave no 1, caixa no 2 e 4
  const nov=bt.map((_,i)=>{if(i<1)return 0;const m=(a,b)=>{const s=new Float32Array(12);for(let k=a;k<b;k++)if(H[k])for(let q=0;q<12;q++)s[q]+=H[k].c[q]+(B?.7*B[k].c[q]:0);const z=Math.hypot(...s)||1;return s.map(v=>v/z)};return 1-pts(m(Math.max(0,i-2),i),m(i,i+2))});
  const nz=a=>{const m=a.reduce((x,y)=>x+y,0)/a.length,s=Math.sqrt(a.reduce((x,y)=>x+(y-m)**2,0)/a.length)||1;return a.map(v=>(v-m)/s)},zn=nz(nov),zl=nz(bt.map(t=>em(A.low,t))),zh=nz(bt.map(t=>em(A.hi,t)));
  let mel=null;for(const M of op.comp?[op.comp]:terno?[2,3]:[4,3])for(let p=0;p<M;p++){let s=0,n=0;for(let i=0;i<bt.length;i++){const q=((i-p)%M+M)%M;if(q==0){s+=1.5*zn[i]+.7*zl[i]-(temBat&&M==4?.35*zh[i]:0);n++}else if(M==4&&q==2)s+=.25*zl[i]+.15*zn[i];else if(M==4&&temBat)s+=.3*zh[i]-.2*zn[i]}s=s/n+(M==4?.25:M==2?.05:0);if(!mel||s>mel.s)mel={s,M,p}}
  const comp=mel.M,um=mel.p,pos=i=>((i-um)%comp+comp)%comp;prog(.76);
  let ac=acordes(H,B,pos,comp),tom=acharTom(H,B,ac);ac=acordes(H,B,pos,comp,tom);tom=acharTom(H,B,ac);prog(.84);
  // compassos completos a partir do primeiro tempo 1
  const nb=Math.floor((bt.length-um)/comp),bar=i=>um+i*comp,med=(a,i)=>{let s=0;for(let k=0;k<comp;k++)s+=a[bar(i)+k]||0;return s/comp};
  const eV=f.voz?energia(f.voz,bt):null,eB=bat?energia(bat,bt):null,eX=bx?energia(bx,bt):null,eH=energia(har,bt),esc=a=>{const s=[...a].sort((x,y)=>x-y),q=s[Math.floor(s.length*.92)]||1e-9;return a.map(v=>Math.min(1.25,Math.pow(v/(q||1e-9),.6)))};
  const L=[eH,eX,eB,eV].map(a=>a?esc(a):null);let secoes=[];
  if(nb>=4){const V=[],bs=[];for(let i=0;i<nb;i++){const c=new Float32Array(12);for(let k=0;k<comp;k++){const h=H[bar(i)+k];if(h)for(let q=0;q<12;q++)c[q]+=h.c[q]}const z=Math.hypot(...c)||1,cc=c.map(v=>v/z),e=L.map(a=>a?med(a,i):0);bs.push({c:cc,e});V.push([...e.map((v,k)=>v*[1.1,.9,1.2,f.voz?1.5:0][k]),...cc.map(v=>v*.35)])}
    // média de 4 compassos nos cromas evita cortar a cada troca de acorde
    const VS=V.map((v,i)=>v.map((x,k)=>{if(k<4)return x;let s=0,n=0;for(let j=i-(i%4);j<i-(i%4)+4&&j<nb;j++){s+=V[j][k];n++}return s/n}));
    const cs=dividir(VS,op.lam||.36),segs=cs.map((a,i)=>{const b=cs[i+1]??nb,c=new Float32Array(12);let en=0,vz=0;for(let k=a;k<b;k++){bs[k].c.forEach((v,q)=>c[q]+=v);en+=.3*bs[k].e[0]+.25*bs[k].e[1]+.45*bs[k].e[2];vz+=bs[k].e[3]}const z=Math.hypot(...c)||1,aa=[];for(let k=a;k<b;k++)for(const o of[0,comp>>1]){const q=ac[bar(k)+o];aa.push(q?q.r*2+q.m:-1)}return{a,n:b-a,c:c.map(v=>v/z),en:en/(b-a),voz:vz/(b-a),ac:aa}});
    const nm=rotular(segs);secoes=segs.map((s,i)=>({compasso:s.a,tipo:nm[i]}));
    // junta vizinhos iguais curtos
    secoes=secoes.filter((s,i)=>i==0||!(s.tipo==secoes[i-1].tipo&&/introducao|final|instrumental/.test(s.tipo)))}
  if(temBat)bt=bt.map(t=>t+.0045);prog(1);const lista=[];ac.forEach((a,i)=>{const n=NOMES[a.r]+(a.m?'m':'');if(!lista.length||lista[lista.length-1].nome!=n)lista.push({b:i-um,nome:n})});
  return{bpm:Math.round(bpm*100)/100,fixa,batidas:bt,um,comp,terno,tom:{r:tom.r,m:tom.m},acordes:lista,secoes,confianca:g?1-g.fora:0}}
