// Compasso — o ouvido que acompanha a letra: escuta a voz cantada e diz, a cada 20 ms, que letra do alfabeto está soando.
// Codificador: Whisper base (OpenAI, 2022; licença MIT). A camada final, que transforma o som em letras, foi treinada para este app
// com fala em português e espanhol (FLEURS, Google, 2022; licença CC BY 4.0).
import{Rede}from'./redes.js';
const D=512,T=1500,SR=16000,H=128;
export const LETRAS=' abcdefghijklmnopqrstuvwxyz',NL=LETRAS.length+1; // posição 0: nenhuma letra
// voz em 44,1 kHz para 16 kHz: cada amostra nova é uma média ponderada das vizinhas, sem os agudos que não cabem
const RA=160,RB=441,MT=40;let filtro=null;
const fazFiltro=()=>{const f=new Float32Array(RA*2*MT),c=.345;/* corte perto de 7,6 kHz */for(let q=0;q<RA;q++){let s=0;for(let k=0;k<2*MT;k++){const d=k-MT+1-q/RA,x=2*c*d/2,w=Math.cos(Math.PI*d/(2*MT+1))**2;const v=(Math.abs(x)<1e-9?1:Math.sin(Math.PI*x)/(Math.PI*x))*w;f[q*2*MT+k]=v;s+=v}for(let k=0;k<2*MT;k++)f[q*2*MT+k]/=s}return f};
// recebe pedaços em ordem (Float32 mono) e vai enchendo a saída
export class Para16{
  constructor(n){this.n=n;this.o=new Float32Array(Math.ceil(n*RA/RB));this.i=0;this.h=new Float32Array(2*MT);this.b=new Float32Array(0);this.p=-2*MT}
  // posição p: amostra de entrada do começo de b
  poe(x){filtro??=fazFiltro();const a=new Float32Array(this.b.length+x.length);if(this.p<0&&!this.b.length){const z=new Float32Array(2*MT+x.length);z.set(x,2*MT);this.b=z}else{a.set(this.b);a.set(x,this.b.length);this.b=a}this.corre(false)}
  corre(fim){const{b,o}=this;for(;this.i<o.length;this.i++){const u=this.i*RB,c=Math.floor(u/RA),q=u-c*RA,s=c-MT+1-this.p;if(s+2*MT>b.length&&!fim)break;let v=0;const f=q*2*MT;for(let k=0;k<2*MT;k++){const j=s+k;if(j<b.length)v+=b[j]*filtro[f+k]}o[this.i]=v}
    const c=Math.max(0,Math.floor(this.i*RB/RA)-MT-this.p);if(c>0){this.b=b.slice(c);this.p+=c}}
  fim(){this.corre(true);return this.o}}
export class RedeLetra extends Rede{
  static JAN=30*SR;static PASSO=20*SR;
  constructor(n,fonte){super(n,fonte);const v=k=>this.vet(k);
    // espectro: seno e cosseno já com a janela, e as 80 faixas da escala mel
    const m2h=m=>m>=15?1000*Math.exp(Math.log(6.4)/27*(m-15)):m*200/3,h2m=f=>f>=1000?15+Math.log(f/1000)/(Math.log(6.4)/27):f*3/200,P=Array.from({length:82},(_,i)=>m2h(h2m(8000)*i/81));
    const pac=(N,K,fn)=>this.emp(N,K,1,p=>{const r=this.matriz(N,K,fn);this.f.pack3(p,r,N,K,1,0,1,0,K,1)});
    this.fz=pac(402,400,(i,t)=>{const k=i>>1,w=.5-.5*Math.cos(2*Math.PI*t/400),a=2*Math.PI*((k*t)%400)/400;return w*(i&1?-Math.sin(a):Math.cos(a))});
    this.fm=pac(80,201,(k,i)=>{const f=i*40;return Math.max(0,Math.min((f-P[k])/(P[k+1]-P[k]),(P[k+2]-f)/(P[k+2]-P[k+1])))*2/(P[k+2]-P[k])});
    this.c1=this.c13('c1.w',D,80);this.b1=v('c1.b');this.c2=this.cf('c2.w',D,D,3);this.b2=v('c2.b');
    this.pos=this.matriz(T,D,(t,c)=>{const a=t*Math.exp(-Math.log(1e4)/255*(c&255));return c<256?Math.sin(a):Math.cos(a)});
    this.l=Array.from({length:6},(_,i)=>{const p=`l${i}.`;return{q:this.lin(p+'q',3*D,D),qb:v(p+'qb'),o:this.lin(p+'o',D,D),ob:v(p+'ob'),n1:v(p+'n1'),m1:v(p+'m1'),f1:this.lin(p+'f1',4*D,D),b1:v(p+'b1'),f2:this.lin(p+'f2',D,4*D),b2:v(p+'b2'),n2:v(p+'n2'),m2:v(p+'m2')}});
    this.nn=v('n');this.nm=v('m');this.ha=this.lin('h.a',H,D);this.hab=v('h.ab');
    this.h=[0,1].map(i=>{const p=`h${i}.`,m=n.marca(),r=this.cru(p+'c'),c=n.f32(r,H*9).slice();n.volta(m);return{n:v(p+'n'),m:v(p+'m'),c,cb:n.f32(v(p+'cb'),H).slice(),p:this.lin(p+'p',2*H,H),pb:v(p+'pb'),q:this.lin(p+'q',H,2*H),qb:v(p+'qb')}});
    this.hn=v('h.n');this.hm=v('h.m');this.ho=this.lin('h.o',NL,H);this.hob=v('h.ob');this.base=n.marca()}
  // 30 s de som (Float32, 16 kHz) viram 1500 quadros de 128 números
  janela(x,prog){const n=this.n,f=this.f,NJ=RedeLetra.JAN,NQ=2*T;n.volta(this.base);const y=n.aloc(T*D);{const m=n.marca(),e=n.aloc(NJ+400),X=n.f32(e,NJ+400);X.fill(0);X.set(x,200);for(let i=1;i<=200;i++){X[200-i]=x[i]||0;X[199+NJ+i]=x[NJ-1-i]||0}
      const s=n.aloc(NQ*402),q=n.aloc(NQ*201),l=n.aloc(NQ*80);f.gemm(NQ,e,160,400,this.fz,402,0,s,402,0);{const S=n.f32(s,NQ*402),Q=n.f32(q,NQ*201);for(let i=0,j=0;i<Q.length;i++,j+=2)Q[i]=S[j]*S[j]+S[j+1]*S[j+1]}f.gemm(NQ,q,201,201,this.fm,80,0,l,80,0);
      const L=n.f32(l,NQ*80);let mx=-99;for(let i=0;i<L.length;i++){const v=L[i]=Math.log10(Math.max(1e-10,L[i]));if(v>mx)mx=v}for(let i=0;i<L.length;i++)L[i]=(Math.max(L[i],mx-8)+4)/4;
      const a=n.aloc(NQ*D),bf=n.aloc((NQ+8)*D);f.conv13(l,1,NQ,80,this.c1,this.b1,D,1,a,bf);f.gelu(a,NQ*D);f.conv1s(a,NQ,D,3,2,1,this.c2,this.b2,D,T,y,bf);f.gelu(y,T*D);f.add(y,this.pos,T*D);n.volta(m)}
    prog&&prog(.08);
    this.l.forEach((b,i)=>{const m=n.marca(),a=n.aloc(T*D),u=n.aloc(T*3*D),Q=n.aloc(T*D),K=n.aloc(T*D),V=n.aloc(T*D);f.lnorm(y,T,D,b.n1,b.m1,a);f.gemm(T,a,D,D,b.q,3*D,b.qb,u,3*D,0);f.sep3(u,T,D,Q,K,V);const bf=n.aloc((T+8)*(D/8*2+16+48));f.attn(Q,T,K,V,T,D,8,a,bf);f.gemm(T,a,D,D,b.o,D,0,y,D,1);f.addrow(y,b.ob,T,D,1);
      f.lnorm(y,T,D,b.n2,b.m2,a);const h=n.aloc(256*4*D);for(let r=0;r<T;r+=256){const z=Math.min(256,T-r),o=r*D*4;f.gemm(z,a+o,D,D,b.f1,4*D,b.b1,h,4*D,0);f.gelu(h,z*4*D);f.gemm(z,h,4*D,4*D,b.f2,D,0,y+o,D,1);f.addrow(y+o,b.b2,z,D,1)}n.volta(m);prog&&prog(.08+.92*(i+1)/6)});
    const a=n.aloc(T*D),o=n.aloc(T*H);f.lnorm(y,T,D,this.nn,this.nm,a);f.gemm(T,a,D,D,this.ha,H,this.hab,o,H,0);return n.f32(o,T*H).slice()}
  // x: voz inteira em 16 kHz. Devolve {T, d}: para cada quadro de 20 ms, o logaritmo da chance de cada letra
  escutar(x,prog=()=>{},sinal){const NJ=RedeLetra.JAN,PS=RedeLetra.PASSO,n=x.length,Q=Math.max(1,Math.floor(n/320)),O=new Float32Array(Q*H),W=new Float32Array(Q);let mx=1e-6;for(const v of x)if(v>mx)mx=v;else if(-v>mx)mx=-v;const g=.8/mx,tot=Math.max(1,Math.ceil((n-NJ)/PS)+1);
    for(let k=0;k<tot;k++){if(sinal?.fim)return null;const a=k*PS,ult=k==tot-1,s=x.subarray(a,a+NJ);let e=0;for(let i=0;i<s.length;i+=5)e+=s[i]*s[i];if(Math.sqrt(e*5/Math.max(1,s.length))*g<.002){prog((k+1)/tot);continue}/* sem voz neste trecho */const y=new Float32Array(NJ);for(let i=0;i<s.length;i++)y[i]=s[i]*g;
      const f=this.janela(y,p=>prog((k+p)/tot)),i0=a/320,m=Math.min(T,Q-i0);for(let t=0;t<m;t++){const w=Math.min(1,k?(t+1)/200:1,ult?1:(m-t)/200);W[i0+t]+=w;const o=(i0+t)*H,u=t*H;for(let c=0;c<H;c++)O[o+c]+=w*f[u+c]}}
    return this.cabeca(O,W,Q)}
  cabeca(O,W,Q){const N=this.n,f=this.f,d=new Float32Array(Q*NL),BL=2000,MG=16;for(let a=0;a<Q;a+=BL){const i=Math.max(0,a-MG),z=Math.min(Q,a+BL+MG),m=z-i;N.volta(this.base);const x=N.aloc(m*H);{const X=N.f32(x,m*H);for(let t=0;t<m;t++){const w=W[i+t]||1;for(let c=0;c<H;c++)X[t*H+c]=O[(i+t)*H+c]/w}}
      for(const b of this.h){const M=N.marca(),y=N.aloc(m*H),h=N.aloc(m*2*H);f.lnorm(x,m,H,b.n,b.m,y);const Y=N.f32(y,m*H),s=Y.slice();for(let t=0;t<m;t++)for(let c=0;c<H;c++){let v=b.cb[c];const o=c*9;for(let j=Math.max(0,4-t),e=Math.min(9,m-t+4);j<e;j++)v+=b.c[o+j]*s[(t+j-4)*H+c];Y[t*H+c]=v}
        f.gemm(m,y,H,H,b.p,2*H,b.pb,h,2*H,0);f.gelu(h,m*2*H);f.gemm(m,h,2*H,2*H,b.q,H,b.qb,y,H,0);f.add(x,y,m*H);N.volta(M)}
      const y=N.aloc(m*H),o=N.aloc(m*NL+8);f.lnorm(x,m,H,this.hn,this.hm,y);f.gemm(m,y,H,H,this.ho,NL,this.hob,o,NL,0);const S=N.f32(o,m*NL);for(let t=a;t<Math.min(Q,a+BL);t++){const p=(t-i)*NL,q=t*NL;if(!W[t]){d.fill(-12,q,q+NL);d[q]=-.001;continue}let mx=-1e9;for(let c=0;c<NL;c++)if(S[p+c]>mx)mx=S[p+c];let s=0;for(let c=0;c<NL;c++)s+=Math.exp(S[p+c]-mx);s=Math.log(s)+mx;for(let c=0;c<NL;c++)d[q+c]=S[p+c]-s}}
    return{T:Q,d}}
}
