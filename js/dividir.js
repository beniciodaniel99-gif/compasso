// Compasso — divide uma faixa em partes. Somadas, as partes sempre refazem a faixa: a última é o que sobra das outras.
import{Leitor,Gravador,BL}from'./nucleo-util.js';import{VozPrincipal,fontePacote}from'./redes.js';
const NF=4096,HP=1024,NB=2049,SR=44100,ESC=32768;
// ---------- voz principal e coral, com a rede ----------
// a e z: trecho que este trabalhador grava. Os pedaços caem sempre nos mesmos pontos da música, então dois trabalhadores emendam sem degrau
export async function dividirVoz(bl,n,modelo,{chave,faixa,tam,a=0,z=tam,novas,destino=chave,solta},prog=()=>{}){const{SEG:S,BORDA:H}=VozPrincipal,U=S-2*H,FD=4096,P=U-FD,lt=new Leitor(bl,chave,faixa,tam),g=solta?null:novas.map(k=>new Gravador(bl,destino,k,a)),am=solta?[0,1].map(()=>[0,1].map(()=>new Float32Array(z-a))):null;n.volta(n.zero??=n.marca());const rede=new VozPrincipal(n,fontePacote(modelo));
  let k=0;while(k&&k*P+FD>a)k--;while((k+1)*P+FD<=a)k++;let cauda=null,p=a;const k0=k,kz=Math.max(k0+1,Math.ceil((z-U)/P)+1);
  for(;p<z;k++){const s=k*P,x=await lt.trecho(s-H,S),E=new Float32Array(S),D=new Float32Array(S);let q=0;for(let i=0;i<S;i++){const e=E[i]=x[2*i]/ESC,d=D[i]=x[2*i+1]/ESC;q+=e*e+d*d}
    // trecho sem voz não precisa da rede
    const y=q/S<4e-8?[new Float32Array(S),new Float32Array(S)]:rede.separar(E,D,v=>prog((k-k0+v)/(kz-k0)));
    const fim=Math.min(z,s+P),m=Math.max(0,fim-p),o=[0,1].map(()=>new Float32Array(m)),r=[0,1].map(()=>new Float32Array(m));
    for(let c=0;c<2;c++){const X=c?D:E;for(let i=0;i<m;i++){const t=p+i-s,j=t+H;let v=y[c][j];if(cauda&&t<FD){const w=t/FD;v=cauda[c][t]*(1-w)+v*w}o[c][i]=v;r[c][i]=X[j]-v}}
    if(m&&solta)for(let c=0;c<2;c++){am[0][c].set(o[c],p-a);am[1][c].set(r[c],p-a)}else if(m){await g[0].poe(o[0],o[1]);await g[1].poe(r[0],r[1])}p=Math.max(p,fim);cauda=y.map(v=>v.slice(H+P,H+P+FD));prog((k-k0+1)/(kz-k0))}
  if(solta)return am;const f={};for(let i=0;i<2;i++)f[novas[i]]=await g[i].fim();return f}
// ---------- divisão pela posição no estéreo e pela sustentação ----------
// modos: 'lados' (duas partes, onde o app achar os instrumentos), 'tres' (esquerda, centro e direita), 'tocado' (notas tocadas, no meio, e o que fica soando, aberto)
const DIR=t=>[Math.cos(t)**2*.97+.015,Math.sin(t)**2*.97+.015,Math.cos(t)*Math.sin(t)*.97,0],MEIO=[.5,.5,.49,0],ABERTO=[.5,.5,0,0];
class Tela{ // espectro de um trecho: [faixa][E re, E im, D re, D im][quadro]
  constructor(n){this.n=n;this.f=n.f;this.jan=n.aloc(NF);n.f32(this.jan,NF).set(Float32Array.from({length:NF},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/NF)));this.pad=n.aloc(NF);this.sai=n.aloc(2*NB)}
  // x: Int16 intercalado; T quadros a partir da amostra 0, que é o começo do primeiro quadro
  analisa(x,T,X){const{n,f}=this;for(let t=0;t<T;t++)for(let c=0;c<2;c++){const p=n.f32(this.pad,NF),o=(t*HP)*2+c;for(let i=0;i<NF;i++)p[i]=(x[o+2*i]||0)/ESC;f.rfft(this.pad,this.jan,this.sai,2,NB,1);const s=n.f32(this.sai,2*NB);for(let k=0;k<NB;k++){const b=(k*4+2*c)*T+t;X[b]=s[2*k];X[b+T]=s[2*k+1]}}}
  // soma em o (E e D) os T quadros de Y, do quadro a ao quadro b
  sintetiza(Y,T,a,b,o){const{n,f}=this;for(let t=a;t<b;t++)for(let c=0;c<2;c++){const s=n.f32(this.sai,2*NB);for(let k=0;k<NB;k++){const q=(k*4+2*c)*T+t;s[2*k]=Y[q];s[2*k+1]=Y[q+T]}const p=n.f32(this.pad,NF);p.fill(0);f.irfft_ola(this.sai,2,NB,this.jan,1/NF/1.5,this.pad);const v=n.f32(this.pad,NF),d=o[c],u=(t-a)*HP;for(let i=0;i<NF;i++)d[u+i]+=v[i]}}
}
// parte do som que não para de soar: envelope de baixo de cada faixa, ao longo de 0,7 s
const JS=31;function sustenta(X,T,k,M){const o=k*4*T,P=new Float32Array(T),b=new Float32Array(T),m=new Float32Array(T),h=JS>>1;for(let t=0;t<T;t++)P[t]=(X[o+t]**2+X[o+T+t]**2+X[o+2*T+t]**2+X[o+3*T+t]**2)/2;for(let t=0;t<T;t++)b[t]=(P[Math.max(0,t-1)]+P[t]+P[Math.min(T-1,t+1)])/3;
  const janela=(e,s,cmp)=>{for(let t=0;t<T;t++){let v=e[t];for(let j=Math.max(0,t-h),z=Math.min(T-1,t+h);j<=z;j++)if(cmp?e[j]>v:e[j]<v)v=e[j];s[t]=v}};janela(b,m,false);janela(m,b,true);const w=h;let s=0,q=0;for(let t=0;t<T;t++){s=0;q=0;for(let j=Math.max(0,t-(w>>1)),z=Math.min(T-1,t+(w>>1));j<=z;j++){s+=b[j];q++}M[t]=Math.min(1,1.6*s/q/(P[t]+1e-15))}return P}
// de onde vem cada instrumento: histograma da posição, com peso para os pontos em que um lado só explica o som
export function posicoes(X,T,k0=8,k1=1500){const H=new Float64Array(61),g=new Float64Array(61);let te=0;for(let k=k0;k<k1;k++)for(let t=0;t<T;t++){const o=k*4*T+t,a=X[o],b=X[o+T],c=X[o+2*T],d=X[o+3*T],p=Math.sqrt(a*a+b*b),q=Math.sqrt(c*c+d*d),e=p*p+q*q;if(e<1e-10)continue;const co=Math.max(0,(a*c+b*d)/(p*q+1e-15)),mn=Math.min(p,q)/(Math.max(p,q)+1e-15),w=(e*(co*co+(mn<.05?1:0)))**.6;H[Math.min(60,Math.round(Math.atan2(q,p)/(Math.PI/2)*60))]+=w;te+=w}
  for(let i=0;i<61;i++){let s=0;for(let j=-4;j<=4;j++){let q=i+j;if(q<0)q=-q;if(q>60)q=120-q;s+=H[q]*(1-Math.abs(j)/5)}g[i]=s/(te||1)}
  const P=[];for(let i=0;i<61;i++){let m=true;for(let j=-4;j<=4&&m;j++)if(g[i+j]>g[i]||g[i+j]==g[i]&&j<0)m=false;if(m&&g[i]>0)P.push([g[i],i/60*Math.PI/2])}P.sort((a,b)=>b[0]-a[0]);return{P,g}}
const R0=(modo,X,T)=>{if(modo=='tres')return[DIR(.2),MEIO,DIR(Math.PI/2-.2)];if(modo=='tocado')return[MEIO,ABERTO];const{P}=posicoes(X,T),l=P.slice(0,1);for(const p of P)if(l.length<2&&Math.abs(p[1]-l[0][1])>.22)l.push(p);const v=l.length<2?[.25,Math.PI/2-.25]:l.map(p=>p[1]).sort((a,b)=>a-b);return v.map(DIR)};
const ITS=12;
// potência de partida de cada parte
function parte(tl,modo,X,Vm,T,K,k,R,xp,vp,M){const f=tl.f;f.em_parte(xp,T,K,R,vp);if(modo!='tocado')return;const P=sustenta(X,T,k,M),v=tl.n.f32(vp,K*T),o=k*4*T;for(let t=0;t<T;t++){const mr=(X[o+t]+X[o+2*T+t])/2,mi=(X[o+T+t]+X[o+3*T+t])/2,sr=(X[o+t]-X[o+2*T+t])/2,si=(X[o+T+t]-X[o+3*T+t])/2,c=mr*mr+mi*mi,s=2*(sr*sr+si*si);v[t]=Math.max(1e-13,P[t]*(1-M[t])*Math.min(1,Math.max(.05,c/(P[t]+1e-15))));v[T+t]=Math.max(1e-13,P[t]*M[t]+s)}}
// aprende as posições nos trechos mais cheios da faixa. blocos: índices de 65536 amostras
export async function aprender(bl,n,{chave,faixa,tam,modo,blocos},prog=()=>{}){n.volta(n.zero??=n.marca());const tl=new Tela(n),lt=new Leitor(bl,chave,faixa,tam),q=60,T=q*blocos.length,K=modo=='tres'?3:2,X=new Float32Array(NB*4*T);let c=0;
  for(const b of blocos){const x=await lt.trecho(b*BL,(q-1)*HP+NF),Y=new Float32Array(NB*4*q);tl.analisa(x,q,Y);for(let k=0;k<NB;k++)for(let j=0;j<4;j++)X.set(Y.subarray((k*4+j)*q,(k*4+j+1)*q),(k*4+j)*T+c*q);c++;prog(c/blocos.length*.5)}
  const ini=R0(modo,X,T),R=new Float32Array(NB*K*4),mk=n.marca(),xp=n.aloc(4*T),vp=n.aloc(K*T),rp=n.aloc(4*K),yp=n.aloc(4*T*K),M=new Float32Array(T),E=new Float64Array(K),B=24,A=Array.from({length:K},()=>[]),Ev=Array.from({length:K},()=>new Float32Array(B*T));
  for(let k=0;k<NB;k++){n.f32(xp,4*T).set(X.subarray(k*4*T,(k+1)*4*T));n.f32(rp,4*K).set(ini.flat());parte(tl,modo,X,null,T,K,k,rp,xp,vp,M);tl.f.em_treina(xp,T,K,rp,vp,ITS,.01);R.set(n.f32(rp,4*K),k*K*4);
    // guarda a força de cada parte em 24 faixas, para medir se são mesmo instrumentos diferentes
    if(k>=4&&k<1400){parte(tl,modo,X,null,T,K,k,rp,xp,vp,M);tl.f.em_aplica(xp,T,K,rp,vp,modo=='tocado'?8:ITS,yp);const y=n.f32(yp,4*T*K),b=Math.min(B-1,Math.floor(B*Math.log(k/4)/Math.log(350)));for(let j=0;j<K;j++){const e=Ev[j];let s=0;for(let t=0;t<T;t++){const o=j*4*T+t,w=y[o]**2+y[o+T]**2+y[o+2*T]**2+y[o+3*T]**2;e[b*T+t]+=w;s+=w}E[j]+=s;const r=n.f32(rp,4*K),w=Math.sqrt(s),a=Math.atan2(Math.sqrt(r[4*j+1]),Math.sqrt(r[4*j]));A[j].push([a,w])}}
    if(k%128==0)prog(.5+.5*k/NB)}
  n.volta(mk);const te=E.reduce((a,b)=>a+b,0)||1;return{R,K,modo,peso:[...E].map(v=>v/te),dif:diferenca(Ev,T,B),nit:nitidez(A),pos:A.map(l=>{let s=0,w=0;for(const[a,p]of l){s+=a*p;w+=p}return w?Math.round((s/w/(Math.PI/4)-1)*100)/100:0})}}
// as partes ficam mesmo em lugares diferentes? distância entre as posições, comparada com o quanto cada uma varia de uma nota para outra
function nitidez(A){const q=A.map(l=>{let s=0,w=0;for(const[a,p]of l){s+=a*p;w+=p}const m=s/w;let v=0;for(const[a,p]of l)v+=p*(a-m)**2;return[m,Math.sqrt(v/w)]});let mn=99;for(let i=1;i<q.length;i++)mn=Math.min(mn,Math.abs(q[i][0]-q[i-1][0])/(q[i][1]+q[i-1][1]+.02));return mn}
// 0: as partes sobem e descem juntas (é o mesmo instrumento aberto no estéreo); 1: cada uma toca a sua parte
function diferenca(Ev,T,B){let s=0,w=0;const L=(e,b)=>{const v=new Float64Array(T);let m=0;for(let t=0;t<T;t++)m+=e[b*T+t];m=m/T*1e-3+1e-14;let q=0;for(let t=0;t<T;t++){v[t]=Math.log(e[b*T+t]+m);q+=v[t]}q/=T;for(let t=0;t<T;t++)v[t]-=q;return v};
  for(let i=0;i<Ev.length;i++)for(let j=i+1;j<Ev.length;j++)for(let b=0;b<B;b++){let ei=0,ej=0;for(let t=0;t<T;t++){ei+=Ev[i][b*T+t];ej+=Ev[j][b*T+t]}const p=Math.sqrt(ei*ej);if(!(p>0))continue;const x=L(Ev[i],b),y=L(Ev[j],b);let xy=0,xx=0,yy=0;for(let t=0;t<T;t++){xy+=x[t]*y[t];xx+=x[t]*x[t];yy+=y[t]*y[t]}s+=p*xy/Math.sqrt(xx*yy+1e-12);w+=p}return w?Math.max(0,Math.min(1,1-s/w)):0}
// aplica a divisão na faixa inteira (ou num trecho, para ouvir antes)
export async function aplicar(bl,n,{chave,faixa,tam,a=0,z=tam,novas,destino=chave},ap,prog=()=>{},solta=null){n.volta(n.zero??=n.marca());const{R,K,modo}=ap,tl=new Tela(n),lt=new Leitor(bl,chave,faixa,tam),g=solta?null:novas.map(k=>new Gravador(bl,destino,k)),W=192,CT=modo=='tocado'?24:0,T=W+2*CT,X=new Float32Array(NB*4*T),Y=Array.from({length:K-1},()=>new Float32Array(NB*4*T)),mk=n.marca(),xp=n.aloc(4*T),vp=n.aloc(K*T),rp=n.aloc(4*K),yp=n.aloc(4*T*K),M=new Float32Array(T),PS=W*HP,L=PS+NF,ac=Array.from({length:K-1},()=>[new Float32Array(L),new Float32Array(L)]);
  // o primeiro quadro começa antes do trecho: assim todo ponto recebe as quatro janelas que se sobrepõem
  for(let p=a-(NF-HP);p<z;p+=PS){const ini=p-CT*HP,x=await lt.trecho(ini,(T-1)*HP+NF);let q=0;for(let i=0;i<x.length;i+=7)q+=x[i]*x[i];const vazio=q/x.length*7<1;
    if(!vazio){tl.analisa(x,T,X);for(let k=0;k<NB;k++){n.f32(xp,4*T).set(X.subarray(k*4*T,(k+1)*4*T));n.f32(rp,4*K).set(R.subarray(k*K*4,(k+1)*K*4));parte(tl,modo,X,null,T,K,k,rp,xp,vp,M);tl.f.em_aplica(xp,T,K,rp,vp,modo=='tocado'?8:ITS,yp);const y=n.f32(yp,4*T*K);for(let j=0;j<K-1;j++)Y[j].set(y.subarray(j*4*T,(j+1)*4*T),k*4*T)}
      for(let j=0;j<K-1;j++)tl.sintetiza(Y[j],T,CT,CT+W,ac[j])}
    const i0=Math.max(0,a-p),i1=Math.min(PS,z-p),m=i1-i0;if(m>0){const S=[];const r=[new Float32Array(m),new Float32Array(m)];for(let i=0;i<m;i++){const o=2*(i0+i+CT*HP);r[0][i]=x[o]/ESC;r[1][i]=x[o+1]/ESC}
      for(let j=0;j<K-1;j++){const e=ac[j][0].slice(i0,i1),d=ac[j][1].slice(i0,i1);for(let i=0;i<m;i++){r[0][i]-=e[i];r[1][i]-=d[i]}S.push([e,d])}S.push(r);for(let j=0;j<K;j++)if(solta)solta(j,S[j]);else await g[j].poe(S[j][0],S[j][1])}
    for(const c of ac)for(const v of c){v.copyWithin(0,PS);v.fill(0,NF)}prog(Math.min(1,(p+PS-a)/(z-a)))}
  n.volta(mk);if(solta)return null;const f={};for(let j=0;j<K;j++)f[novas[j]]=await g[j].fim();return f}
// junta de volta as partes numa faixa só
export async function juntar(bl,{chave,partes,tam,nova},prog=()=>{}){const lt=partes.map(k=>new Leitor(bl,chave,k,tam)),g=new Gravador(bl,chave,nova);for(let p=0;p<tam;p+=BL){const m=Math.min(BL,tam-p),E=new Float32Array(m),D=new Float32Array(m);for(const l of lt){const x=await l.trecho(p,m);for(let i=0;i<m;i++){E[i]+=x[2*i]/32767;D[i]+=x[2*i+1]/32767}}await g.poe(E,D);prog((p+m)/tam)}return{[nova]:await g.fim()}}
