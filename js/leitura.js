// Compasso — transforma o que as redes ouviram em andamento, compassos, acordes, tom e seções.
import{ataques,energia,cromas,escala}from'./analise.js';import{PARTES,SRO}from'./ouvido.js';import{alturaDe,compEm,QB,andamento}from'./andamento.js';
const QA=SRO/512;
// ---------- acordes ----------
// tríades: maior, menor, com quarta, com segunda, diminuta, aumentada
const TIPO=['','m','4','9','°','+'],BAIXOS=[[4,7,2,10],[3,7,10,2],[7],[7],[3,6],[]];
const EST=[{r:-1,t:-1,b:-1,i:0,j:73,c:0}];for(let t=0;t<6;t++)for(let r=0;r<12;r++){EST.push({r,t,b:0,i:1+t*12+r,j:74+r,c:[0,0,.9,1.1,1.2,2][t]});for(const b of BAIXOS[t])EST.push({r,t,b,i:1+t*12+r,j:74+(r+b)%12,c:[0,0,.9,1.1,1.2,2][t]+(b==4||b==3||b==7?.5:1.1)})}
const dentroTom=(o,k)=>{if(o.r<0)return 1;const d=((o.r-k.r)%12+12)%12,E=k.m?[0,2,3,5,7,8,10]:[0,2,4,5,7,9,11];if(!E.includes(d))return 0;const q=k.m?{0:1,2:4,3:0,5:1,7:1,8:0,10:0}[d]:{0:0,2:1,4:1,5:0,7:0,9:1,11:4}[d];return q===o.t||(k.m&&d==7&&o.t==0)||((o.t==2||o.t==3)&&d!=11)?1:.4};
function acordes(S,bt,pos,comp,tom,cp=()=>comp){const T=S.length/100,n=bt.length,K=EST.length,L=new Float32Array(100),E=[];
  for(let i=0;i<n;i++){const f=bt[i+1]??bt[i]+(bt[i]-bt[i-1]||.6),a=Math.min(T-1,Math.max(0,Math.round(bt[i]*QA))),z=Math.max(a+1,Math.min(T,Math.round(f*QA)));L.fill(0);for(let t=a;t<z;t++)for(let c=0;c<86;c++)L[c]+=Math.log(S[t*100+c]+3e-3);const g=22/(z-a);E.push(EST.map(e=>g*(L[e.i]+.7*L[e.j])-3*e.c+(tom?3*dentroTom(e,tom):0)))}
  // trocar de acorde custa pouco no tempo 1, mais no meio do compasso e bem mais fora dele
  const custo=i=>{const p=pos(i),c=cp(i);return p==0?10:c%2==0&&p==c/2?19:30};let D=Float64Array.from(E[0]||[]);const V=[];
  for(let i=1;i<n;i++){let b=0;for(let k=1;k<K;k++)if(D[k]>D[b])b=k;const q=new Int16Array(K),N=new Float64Array(K),c=custo(i);for(let k=0;k<K;k++){
      // só o baixo mudou: a troca é mais leve
      let m=D[k],w=k;const v=D[b]-c;if(v>m){m=v;w=b}q[k]=w;N[k]=m+E[i][k]}D=N;V.push(q)}
  let k=0;for(let j=1;j<K;j++)if(D[j]>D[k])k=j;const o=[k];for(let i=n-2;i>=0;i--){k=V[i][k];o.push(k)}return o.reverse().map(v=>EST[v])}
function nomear(S,seg,tom){const[a,z]=seg.q.map(v=>Math.round(v*QA)),e=seg.e,N=escala(tom);if(e.r<0)return'N.C.';const m=new Float32Array(100);let n=0;for(let t=Math.max(0,a);t<Math.min(z,S.length/100);t++,n++)for(let c=86;c<100;c++)m[c]+=S[t*100+c];const P=i=>n?m[i]/n:0;
  // sétimas só quando aparecem no trecho todo
  let x=TIPO[e.t];if(e.t==0)x=P(87)>.52?'7M':P(88)>.52?'7':'';else if(e.t==1)x=P(88)>.5?'m7':'m';else if(e.t==2)x=P(88)>.55?'7(4)':'4';else if(e.t==4)x=P(88)>.5?'m7(b5)':'°';
  return N[e.r]+x+(e.b?'/'+N[(e.r+e.b)%12]:'')}
function acharTom(ac,bt){const w=new Float64Array(144),dur=i=>(bt[i+1]??bt[i]+.6)-bt[i];let tot=0;ac.forEach((e,i)=>{if(e.r<0)return;const d=dur(i);tot+=d;w[e.r*12+e.t]+=d});let best=null;
  for(let r=0;r<12;r++)for(const m of[0,1]){let s=0;for(let q=0;q<12;q++)for(let t=0;t<6;t++){const d=w[q*12+t];if(d)s+=d*(dentroTom({r:q,t},{r,m})-.55)}s/=tot||1;const g=(k,t)=>w[((r+k)%12)*12+t]/(tot||1);s+=m?.55*g(0,1)+.18*g(7,1)+.22*g(7,0)+.1*g(5,1):.55*g(0,0)+.25*g(7,0)+.2*g(5,0);const ult=ac.filter(e=>e.r>=0).slice(-3).pop();if(ult&&ult.r==r&&ult.t==m)s+=.05;const pri=ac.find(e=>e.r>=0);if(pri&&pri.r==r&&pri.t==m)s+=.05;if(!best||s>best.s)best={r,m,s}}return{r:best.r,m:best.m}}
// acordes e tom, a partir do que as redes ouviram e de uma grade de batidas
export function lerAcordes(S,{T,um,comp,mc},dur=T[T.length-1]+.6){const pos=i=>mc?alturaDe(mc,i-um):((i-um)%comp+comp)%comp,cp=i=>mc?compEm(mc,i-um).comp:comp;let ac=acordes(S,T,pos,comp,null,cp),tom=acharTom(ac,T);ac=acordes(S,T,pos,comp,tom,cp);tom=acharTom(ac,T);
  const lista=[];let k=0;while(k<ac.length){let z=k+1;while(z<ac.length&&ac[z]==ac[k])z++;const nome=nomear(S,{q:[T[k],T[z]??dur],e:ac[k]},tom);if(!lista.length||lista[lista.length-1].nome!=nome)lista.push({b:k-um,nome});k=z}
  if(lista[0]?.nome=='N.C.'&&lista.length>1)lista.shift();return{tom,lista,ac}}
// ---------- seções ----------
// Uma seção é um trecho que repete a mesma sequência de acordes com a mesma intensidade. Cada compasso vira: o acorde de cada metade,
// a intensidade de cada faixa e a melodia da voz. A divisão escolhida é a que explica a música toda com menos informação; numa segunda
// passada, ganha quem começa no mesmo ponto da sequência que outro trecho da música.
// novo: compassos em que o andamento muda (num medley, começa outra música ali)
function secoes(T,um,comp,cr,f,novo=[]){const nb=Math.floor((T.length-um)/comp);if(nb<4)return[];const bar=i=>um+i*comp,meio=comp%2?comp:comp/2,H=comp/meio,D=25*H;
  const C=Array.from({length:nb},(_,i)=>{const v=new Float32Array(D);for(let k=0;k<comp;k++){const c=cr[bar(i)+k];if(c)for(let j=0;j<25;j++)v[(k/meio|0)*25+j]+=c[j]/meio}return v});
  const nivel=x=>{if(!x)return null;const e=energia(x,T),s=[...e].sort((a,b)=>a-b),q=s[Math.floor(s.length*.92)]||1e-9,o=e.map(v=>Math.min(1.25,Math.pow(v/q,.6)));return Array.from({length:nb},(_,i)=>{let m=0;for(let k=0;k<comp;k++)m+=o[bar(i)+k]||0;return m/comp})};
  // música sem separação: os graves fazem as vezes do baixo e os agudos, dos pratos
  let gr=f.baixo,ag=f.bateria;if(!gr&&!ag&&f.mix){const x=f.mix,n=x.length,a=1-Math.exp(-2*Math.PI*160/SRO),b=1-Math.exp(-2*Math.PI*5000/SRO);gr=new Float32Array(n);ag=new Float32Array(n);let u=0,v=0,p=0,q=0;for(let i=0;i<n;i++){u+=a*(x[i]-u);v+=a*(u-v);gr[i]=v;p+=b*(x[i]-p);const h=x[i]-p;q+=b*(h-q);ag[i]=h-q}}
  const harm=f.harmonia||f.mix,E=[nivel(harm),nivel(gr),nivel(ag),nivel(f.voz)],P=[.9,.6,1.2,1.3];
  // custo de um trecho: variação de intensidade + acordes que fogem do padrão que se repete a cada 1, 2, 4 ou 8 compassos.
  // O último compasso costuma ter virada ou parada e pesa menos.
  const mc=new Map(),custo=(a,b)=>{const ch=a*1000+b,g=mc.get(ch);if(g!=null)return g;const n=b-a,ps=i=>i==b-1&&n>3?.35:1,N=n>3?n-.65:n;let c=0;E.forEach((e,k)=>{if(!e)return;let s=0,q=0;for(let i=a;i<b;i++){const w=ps(i);s+=w*e[i];q+=w*e[i]*e[i]}c+=P[k]*(q-s*s/N)});let m=1e9;
    for(const p of[1,2,4,8]){if(p>1&&p>=n)break;let s=.16*p;for(let r=0;r<p&&s<m;r++){const v=new Float32Array(D);let q=0,k=0;for(let i=a+r;i<b;i+=p){const g=ps(i);k+=g;for(let j=0;j<D;j++){const x=C[i][j];v[j]+=g*x;q+=g*x*x}}let w=0;for(let j=0;j<D;j++)w+=v[j]*v[j];s+=(q-w/k)/H}if(s<m)m=s}
    if(n<=8&&n>1)m=Math.min(m,.16*n);mc.set(ch,c+m);return c+m};
  // seções costumam ter 4, 8 ou 16 compassos; a introdução e o final podem ter qualquer tamanho, e a introdução acaba quando a voz entra
  const ev=E[3]?E[3].findIndex(v=>v>.2):-1,pen=(l,a,b)=>a==0||b==nb?.6+(l>16?.2:0)+(a==0&&ev>0&&b>ev+1?.9:0):.85+(l%4==0?(l==12||l>16?.2:0):l%2==0?.5:1)+(l<4?.8:0);
  const parte=bonus=>{const K=new Float64Array(nb+1).fill(1e18),V=new Int32Array(nb+1);K[0]=0;for(let j=1;j<=nb;j++)for(let l=1;l<=Math.min(32,j);l++){if(K[j-l]>=K[j]+2)continue;const c=K[j-l]+pen(l,j-l,j)+custo(j-l,j)-(bonus?bonus(j-l,l):0)+(novo.some(q=>q>j-l&&q<j)?6:0);if(c<K[j]){K[j]=c;V[j]=j-l}}
    const o=[];for(let j=nb;j>0;j=V[j])o.push(V[j]);return o.reverse()};
  const ig=(x,y)=>{let s=0;for(let j=0;j<D;j++)s+=Math.min(C[x][j],C[y][j]);return s/H};
  let cs=parte();for(let v=0;v<2;v++){const F=cs.map((a,i)=>({a,z:cs[i+1]??nb})).filter((x,i)=>i&&x.z-x.a>=4);
    cs=parte((a,l)=>{if(l<4)return 0;let m=0,vz=0;for(const x of F){if(x.a<a+l&&a<x.z)continue;const n=Math.min(l,x.z-x.a,8);let s=0;for(let i=0;i<n;i++)s+=ig(a+i,x.a+i);s/=n;if(s>.72){vz++;m=Math.max(m,s)}}return vz?.65*Math.min(1,(m-.72)/.18)*(vz>1?1:.8):0})}
  const S=cs.map((a,i)=>({a,n:(cs[i+1]??nb)-a})),md=(e,s)=>{if(!e)return 0;let m=0;for(let i=s.a;i<s.a+s.n;i++)m+=e[i];return m/s.n};
  const mel=f.voz?cromas(f.voz,T,140,1300):null,ficha=s=>{s.voz=1;if(E[3]){let k=0;for(let i=s.a;i<s.a+s.n;i++)if(E[3][i]>.2)k++;s.voz=k/s.n}const w=[[E[0],.3],[E[1],.25],[E[2],.45]].filter(x=>x[0]);s.en=w.reduce((t,[e,p])=>t+p*md(e,s),0)/w.reduce((t,x)=>t+x[1],0)};S.forEach(ficha);if(ev>0&&S[0].n<=ev+1)S[0].voz=0;
  // parecença: mesmos acordes na mesma ordem e, com a voz separada, a mesma melodia (é ela que distingue verso e refrão de acordes iguais)
  const par=(x,y)=>{const n=Math.min(x.n,y.n,16);let s=0,m=0,p=0;for(let i=0;i<n;i++){s+=ig(x.a+i,y.a+i);if(mel)for(let k=0;k<comp;k++){const g=mel[bar(x.a+i)+k],h=mel[bar(y.a+i)+k];if(!g||!h)continue;const q=Math.min(g.e,h.e);let z=0;for(let j=0;j<12;j++)z+=g.c[j]*h.c[j];m+=q*z;p+=q}}s/=n;
    if(!mel)return s-.1*Math.abs(x.en-y.en);if((x.voz>.4)!=(y.voz>.4))return 0;return x.voz>.4&&p?.55*s+.45*Math.max(0,Math.min(1,(m/p-.84)/.1)):s};
  const sim=(x,y)=>{let r=par(x,y);if(x.n>5&&y.n>5)for(const g of[1,2,3])r=Math.max(r,par({...x,a:x.a+g,n:x.n-g},y)-.06,par(x,{...y,a:y.a+g,n:y.n-g})-.06);return r};
  const G=[];S.forEach((s,i)=>{let b=-1,bs=.7;G.forEach((g,k)=>{const x=Math.max(...g.map(q=>sim(S[q],s)));if(x>bs){bs=x;b=k}});if(b<0){G.push([]);b=G.length-1}G[b].push(i);s.g=b});
  // duas metades da mesma seção, com a mesma intensidade: vira uma só
  for(let i=S.length-1;i>0;i--){const x=S[i-1],y=S[i];if(!novo.includes(y.a)&&x.g==y.g&&x.n%4==0&&x.n+y.n<=16&&Math.abs(x.en-y.en)<.14){x.n+=y.n;ficha(x);S.splice(i,1)}}G.forEach(g=>g.length=0);S.forEach((s,i)=>G[s.g].push(i));
  return nomes(S,G,nb,!!f.voz).map((t,i)=>({compasso:S[i].a,tipo:t,_:S[i]})).filter((s,i,l)=>!(i&&s.tipo==l[i-1].tipo&&/introducao|final|instrumental/.test(s.tipo)))}
// nomes pelo papel de cada grupo. Refrão: forte, volta mais de uma vez e costuma fechar a música; quem canta primeiro quase sempre é o verso.
// Pré-refrão: trecho curto que leva ao refrão. Ponte: só aparece depois dele
function nomes(S,G,nb,temVoz){const tem=s=>s.voz>.4,cv=S.filter(tem);if(!cv.length)return S.map((s,i)=>i==0?'introducao':i==S.length-1?'final':'instrumental');
  const pv=S.indexOf(cv[0]),uv=S.indexOf(cv[cv.length-1]),v=G.map((g,k)=>{const q=g.filter(i=>tem(S[i]));if(!q.length)return null;const n=q.reduce((t,i)=>t+S[i].n,0),en=q.reduce((t,i)=>t+S[i].en*S[i].n,0)/n,u=S[q[q.length-1]];return{k,q,n,en,ini:S[q[0]].a/nb,fim:(u.a+u.n)/nb}}).filter(Boolean);
  const mx=Math.max(...v.map(x=>x.en)),vol=x=>{let r=0;x.q.forEach((i,j)=>{if(!j||i>x.q[j-1]+1)r++});return r},nota=x=>1.1*x.en/mx+.22*Math.min(3,vol(x))+(x.ini<.45&&x.fim>.55?.35:0)+(x.q[x.q.length-1]==uv&&x.n>3?.3:0)-(x.q[0]==pv&&v.length>1?.45:0)-(x.ini>.45?.2:0);
  const ref=v.length>1?v.reduce((a,b)=>nota(b)>nota(a)?b:a):v[0].n<nb*.5?v[0]:null,pr=ref?ref.q[0]:-1,o=[],leva=(s,i)=>ref&&S[i+1]?.g==ref.k&&s.n<=8&&i>pv;
  S.forEach((s,i)=>{if(!tem(s))return o.push(i<pv?'introducao':i>uv?'final':'instrumental');if(ref&&s.g==ref.k)return o.push('refrao');const x=v.find(q=>q.k==s.g),an=S[i-1];
    const tarde=ref&&x.ini>S[pr].a/nb&&x.ini>.38;
    // o mesmo trecho pode abrir a música como verso e, mais adiante, levar ao refrão; o que só aparece uma vez, depois do primeiro refrão, é ponte
    if(leva(s,i)&&!(tarde&&x.q.length==1)&&an&&an.g!=ref.k&&an.g!=s.g&&(x.q[0]!=pv||tem(an)))return o.push('prerefrao');o.push(tarde?'ponte':'verso')});
  const pre=new Set(S.filter((s,i)=>o[i]=='prerefrao').map(s=>s.g));S.forEach((s,i)=>{if(o[i]=='verso'&&pre.has(s.g)&&leva(s,i))o[i]='prerefrao'});
  if(!temVoz&&o.length>2){const u=o.length-1;if(S[0].n<=8&&S[0].en<.75*mx)o[0]='introducao';if(S[u].n<=8&&S[u].en<.5*mx)o[u]='final'}
  // versos numerados na ordem em que aparecem; verso diferente do anterior ganha outro número
  let vn=0;return o.map((t,i)=>{if(t!='verso')return t;if(o[i-1]!='verso'||S[i-1].g!=S[i].g)vn++;return'verso'+Math.min(4,vn)})}
// quanto o acorde muda em cada quadro de 20 ms: meio segundo antes contra meio segundo depois
export function trocas(S,nq){const F=S.length/100,A=new Float64Array((F+1)*25);for(let t=0;t<F;t++)for(let c=0;c<73;c++){const j=c?1+(c-1)%12+((c-1)/12|0)%2*12:0;A[(t+1)*25+j]+=S[t*100+c]}for(let t=0;t<F;t++)for(let j=0;j<25;j++)A[(t+1)*25+j]+=A[t*25+j];
  const w=Math.round(.5*QA),N=new Float32Array(nq);for(let q=0;q<nq;q++){const t=Math.round(q/QB*QA),a=Math.max(0,t-w),z=Math.min(F,t+w);if(t-a<4||z-t<4)continue;let x=0,y=0,s=0;for(let j=0;j<25;j++){x+=A[t*25+j]-A[a*25+j];y+=A[z*25+j]-A[t*25+j]}for(let j=0;j<25;j++)s+=Math.min((A[t*25+j]-A[a*25+j])/(x||1),(A[z*25+j]-A[t*25+j])/(y||1));N[q]=1-s}return N}
// ---------- leitura completa ----------
// f: faixas mono em 22,05 kHz {mix,bateria,baixo,harmonia,voz}; o: {B,D,S} das redes; op: {bpm,comp,um} impostos pela pessoa
export function ler(f,{B,D,S},op={},prog=()=>{}){
  const dur=B.length/QB,A=ataques(f.bateria||f.mix||f.harmonia,128),env=A.env,fr=A.fr,ve=t=>{const x=t*fr,i=Math.floor(x),q=x-i;return(env[i]||0)*(1-q)+(env[i+1]||0)*q};prog(.1);
  // o som em cada batida, pela rede dos acordes, e quanto ele muda de uma para a outra
  const mapaAc=T=>T.map((t,i)=>{const f2=T[i+1]??t+(t-T[i-1]||.6),a=Math.round(t*QA),z=Math.max(a+1,Math.round(f2*QA)),v=new Float32Array(25);for(let k=a;k<z&&k<S.length/100;k++)for(let c=0;c<73;c++)v[c?1+(c-1)%12+((c-1)/12|0)%2*12:0]+=S[k*100+c];const s=v.reduce((x,y)=>x+y,0)||1;return v.map(x=>x/s)});
  const g=andamento({B,D},ve,dur,op,T=>{const cr=mapaAc(T);return cr.map((v,i)=>{if(!i)return 0;let s=0;for(let k=0;k<25;k++)s+=Math.min(v[k],cr[i-1][k]);return 1-s})});if(!g||g.nada)return g;prog(.25);
  const{T,um,comp,terno,bpm}=g,cr=mapaAc(T),pos=i=>((i-um)%comp+comp)%comp;prog(.4);
  const{tom,lista,ac}=lerAcordes(S,{T,um,comp},dur);prog(.6);
  return{bpm:Math.round(bpm*1000)/1000,fixa:g.fixa,batidas:T,um,comp,terno,tom,acordes:lista,secoes:secoes(T,um,comp,cr,f,g.ritmo.slice(1).map(x=>x.b/comp)),confianca:g.confianca,forca:g.forca,ouvido:g.ouvido,ritmo:g.ritmo,_ac:ac}}
