// Compasso — o ouvido do app: duas redes que escutam a mistura e dizem onde estão as batidas e quais são os acordes.
// Batidas: "Beat This!" pequeno (Foscarin, Schlüter e Widmer, JKU Linz, 2024; licença MIT).
// Acordes: "Large-Vocabulary Chord Transcription" (Jiang, Chen, Li e Xia, Music X Lab, 2019; licença MIT).
import{Rede}from'./redes.js';
export const SRO=22050;
// ---------- FFT real com saída complexa ----------
function criarFFT(N){const n=N/2,h=n/2,c=new Float32Array(h),s=new Float32Array(h),rev=new Uint32Array(n),b=Math.round(Math.log2(n));for(let i=0;i<h;i++){c[i]=Math.cos(2*Math.PI*i/n);s[i]=-Math.sin(2*Math.PI*i/n)}for(let i=0;i<n;i++){let r=0;for(let k=0;k<b;k++)if(i>>k&1)r|=1<<(b-1-k);rev[i]=r}
  const re=new Float32Array(n),im=new Float32Array(n),C=new Float32Array(n+1),S=new Float32Array(n+1);for(let i=0;i<=n;i++){C[i]=Math.cos(Math.PI*i/n);S[i]=-Math.sin(Math.PI*i/n)}
  // x a partir de o, multiplicado pela janela; fora de x vale zero
  return(x,o,win,R,I)=>{const L=x.length;for(let i=0;i<n;i++){const j=rev[i],a=o+2*i;re[j]=a>=0&&a<L?x[a]*win[2*i]:0;im[j]=a+1>=0&&a+1<L?x[a+1]*win[2*i+1]:0}
    for(let m=2;m<=n;m<<=1){const q=m>>1,st=n/m;for(let k=0;k<n;k+=m)for(let j=0,t=0;j<q;j++,t+=st){const a=k+j,d=a+q,wr=c[t],wi=s[t],xr=re[d]*wr-im[d]*wi,xi=re[d]*wi+im[d]*wr;re[d]=re[a]-xr;im[d]=im[a]-xi;re[a]+=xr;im[a]+=xi}}
    for(let k=0;k<=n;k++){const a=k&(n-1),b2=(n-k)&(n-1),er=.5*(re[a]+re[b2]),ei=.5*(im[a]-im[b2]),or=.5*(im[a]+im[b2]),oi=.5*(re[b2]-re[a]);R[k]=er+or*C[k]-oi*S[k];I[k]=ei+or*S[k]+oi*C[k]}}}
const hannP=n=>Float32Array.from({length:n},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/n));
// ---------- espectro em escala mel: 50 quadros por segundo, 128 faixas ----------
export function mel(x){const n=1024,h=441,T=1+Math.floor(x.length/h),NB=n/2+1,F=criarFFT(n),w=hannP(n),R=new Float32Array(NB),I=new Float32Array(NB),M=new Float32Array(NB),o=new Float32Array(T*128);
  const p2=n/2,y=new Float32Array(x.length+n);y.set(x,p2);for(let i=1;i<=p2;i++){y[p2-i]=x[i]||0;y[p2+x.length-1+i]=x[x.length-1-i]||0}
  const m2h=m=>m>=15?1000*Math.exp(Math.log(6.4)/27*(m-15)):m*200/3,h2m=f=>f>=1000?15+Math.log(f/1000)/(Math.log(6.4)/27):f*3/200,a=h2m(30),b=h2m(11000),P=Array.from({length:130},(_,i)=>m2h(a+(b-a)*i/129)),fx=[];
  for(let k=0;k<128;k++){const l=[];for(let i=0;i<NB;i++){const f=i*11025/(NB-1),v=Math.min((f-P[k])/(P[k+1]-P[k]),(P[k+2]-f)/(P[k+2]-P[k+1]));if(v>0)l.push([i,v])}fx.push(l)}
  for(let t=0;t<T;t++){F(y,t*h,w,R,I);for(let i=0;i<NB;i++)M[i]=Math.sqrt(R[i]*R[i]+I[i]*I[i])/32;for(let k=0;k<128;k++){let s=0;for(const[i,v]of fx[k])s+=M[i]*v;o[t*128+k]=Math.log1p(1000*s)}}
  return{T,d:o}}
// ---------- espectro em notas: 36 divisões por oitava, 7 oitavas a partir do dó 1, 43 quadros por segundo ----------
const Q=(2**(2/36)+1)/(2**(2/36)-1);
// quanto a gravação está fora do lá 440, em 1/36 de oitava: de −1,5 a 1,5, ou seja, até meio semitom para cada lado.
// Medir só até um sexto de semitom (o passo da rede) fazia uma gravação 20 a 45 centésimos abaixo do lá 440 ser ouvida um semitom abaixo
export function afinacao(x){const n=8192,F=criarFFT(n),w=hannP(n),NB=n/2+1,R=new Float32Array(NB),I=new Float32Array(NB),H=new Float64Array(100),M=new Float32Array(NB),pas=Math.max(n,Math.floor(x.length/240));
  for(let o=0;o+n<x.length;o+=pas){F(x,o,w,R,I);let mx=0;for(let i=0;i<NB;i++){M[i]=Math.hypot(R[i],I[i]);if(M[i]>mx)mx=M[i]}if(mx<1e-3)continue;
    for(let i=60;i<1500;i++)if(M[i]>M[i-1]&&M[i]>=M[i+1]&&M[i]>.05*mx){const a=Math.log(M[i-1]+1e-9),b=Math.log(M[i]),c=Math.log(M[i+1]+1e-9),f=(i+.5*(a-c)/(a-2*b+c))*SRO/n,q=12*Math.log2(f/440);/* os graves têm menos precisão, e os harmônicos altos saem da afinação */H[((Math.round((q-Math.floor(q))*100))%100+100)%100]+=M[i]/mx*(f<220?.5:f>1800?.4:1)}}
  let b=0,bv=-1;for(let k=0;k<100;k++){let s=0;for(let j=-9;j<=9;j++)s+=H[(k+j+100)%100]*(10-Math.abs(j));/* na dúvida, a mais perto do lá 440 */s*=1-.12*Math.min(k,100-k)/50;if(s>bv){bv=s;b=k}}return(b>50?b-100:b)*.03}
// tira os agudos e fica com uma amostra a cada duas
const MEIA=(()=>{const L=47,h=[];let s=0;for(let i=-L;i<=L;i++){const v=(i?Math.sin(Math.PI*i/2)/(Math.PI*i):.5)*(.42+.5*Math.cos(Math.PI*i/(L+1))+.08*Math.cos(2*Math.PI*i/(L+1)));h.push(v);s+=v}return h.map(v=>v/s)})();
export function metade(x){const L=(MEIA.length-1)/2,n=Math.ceil(x.length/2),y=new Float32Array(n),N=x.length;for(let i=0;i<n;i++){const c=2*i;let s=MEIA[L]*x[c];for(let j=1;j<=L;j+=2)s+=MEIA[L+j]*((c-j>=0?x[c-j]:0)+(c+j<N?x[c+j]:0));y[i]=s}return y}
export function notas(x,af=afinacao(x)){const T=1+Math.floor(x.length/512),d=new Float32Array(T*252),f0=440*2**(-45/12)*2**(af/36);
  // cada oitava usa o sinal já reduzido, para a janela caber numa FFT curta
  let y=x,hop=512,sr=SRO;const N=1024,NB=N/2+1,F=criarFFT(N),um=new Float32Array(N).fill(1),R=new Float32Array(NB),I=new Float32Array(NB);let hi=252;
  // agudos: janela menor que o passo; usa só a energia, como no treino
  const len=k=>Q*sr/(f0*2**(k/36));let ks=252;while(ks>0&&2**Math.ceil(Math.log2(len(ks-1)))<1024)ks--;
  const base=(k,comp)=>{const l=len(k),f=f0*2**(k/36),a=[],b=[],n0=-Math.ceil(l/2),n1=Math.floor(l/2),c=n1-n0;let s=0;for(let i=n0;i<n1;i++){const w=.5-.5*Math.cos(2*Math.PI*(i-n0)/c);s+=w;a.push(w*Math.cos(2*Math.PI*i*f/sr));b.push(w*Math.sin(2*Math.PI*i*f/sr))}return{n0,l,a:a.map(v=>v/s),b:b.map(v=>v/s)}};
  // núcleo de cada nota no domínio da frequência, só com o que importa
  const nucleos=(ini,fim,nf)=>{const o=[],fr=new Float64Array(nf/2+1),fi=new Float64Array(nf/2+1);for(let k=ini;k<fim;k++){const b=base(k),l=[];let mx=0;const lo=Math.max(0,Math.floor((f0*2**(k/36)/sr-3/b.l)*nf)-2),up=Math.min(nf/2,Math.ceil((f0*2**(k/36)/sr+3/b.l)*nf)+2);
      for(let q=lo;q<=up;q++){let r=0,i=0;for(let j=0;j<b.a.length;j++){const an=2*Math.PI*q*(j+b.n0)/nf,c=Math.cos(an),s=Math.sin(an);r+=b.a[j]*c+b.b[j]*s;i+=b.b[j]*c-b.a[j]*s}l.push([q,r,i]);mx=Math.max(mx,Math.hypot(r,i))}o.push({k,l:l.filter(v=>Math.hypot(v[1],v[2])>mx*.002),len:b.l})}return o};
  {const w=hannP(N),K=nucleos(ks,252,N).map(({k,l,len})=>({k,l:l.map(([q,r,i])=>[q,Math.hypot(r,i)*len/N/Math.sqrt(N)])}));for(let t=0;t<T;t++){F(x,t*512-N/2,w,R,I);for(const{k,l}of K){let s=0;for(const[q,g]of l)s+=Math.sqrt(R[q]*R[q]+I[q]*I[q])*g;d[t*252+k]=s}}}
  hi=ks;while(hi>0){const lo=Math.max(0,hi-36);if(len(lo)<=N){const K=nucleos(lo,hi,N);for(let t=0;t<T;t++){F(y,t*hop-N/2,um,R,I);for(const{k,l,len:L}of K){let a=0,b=0;for(const[q,r,i]of l){const si=(q&1)?-1:1,x1=R[q]*si,y1=I[q]*si;a+=x1*r+y1*i;b+=y1*r-x1*i}d[t*252+k]=Math.sqrt(a*a+b*b)*Math.sqrt(L*SRO/sr)/N}}hi=lo}else{y=metade(y);hop/=2;sr/=2}}
  return{T,d,af}}
const c8=n=>(n+7)&~7;
// ---------- rede das batidas ----------
export class RedeBatidas extends Rede{
  static JAN=1500; // 30 s por vez, como no treino
  constructor(n,fonte){super(n,fonte);const v=k=>this.vet('bt.'+k),V=RedeBatidas.JAN;this.ea=v('ea');this.eb=v('eb');
    const c3=(nm,N,Ci,k)=>this.emp(N,3*Ci,k,(p,tam)=>{const r=this.cru('bt.'+nm);for(let d=0;d<k;d++)this.f.pack3(p+d*tam,r+d*12,N,Ci*k*3,1,0,3,1,Ci,k*3)});
    this.cv=[[32,1,4],[64,32,2],[128,64,2],[256,128,2]].map(([o,i,k],q)=>({o,i,k,P:c3(`c${q}.w`,o,i,k),b:v(`c${q}.b`)}));
    const bl=(p,D)=>{const L=(k,N,K)=>this.lin('bt.'+p+k,N,K);return{D,H:D/32,g:v(p+'g'),q:L('q',3*D,D),pw:L('pw',D/32,D),pb:v(p+'pb'),o:L('o',D,D),fg:v(p+'fg'),f1:L('f1',4*D,D),b1:v(p+'b1'),f2:L('f2',D,4*D),b2:v(p+'b2')}};
    this.pf=[32,64,128].map((D,i)=>['F','T'].map(d=>bl(`p${i}${d}.`,D)));this.tr=Array.from({length:6},(_,i)=>bl(`t${i}.`,128));
    this.lw=this.lin('bt.l.w',128,1024);this.lb=v('l.b');this.gn=v('n');this.hw=this.lin('bt.h.w',2,128);this.hb=v('h.b');
    // giro da posição: 16 frequências por cabeça de 32
    const an=(p,c)=>p/1e4**((c&~1)/32);this.co=this.matriz(V,32,(p,c)=>Math.cos(an(p,c)));this.se=this.matriz(V,32,(p,c)=>(c&1?1:-1)*Math.sin(an(p,c)));this.base=n.marca()}
  // atenção + rede direta sobre n linhas independentes de L posições; x[n][L][D] é atualizado no lugar
  camada(x,n,L,b){const f=this.f,N=this.n,D=b.D,H=b.H,tot=n*L,LOTE=Math.max(1,Math.floor(1500/L)); // várias linhas por vez quando são curtas
    for(let r=0;r<n;r+=LOTE){const q=Math.min(LOTE,n-r),M=q*L,m=N.marca(),xr=x+r*L*D*4,a=N.aloc(M*D),u=N.aloc(M*3*D),g=N.aloc(M*H+8),y=N.aloc(M*D);
      f.rms(xr,M,D,b.g,a);f.gemm(M,a,D,D,b.q,3*D,0,u,3*D,0);f.gemm(M,a,D,D,b.pw,H,b.pb,g,H,0);
      const Q=N.aloc(M*D),K=N.aloc(M*D),Z=N.aloc(M*D);f.sep3(u,M,D,Q,K,Z);
      const m2=N.marca(),bf=N.aloc((L+8)*112);for(let i=0;i<q;i++){const o=i*L*D*4;f.rope(Q+o,L,D,32,this.co,this.se);f.rope(K+o,L,D,32,this.co,this.se);f.attn(Q+o,L,K+o,Z+o,L,D,H,y+o,bf)}N.volta(m2);
      f.porta(y,M,D,32,g);f.gemm(M,y,D,D,b.o,D,0,xr,D,1);
      f.rms(xr,M,D,b.fg,a);const h=N.aloc(256*4*D);for(let i=0;i<M;i+=256){const z=Math.min(256,M-i),o=i*D*4;f.gemm(z,a+o,D,D,b.f1,4*D,b.b1,h,4*D,0);f.gelu(h,z*4*D);f.gemm(z,h,4*D,4*D,b.f2,D,0,xr+o,D,1);f.addrow(xr+o,b.b2,z,D,1)}
      N.volta(m)}}
  // mel: {T,d}. Devolve as notas (logit) de batida e de tempo 1, uma por quadro de 20 ms
  ouvir({T,d},prog,sinal){const N=this.n,f=this.f,V=RedeBatidas.JAN,B=new Float32Array(T).fill(-1e3),D1=new Float32Array(T).fill(-1e3),bd=6,ini=[];for(let a=-bd;a<T-bd;a+=V-2*bd)ini.push(a);if(T>V-2*bd)ini[ini.length-1]=T-(V-bd);
    ini.forEach((a,q)=>{if(sinal?.fim)return;N.volta(this.base);let x=N.aloc(128*V),F=128;{const X=N.f32(x,128*V),ea=N.f32(this.ea,128),eb=N.f32(this.eb,128);for(let k=0;k<128;k++)for(let t=0;t<V;t++){const i=a+t;X[k*V+t]=(i>=0&&i<T?d[i*128+k]:0)*ea[k]+eb[k]}}
      this.cv.forEach((c,i)=>{if(i){const D=c.i,z=N.aloc(F*V*D),[pf,pt]=this.pf[i-1];f.transp(x,F,V,D,z);this.camada(z,V,F,pf);f.transp(z,V,F,D,x);this.camada(x,F,V,pt);prog&&prog((q+[0,.22,.42,.6][i])/ini.length)}
        const y=N.aloc(F/c.k*V*c.o),m=N.marca(),bf=N.aloc((V+2)*c.i);f.convk3(x,F,V,c.i,c.k,c.P,c.b,c.o,y,bf);N.volta(m);F/=c.k;f.gelu(y,F*V*c.o);x=y});
      // junta as 4 faixas restantes: [canal][faixa] vira um vetor de 1024
      const J=N.aloc(V*1024),h=N.aloc(V*128);{const X=N.f32(x,F*V*256),O=N.f32(J,V*1024);for(let k=0;k<4;k++)for(let t=0;t<V;t++){const p=(k*V+t)*256,o=t*1024;for(let c=0;c<256;c++)O[o+c*4+k]=X[p+c]}}
      f.gemm(V,J,1024,1024,this.lw,128,this.lb,h,128,0);this.tr.forEach((b,i)=>{this.camada(h,1,V,b);prog&&prog((q+.6+.4*(i+1)/6)/ini.length)});
      const u=N.aloc(V*128),s=N.aloc(V*2);f.rms(h,V,128,this.gn,u);f.gemm(V,u,128,128,this.hw,2,this.hb,s,2,0);const S=N.f32(s,V*2);
      for(let t=bd;t<V-bd;t++){const i=a+t;if(i<0||i>=T)continue;const lim=q&&i<ini[q-1]+V-bd;if(lim)continue;B[i]=S[2*t]+S[2*t+1];D1[i]=S[2*t+1]}});
    return{B,D:D1}}
}
// ---------- rede dos acordes ----------
export class RedeAcordes extends Rede{
  static JAN=1200;static BD=100;
  constructor(n,fonte,qual=0){super(n,fonte);const p=`ac${qual}.`,v=k=>this.vet(p+k);
    this.cv=[['1a',1,16],['1b',16,16],['1c',16,16,3],['2a',16,32],['2b',32,32],['2c',32,32,3],['3a',32,64],['3b',64,64,4],['4a',64,80,0,1],['4b',80,80,0,1]].map(([k,i,o,pool,val])=>({i,o,pool,val,P:this.c33(p+k+'.w',o,i),b:v(k+'.b')}));
    this.ls=['f','r'].map(d=>({Pi:this.lin(p+'i'+d,384,240),Ph:this.lin(p+'h'+d,384,96),b:v('b'+d)}));this.fw=this.lin(p+'fw',100,192);this.fb=v('fb');this.base=n.marca()}
  // notas: {T,d} com 252 colunas. Soma em S as probabilidades de cada parte do acorde
  ouvir({T,d},S,prog,sinal){const N=this.n,f=this.f,V=Math.min(T,RedeAcordes.JAN),bd=RedeAcordes.BD,ini=[];if(T<=V)ini.push(0);else{for(let a=0;a+V<T;a+=V-2*bd)ini.push(a);ini.push(T-V)}let feito=0;
    ini.forEach((a,q)=>{if(sinal?.fim)return;N.volta(this.base);let F=252,x=N.aloc(F*V);{const X=N.f32(x,F*V);for(let k=0;k<252;k++)for(let t=0;t<V;t++)X[k*V+t]=d[(a+t)*252+k]}
      // duas áreas alternadas: a saída de uma camada é a entrada da próxima
      const A=[N.aloc(252*V*16),N.aloc(252*V*16)];let w=0;const bf=N.aloc((V+2)*80);
      this.cv.forEach((c,i)=>{const Fo=c.val?F-2:F,y=A[w];f.conv33r(x,F,V,c.i,c.P,c.b,c.o,c.val?1:0,c.val?F-1:F,y,bf);f.inorm(y,Fo*V,c.o);f.selu(y,Fo*V*c.o);F=Fo;x=y;w^=1;if(c.pool){f.maxf(y,F,V,c.o,c.pool,A[w]);F/=c.pool;x=A[w];w^=1}prog&&prog((q+.9*(i+1)/10)/ini.length)});
      const J=N.aloc(V*240),L=N.aloc(V*192),o=N.aloc(V*100+8),b2=N.aloc(6*96);{const X=N.f32(x,3*V*80),O=N.f32(J,V*240);for(let k=0;k<3;k++)for(let t=0;t<V;t++)for(let c=0;c<80;c++)O[t*240+c*3+k]=X[(k*V+t)*80+c]}
      this.ls.forEach((l,i)=>f.lstm(J,V,1,240,96,l.Pi,l.Ph,l.b,L,i,b2));f.gemm(V,L,192,192,this.fw,100,this.fb,o,100,0);const O=N.f32(o,V*100),fim=q==ini.length-1?T:a+V-bd;
      for(let i=feito;i<fim;i++){const e=(i-a)*100;for(const[p,z]of PARTES){let m=-1e9,s=0;for(let c=p;c<z;c++)if(O[e+c]>m)m=O[e+c];for(let c=p;c<z;c++)s+=Math.exp(O[e+c]-m);for(let c=p;c<z;c++)S[i*100+c]+=Math.exp(O[e+c]-m)/s}}feito=fim});
    return S}
}
// tríade (nada + 6 tipos x 12), baixo (nada + 12), sétima, nona, décima primeira, décima terceira
export const PARTES=[[0,73],[73,86],[86,90],[90,94],[94,97],[97,100]];
