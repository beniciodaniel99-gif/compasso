// Compasso — andamento: do que a rede ouviu às batidas, aos compassos e ao BPM de cada trecho.
// Só contas, sem tela e sem banco de dados: roda no trabalhador, no Estúdio (quando a pessoa digita ou bate o BPM) e nos testes.
export const QB=50;const sig=x=>1/(1+Math.exp(-x)),med=a=>{const s=[...a].sort((x,y)=>x-y);return s[s.length>>1]};
// ---------- compassos ----------
// Quase toda música tem um compasso só; num medley, cada uma pode ter o dela. M: [{b, c, comp, terno}]: da batida b em diante (contada do compasso 1), que abre o compasso c, valem comp batidas por compasso.
// O último compasso antes de uma troca pode ficar curto: é o que falta da música que acaba
export const trocaEm=(M,v)=>{let k=0;while(M[k+1]&&M[k+1].b<=v+1e-6)k++;return k};
export const compEm=(M,v)=>M[trocaEm(M,v)];
export const barraDe=(M,v)=>{const s=compEm(M,v);return s.c+(v-s.b)/s.comp};
export const batidaDaBarra=(M,c)=>{let k=0;while(M[k+1]&&M[k+1].c<=c+1e-9)k++;const s=M[k],n=M[k+1],v=s.b+(c-s.c)*s.comp;return n&&v>n.b?n.b:v};
// tempo 1 mais perto de v, o último até v e o primeiro depois de v
export const umPerto=(M,v)=>{const k=trocaEm(M,v),s=M[k],n=M[k+1],x=s.b+Math.round((v-s.b)/s.comp)*s.comp;return n&&(x>n.b||n.b-v<=Math.abs(v-x))?n.b:x};
export const umAte=(M,v)=>{const s=compEm(M,v);return s.b+Math.floor((v-s.b)/s.comp+1e-9)*s.comp};
export const umDepois=(M,v)=>{const k=trocaEm(M,v),s=M[k],n=M[k+1],x=s.b+(Math.floor((v-s.b)/s.comp+1e-9)+1)*s.comp;return n&&x>n.b?n.b:x};
// altura no compasso: 0 é o tempo 1
export const alturaDe=(M,v)=>{const s=compEm(M,v);return((v-s.b)%s.comp+s.comp)%s.comp};
// monta M a partir das trocas [{b, comp, terno}], sem as que não mudam nada. null: a música tem um compasso só
export function montaCompassos(comp,terno,L){const o=[{b:0,c:0,comp,terno:!!terno}];let vale=false;for(const x of[...L].sort((p,q)=>p.b-q.b)){const u=o[o.length-1],d=x.b-u.b;if(!(x.b>0)||d<1)continue;if(x.comp!=u.comp||!x.terno!=!u.terno||d%u.comp)vale=true;o.push({...x,terno:!!x.terno,c:u.c+Math.ceil(d/u.comp-1e-9)})}return vale?o:null}
// numa grade g, g.mt: [{t, comp, terno}], os segundos em que o compasso troca. Compasso no segundo t, e o seguinte que troca
const mtEm=(g,t)=>{let x=null;for(const q of g.mt||[])if(q.t<=t+.05)x=q;return x},compT=(g,t)=>mtEm(g,t)?.comp||g.comp,trocaT=(g,t)=>(g.mt||[]).find(q=>q.t>t+.05)?.t??1e9;
// ---------- batidas: caminho mais provável, com andamento que só muda se a música mudar ----------
// Z: {de, lim}: em cada quadro, a zona; em cada zona, o menor e o maior intervalo entre batidas. É o caso do medley, com um andamento por música
export function trilha(B,lo=16,hi=80,alvo=0,Z=null){const T=B.length,p=Float32Array.from(B,sig),e1=new Float32Array(T),ac=new Float64Array(T+1),nt=hi-lo+1;
  for(let t=0;t<T;t++){e1[t]=Math.log(Math.max(.02,p[t],t?p[t-1]:0,t<T-1?p[t+1]:0));ac[t+1]=ac[t]+Math.log(1-Math.min(.98,p[t]))}
  const S=new Float32Array(T*nt).fill(-1e9),Vm=new Int16Array(T*nt).fill(-1),pen=[];for(let a=0;a<nt;a++){pen.push(new Float32Array(nt));for(let b=0;b<nt;b++)pen[a][b]=90*Math.abs((a+lo)/(b+lo)-1)}
  const pr=i=>alvo?0:-3*Math.log2(60*QB/(i+lo)/85)**2;
  for(let t=0;t<T;t++){const z=Z?Z.de[t]:0,i0=Z?Z.lim[z][0]-lo:0,i1=Z?Z.lim[z][1]-lo+1:nt;for(let i=i0;i<i1;i++){const d=i+lo,u=t-d;if(u<0){S[t*nt+i]=e1[t]+pr(i)+ac[Math.max(0,t-2)];continue}
    const meio=ac[Math.max(u+3,t-2)]-ac[u+3];let m=-1e9,q=-1;const r=u*nt;/* na divisa entre duas zonas o andamento muda de uma vez */if(Z&&Z.de[u]!=z){const[a,b]=Z.lim[Z.de[u]];for(let j=a-lo;j<=b-lo;j++){const v=S[r+j]-4;if(v>m){m=v;q=j}}}
    else for(let j=Math.max(i0,i-14);j<Math.min(i1,i+15);j++){const v=S[r+j]-pen[i][j];if(v>m){m=v;q=j}}S[t*nt+i]=m+meio+e1[t];Vm[t*nt+i]=q}}
  let b=-1e9,t=0,i=0;for(let u=Math.max(0,T-hi);u<T;u++)for(let j=0;j<nt;j++)if(u+j+lo>=T-2&&S[u*nt+j]>b){b=S[u*nt+j];t=u;i=j}
  const o=[];while(t>=0){o.push(t);const j=Vm[t*nt+i],d=i+lo;if(j<0)break;t-=d;i=j}o.reverse();
  // posição fina: pico do sinal original em volta de cada batida
  return o.map(k=>{let m=k;for(let j=k-2;j<=k+2;j++)if(j>=0&&j<T&&B[j]>B[m])m=j;if(p[m]<.12)return{t:k/QB,p:p[m]||0};const a=B[m-1]??B[m],c=B[m+1]??B[m],q=a-2*B[m]+c,f=q<0?Math.max(-.5,Math.min(.5,.5*(a-c)/q)):0;return{t:(m+f)/QB,p:p[m]}})}
// grade fixa que melhor explica as batidas ouvidas; dentro = parte delas que cai na grade
export function fixar(bt){if(bt.length<12)return null;const W=bt.reduce((s,b)=>s+b.p,0)||1,p0=med(bt.slice(1).map((b,i)=>b.t-bt[i].t)),n=bt.length,meio=bt[n>>1].t;let best=null;
  for(let k=-900;k<=900;k++){const per=p0*(1+k*3e-5);let x=0,y=0;for(const b of bt){const a=2*Math.PI*(b.t-meio)/per;x+=b.p*Math.cos(a);y+=b.p*Math.sin(a)}const c=Math.hypot(x,y);if(!best||c>best.c)best={c,per,a:meio+Math.atan2(y,x)/2/Math.PI*per}}
  let{per,a}=best;const err=b=>{const x=(b.t-a)/per;return(x-Math.round(x))*per};
  for(let r=0;r<4;r++){let S=0,X=0,Y=0,XX=0,XY=0;for(const b of bt){if(Math.abs(err(b))>.045)continue;const i=Math.round((b.t-a)/per);S+=b.p;X+=b.p*i;Y+=b.p*b.t;XX+=b.p*i*i;XY+=b.p*i*b.t}const d=S*XX-X*X;if(!(d>0))break;const q=(S*XY-X*Y)/d;if(Math.abs(q/per-1)>.004)break;per=q;a=(Y-per*X)/S}
  return{per,a,dentro:bt.reduce((s,b)=>s+(Math.abs(err(b))<.045?b.p:0),0)/W}}
// a grade fixa vale para o trecho inteiro? Num medley, a parte maior pode caber nela e a menor, com batidas claras noutro andamento, não
const firme=(bt,g)=>{if(!g||g.dentro<.78)return false;let de=null;for(let i=0;i+16<=bt.length;i+=8){let s=0,n=0;for(let k=i;k<i+16;k++){const b=bt[k],x=(b.t-g.a)/g.per;s+=b.p;if(Math.abs(x-Math.round(x))*g.per<.045)n+=b.p}/* no mesmo andamento e fora do lugar é só contratempo */if(s>7&&n<.5*s&&Math.abs((bt[i+15].t-bt[i].t)/15/g.per-1)>.03){de??=bt[i].t;if(bt[i+15].t-de>28)return false}else de=null}return true};
// intervalo que ocupa mais tempo entre as batidas a e z, em quadros
const modo=(bt,a=1,z=bt.length)=>{const h=new Map();for(let i=Math.max(1,a);i<z;i++){const d=bt[i].t-bt[i-1].t,k=Math.round(24*Math.log2(d));h.set(k,(h.get(k)||0)+d*(.2+bt[i].p))}let bk=0,bv=-1;for(const[k]of h){const v=[-2,-1,0,1,2].reduce((s,j)=>s+(h.get(k+j)||0)*(j?.8:1),0);if(v>bv){bv=v;bk=k}}return QB*2**(bk/24)};
const faixa=(d,k=.2)=>[Math.max(10,Math.floor(d*(1-k))),Math.ceil(d*(1+k*1.25))];
// ---------- um pulso por música ----------
// Uma música tem um pulso só: metade e dobro são o mesmo andamento contado de outro jeito. Num medley, um trecho longo e firme tem outro pulso,
// e o principal não explica as batidas dele. Devolve as zonas, cada uma com as próprias batidas
export function pulso(B){const T=B.length,bt=trilha(B,16,80),d=modo(bt),k=bt.map((b,i)=>i?Math.log2((b.t-bt[i-1].t)*QB/d):0);if(!k.some(v=>Math.abs(v)>.3))return[{b:bt}];
  const so=trilha(B,...faixa(d),1),NE=24,cr=v=>(v-Math.floor(v))*NE,conta=k.map(v=>Math.abs(v)<=.3||Math.abs(v-Math.round(v))<.13);
  // estado 0: o pulso principal; os outros: um andamento diferente, sem distinguir metade e dobro. Trocar de estado custa como 7 batidas fora do lugar
  let f=new Float64Array(NE+1);const V=[];for(let i=1;i<k.length;i++){let m=0;for(let s=1;s<=NE;s++)if(f[s]<f[m])m=s;const g=new Float64Array(NE+1),v=new Uint8Array(NE+1),c=cr(k[i]);for(let s=0;s<=NE;s++){const t=f[m]+7<f[s];v[s]=t?m:s;const x=Math.abs(((c-s+NE*1.5)%NE)-NE/2);g[s]=(t?f[m]+7:f[s])+(s?(s<4||s>20?9:x<2.2?0:1):conta[i]?0:1)}V.push(v);f=g}
  let s=0;for(let q=1;q<=NE;q++)if(f[q]<f[s])s=q;const e=new Uint8Array(k.length);for(let i=k.length-1;i>0;i--){e[i]=s;s=V[i-1][s]}e[0]=e[1]||0;
  // quanto cada caminho explica o que a rede ouviu, por segundo
  const p=Float32Array.from(B,sig),prova=(l,a,z)=>{let v=0,j=0;const q=new Uint8Array(T+3);for(const b of l){const t=Math.round(b.t*QB);if(t<a||t>=z)continue;v+=Math.log(Math.max(.02,p[t]||0,p[t-1]||0,p[t+1]||0));for(let u=-2;u<3;u++)if(t+u>=0)q[t+u]=1}for(let t=a;t<z;t++)if(!q[t])v+=Math.log(1-Math.min(.98,p[t]));return v*QB/(z-a)};
  // quantas batidas do caminho mais lento caem em batidas do mais rápido: na mesma música contada em dobro, quase todas
  const casa=(a,z)=>{const f=l=>l.filter(b=>b.t*QB>=a&&b.t*QB<z).map(b=>b.t);let x=f(bt),y=f(so);if(x.length>y.length)[x,y]=[y,x];let j=0,n=0;for(const t of x){while(j<y.length-1&&y[j+1]<=t)j++;if(Math.min(Math.abs(t-y[j]),Math.abs((y[j+1]??1e9)-t))<.07)n++}return n/Math.max(1,x.length)};
  // três por dois ou quatro por três do pulso principal, sem firmeza: é a mesma música com outra levada. Outra música tem batidas fortes e regulares do começo ao fim do trecho
  const levada=(a,z)=>{const x=bt.filter(b=>b.t*QB>=a&&b.t*QB<=z),r=(x[x.length-1].t-x[0].t)/(x.length-1)*QB/d;return[1.5,2/3,4/3,.75].some(q=>Math.abs(r/q-1)<.03)&&(x.reduce((s,b)=>s+b.p,0)<.8*x.length||!((fixar(x)?.dentro||0)>.7))};
  const L=[],oit=k.map(v=>Math.round(v)),grupo=i=>e[i]||(Math.abs(k[i])>.3&&conta[i]?100+oit[i]:0);for(let i=1;i<e.length;){const s=grupo(i);let j=i+1,u=i;for(;j<e.length;j++){if(grupo(j)==s)u=j;else if(j-u>6||e[j]!=e[i])break}j=u+1;const a=Math.round(bt[i-1].t*QB),z=Math.round(bt[j-1].t*QB);if(s&&z-a>=18*QB&&(s<50?prova(bt,a,z)-prova(so,a,z)>LIM&&!levada(a,z):casa(a,z)<.7))L.push({a,z,d:modo(trilha(B.subarray(a,z),16,80))});i=j}
  if(!L.length)return[{b:so}];
  // entre duas zonas novas, um resto curto do principal não vira zona
  const Z=[];for(const x of L){const u=Z[Z.length-1],v=u?u.z:0;if(x.a-v>=12*QB){Z.push({a:v,z:x.a,d})}else if(u)u.z=x.a=Math.round((x.a+v)/2);else x.a=0;Z.push(x)}{const u=Z[Z.length-1];if(T-u.z>=12*QB)Z.push({a:u.z,z:T,d});else u.z=T}
  const de=new Uint8Array(T);Z.forEach((x,i)=>{x.lim=faixa(x.d);de.fill(i,i?Math.min(T,Math.round(x.a+x.d*.4)):0,T)});const lim=Z.map(x=>x.lim),tudo=trilha(B,Math.min(...lim.map(x=>x[0])),Math.max(...lim.map(x=>x[1])),1,{de,lim});
  const R=Z.map(()=>({b:[]}));for(const b of tudo)R[de[Math.min(T-1,Math.round(b.t*QB))]].b.push(b);return R.filter(x=>x.b.length>7)}
const LIM=1;
// Dentro de um pulso só, o andamento ainda pode dar um degrau: 72 numa parte e 62 na outra, por exemplo. Cada patamar longo vira uma zona.
// Banda ao vivo que acelera ou segura aos poucos continua numa zona livre
export function degraus(bt){const n=bt.length-1;if(n<50)return[bt];const l=bt.slice(1).map((b,i)=>Math.log2(b.t-bt[i].t)),x=l.map((_,i)=>med(l.slice(Math.max(0,i-3),i+4))),A=[0],Q=[0];for(const v of x){A.push(A[A.length-1]+v);Q.push(Q[Q.length-1]+v*v)}
  const K=new Float64Array(n+1).fill(1e18),V=new Int32Array(n+1);K[0]=-14;for(let j=20;j<=n;j++)for(let i=0;i<=j-20;i++){if(K[i]>1e17||bt[j].t-bt[i].t<16)continue;const s=A[j]-A[i],c=K[i]+14+(Q[j]-Q[i]-s*s/(j-i))/8e-4;if(c<K[j]){K[j]=c;V[j]=i}}
  if(K[n]>1e17)return[bt];const c=[n];while(c[0]>0)c.unshift(V[c[0]]);const an=k=>Math.log2((bt[c[k+1]].t-bt[c[k]].t)/(c[k+1]-c[k]));
  for(;;){let m=1e9,q=-1;for(let k=0;k<c.length-2;k++){const d=Math.abs(an(k)-an(k+1));if(d<m){m=d;q=k}}if(q<0||m>.055)break;c.splice(q+1,1)}
  return c.slice(1).map((z,k)=>bt.slice(k?c[k]:0,k==c.length-2?undefined:z))}
// Transforma as batidas ouvidas num trecho em grade: fixa quando cabem numa, livre quando a banda oscila. q: {b, a, z, g, fixa}; pri, ult: é o primeiro ou o último trecho da música.
// pedido: BPM que a pessoa disse; mant: a grade tem de ficar nele
function assentar(q,pri,ult,dur,ve,pedido=null,mant=false){if(q.fixa){let g=q.g,b=mant?pedido:60/g.per;const meio=(q.a+q.z)/2,raio=(q.z-q.a)/2;
    // andamento de estúdio costuma ser número redondo: arredonda se nem no fim do trecho faz diferença audível
    if(!mant)for(const[r,tol]of[...(pedido?[[pedido,.045]]:[]),[Math.round(b),.045],[Math.round(b*2)/2,.03]]){if(Math.abs(60/r-g.per)*(raio/g.per)<tol){const j=Math.round((meio-g.a)/g.per);g={...g,per:60/r,a:g.a+j*g.per-j*60/r};b=r;break}}
    // ajuste fino pelo ataque dos instrumentos, no máximo 30 ms
    const ini=a=>pri?a-Math.floor(a/g.per)*g.per:a+Math.ceil((q.a-.4*g.per-a)/g.per)*g.per,ate=ult?dur:q.z-.5*g.per,nota=a=>{let s=0;for(let t=ini(a);t<ate;t+=g.per)s+=Math.min(6,ve(t));return s};let me=nota(g.a)*1.04,ma=0;for(let j=-15;j<=15;j++){const v=nota(g.a+j*.002);if(v>me){me=v;ma=j*.002}}g.a+=ma;q.bpm=b;
    const t0=ini(g.a);q.T=[];for(let i=0;t0+i*g.per<ate;i++)q.T.push(t0+i*g.per)}
  else{ // andamento livre: segue as batidas ouvidas, com o mesmo ajuste fino para todas
    const bt=q.b;let me=-1,ma=0;for(let j=-15;j<=15;j++){let s=j?0:.04;for(const b of bt)s+=Math.min(6,ve(b.t+j*.002))*b.p;if(!j)s*=1.04;if(s>me){me=s;ma=j*.002}}const t=bt.map(b=>b.t+ma);q.T=t.map((v,i)=>i<2||i>t.length-3?v:(t[i-2]+2*t[i-1]+3*v+2*t[i+1]+t[i+2])/9);q.bpm=60/med(q.T.slice(1).map((b,i)=>b-q.T[i]))}
  return q}
// Trecho sem batida clara (introdução só com pad ou voz, por exemplo): o andamento achado ali é palpite. Vale o do vizinho em que a rede ouve bem
function vizinho(B,L){const f=l=>l.reduce((s,b)=>s+b.p,0)/l.length,d=l=>(l[l.length-1].t-l[0].t)/(l.length-1)*QB,fr=L.map(f);if(L.length<2||!fr.some(x=>x<.5)||!fr.some(x=>x>=.6))return L;const a=Math.round(L[0][0].t*QB),u=L[L.length-1],z=Math.min(B.length,Math.round((u[u.length-1].t+1)*QB)),x=B.subarray(a,z),de=new Uint8Array(z-a),lim=[];
  L.forEach((l,i)=>{let v=l,k=.2;if(fr[i]<.5){const n=[L[i+1],L[i-1]].filter(q=>q&&f(q)>=.6).sort((p,q)=>q.length-p.length)[0];if(n){v=n;k=.04}}lim.push(faixa(d(v),k));de.fill(i,i?Math.round(l[0].t*QB)-a+3:0)});const t=trilha(x,Math.min(...lim.map(q=>q[0])),Math.max(...lim.map(q=>q[1])),1,{de,lim}).map(b=>({p:b.p,t:b.t+a/QB}));return t.length>7?degraus(t):L}
// ---------- trecho calmo ----------
// Sem bateria (um verso só com teclado e voz, por exemplo), a rede quase não ouve batida, e o caminho mais provável sai torto: 130 aqui, 190 ali. O que dá para afirmar é o andamento dos vizinhos em que ela ouve bem.
// Nesses pedaços as batidas passam a ser espaçadas por igual, no andamento do vizinho, de uma batida clara até a outra. Trecho calmo que tem um pulso regular, dele mesmo, fica como foi ouvido.
// refeitos: recebe [de, até], em segundos, de cada pedaço refeito
const parelho=d=>{if(d.length<8)return true;const m=med(d);let s=0,q=0;for(const x of d){q+=x;if(Math.abs(Math.log2(x/m))<.09)s+=x}return s>.7*q};
function calmos(B,Q,refeitos){const p=Float32Array.from(B,sig),pico=t=>{const i=Math.round(t*QB);let m=0;for(let j=-2;j<=2;j++)if(p[i+j]>m)m=p[i+j];return m};
  // contraste: quanto a batida é mais clara que o meio entre ela e a seguinte. Sem pulso, os dois são quase iguais. Trecho que cabe todo numa grade só não tem o que corrigir
  const L=Q.flatMap((q,z)=>{const f=firme(q.b,fixar(q.b));return q.b.map((b,i)=>{const n=q.b[i+1]??q.b[i-1];return{...b,z,f,c:b.p-(n?pico((b.t+n.t)/2):0)}})}),n=L.length;if(n<40)return Q;const ac=[0];for(const b of L)ac.push(ac[ac.length-1]+b.c);
  const cl=L.map((b,i)=>{const a=Math.max(0,i-4),z=Math.min(n,i+5);return b.f||(ac[z]-ac[a])/(z-a)>.45}),tira=(v,min)=>{for(let i=0,j;i<n;i=j){for(j=i;j<n&&cl[j]==cl[i];)j++;if(cl[i]==v&&i&&j<n&&L[j-1].t-L[i].t<min)cl.fill(!v,i,j)}};
  // um respiro curto não conta, nem um instante claro no meio do trecho calmo
  tira(false,8);tira(true,5);if(!cl.includes(true)||!cl.includes(false))return Q;
  const dist=(a,z)=>{const o=[];for(let i=a+1;i<z;i++)o.push(L[i].t-L[i-1].t);return o},/* um pulso dele mesmo: regular e ouvido com alguma clareza, ou por muito tempo, ou no andamento de um vizinho. Fora isso, vinte segundos regulares podem ser acaso */proprio=(a,z)=>{const d=dist(a,z);if(d.length<8)return true;if(!parelho(d))return false;if((ac[z]-ac[a])/(z-a)>=.35||L[z-1].t-L[a].t>=40)return true;let i=a,j=z;while(i>0&&cl[i-1])i--;while(j<n&&cl[j])j++;const m=med(d);return[[i,a],[z,j]].some(([p,q])=>q-p>8&&[1,2,.5].some(k=>Math.abs(m/med(dist(p,q))/k-1)<.05))};
  const X=[];for(let i=0,j;i<n;i=j){for(j=i;j<n&&cl[j]==cl[i];)j++;if(!cl[i]&&!proprio(i,j)){X.push([i,j]);refeitos.push([L[i].t,L[j-1].t])}}if(!X.length)return Q;
  // pedaços que ficam: as zonas de antes, cortadas só onde há trecho a refazer
  const P=[];let u=0;const guarda=(a,z)=>{const o=[];for(let i=a,j;i<z;i=j){for(j=i;j<z&&L[j].z==L[i].z;)j++;const b=L.slice(i,j).map(({t,p})=>({t,p})),w=o[o.length-1];/* sobra pequena demais para ser zona vai com a do lado */if(w&&(b.length<12||w.length<12))w.push(...b);else o.push(b)}P.push(o.filter(b=>b.length>7).map(b=>{const g=fixar(b);return{b,g,click:!!g&&g.dentro>.85&&firme(b,g)&&b[b.length-1].t-b[0].t>25}}))};
  for(const[a,z]of X){guarda(u,a);u=z}guarda(u,n);
  // andamento junto da emenda; se ali ele está torto, o do pedaço todo
  const ivs=b=>b.slice(1).map((x,i)=>x.t-b[i].t),passo=(q,fim)=>{if(q.click)return q.g.per;const d=ivs(fim?q.b.slice(-17):q.b.slice(0,17));return parelho(d)?med(d):med(ivs(q.b))},igual=(a,b,k)=>Math.abs(a/b-1)<k,O=[...P[0]],/* quanto do tempo dele tem o mesmo andamento */certeza=q=>{if(q.click)return 1;const d=ivs(q.b),m=med(d);let s=0,t=0;for(const x of d){t+=x;if(Math.abs(Math.log2(x/m))<.09)s+=x}return s/t};
  X.forEach(([a,z],k)=>{const E=O[O.length-1],D=P[k+1][0],resto=P[k+1].slice(1);if(!E&&!D){O.push(...P[k+1]);return}let t0=E?E.b[E.b.length-1].t:null,t1=D?D.b[0].t:null;let pe=E&&passo(E,true),pd=D&&passo(D),per=pe||pd,lado=E?'e':'d';
    if(E&&D){
      // a mesma contagem antes e depois: quem toca com click atravessa o trecho calmo sem sair dela
      if((E.click||D.click)&&igual(pe,pd,.012)){const f=(E.click?E:D).g.per,g=fixar([...E.b,...D.b]);if(g&&g.dentro>.85&&igual(g.per,f,.003)){E.b.push(...D.b);E.g=g;E.click=true;O.push(...resto);return}}
      const ce=certeza(E),cd=certeza(D);if(igual(pe,pd,.06)&&Math.abs(ce-cd)<.2)per=(pe+pd)/2;else if(Math.abs(ce-cd)>=.2){/* um dos vizinhos também está meio torto: vale o outro */if(cd>ce){per=pd;lado='d'}else per=pe}else{/* vizinhos diferentes: vale o andamento que explica melhor o pouco que se ouve ali */const b0=Math.round(t0*QB),b1=Math.round(t1*QB),Y=B.subarray(b0,b1),prova=d=>{const l=trilha(Y,Math.max(8,Math.floor(d*QB*.97)),Math.ceil(d*QB*1.03),1);let v=0;for(const x of l)v+=x.p-pico(b0/QB+x.t+d/2);return v*d};if(prova(pd)>prova(pe)){per=pd;lado='d'}else per=pe}}
    // vizinho torto, com andamento parecido: as batidas dele são procuradas de novo, perto desse andamento
    for(const q of[E,D]){if(!q||q.click||certeza(q)>.7||!igual(passo(q,q==E),per,.2))continue;const a=Math.max(0,Math.round(q.b[0].t*QB)-2),l=trilha(B.subarray(a,Math.round(q.b[q.b.length-1].t*QB)+3),Math.max(8,Math.floor(per*QB*.94)),Math.ceil(per*QB*1.06),1).map(x=>({t:x.t+a/QB,p:x.p}));if(l.length>7){q.b=l;q.g=null;q.refeito=true}}t0=E?E.b[E.b.length-1].t:null;t1=D?D.b[0].t:null;if(E)pe=passo(E,true);if(D)pd=passo(D);
    if(lado=='e'&&E.click&&!(D&&igual(pe,pd,.06)&&!D.click)){O.push(...P[k+1]);return}if(lado=='d'&&D.click){if(E)D.desde=t0+.6*per;O.push(...P[k+1]);return}
    const m=[],ini=E?t0:Math.max(0,L[0].t),fim=D?t1:L[n-1].t+per;if(E&&D){const c=Math.max(1,Math.round((t1-t0)/per));for(let i=1;i<c;i++)m.push({t:t0+i*(t1-t0)/c,p:.3})}else if(E)for(let t=t0+per;t<fim-.4*per;t+=per)m.push({t,p:.3});else for(let t=t1-per;t>-.02;t-=per)m.unshift({t:Math.max(0,t),p:.3});
    // o trecho refeito fica com o vizinho do mesmo andamento que não tem click; entre dois com click, é um trecho só dele
    if(E&&!E.click&&igual(pe,per,.06)){E.b.push(...m);E.g=null;E.refeito=true;O.push(...P[k+1])}else if(D&&!D.click&&igual(pd,per,.06)){D.b.unshift(...m);D.g=null;D.refeito=true;O.push(...P[k+1])}else{if(m.length>7)O.push({b:m,g:null,refeito:true});O.push(...P[k+1])}});
  // emenda de poucos segundos, quando a banda volta: vai com o trecho refeito ao lado, que tem quase o mesmo andamento
  for(let i=1;i<O.length;i++){const x=O[i-1],y=O[i],s=q=>q.b[q.b.length-1].t-q.b[0].t;if(x.click||y.click||!(x.refeito||y.refeito)||Math.min(s(x),s(y))>16||!igual(passo(x),passo(y),.08))continue;x.b.push(...y.b);x.g=null;x.refeito=true;O.splice(i--,1)}
  return O.map(({b,g,click,desde,refeito})=>({b,...(desde!=null?{desde}:{}),...(click?{g,fixa:true}:refeito?{g:fixar(b),fixa:false}:{})}))}
// ---------- grade: batidas, compassos e BPM de cada trecho ----------
// {B,D}: batida e tempo 1 ouvidos em cada 20 ms; ve(t): força do ataque dos instrumentos; dur: segundos. novo(T): quanto o acorde muda em cada batida.
// op: {bpm, fixa, comp, terno, um} impostos pela pessoa
export function andamento({B,D},ve,dur,op={},novo=T=>T.map(()=>0)){const perto=(a,b)=>Math.abs(a/b-1)<.006;
  let Q;if(op.bpm){const d=60*QB/op.bpm;Q=[{b:trilha(B,Math.max(10,Math.floor(d*.9)),Math.ceil(d*1.1),1)}]}else Q=pulso(B).flatMap(q=>{if(firme(q.b,fixar(q.b)))return[q];return vizinho(B,degraus(q.b)).map(b=>({b}))});const refeitos=[];if(!op.bpm)Q=calmos(B,Q,refeitos);
  const tudo=Q.flatMap(q=>q.b);if(tudo.length<8)return dur>12?{nada:true}:null;const forca=tudo.reduce((s,b)=>s+b.p,0)/tudo.length;let ouvido=null;
  Q.forEach((q,k)=>{q.a=k?q.desde??q.b[0].t:0;q.z=Q[k+1]?Q[k+1].desde??Q[k+1].b[0].t:dur;if(!q.g){q.g=fixar(q.b);q.fixa=firme(q.b,q.g)}});const den=Q.reduce((s,q)=>s+(q.g?q.g.dentro:0)*(q.z-q.a),0)/Q.reduce((s,q)=>s+q.z-q.a,0);
  // silêncio, chuva ou fala: as batidas ouvidas são fracas e não formam um pulso
  if(forca<.08||!op.bpm&&forca<.55&&den<.5)return{nada:true};
  // a pessoa mandou manter o BPM dela: a grade fica nele, encaixada nas batidas; se elas indicam outro, avisa qual
  const mant=!!op.bpm&&!!op.fixa;if(mant){const q=Q[0],bt=q.b,g=q.g,per=60/op.bpm,l=g&&perto(g.per,per)?bt:bt.slice(0,8);let x=0,y=0;for(const b of l){const a=2*Math.PI*b.t/per;x+=b.p*Math.cos(a);y+=b.p*Math.sin(a)}
    if(l!=bt){const w=pulso(B).reduce((a,b)=>b.b.length>a.b.length?b:a),n=fixar(w.b),v=n&&60/n.per;if(v&&![1,2,.5,3,1/3].some(k=>perto(v*k,op.bpm)))ouvido=Math.round(v*10)/10}q.g={per,a:Math.atan2(y,x)/2/Math.PI*per,dentro:g?g.dentro:0};q.fixa=true}
  Q.forEach((q,k)=>assentar(q,!k,k==Q.length-1,dur,ve,op.bpm,mant));
  let T=Q.flatMap(q=>q.T);const maior=Q.reduce((a,q)=>q.z-q.a>a.z-a.a?q:a);let bpm=maior.bpm;
  // ---------- compasso e tempo 1 ----------
  const cv=X=>T.map(t=>{const i=Math.round(t*QB);let m=0;for(let j=-2;j<=2;j++)m=Math.max(m,X[i+j]!=null?sig(X[i+j]):0);return Math.min(.97,Math.max(.03,m))});let q1=cv(D);const nov=novo(T),dv=[];{let i=0;for(const q of Q){dv.push([i,i+q.T.length]);i+=q.T.length}}
  // o compasso é o mesmo na música toda; o tempo 1 é procurado em cada trecho, e só sai do lugar que já vinha quando o som indica com clareza
  const escolhe=Ms=>{let m=null;for(const M of Ms){let f=null;const vt=[];for(const[a,z]of dv){const g=new Float64Array(M);for(let p=0;p<M;p++){let v=0;for(let i=a;i<z;i++){const e=((i-p)%M+M)%M==0;v+=e?Math.log(q1[i])+1.2*nov[i]:Math.log(1-q1[i])-.8*nov[i]}g[p]=v}if(f){const b=f.indexOf(Math.max(...f)),w=[];for(let p=0;p<M;p++){w.push(f[b]-4>f[p]?b:p);g[p]+=f[w[p]]-(w[p]==p?0:4)}vt.push(w)}f=g}
    const s=Math.max(...f)+(M==4?.02*T.length:M==2?-.02*T.length:0);if(!m||s>m.s){const ps=[f.indexOf(Math.max(...f))];for(let k=vt.length-1;k>=0;k--)ps.unshift(vt[k][ps[0]]);m={s,M,ps}}}return m};
  let e=escolhe(op.comp?[op.comp]:[4,3,2,6]),comp=e.M,um=e.ps[0],terno=!!op.terno;if(op.um!=null)um=op.um;
  // seis por batida curta, ou três rápidas: é compasso composto, contado em grupos de três
  if(Q.length<2&&!op.comp&&!mant&&(comp==6&&bpm>100||comp==3&&bpm>150)){const gr=comp;T=T.filter((_,i)=>((i-um)%3+3)%3==0);um=0;bpm/=3;Q[0].bpm=bpm;q1=cv(D);terno=true;comp=2;if(gr==6){let m=-1;for(const p of[0,1]){let s=0;for(let i=p;i<T.length;i+=2)s+=Math.log(q1[i]);if(s>m||m==-1){m=s;um=p}}}}
  else if(!op.comp){ // cada batida dividida em três o tempo todo: 6/8 ou 12/8
    const em=t=>Math.max(ve(t-.012),ve(t),ve(t+.012));let d2=0,d3=0;T.forEach((t,i)=>{const p=(T[i+1]??t+60/bpm)-t;d2+=em(t+p/2)+.5*(em(t+p/4)+em(t+.75*p));d3+=em(t+p/3)+em(t+2*p/3)});terno=d3>d2*1.3&&bpm<100}
  const ritmo=[{b:0,bpm:Q[0].bpm,fixa:Q[0].fixa}];
  if(Q.length>1){let S=Q[0].T;Q.slice(1).forEach((q,k)=>{const[a]=dv[k+1];let f=0;while(((a+f-e.ps[k+1])%comp+comp)%comp)f++;const r=emendar(S,um,comp,q.T,f);S=r.T;ritmo.push({b:r.i-um,bpm:q.bpm,fixa:q.fixa})});T=S}
  return{T,um,comp,terno,bpm,fixa:Q.length<2&&Q[0].fixa,forca,confianca:maior.g?maior.g.dentro:0,ouvido,refeitos,ritmo:ritmo.map(x=>({...x,bpm:Math.round(x.bpm*1000)/1000}))}}
// Junta as batidas N, que começam noutro andamento, depois das batidas S. f: qual de N é o primeiro tempo 1. O compasso antes da emenda pode ficar incompleto:
// as batidas dele (ou as dos dois últimos) são espalhadas para o tempo 1 do trecho novo cair no começo de um compasso
export function emendar(S,um,comp,N,f){const al=N[f];let ld=S.length-1;const u=Math.min(8,S.length-1),passo=u>0?(S[S.length-1]-S[S.length-1-u])/u:.5;
  // batidas de antes que já passaram do começo do trecho novo não contam
  const A=S.filter(t=>t<N[0]-.45*Math.min(passo,N[1]-N[0]||passo)),J=[...A,...N.slice(0,f)];ld=J.length-1;while(ld>0&&(((ld-um)%comp+comp)%comp||J[ld]>al-.5*passo))ld--;if(((ld-um)%comp+comp)%comp)return{T:[...J,...N.slice(f)],i:J.length};
  let n=J.length-ld;if(n%comp){if(n<=comp/2&&ld>=comp){ld-=comp;n+=comp}let m=comp;for(let q=comp;q<=n+comp;q+=comp)if(Math.abs(Math.log(q/n))<Math.abs(Math.log(m/n)))m=q;const t0=J[ld],R=J.slice(0,ld);for(let i=0;i<m;i++)R.push(t0+(al-t0)*i/m);return{T:[...R,...N.slice(f)],i:R.length}}
  return{T:[...J,...N.slice(f)],i:J.length}}
// a mesma emenda numa grade com mais de um compasso. t0: segundo em que o trecho novo começava antes da mudança; o compasso de antes dele é que se fecha
const cola=(g,S,u,N,f,t0,L)=>{const q=mtEm(g,t0-.1);if(!q)return emendar(S,u,g.comp,N,f);/* a troca que coincide com o começo de um trecho anda com ele. L: os trechos já recolocados */const x=L?g.ritmo.findIndex((r,j)=>j&&Math.abs(g.T[r.b+g.um]-q.t)<.05):-1;let i=0;if(L?.[x])i=L[x].b+u;else S.forEach((t,k)=>{if(Math.abs(t-q.t)<Math.abs(S[i]-q.t))i=k});return emendar(S,i,q.comp,N,f)};
// ---------- a pessoa diz o BPM ----------
// Instantes batidos junto com a música: andamento, primeira batida e quanto a mão variou (em parte da batida). Batida esquecida, dobrada ou fora do lugar não estraga a conta
export function deToques(t){if(t.length<3)return null;const m=med(t.slice(1).map((x,i)=>x-t[i]));let P=[[0,t[0]]],u=t[0],i=0;for(const x of t.slice(1)){const n=Math.round((x-u)/m);if(n<1)continue;i+=n;u=x;P.push([i,x])}
  let per=m,t0=t[0],dv=0;for(let v=0;v<3&&P.length>2;v++){let S=0,X=0,Y=0,XX=0,XY=0;for(const[a,b]of P){S++;X+=a;Y+=b;XX+=a*a;XY+=a*b}per=(S*XY-X*Y)/(S*XX-X*X);t0=(Y-per*X)/S;dv=Math.sqrt(P.reduce((s,[a,b])=>s+(b-t0-a*per)**2,0)/S)/per;const F=P.filter(([a,b])=>Math.abs(b-t0-a*per)<Math.max(.16*per,.05));if(F.length==P.length||F.length<3)break;P=F}
  return per>0?{per,t0,bpm:60/per,desvio:dv,n:P.length}:null}
// g: a grade de agora, {T, um, comp, ritmo:[{b,bpm,fixa}]} (b: batida em que o trecho começa, contada do compasso 1). k: o trecho a acertar.
// at: {B,D,N,ve}, o que a rede ouviu (batida, tempo 1, troca de acorde) e a força dos ataques, ou null. pede: {bpm} digitado ou {toques} em segundos (o primeiro é o tempo 1); exato: grade fixa no número, mesmo que a gravação oscile. um1: segundo de um tempo 1 que a pessoa já marcou. ref: {bpm, uns} do trecho antes de uma correção provisória.
// O número pedido diz onde procurar; quem dá a posição de cada batida é a gravação. Se ela não confirma o número, vale o que a pessoa disse
export function acertar(at,g,dur,k,pede){const{ritmo:R,T,um}=g,ini=k?T[R[k].b+um]:0,C=k?compT(g,ini):g.comp,troca=trocaT(g,ini),fim=R[k+1]?T[R[k+1].b+um]:dur,tq=pede.toques?deToques(pede.toques):null,v0=pede.bpm||tq?.bpm;if(!(v0>=30&&v0<=300))return null;let v=v0,per=60/v;const pri=!k,ult=!R[k+1],q={a:ini,z:fim};let seguiu=false,ouvido=null;
  if(at&&!pede.exato&&fim-ini>6){const a=Math.max(0,Math.round((ini-(k?per*.5:0))*QB)),z=Math.min(at.B.length,Math.round(fim*QB)),B=at.B.subarray(a,z),d=60*QB/v,b=trilha(B,Math.max(8,Math.floor(d*.93)),Math.ceil(d*1.08),1).map(x=>({p:x.p,t:x.t+a/QB}));
    // o que a gravação indica sozinha; metade, dobro e três contra um são outro jeito de contar o mesmo pulso
    const lv=trilha(B,16,80),gl=fixar(lv),bx=60*QB/modo(lv),bl=gl&&gl.dentro>.6&&Math.abs(60/gl.per/bx-1)<.04?60/gl.per:bx,o=Math.log2(v/bl),conta=[0,1,-1,1.585,-1.585].some(x=>Math.abs(o-x)<.06),prova=l=>{const p=x=>1/(1+Math.exp(-(at.B[x]??-9)));let s=0;const u=new Uint8Array(z-a+4);for(const x of l){const t=Math.round(x*QB);s+=Math.log(Math.max(.02,p(t),p(t-1),p(t+1)));for(let j=-2;j<3;j++)if(t-a+j>=0&&t-a+j<u.length)u[t-a+j]=1}for(let t=a;t<z;t++)if(!u[t-a])s+=Math.log(1-Math.min(.98,p(t)));return s*QB/(z-a)};
    if(b.length>7&&(conta||prova(b.map(x=>x.t))>prova(lv.map(x=>x.t+a/QB))-.8)){seguiu=true;q.b=b;
      q.g=fixar(q.b);q.fixa=firme(q.b,q.g);
      // batidas da pessoa no contratempo da grade: vale a mão dela. Atraso de fone sem fio não chega a tanto e não conta
      if(tq){let x=0,y=0,n=0;for(const t of pede.toques){let f;if(q.fixa)f=(t-q.g.a)/q.g.per;else{const j=b.findIndex(w=>w.t>t);if(j<1)continue;f=(t-b[j-1].t)/(b[j].t-b[j-1].t)}f*=2*Math.PI;x+=Math.cos(f);y+=Math.sin(f);n++}if(n>2&&Math.hypot(x,y)/n>.6&&Math.abs(Math.atan2(y,x)/2/Math.PI)>.4){q.b=b.map((w,i)=>({p:w.p,t:w.t+((b[i+1]?.t??w.t+per)-w.t)/2}));if(q.fixa)q.g={...q.g,a:q.g.a+q.g.per/2}}}
      assentar(q,pri,ult,dur,at.ve,v)}else if(!conta)ouvido=Math.round(bl*10)/10}
  if(!seguiu){ // grade fixa no número pedido, presa no que a pessoa bateu, no que a rede ouviu ou na batida que já estava lá
    let t0=tq?tq.t0:k?ini:T[um];/* a mão erra meio BPM para lá ou para cá, e andamento de estúdio costuma ser número redondo */if(tq&&!pede.exato)v=Math.round(v);per=60/v;if(!tq&&at){let x=0,y=0;for(let t=Math.round(ini*QB);t<Math.min(at.B.length,(ini+Math.min(30,fim-ini))*QB);t++){const p=1/(1+Math.exp(-at.B[t])),w=2*Math.PI*t/QB/per;x+=p*p*Math.cos(w);y+=p*p*Math.sin(w)}t0=Math.atan2(y,x)/2/Math.PI*per}
    q.T=[];q.bpm=v;q.fixa=true;const de=pri?0:ini-.4*per,ate=ult?dur:fim-.5*per;for(let t=t0+Math.ceil((de-t0)/per)*per;t<ate;t+=per)q.T.push(t)}
  if(q.T.length<2)return null;
  // tempo 1: a primeira batida da pessoa; sem ela, onde a rede ouve o 1 e onde ele já estava
  let f=0;const perto=x=>{let j=0;q.T.forEach((t,i)=>{if(Math.abs(t-x)<Math.abs(q.T[j]-x))j=i});return j%C};if(tq&&tq.t0<troca)f=perto(tq.t0);else if(!at||pede.um1!=null)f=perto(pede.um1??(k?ini:T[um]));else{const a0=pede.ref?.uns||T.filter((_,i)=>((i-um)%C+C)%C==0),s=new Float64Array(C),igual=Math.abs(q.bpm/(pede.ref?.bpm||R[k].bpm)-1)<.03;let j=0;q.T.forEach((t,i)=>{if(t>=troca)return;const e=Math.min(.97,Math.max(.03,1/(1+Math.exp(-Math.max(...[-2,-1,0,1,2].map(x=>at.D[Math.round(t*QB)+x]??-9))))));while(j<a0.length-1&&a0[j+1]<=t+.08)j++;const no=igual&&Math.abs((a0[j]??-9)-t)<.08,w=at.N?Math.max(...[-2,-1,0,1,2].map(x=>at.N[Math.round(t*QB)+x]??0)):0;for(let p=0;p<C;p++)s[p]+=(i%C==p?Math.log(e)+1.2*w:Math.log(1-e)-.8*w)+(no&&i%C==p?.8:0)});for(let p=1;p<C;p++)if(s[p]>s[f])f=p}
  let S,u=um;const N=[];if(k){const r=cola(g,T.slice(0,R[k].b+um),um,q.T,f,ini);S=r.T;N.push(...R.slice(0,k),{b:r.i-um,bpm:q.bpm,fixa:q.fixa})}else{S=q.T;u=f;N.push({b:0,bpm:q.bpm,fixa:q.fixa})}
  return{...depois(S,u,g,k,N),bpm:q.bpm,fixa:q.fixa,seguiu,ouvido,desvio:tq?.desvio}}
// recoloca os trechos que vêm depois do k, cada um com o próprio tempo 1
function depois(S,u,g,k,N){const{T,um,ritmo:R}=g;for(let j=k+1;j<R.length;j++){const r=cola(g,S,u,T.slice(R[j].b+um,R[j+1]?R[j+1].b+um:undefined),0,T[R[j].b+um],N);S=r.T;N.push({...R[j],b:r.i-u})}return{T:S,um:u,comp:g.comp,ritmo:N.map(x=>({...x,bpm:Math.round(x.bpm*1000)/1000}))}}
// a batida i (contada do compasso 1) passa a ser o tempo 1 do trecho k; os outros trechos ficam como estão
export function tempoUm(g,k,i,tras){const{T,um,ritmo:R}=g,C=k?compT(g,T[R[k].b+um]):g.comp,a=k?R[k].b+um:0,z=R[k+1]?R[k+1].b+um:T.length;let f=(((i+um-a)%C)+C)%C;if(!k)return depois(T.slice(0,z),f,g,0,[{...R[0],b:0}]);/* o 1 é antes do começo do trecho: ele ganha batidas para trás, no andamento dele, e ir e voltar dá no mesmo lugar */let X=T.slice(a,z);if((f>C/2||tras&&f)&&X.length>1){const p=X[1]-X[0];X=[...Array.from({length:C-f},(_,j)=>X[0]-(C-f-j)*p),...X];f=0}const r=cola(g,T.slice(0,a),um,X,f,T[a]);return depois(r.T,um,g,k,[...R.slice(0,k),{...R[k],b:r.i-um}])}
// trechos de uma grade livre que ainda não os tem anotados (música analisada por uma versão anterior): cada patamar de andamento é um
export function ritmoDe(T,um,comp,M=[{b:0,c:0,comp}]){const L=degraus(T.map(t=>({t,p:1}))),o=[];let i=0;L.forEach((l,k)=>{const b=k?umPerto(M,i-um):0,n=l.length-1;if(!k||b>o[o.length-1].b)o.push({b,bpm:Math.round(6000*n/(l[n].t-l[0].t))/100,fixa:false});i+=l.length});return o}
// metade ou dobro do BPM de um trecho, com as mesmas batidas: some uma em cada duas, ou entra uma no meio. O tempo 1 fica onde estava
export function multiplicar(g,k,f){const{T,um,ritmo:R}=g,C=g.comp,a=k?R[k].b+um:0,z=R[k+1]?R[k+1].b+um:T.length,x=T.slice(a,z),u=k?0:um,N=[];let p=0;if(f==2)x.forEach((t,i)=>{if(i==u)p=N.length;N.push(t);const s=x[i+1]??(R[k+1]?T[z]:null);if(s!=null)N.push((t+s)/2)});else x.forEach((t,i)=>{if((i-u)%2)return;if(i==u)p=N.length;N.push(t)});
  const q={bpm:R[k].bpm*f,fixa:R[k].fixa};if(!k)return depois(N,p%C,g,0,[{...q,b:0}]);const r=cola(g,T.slice(0,a),um,N,0,T[a]);return depois(r.T,um,g,k,[...R.slice(0,k),{...q,b:r.i-um}])}
// música lida antes de o app cuidar dos trechos calmos. at: o que a rede ouviu; g: a grade de agora. Devolve a grade com esses trechos refeitos, ou null: não há o que mudar, ou a pessoa já acertou à mão
export function semTortos(at,g,dur){if(g.mt||!at?.N||g.T.length<40)return null;const pico=t=>{const i=Math.round(t*QB);let m=0;for(let j=-2;j<=2;j++)m=Math.max(m,at.N[i+j]||0);return m},r=andamento(at,at.ve,dur,{comp:g.comp},T=>T.map(pico));if(!r||r.nada||!r.refeitos.length)return null;
  const dentro=t=>r.refeitos.some(([a,z])=>t>a-1&&t<z+1),perto=(L,t)=>{let a=0,z=L.length;while(a<z){const k=(a+z)>>1;if(L[k]<t)a=k+1;else z=k}return Math.min(Math.abs((L[a]??1e9)-t),Math.abs((L[a-1]??-1e9)-t))<.07},uns=q=>q.T.filter((_,i)=>((i-q.um)%q.comp+q.comp)%q.comp==0),igual=(A,L)=>{const f=A.filter(t=>!dentro(t));return!f.length||f.filter(t=>perto(L,t)).length>=.85*f.length};
  // onde a música tem batida clara, as duas leituras têm de concordar. No trecho calmo, a de agora tem de estar mesmo torta; se está certinha e fixa, foi a pessoa que acertou
  if(!igual(g.T,r.T)||!igual(uns(g),uns(r)))return null;let tortos=0;for(const[a,z]of r.refeitos){const l=g.T.filter(t=>t>a-.1&&t<z+.1);if(!parelho(l.slice(1).map((t,i)=>t-l[i])))tortos++;else if(g.ritmo?.findLast(x=>(g.T[x.b+g.um]??0)<=(a+z)/2)?.fixa)return null}return tortos?r:null}
// o que ficou guardado com a música, pronto para usar. x: {B, D, N, e, fr}
export const abrirBatidas=x=>({B:soltar(x.B),D:soltar(x.D),N:x.N?Float32Array.from(x.N,v=>v/255):null,ve:t=>{const p=t*x.fr,i=Math.floor(p),q=p-i;return((x.e[i]||0)*(1-q)+(x.e[i+1]||0)*q)/32}});
// o que a rede ouviu, um byte por quadro: pequeno para guardar com a música, e o BPM pode ser acertado depois sem ouvir tudo de novo
export const apertar=x=>Uint8Array.from(x,v=>Math.max(0,Math.min(255,Math.round((v+8)*16)))),soltar=u=>Float32Array.from(u,v=>v/16-8);

// num compasso novo, a pessoa não disse onde cai o tempo 1: a batida, das primeiras C depois da i, em que ele combina melhor com o que se ouviu até a z. 0: fica na i
export function melhorUm(at,T,i,z,C){if(!at?.D||z-i<C*3)return 0;const s=new Float64Array(C);for(let k=i;k<z;k++){const q=Math.round(T[k]*QB),e=Math.min(.97,Math.max(.03,sig(Math.max(...[-2,-1,0,1,2].map(x=>at.D[q+x]??-9))))),w=at.N?Math.max(...[-2,-1,0,1,2].map(x=>at.N[q+x]??0)):0;for(let p=0;p<C;p++)s[p]+=(k-i)%C==p?Math.log(e)+1.2*w:Math.log(1-e)-.8*w}let f=0;for(let p=1;p<C;p++)if(s[p]>s[f])f=p;return s[f]-4>s[0]?f:0}
// o tempo 1 é a batida i+f. A música começou antes de i, no próprio andamento, no tempo 1 de um compasso anterior? É o caso quando a leitura tinha posto o começo dela fora do lugar
export function comecaAntes(at,T,i,f,C){if(!f||!at?.D||T.length<i+3)return false;const per=(T[Math.min(T.length-1,i+8)]-T[i])/(Math.min(T.length-1,i+8)-i),n=C-f,vale=(X,t)=>sig(Math.max(...[-2,-1,0,1,2].map(x=>X[Math.round(t*QB)+x]??-9)));let s=0;for(let k=1;k<=n;k++)s+=vale(at.B,T[i]-k*per);return s/n>.45&&vale(at.D,T[i]-n*per)>.4}
