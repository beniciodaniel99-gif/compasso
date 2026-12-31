// Compasso — liga a cifra à gravação: acha quando cada linha é cantada, em que batida cai cada acorde e em que tom a cifra está.
// Só contas, sem tela e sem banco de dados: roda no trabalhador e nos testes.
import{transpor}from'./musica.js';import{compEm,alturaDe,barraDe,batidaDaBarra}from'./andamento.js';import{NL,LETRAS}from'./letra.js';
const IX=Object.fromEntries([...LETRAS].map((c,i)=>[c,i+1])),m12=x=>((x%12)+12)%12;
// ---------- texto ----------
// letra da cifra como é cantada: só de "a" a "z", sem espaços (o hífen de "a - ma - do" não muda o que se ouve).
// of[i]: posição de cada letra no texto original. "(2x)" e "bis" não são cantados
export function limpar(s){s=s.replace(/\(?\b(\d+\s*x|x\s*\d+|bis|repete|\d+\s*vezes)\b\)?/gi,m=>' '.repeat(m.length));let t='';const of=[];for(let i=0;i<s.length;i++)for(const x of s[i].normalize('NFD').toLowerCase())if(x>='a'&&x<='z'){t+=x;of.push(i)}return{t,of}}
// o ouvido aprendeu com português e espanhol: em inglês as letras não batem com o som mesmo quando a cifra é a certa
const FN=/\b(the|and|you|your|is|of|my|we|with|for|are|all|will|from|this|that|his|he|to|in|be|on|it)\b/gi,ingles=t=>{const n=(t.match(/[a-z']+/gi)||[]).length;return n>20&&(t.match(FN)||[]).length>n*.2};
// ---------- letra e som ----------
// LP: {T, d}, o que o ouvido escutou em cada quadro de 20 ms. linhas: [{t, ini}] (ini: a linha abre uma parte).
// Caminho mais provável pelas letras da cifra: dentro da linha é só para a frente; no fim dela, segue para a próxima ou salta para qualquer outra (repetição).
// Entre as linhas pode haver silêncio, solo ou alguém cantando o que não está na cifra
// seguidas: as linhas já estão na ordem em que foram cantadas (sem saltos), e cada uma só pode começar dentro da janela dela, jan: [de, até] em quadros
export function acharLinhas(LP,linhas,{salto=7,multa=6,piso=2.5,pausa=.015,de=0,seguidas=false}={}){const{T,d}=LP,L=linhas.length,le=[],li=[],I=[],Fm=[];linhas.forEach((x,l)=>{I.push(le.length);for(const c of x.t){le.push(IX[c]);li.push(l)}Fm.push(le.length-1)});const N=le.length;if(!N||!T)return[];
  const lt=Uint8Array.from(le),lin=Uint16Array.from(li),tp=new Uint8Array(N);/* 2: abre a linha; 1: letra igual à anterior, que precisa de um silêncio no meio */for(let s=0;s<N;s++)tp[s]=s==0||lin[s]!=lin[s-1]?2:lt[s]==lt[s-1]?1:0;
  let A=new Float32Array(N).fill(-1e9),B=new Float32Array(N).fill(-1e9),nA=new Float32Array(N),nB=new Float32Array(N);const W=new Float32Array(L).fill(-salto),nW=new Float32Array(L),pW=new Int32Array(T*L),pS=new Uint8Array(T*N);W[de]=0;const cu=linhas.map(x=>seguidas?1e9:x.ini?salto*.8:salto);
  for(let t=0;t<T;t++){const o=t*NL,bl=Math.max(d[o],d[o+1]);let mx=-1e9;for(let c=2;c<NL;c++)if(d[o+c]>mx)mx=d[o+c];const pi=Math.max(mx,bl)-piso,g=Math.max(bl,mx-multa),q=t*N;
    // pS: 2 bits de onde veio A (0 fica, 1 da letra anterior, 2 do silêncio depois dela, 3 da espera) e 1 bit de onde veio B
    for(let s=0;s<N;s++){let v=A[s],k=0;const z=tp[s];if(z==2){const j=linhas[lin[s]].jan,w=j&&(t<j[0]||t>j[1])?-1e9:W[lin[s]];if(w>v){v=w;k=3}}else{if(!z&&A[s-1]>v){v=A[s-1];k=1}if(B[s-1]>v){v=B[s-1];k=2}}const e=d[o+lt[s]];nA[s]=v+(e>pi?e:pi);/* esperar muito no meio de uma linha custa: o canto não para meio minuto entre duas palavras */if(A[s]>B[s]){nB[s]=A[s]+bl-pausa;pS[q+s]=k|4}else{nB[s]=B[s]+bl-pausa;pS[q+s]=k}}
    // fim de cada linha: o número da linha e um bit que diz se ela acabou em letra ou em silêncio
    let bj=0,bv=-1e9;for(let l=0;l<L;l++){const a=A[Fm[l]],b=B[Fm[l]],f=a>b?a:b;if(f>bv){bv=f;bj=l*2+(a>b?1:0)}}
    for(let l=0;l<L;l++){let v=W[l],k=-1;/* -1: já estava esperando */const s=bv-cu[l];if(s>v){v=s;k=bj}if(l){const a=A[Fm[l-1]],b=B[Fm[l-1]],f=a>b?a:b;if(f>v){v=f;k=(l-1)*2+(a>b?1:0)}}nW[l]=v+g;pW[t*L+l]=k}
    [A,nA]=[nA,A];[B,nB]=[nB,B];W.set(nW)}
  // volta pelo caminho. est: 0 letra, 1 silêncio dentro da linha, 2 espera
  let est=0,s=0,v=-1e9;for(let i=0;i<N;i++){if(A[i]>v){v=A[i];s=i;est=0}if(B[i]>v){v=B[i];s=i;est=1}}for(let l=0;l<L;l++)if(W[l]>v){v=W[l];s=l;est=2}
  const out=[];let at=null;const fecha=()=>{if(at){out.push(at);at=null}};
  for(let t=T-1;t>=0;t--){if(est==2){fecha();const k=pW[t*L+s];if(k>=0){est=k&1?0:1;s=Fm[k>>1]}}
    else{const p=pS[t*N+s],l=lin[s];if(!at)at={l,a:t,z:0,q:new Int32Array(linhas[l].t.length).fill(-1)};at.a=t;if(est==0){if(!at.z)at.z=t;at.q[s-I[l]]=t;const k=p&3;if(k==1)s--;else if(k==2){s--;est=1}else if(k==3){est=2;s=l;fecha()}}else est=p&4?0:1}}
  fecha();out.reverse();
  // nota de cada linha: quanto o som concorda com as letras dela, em média (0 é perfeito)
  for(const x of out){let c=0;const t=linhas[x.l].t;for(let i=0;i<t.length;i++){const o=Math.max(0,x.q[i])*NL;let mx=-1e9;for(let k=0;k<NL;k++)if(d[o+k]>mx)mx=d[o+k];c+=Math.max(-piso,d[o+IX[t[i]]]-mx)}x.c=c/t.length}
  return out}
// ---------- acordes ----------
const NOTA={C:0,D:2,E:4,F:5,G:7,A:9,B:11},alt=(n,a)=>m12(NOTA[n]+(a=='#'?1:a=='b'?-1:0));
// quantos semitons faltam do tom escrito na cifra (c) para o da gravação (g). O relativo é o mesmo tom: Bm e D, por exemplo
export const difTom=(g,c)=>!g||!c?null:m12(!g.m==!c.m?g.r-c.r:c.m?g.r-c.r-3:g.r-c.r+3);
// cada acorde vira 12 pesos, um por nota: a fundamental e a terça dizem mais que a nona. null: sem acorde (N.C.)
export function notasDe(n){const m=/^([A-G])([#b])?(.*)$/.exec(n||'');if(!m)return null;const r=alt(m[1],m[2]),w=new Float32Array(12);let q=m[3],bx=null;const k=/\/([A-G])([#b])?$/.exec(q);if(k){bx=alt(k[1],k[2]);q=q.slice(0,k.index)}q=q.replace(/[()\s]/g,'');
  let t=4,f=7,s=null;const dim=/^(dim|[°º])/.test(q),mei=/^ø/.test(q);if(dim||mei){t=3;f=6;s=mei?10:/7/.test(q)?9:null}else{if(/^(m(?!aj)|min|-(?!\d))/.test(q))t=3;if(/b5|5-/.test(q))f=6;if(/#5|5\+|aug|^\+/.test(q))f=8;if(/7M|maj7|M7|7\+/.test(q))s=11;else if(/7/.test(q))s=10;if(/^5/.test(q))t=null;else if(/sus2/.test(q)||/^2/.test(q))t=2;else if(/sus/.test(q)||/(^|[^\d#b])4/.test(q)&&t==4)t=5}
  const p=(i,v)=>{i=m12(r+i);w[i]=Math.max(w[i],v)};p(0,1);if(t!=null)p(t,t==5||t==2?.7:.9);p(f,.7);if(s!=null)p(s,.45);if(/9/.test(q))p(/b9|9-/.test(q)?1:/#9|9\+/.test(q)?3:2,.3);if(/6|13/.test(q))p(9,.35);if(/11/.test(q))p(5,.25);if(bx!=null)w[bx]=Math.max(w[bx],.55);
  const z=Math.hypot(...w);for(let i=0;i<12;i++)w[i]/=z;return w}
const gira=(w,s)=>w&&Float32Array.from(w,(_,i)=>w[m12(i-s)]),par=(a,b)=>{let s=0;for(let i=0;i<12;i++)s+=a[i]*b[i];return s};
// concordância entre o acorde da cifra e o que o app ouviu naquela batida: positiva quando são o mesmo, perto de zero para relativos (C e Am7), negativa para outro acorde
const conc=(a,b)=>!a||!b?-.1:3*(par(a,b)-.72),/* acorde de passagem, ou escrito diferente do que se toca, não pode custar tanto que empurre os vizinhos para longe */FUNDO=-1.1,concP=(a,b)=>Math.max(FUNDO,conc(a,b));
// põe cada acorde numa batida. tk: [{w, e, p, lo, hi}] (e: batida em que a letra indica a troca; p: quanto confiar nela). Devolve a batida de cada um e a nota do conjunto.
// x: {det, n, pos}: acorde ouvido em cada batida, quantas batidas e a posição de cada uma no compasso; a, z: trecho permitido; antes: acorde que já soava
const longe=(d,p)=>p*Math.min(6,Math.max(0,d-.35))+Math.max(0,d-(p>.5?4:10))*(p>.5?4:1.5);
function encaixar(tk,x,a=0,z=x.n,antes=null){const n=z-a,P=tk.length;if(n<1||!P)return null;const soma=w=>{const s=new Float32Array(n+1);for(let i=0;i<n;i++)s[i+1]=s[i]+concP(w,x.det[a+i]);return s},ct=b=>{const p=x.pos(b);const c=x.cp?.(b)||x.comp;return p==0?0:c%2==0&&p==c/2?.25:.75};
  const lugar=(t,b)=>b<(t.lo??-1e9)||b>(t.hi??1e9)?-1e6:-ct(b)*(t.solto?.6:1)-(t.e==null?0:longe(Math.abs(b-t.e),t.p));
  let S=soma(antes),f=new Float64Array(n),V=[];for(let i=0;i<n;i++)f[i]=S[i]+lugar(tk[0],a+i);S=soma(tk[0].w);
  for(let p=1;p<P;p++){const g=new Float64Array(n),v=new Int32Array(n);let m=-1e18,k=-1;for(let i=0;i<n;i++){if(i&&f[i-1]-S[i-1]>m){m=f[i-1]-S[i-1];k=i-1}/* dois acordes na mesma batida: só em último caso */const u=f[i]-3;let q=m+S[i],w=k;if(u>q){q=u;w=i}g[i]=q+lugar(tk[p],a+i);v[i]=w}V.push(v);f=g;S=soma(tk[p].w)}
  let b=-1,nt=-1e18;for(let i=0;i<n;i++){const v=f[i]+S[n]-S[i];if(v>nt){nt=v;b=i}}const o=[a+b];for(let p=P-2;p>=0;p--){b=V[p][b];o.unshift(a+b)}return{b:o,nota:nt}}
// acorde ouvido em cada batida, e a batida (com fração) de um instante em segundos
function mapa(x){const n=x.bt.length,off=x.off,A=x.acordes||[],v=A.map(a=>notasDe(a.nome)),det=new Array(n).fill(null),nome=new Array(n).fill('');let k=-1;for(let i=0;i<n;i++){while(k+1<A.length&&A[k+1].b<=i-off)k++;if(k>=0){det[i]=v[k];nome[i]=A[k].nome}}
  return{det,nome,bat:t=>{let a=0,z=n;while(a<z){const k=(a+z)>>1;if(x.bt[k]<=t)a=k+1;else z=k}const i=Math.max(0,Math.min(n-2,a-1));return i+(t-x.bt[i])/Math.max(.05,x.bt[i+1]-x.bt[i])}}}
// alguém canta nesta gravação? Numa banda sem voz o ouvido até escuta letras, mas soltas e sem certeza: em 14 gravações sem voz, nenhum trecho de 5 s teve 4 letras nítidas; em 7 cantadas, sempre 14 trechos ou mais
export function temCanto(LP){let u=0,n=0,j=0,k=-1;for(let t=0;t<LP.T;t++){const o=t*NL;let b=0;for(let i=1;i<NL;i++)if(LP.d[o+i]>LP.d[o+b])b=i;if(b>1&&b!=u&&LP.d[o+b]>-.5){const q=Math.floor(t/250);if(q!=k){k=q;j=0}if(++j==4)n++}u=b>1?b:0}return n>1}
// altura de cada batida no compasso, e quantas batidas ele tem ali. x: {off, comp, mc}; mc: os compassos, quando há mais de um (andamento.js)
const alturas=x=>{const{off,comp,mc}=x;return mc?{pos:b=>alturaDe(mc,b-off),cp:b=>compEm(mc,b-off).comp}:{pos:b=>(((b-off)%comp)+comp)%comp,cp:()=>comp}};
// ---------- a cifra inteira ----------
// c: a cifra lida ({linhas, tom, forma, capo}). x: {bt, off, comp, tom, acordes, LP}
//   bt[i]: segundo da batida i-off (a batida 0 é o tempo 1 do compasso 1); acordes: [{b, nome}] que o app ouviu
export function ligar(c,x){/* playback, ou faixa de voz só com sobra da banda: vale ligar pelos acordes */const mudo=x.LP&&!temCanto(x.LP)?1:0,L=c.linhas,n=x.bt.length,off=x.off,comp=x.comp,LP=mudo?null:x.LP,inf=L.map(l=>l.s!=null?{s:1}:l.n?{t:'',of:[],ac:[]}:{...limpar(l.l),ac:l.a||[]});
  // partes: um título abre uma parte; sem títulos, vale a linha em branco entre as estrofes
  const comT=L.some(l=>l.s!=null);let q=-1;const sec=L.map((l,i)=>{if(l.s!=null||!comT&&l.p||q<0&&l.s==null)q++;return q});
  const cant=i=>!!inf[i]&&!inf[i].s&&inf[i].t.length>2,toca=i=>!!inf[i]&&!inf[i].s&&!cant(i)&&inf[i].ac.length>0;
  const{det,bat}=mapa(x),X={det,n,comp,...alturas(x)};
  const vet=new Map(),W=(nm,s)=>{const k=nm+'|'+s;if(!vet.has(k))vet.set(k,gira(notasDe(nm),s));return vet.get(k)};
  // tom em que os acordes estão escritos (com capotraste, o da forma) e quanto falta para o da gravação
  const esc=difTom(x.tom,c.tomE);
  // letras ouvidas em cada batida: mostra onde alguém está cantando
  const canto=new Float32Array(n);if(LP){let u=0;for(let t=0;t<LP.T;t++){const o=t*NL;let b=0;for(let k=2;k<NL;k++)if(LP.d[o+k]>LP.d[o+b]&&(b>1||LP.d[o+k]>LP.d[o+1]))b=k;if(b>1&&b!=u){const i=Math.floor(bat(t/50));if(i>=0&&i<n)canto[i]++}u=b>1?b:0}}
  const C=L.map((_,i)=>i).filter(cant),letras=C.reduce((s,i)=>s+inf[i].t.length,0);let oc=[],modo='letra',conf=0,cobre=1;
  if(LP&&letras>24){const pri=new Set();{const v=new Set();for(const i of C)if(!v.has(sec[i])){v.add(sec[i]);pri.add(i)}}const ls=C.map(i=>({t:inf[i].t,ini:pri.has(i)})),serve=o=>o.z-o.a>.035*inf[o.i].t.length,le=(lp,t0,op,min)=>acharLinhas(lp,ls,op).map(o=>({i:C[o.l],a:o.a/50+t0,z:(o.z+1)/50+t0,q:o.q.map(v=>v+t0*50),c:o.c})).filter(o=>o.c>min&&serve(o));oc=le(LP,0,{},-9);
    // nota da cifra: a da melhor vez de cada linha, para a que traz só o refrão não passar por cifra de outra música.
    // Com a certa, inteira ou só um pedaço de 3 linhas, fica acima de -0,95; com a de outra música, abaixo de -1,25 (medido em 6 músicas, 246 pedaços certos e 246 trocados)
    {const b=new Map();for(const o of oc)b.set(o.i,Math.max(b.get(o.i)??-9,o.c));let s=0,q=0;for(const[i,v]of b){const k=inf[i].t.length;s+=v*k;q+=k}conf=q?s/q:-9}oc=oc.filter(o=>o.c>-1.15);
    // quanto do que é cantado a cifra cobre
    {let v=0;for(const o of oc)for(let b=Math.max(0,Math.floor(bat(o.a)));b<=bat(o.z);b++)v+=canto[b]||0;cobre=v/Math.max(1,canto.reduce((a,b)=>a+b,0));/* cifra de um pedaço só: onde ela nada diz, um trecho parecido não pode passar por ela */if(cobre<.5)oc=oc.filter(o=>o.c>-.95)}
    // segunda escuta, só nos vãos em que alguém canta e nenhuma linha foi achada: ali vale aceitar uma letra menos nítida
    const v=[];for(let k=-1;k<oc.length;k++){const p=oc[k],q=oc[k+1],a=p?Math.round(p.z*50):0,z=q?Math.round(q.a*50):LP.T;if(p)v.push(p);if(z-a<60)continue;let n=0;for(let b=Math.ceil(bat(a/50));b<bat(z/50)-.5;b++)n+=canto[b]||0;if(n<7)continue;v.push(...le({T:z-a,d:LP.d.subarray(a*NL,z*NL)},a/50,{salto:6,multa:7,piso:3,de:p?Math.min(C.length-1,C.indexOf(p.i)+1):0},cobre<.5?-.9:-1.2))}oc=v}
  const vistas=new Set(oc.map(o=>o.i)),achou=letras?[...vistas].reduce((s,i)=>s+inf[i].t.length,0)/letras:0;let sm=0;
  const fora=conf<-1.1&&ingles(L.map(l=>l.l||'').join(' '));const nada=x=>({s:'X',modo,mudo,vez:[],acordes:[],partes:[],achou:0,bate:0,semis:esc??0,faltam:C,...x});if(conf<-1.1&&!fora)return nada({outra:1});
  if(fora||achou<.34||oc.length<2){modo='acorde';const r=porAcordes(L,inf,sec,X,W,esc,canto,LP&&letras>24);if(!r)return nada();oc=r.oc;sm=r.s}
  else{// tom: o deslocamento em que os acordes da cifra mais concordam com os ouvidos, no lugar em que a letra os põe
    let bv=-1e9;for(let s=0;s<12;s++){let v=s===esc?1.5:0;for(const o of oc)for(const[p,nm]of inf[o.i].ac){const t=horaDe(o,inf[o.i],p);if(t.e==null)continue;const b=Math.round(bat(t.e));for(const d of[0,1])if(det[b+d])v+=conc(W(nm,s),det[b+d])/2}if(v>bv){bv=v;sm=s}}
    /* cifra de um pedaço só da música: não há ordem a seguir no resto, e vale só o que o ouvido pegou */const cs=cobre<.7?null:costurar({LP,L,inf,sec,cant,toca,W,sm,...noPasso(X,x,bat)},x.op);oc=cs?cs.o:preencher(oc,{L,inf,sec,cant,toca,X,W,sm,bat,canto})}
  // todos os acordes da música, na ordem em que são tocados
  const tk=[];for(const o of oc){o.k=tk.length;inf[o.i].ac.forEach(([p,nm],j)=>{const h=o.b?{e:o.b[j],p:.12}:o.a==null?{e:null,p:0}:horaDe(o,inf[o.i],p),e=h.e==null?null:o.b?h.e:bat(h.e);tk.push({w:W(nm,sm),nm,e,p:h.p,o,j,...(o.lo!=null?{lo:o.lo,hi:o.hi}:{})})})}
  const r=encaixar(tk,X);if(r)tk.forEach((t,i)=>t.b=r.b[i]);
  // segundo em que cada acorde entra; dois na mesma batida dividem o espaço dela
  const seg=b=>x.bt[Math.max(0,Math.min(n-1,b))],hora=tk.map((t,i)=>{let a=i,z=i;while(a&&tk[a-1].b==t.b)a--;while(tk[z+1]?.b==t.b)z++;const d=(seg(t.b+1)-seg(t.b))||.5;return seg(t.b)+d*(i-a)/(z-a+1)});
  // sem andamento confiável não há batida em que encaixar: vale a hora em que a letra é cantada
  if(x.solto)tk.forEach((t,i)=>{if(t.e!=null){const b=Math.max(0,Math.min(n-2,Math.floor(t.e)));hora[i]=x.bt[b]+(t.e-b)*(x.bt[b+1]-x.bt[b])}});
  // linha posta só pela ordem e pelos acordes: vale conferir quando eles não batem com o que se ouve ali
  const firme=o=>{const m=inf[o.i].ac.length;if(!m||modo!='letra')return false;let s=0,q=0;for(let k=o.k;k<o.k+m;k++)for(let b=tk[k].b,z=Math.min(n,tk[k+1]?.b??b+comp,b+comp*4);b<z;b++){q++;if(conc(tk[k].w,det[b])>-.02)s++}return q>0&&s>=q*.75};
  const ar=v=>Math.round(v*100)/100,vez=[];let tAnt=0,zAnt=0;for(const o of oc){const f=inf[o.i],m=f.ac.length,h=hora.slice(o.k,o.k+m);let t;
    /* linha que o ouvido não pegou: começa um pouco antes do primeiro acorde, se há letra antes dele */if(o.a==null&&h[0]==null){if(o.lo==null)continue;t=Math.max(tAnt,zAnt,x.bt[Math.min(n-1,o.lo+1)]);o.z=Math.max(t,x.bt[Math.min(n-1,o.hi)])}
    else if(o.a==null){const p=f.ac[0][0]-(f.of[0]??f.ac[0][0]);t=Math.max(h[0]-(cant(o.i)?Math.min(1.5,Math.max(0,p)*.08):0),Math.min(zAnt,h[0]),tAnt)}
    else{t=m&&f.ac[0][0]<=(f.of[0]??0)+1?Math.min(o.a,h[0]):o.a;t=Math.max(t,Math.min(zAnt,o.a),tAnt)}
    tAnt=t+.01;zAnt=o.z??h[m-1]??t;/* linha da cifra, começo, hora de cada acorde, 1 se vale conferir, fim */vez.push([o.i,ar(t),h.map(ar),(o.a==null?!firme(o):o.c<-1.9)?1:0,ar(Math.max(t,o.z??0,h[m-1]??0))])}
  vez.sort((a,b)=>a[1]-b[1]);const r2=mistura({linhas:L,vez,semis:sm,tomE:c.tomE},x),bate=r2.bate,ouvidas=new Set(vez.map(v=>v[0])),faltam=C.filter(i=>!ouvidas.has(i)),/* conta como achada a linha que o ouvido pegou, ela ou outra de texto igual */certo=new Set(oc.filter(o=>modo!='letra'||o.a!=null).map(o=>inf[o.i].t)),fr=letras?C.reduce((s,i)=>s+(ouvidas.has(i)&&certo.has(inf[i].t)?inf[i].t.length:0),0)/letras:1;
  const s=modo=='letra'?fr>=.65&&bate>=.55?'V':'?':bate>=.72?'?':'X';if(s=='X')return nada({bate});
  return{s,modo,fora,mudo,parte:modo=='letra'&&cobre<.7,vez,acordes:r2.acordes,semis:sm,bate,achou:fr,faltam,partes:partesDe(L,sec,comT,vez,tk,{off,comp,bat,bt:x.bt,mc:x.mc})}}
// acordes da música, no tom da gravação, a partir das linhas já ligadas. Onde a cifra não diz nada (um solo longo, por exemplo), fica o que o app ouviu.
// Devolve também em que parte do tempo os dois concordam
export function mistura({linhas,vez,semis,tomE},x){const{det,nome,bat}=mapa(x),{off,comp}=x,n=x.bt.length,tk=[];for(const[i,,h]of vez)(linhas[i].a||[]).forEach(([,nm],j)=>{if(h[j]!=null)tk.push({nm,x:bat(h[j]),w:gira(notasDe(nm),semis)})});tk.sort((a,b)=>a.x-b.x);
  // a hora guardada é a de uma batida; depois de corrigir o BPM, vale a mais próxima. Dois acordes que dividiam uma batida continuam juntos
  let gx=-9,gb=0,ux=-9;for(const t of tk){if(t.x-ux>=.75){gx=t.x;gb=Math.round(t.x)}t.b=Math.max(0,Math.min(n-1,gb+Math.floor(t.x-gx+.3)));ux=t.x}

  const tE=tomE||x.tom&&{r:m12(x.tom.r-semis),m:x.tom.m},ac=[],poe=(b,nm)=>{const u=ac[ac.length-1];if(u&&u.b==b)u.nome=nm;else if(!u||u.nome!=nm)ac.push({b,nome:nm});if(ac.length>1&&ac[ac.length-2].nome==ac[ac.length-1].nome)ac.pop()},ouv=(a,z)=>{for(const q of x.acordes||[])if(q.b+off>=a&&q.b+off<z)poe(q.b,q.nome)};
  let cer=0,tot=0;if(tk.length)ouv(0,tk[0].b);tk.forEach((t,i)=>{const z=tk[i+1]?.b??n;if(z<=t.b)return;poe(t.b-off,transpor(t.nm,semis,tE));let fim=z;
    // o acorde deixou de concordar com o som e ainda falta muito para o próximo
    if(z-t.b>comp*2){let k=t.b;while(k<z&&conc(t.w,det[k])>-.35)k++;if(k<=t.b)k=t.b+comp;if(z-k>comp&&conc(t.w,det[Math.min(n-1,k+1)])<-.35){fim=k;poe(k-off,nome[k]);ouv(k+1,z)}}
    for(let b=t.b;b<fim;b++)if(det[b]&&t.w){tot++;if(conc(t.w,det[b])>-.02)cer++}});
  return{acordes:ac,bate:tot?cer/tot:0}}
// segundo em que a letra diz que o acorde entra, e quanto confiar nisso
function horaDe(o,f,p){const k=f.of.findIndex(i=>i>=p);if(!o.q||!f.of.length)return{e:null,p:0};if(k<0)return{e:o.z+.12*(p-f.of[f.of.length-1]),p:.12};if(k==0&&p<f.of[0]-1)return{e:o.a-.12*(f.of[0]-p),p:.2};return{e:o.q[k]/50,p:1}}
// ---------- a ordem em que as linhas foram cantadas ----------
// Cada linha, sozinha, em todos os lugares em que pode ter sido cantada. Para cada batida em que o primeiro acorde dela cairia: quanto as letras ouvidas sustentam isso, e de quando a quando.
// linhas: [{t, k, pre}]: o texto, a letra em que o primeiro acorde entra (-1: depois da última) e quantos segundos ele cai antes da letra
function lugares(LP,linhas,fb,n,{outra=1.1,piso=2.5,pausa=.015}={}){const{T,d}=LP,L=linhas.length,le=[],I=[],Fm=[];linhas.forEach(x=>{I.push(le.length);for(const c of x.t)le.push(IX[c]);Fm.push(le.length-1)});const N=le.length,lt=Uint8Array.from(le),tp=new Uint8Array(N),ma=new Uint8Array(N);I.forEach((a,l)=>{tp[a]=2;if(linhas[l].k>=0)ma[a+linhas[l].k]=1});for(let s=1;s<N;s++)if(!tp[s]&&lt[s]==lt[s-1])tp[s]=1;
  const A=new Float32Array(N).fill(-1e9),B=new Float32Array(N).fill(-1e9),iA=new Int32Array(N),iB=new Int32Array(N),kA=new Int32Array(N),kB=new Int32Array(N),nota=new Float32Array(L*n).fill(-1e9),de=new Int32Array(L*n),ate=new Int32Array(L*n);
  for(let t=0;t<T;t++){const o=t*NL,bl=Math.max(d[o],d[o+1]);let mx=-1e9;for(let c=2;c<NL;c++)if(d[o+c]>mx)mx=d[o+c];/* g: alguém cantando outra coisa. A linha só ganha dela onde as letras são mesmo as suas */const pi=Math.max(mx,bl)-piso,g=Math.max(bl,mx-outra),sb=bl-pausa-g;
    // de trás para a frente: a letra anterior ainda guarda o valor do quadro de antes
    for(let s=N-1;s>=0;s--){const a=A[s],b=B[s];let v=a,i=iA[s],k=kA[s];const z=tp[s];if(z==2){if(v<0){v=0;i=t;k=t}}else{if(!z&&A[s-1]>v){v=A[s-1];i=iA[s-1];k=kA[s-1]}if(B[s-1]>v){v=B[s-1];i=iB[s-1];k=kB[s-1]}if(ma[s]&&v!=a)k=t}
      if(a>b){B[s]=a+sb;iB[s]=iA[s];kB[s]=kA[s]}else B[s]=b+sb;const e=d[o+lt[s]];A[s]=v+(e>pi?e:pi)-g;iA[s]=i;kA[s]=k}
    for(let l=0;l<L;l++){const s=Fm[l],v=A[s];if(v<-8)continue;const x=linhas[l],b=Math.round(x.k<0?fb(t/50+x.pre):fb(kA[s]/50-x.pre));if(b<0||b>=n)continue;const j=l*n+b;if(v>nota[j]){nota[j]=v;de[j]=iA[s];ate[j]=t}}}
  return{nota,de,ate}}
// A ordem é procurada com batidas de 0,46 a 0,92 s. Com o BPM no dobro ou na metade, a grade é outra e a música é a mesma: a ordem não pode mudar.
// volta: de batidas desta conta para as da grade da música, da primeira à última
function noPasso(X,x,bat){const n=X.n,d=[];for(let i=1;i<n;i++)d.push(x.bt[i]-x.bt[i-1]);const per=d.sort((a,b)=>a-b)[d.length>>1]||.6;let k=1;if(per<.46)k=[2,3,4,6].find(q=>X.comp%q==0&&per*q>=.46)||2;
  if(k>1){const i0=((x.off%k)+k)%k,m=Math.ceil((n-i0)/k),comp=X.comp%k?X.comp:X.comp/k,off=(x.off-i0)/k;return{X:{det:Array.from({length:m},(_,j)=>X.det[i0+j*k]),n:m,comp,...(x.mc?{pos:b=>X.pos(b*k+i0)/k,cp:b=>X.cp(b*k+i0)/k}:{pos:b=>(((b-off)%comp)+comp)%comp})},bat:t=>(bat(t)-i0)/k,volta:(a,z)=>[a*k+i0,Math.min(n-1,z*k+i0+k-1)],per:per*k}}
  if(per>.92){const m=n*2,comp=X.comp*2,off=x.off*2;return{X:{det:Array.from({length:m},(_,j)=>X.det[j>>1]),n:m,comp,...(x.mc?{pos:b=>X.pos(b>>1)*2+(b&1),cp:b=>X.cp(b>>1)*2}:{pos:b=>(((b-off)%comp)+comp)%comp})},bat:t=>bat(t)*2,volta:(a,z)=>[a>>1,z>>1],per:per/2}}return{X,bat,volta:(a,z)=>[a,z],per}}
// Junta letras, acordes e a ordem da cifra: escolhe a sequência de linhas que melhor explica a música inteira, de batida em batida.
// A linha seguinte da cifra não custa nada; saltar para outra custa. Uma linha que o ouvido não pegou pode entrar na ordem dela, se os acordes combinam e alguém canta ali
function costurar({LP,L,inf,sec,cant,toca,X,W,sm,bat,volta,per},op={}){const P={salto:7,parte:5.5,surda:3,mudo:5,vazio:.15,abre:2,letra:1,fuga:3,fila:.5,voz:.1,vozl:.05,cred:.5,eco:-1.3,antes:.8,teto:8,resto:.2,nao:.5,junto:1,pega:.8,fala:.12,...op},n=X.n,U=L.map((_,i)=>i).filter(i=>cant(i)||toca(i)),M=U.length;if(M<2||n<8)return null;const ct=b=>{const p=X.pos(b);const c=X.cp?.(b)||X.comp;return p==0?0:c%2==0&&p==c/2?.25:.75};
  const wu=U.map(i=>inf[i].ac.length?inf[i].ac.map(([,nm])=>W(nm,sm)):[null]),ini=U.map((i,u)=>!u||sec[i]!=sec[U[u-1]]),so=U.map(cant),nt=U.map(i=>inf[i].t.length),/* linha sem acorde escrito: as batidas em que a letra dela foi ouvida valem como explicadas, para não perder de uma linha só de acordes */sa=U.map((i,u)=>so[u]&&!inf[i].ac.length);
  // linhas de texto igual dividem a mesma busca
  const cl=new Map(),dl=[],qual=U.map((i,u)=>{if(!so[u])return-1;const f=inf[i],p=f.ac[0]?.[0],k=p==null?0:f.of.findIndex(x=>x>=p),x={t:f.t,k:p==null?0:k,pre:p==null?0:k<0?.12*(p-f.of[f.of.length-1]):k==0&&p<f.of[0]-1?.12*(f.of[0]-p):0},ch=x.t+'|'+x.k+'|'+x.pre.toFixed(2);if(!cl.has(ch)){cl.set(ch,dl.length);dl.push(x)}return cl.get(ch)});
  const lg=dl.length?lugares(LP,dl,bat,n,P):null,S=new Float64Array(n+1),/* quanto de voz há em cada batida, mesmo quando as letras não saem nítidas */voz=new Float32Array(n);for(let t=0;t<LP.T;t++){const i=Math.floor(bat(t/50));if(i>=0&&i<n)voz[i]+=1-Math.exp(Math.max(LP.d[t*NL],LP.d[t*NL+1]))}for(let b=0;b<n;b++)S[b+1]=S[b]+voz[b];/* batidas até a próxima voz */const falta=new Float64Array(n+1).fill(1e3);for(let b=n-1;b>=0;b--)falta[b]=voz[b]>.5?0:falta[b+1]+1;
  // nota da linha u com o primeiro acorde na batida b: a melhor de uma batida para cada lado. r: de qual delas veio (0: o ouvido não pegou)
  const achou=(u,b)=>{let v=-1e9,r=0;for(const q of[0,-1,1]){const x=b+q;if(x<0||x>=n)continue;const w=P.letra*lg.nota[qual[u]*n+x]-(q?.8:0);if(w>v){v=w;r=q+2}}return[v,r]};
  // livre: batidas sem dono entre o fim da letra de uma linha e a batida; precisa: quantas a letra da linha seguinte ocupa antes do primeiro acorde. Duas linhas não usam as mesmas letras ouvidas
  const Q=13,livre=x=>Math.max(0,Math.min(Q-1,Math.floor(x+.4))),precisa=x=>Math.max(0,Math.min(Q-1,Math.ceil(x-.4))),V=(k=1,T=Float64Array,v=-1e9)=>U.map(()=>new T((n+1)*k).fill(v));
  const Fo=V(),Fs=V(),Od=V(1,Int16Array,0),Sd=V(1,Int16Array,0),Or=V(1,Uint8Array,0),Of=V(1,Uint8Array,0),G=V(Q*2,Float64Array,0),Gp=V(Q*2,Int16Array,-3),E=V(Q*2,Float64Array,0),Ep=V(Q*2,Int16Array,-3);
  // o mesmo acorde soando por muito tempo não diz que linha está sendo tocada: depois de dois compassos, concordar com ele quase não conta. Senão, qualquer linha com aquele acorde servia para encher um trecho longo em que ninguém a canta
  const Cz=new Float64Array(n+1);{let u=0;const v=new Float32Array(n);for(let t=0;t<LP.T;t++){const o=t*NL;let b=0;for(let k=1;k<NL;k++)if(LP.d[o+k]>LP.d[o+b])b=k;if(b>1&&b!=u&&LP.d[o+b]>-.7){const i=Math.floor(bat(t/50));if(i>=0&&i<n)v[i]++}u=b}for(let b=0;b<n;b++)Cz[b+1]=Cz[b]+v[b]}
  const pz=new Float32Array(n+1).fill(1),Pz=new Float64Array(n+1);for(let b=0,k=0;b<n;b++){k=b&&X.det[b]&&X.det[b-1]&&par(X.det[b],X.det[b-1])>.95?k+1:0;if(k>=P.teto)pz[b]=P.resto;Pz[b+1]=Pz[b]+pz[b]}
  // Fo: a linha u, ouvida, com o primeiro acorde em b; Fs: sem ter sido ouvida. G: o que vem depois da linha u a partir de b, com cada quantidade de batidas livres antes; o segundo valor é para quando u não foi ouvida, e aí saltar custa mais (a linha só entrou pela ordem da cifra, e a ordem se quebra logo depois), e outra sem ouvir também. Gp: -1 a seguinte, ouvida; -4 a seguinte, sem ouvir; -2 vazio; v >= 0 salto para v; -3 acabou. E: o mesmo, já no vazio
  for(let b=n-1;b>=0;b--){const jv=new Float64Array(Q).fill(-1e9),ju=new Int16Array(Q).fill(-3);
    for(let u=0;u<M;u++){const w=wu[u],m=w.length,D=Math.min(n-b,Math.max(24,m*8)),g=new Float64Array(m).fill(-1e9),/* há quantas batidas o acorde soa, quanto ele concordou com o que se ouve, e quantos dos anteriores não foram ouvidos */id=new Int32Array(m),sg=new Float64Array(m),nh=new Int32Array(m),falso=j=>w[j]&&sg[j]<-.35*id[j]?1:0;g[0]=-ct(b);let va=-1e9,vs=-1e9,da=0,ds=0,r=0,nl=0,zb=0,fo=0;if(so[u]){[nl,r]=achou(u,b);if(r){const j=qual[u]*n+b+r-2;zb=bat(lg.ate[j]/50);fo=precisa(b-bat(lg.de[j]/50))}}
      for(let x=b;x<b+D;x++){if(x>b)for(let j=m-1;j>0;j--){const q=g[j-1]-ct(x);if(q>g[j]){g[j]=q;nh[j]=nh[j-1]+falso(j-1);id[j]=0;sg[j]=0}}for(let j=0;j<m;j++){const v=concP(w[j],X.det[x]);g[j]+=v>0?v*pz[x]:v;id[j]++;sg[j]+=v}const e=x+1,c=g[m-1];if(c<-1e8)continue;const nao=nh[m-1]+falso(m-1);
        if(so[u]){if(r&&zb<=e+.6){const h=c+nl+(sa[u]?P.cred*Math.max(0,zb-b):0)+G[u][(e*Q+livre(e-zb))*2];if(h>va){va=h;da=e-b}}/* ninguém ouviu a linha: só entra onde há alguma voz, pesa mais se há pouca, e não começa muito antes dela *//* as batidas das pontas podem trazer voz das linhas vizinhas */const vz=S[e]-S[b];if((e-b<4?vz:S[e-1]-S[b+1])<Math.min(P.voz*(e-b)*per,P.vozl*nt[u]))continue;const s=c+G[u][(e*Q+livre(e-b-1))*2+1]-P.surda-Math.max(0,P.mudo-2.5*vz)-P.antes*Math.max(0,falta[b]-4);if(s>vs){vs=s;ds=e-b}}else{/* só acordes escritos: ali ninguém deveria estar cantando com clareza */const k=c-P.nao*nao-P.fala*Math.max(0,Cz[e]-Cz[b]-4)+G[u][(e*Q+livre(e-b))*2];if(k>va){va=k;da=e-b}}}
      Fo[u][b]=va;Od[u][b]=da;Or[u][b]=r;Of[u][b]=fo;Fs[u][b]=vs;Sd[u][b]=ds;/* para chegar por um salto, a linha cantada precisa ter sido ouvida */const s=va-(ini[u]?P.parte:P.salto);for(let c=Math.max(0,fo-P.junto);c<Q;c++){const v=s-Math.max(0,fo-c)*P.pega;if(v>jv[c]){jv[c]=v;ju[c]=u}}}
    for(let u=0;u<M;u++)for(let c=0;c<Q;c++)for(let h=0;h<2;h++){let v=jv[c]-h*P.fuga,q=ju[c];if(u+1<M){const fl=Of[u+1][b]-c;if(fl<=P.junto&&Fo[u+1][b]-Math.max(0,fl)*P.pega>v){v=Fo[u+1][b]-Math.max(0,fl)*P.pega;q=-1}if(Fs[u+1][b]-h*P.fila>v){v=Fs[u+1][b]-h*P.fila;q=-4}}const e=E[u][((b+1)*Q+Math.min(Q-1,c+1))*2+h]-P.vazio*pz[b],k=(b*Q+c)*2+h;if(e>v){E[u][k]=e;Ep[u][k]=-2}else{E[u][k]=v;Ep[u][k]=q}const z=E[u][k]-P.abre;if(z>v){v=z;q=-2}G[u][k]=v;Gp[u][k]=q}}
  // começo: a primeira linha, ou qualquer outra, depois de um trecho vazio
  let mv=-1e9,mb=0,mu=0,ms=0;for(let b=0;b<n;b++)for(let u=0;u<M;u++){const v=Fo[u][b]-(u?(ini[u]?P.parte:P.salto)*.7:0)-Pz[b]*P.vazio;if(v>mv){mv=v;mb=b;mu=u;ms=0}if(!u&&Fs[0][b]-Pz[b]*P.vazio>mv){mv=Fs[0][b]-Pz[b]*P.vazio;mb=b;mu=0;ms=1}}
  const o=[];let u=mu,b=mb,surda=ms?1:0;for(let volta=0;volta<3000&&b<n;volta++){const d=surda?Sd[u][b]:Od[u][b],r=surda?0:Or[u][b];if(!d)break;o.push({u,i:U[u],b,d,r});const e=b+d;if(e>=n)break;let c=livre(r?e-bat(lg.ate[qual[u]*n+b+r-2]/50):so[u]?d-1:d),q=Gp[u][(e*Q+c)*2+surda];b=e;if(q==-2){while(b<n&&Ep[u][(b*Q+c)*2+surda]==-2){b++;c=Math.min(Q-1,c+1)}if(b>=n)break;q=Ep[u][(b*Q+c)*2+surda]}if(q==-3)break;surda=q==-4?1:0;u=q>=0?q:u+1}
  // a hora de cada letra, com as linhas ouvidas já em sequência
  const H=o.filter(x=>so[x.u]&&x.r);H.forEach(x=>{const j=qual[x.u]*n+x.b+x.r-2;x.a=lg.de[j];x.z=lg.ate[j]});
  if(H.length){const al=acharLinhas({T:Math.min(LP.T,H[H.length-1].z+76),d:LP.d},H.map(x=>({t:inf[x.i].t,jan:[x.a-75,x.a+75]})),{seguidas:true,multa:P.outra??1.1});for(const y of al)H[y.l].y=y}
  // linha que entrou só pela ordem: agora que se sabe onde procurar, vale ouvir de novo, entre as duas vizinhas. Letra pouco nítida já diz a hora em que ela começa
  const qd=b=>{let a=0,z=LP.T;while(a<z){const k=(a+z)>>1;if(bat(k/50)<b)a=k+1;else z=k}return a};
  o.forEach((x,k)=>{if(x.y||!so[x.u])return;let a=qd(x.b-1),z=qd(x.b+x.d+.5);for(let j=k-1;j>=0;j--)if(o[j].y){a=Math.max(a,o[j].y.z+1);break}for(let j=k+1;j<o.length;j++)if(o[j].y){z=Math.min(z,o[j].y.a);break}if(z-a<20)return;const[y]=acharLinhas({T:z-a,d:LP.d.subarray(a*NL,z*NL)},[{t:inf[x.i].t}],{salto:0,multa:P.outra??1.1});if(y&&y.c>P.eco)x.y={...y,a:y.a+a,z:y.z+a,q:y.q.map(v=>v+a)}});
  return{o:o.map(x=>{const[lo,hi]=volta(Math.max(0,x.b-1),Math.min(n-1,x.b+x.d-1));return x.y?{i:x.i,a:x.y.a/50,z:(x.y.z+1)/50,q:x.y.q,c:x.y.c}:{i:x.i,a:null,z:null,c:-9,lo,hi}}),nota:mv}}
// entre duas linhas cantadas: introdução, passagem instrumental, repetição, linha que o ouvido não pegou. Fica o que melhor explica os acordes ouvidos
function preencher(oc,{L,inf,sec,cant,toca,X,W,sm,bat,canto}){const o=[],N=L.length;const lista=(a,z,f)=>{const l=[];for(let i=a;i<z;i++)if(f(i))l.push(i);return l};
  // linhas só de acordes coladas a uma linha cantada: depois dela na mesma parte, até a próxima linha cantada, e antes dela
  const vai=(i,mesma)=>{const l=[];for(let k=i+1;k<N&&!cant(k)&&!(mesma&&(inf[k].s||sec[k]!=sec[i]));k++)if(toca(k))l.push(k);return l},antes=j=>{const l=[];for(let k=j-1;k>=0&&!inf[k].s&&!cant(k)&&sec[k]==sec[j];k--)if(toca(k))l.unshift(k);return l},abertura=vai(-1);
  for(let k=-1;k<oc.length;k++){const p=oc[k],q=oc[k+1];if(p)o.push(p);const b0=p?Math.ceil(bat(p.z)):0,b1=q?Math.floor(bat(q.a)):X.n,i=p?p.i:-1,j=q?q.i:N;if(b1-b0<2)continue;
    const cd=[[]],junta=l=>{if(l.length&&!cd.some(c=>c+''==l+''))cd.push(l)};
    if(j>i){const nat=lista(i+1,j,x=>toca(x)||cant(x)),so=nat.filter(toca);/* linha cantada que não foi achada: só entra se alguém canta ali */const per=nat.filter(cant);let ouv=0;for(let b=b0;b<b1;b++)ouv+=canto[b];if(per.length&&per.length<5&&ouv>.35*per.reduce((s,x)=>s+inf[x].t.length,0))junta(nat);if(so.length<9)junta(so)}
    const a=q?antes(j):[];for(const l of p?[vai(i,1),vai(i),abertura,[]]:[[]])if(l.length+a.length<13)junta([...l,...a]);
    const fin=x=>x.of[x.of.length-1],R=p?inf[i].ac.filter(([c])=>c>fin(inf[i])):[],I=q?inf[j].ac.filter(([c])=>c<inf[j].of[0]-1):[],F=p?inf[i].ac.filter(([c])=>c<=fin(inf[i])):[],tz=l=>l.map(([,nm])=>({w:W(nm,sm),e:null,p:0}));
    let m=null;const hd=F.length?W(F[F.length-1][1],sm):null;let base=0;for(let b=b0;b<b1;b++)base+=conc(hd,X.det[b]);
    for(const l of cd)for(let r=1;r<=(l.length&&l.every(toca)?4:1);r++){const v=[];for(let u=0;u<r;u++)v.push(...l);const mi=v.flatMap(i=>tz(inf[i].ac)),tk=[...tz(R),...mi,...tz(I)];if(l.length&&(!mi.length||tk.length>b1-b0))continue;const f=tk.length?encaixar(tk,X,b0,b1,hd):null,nt=f?f.nota-.45*mi.length-(r-1)*.8:base;
      // o trecho sugerido precisa combinar com o que se ouve ali: na dúvida, fica vazio
      if(l.length){let sim=0,tot=0;for(let u=R.length;u<R.length+mi.length;u++)for(let b=f.b[u],z=f.b[u+1]??b1;b<z;b++){tot++;if(conc(tk[u].w,X.det[b])>-.02)sim++}if(sim<tot*.58)continue}if(!m||nt>m.nt)m={nt,v}}
    for(const i of m.v)o.push({i,a:null,z:null,c:-9,lo:b0,hi:b1-1})}
  return o}
// sem letra para acompanhar: segue a sequência de acordes, com saltos entre as linhas
function porAcordes(L,inf,sec,X,W,esc,canto,temVoz){const K=[],ini=[],fim=[];L.forEach((l,i)=>{if(inf[i].s||!inf[i].ac.length)return;ini.push(K.length);inf[i].ac.forEach(([,nm],j)=>K.push({i,j,nm,ab:!j,fe:j==inf[i].ac.length-1,c:inf[i].t.length>2}));fim.push(K.length-1)});const N=K.length,n=X.n;if(N<2||n<8)return null;const abre=ini.map((k,u)=>u==0||sec[K[k].i]!=sec[K[ini[u-1]].i]);let best=null;
  const ct=Array.from({length:n},(_,b)=>{const p=X.pos(b);const c=X.cp?.(b)||X.comp;return p==0?0:c%2==0&&p==c/2?.3:.9});
  for(let s=0;s<12;s++){const w=K.map(k=>W(k.nm,s));let f=new Float64Array(N).fill(-1e9);const V=[];ini.forEach((k,u)=>f[k]=u?-3:0);for(let k=0;k<N;k++)f[k]+=conc(w[k],X.det[0]);
    for(let b=1;b<n;b++){const g=new Float64Array(N),v=new Int32Array(N);let m=-1e9,e=0;for(const k of fim)if(f[k]>m){m=f[k];e=k}let u=0;for(let k=0;k<N;k++){let q=f[k],z=k;if(k&&f[k-1]-ct[b]>q){q=f[k-1]-ct[b];z=k-1}if(K[k].ab){const c=m-ct[b]-(abre[u]?2.4:4.5);u++;if(c>q){q=c;z=e}}g[k]=q+conc(w[k],X.det[b])+(temVoz?(K[k].c==canto[b]>0?.25:-.25):0);v[k]=z}V.push(v);f=g}
    let k=0;for(let i=1;i<N;i++)if(f[i]>f[k])k=i;const nt=f[k]+(s===esc?n*.03:0);if(!best||nt>best.nt){const o=new Int32Array(n);for(let b=n-1;b>=0;b--){o[b]=k;if(b)k=V[b-1][k]}best={nt,s,o}}}
  const oc=[];let u=null;best.o.forEach((k,b)=>{const q=K[k];if(b&&best.o[b-1]==k)return;if(!u||q.ab||q.i!=u.i)oc.push(u={i:q.i,a:null,z:null,c:-9,b:[]});u.b.push(b)});for(const o of oc){const m=inf[o.i].ac.length;while(o.b.length<m)o.b.push(o.b[o.b.length-1])}return{oc,s:best.s}}
// onde começa cada parte da cifra, em compassos inteiros
function partesDe(L,sec,comT,vez,tk,{off,comp,bat,bt,mc}){if(!comT)return[];const M=mc||[{b:0,c:0,comp}];const o=[];let s=-1,pi=-1,ult=-1;for(const[i,t]of vez){const nova=sec[i]!=s||i<=pi&&L.findIndex((l,k)=>sec[k]==sec[i]&&l.s==null)==i;pi=i;if(!nova)continue;s=sec[i];const q=tk.find(k=>k.o.i==i&&k.j==0&&Math.abs((k.b??-99)-bat(t))<comp*1.5),b=(q?q.b:Math.floor(bat(t)+.5))-off,c=Math.max(0,Math.round(barraDe(M,b)));if(c<=ult)continue;ult=c;const h=L.find((l,k)=>l.s!=null&&sec[k]==s);if(h)o.push({t:bt[Math.max(0,Math.min(bt.length-1,batidaDaBarra(M,c)+off))],nome:h.s,tipo:h.k})}return o}
// uma linha marcada à mão, de t até t2: os acordes dela caem nas batidas mais prováveis dali
export function naLinha(l,t,t2,x,semis){const A=l.a||[];if(!A.length)return[];const{det,bat}=mapa(x),n=x.bt.length,b0=bat(t),b1=Math.max(b0+1,bat(t2)),f=limpar(l.l||''),cp=Math.max((l.l||'').length,A[A.length-1][0]+1),so=f.t.length<3;
  const tk=A.map(([p,nm],j)=>({w:gira(notasDe(nm),semis),e:so?b0+(b1-b0)*j/A.length:b0+(b1-b0)*.86*p/cp,p:.35,lo:Math.max(0,Math.floor(b0-1)),hi:Math.max(Math.ceil(b1)-1,Math.floor(b0)+1)})),r=encaixar(tk,{det,n,comp:x.comp,...alturas(x)});
  return r?r.b.map((b,i)=>{let k=0,q=0;r.b.forEach((v,j)=>{if(v==b){q++;if(j<i)k++}});const s=x.bt[b]??t;return Math.round((s+((x.bt[b+1]??s+.5)-s)*k/q)*100)/100}):A.map(()=>t)}
