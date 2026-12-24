// Compasso — modelo da música: seções, faixas, tom, grade de batidas e roteiro que o motor segue.
import{NOMES,escala}from'./analise.js';import{ritmoDe}from'./andamento.js';export{NOMES,escala};
export const SR=44100;
export const TIPOS={introducao:['Introdução','I','#6fd0c5'],verso:['Verso','V','#5aa9ff'],verso1:['Verso 1','V1','#5aa9ff'],verso2:['Verso 2','V2','#5aa9ff'],verso3:['Verso 3','V3','#5aa9ff'],verso4:['Verso 4','V4','#5aa9ff'],prerefrao:['Pré-refrão','PR','#b79bff'],refrao:['Refrão','R','#ff7a45'],refrao1:['Refrão 1','R1','#ff7a45'],refrao2:['Refrão 2','R2','#ff7a45'],posrefrao:['Pós-refrão','PS','#ffa06b'],ponte:['Ponte','P','#ff5d8f'],ponte1:['Ponte 1','P1','#ff5d8f'],ponte2:['Ponte 2','P2','#ff5d8f'],instrumental:['Instrumental','IN','#ffd166'],interludio:['Interlúdio','IT','#ffd166'],solo:['Solo','S','#ffd166'],tag:['Tag','T','#8fd16a'],vamp:['Vamp','VP','#8fd16a'],ministracao:['Ministração','M','#7f9cff'],espontaneo:['Espontâneo','E','#7f9cff'],quebra:['Quebra','Q','#c9a27a'],subida:['Subida','SB','#c9a27a'],virada:['Virada','VR','#c9a27a'],final:['Final','F','#a5ab9a']};
export const FAIXAS={voz:['Voz','#ff6f6f'],coro:['Coro','#ff9c8a'],bateria:['Bateria','#ffb43a'],percussao:['Percussão','#e0933a'],loop:['Loop','#d8b45a'],baixo:['Baixo','#a8d65c'],guitarra:['Guitarra','#3fce93'],violao:['Violão','#63d9b4'],teclas:['Teclas','#45b8ff'],sintetizador:['Sintetizador','#6a9dff'],cordas:['Cordas','#a98bff'],metais:['Metais','#e58bff'],outros:['Outros','#c38dff'],click:['Click (faixa)','#cfd4c4'],guia:['Guia (faixa)','#9aa6ff'],original:['Original','#9aa08f']};
export const nomeFaixa=f=>f.nome||(FAIXAS[f.id.replace(/\d+$/,'')]||[f.id])[0]+(/\d+$/.exec(f.id)?' '+/\d+$/.exec(f.id)[0]:'');
export const corFaixa=id=>(FAIXAS[id.replace(/\d+$/,'')]||['','#9aa08f'])[1];
export const id=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const T_MAIOR=['C','Db','D','Eb','E','F','F#','G','Ab','A','Bb','B'],T_MENOR=['C','C#','D','Eb','E','F','F#','G','G#','A','Bb','B'];
export const nomeTom=(t,semis=0)=>t?(t.m?T_MENOR:T_MAIOR)[((t.r+semis)%12+12)%12]+(t.m?'m':''):'–';
// tom e BPM que a pessoa escolheu para esta música; valem no Estúdio e em cada repertório novo
export const escolhido=m=>({semis:m.semis||0,bpm:m.bpmT||null});
const NOMES0=NOMES,NOTA={C:0,D:2,E:4,F:5,G:7,A:9,B:11};const LET='CDEFGAB',alt=(n,a)=>NOTA[n]+(a=='#'?1:a=='b'?-1:0),m12=x=>((x%12)+12)%12;
// a nota do baixo é escrita a partir da fundamental: D/F# um tom acima é E/G#, e não E/Ab
// tom: o da cifra recebida; com ele, os acidentes saem na escrita do tom novo
export function transpor(ac,s,tom){if(!(s%12))return ac;let raiz=null;const NOMES=tom?escala({r:tom.r+s,m:tom.m}):NOMES0;return ac.replace(/(^|\/)([A-G])(#|b)?/g,(_,b,n,a)=>{const p=m12(alt(n,a)+s);if(!b){raiz=[n,NOMES[p]];return NOMES[p]}if(!raiz)return b+NOMES[p];const l=LET[(LET.indexOf(raiz[1][0])+LET.indexOf(n)-LET.indexOf(raiz[0])+7)%7],d=m12(p-NOTA[l]+6)-6;return b+(d==0?l:d==1?l+'#':d==-1?l+'b':NOMES[p])})}
// aceita também a escrita brasileira (C7/9, G4/7) e N.C. para trecho sem acorde
export const ehAcorde=t=>/^(N\.C\.|[A-G](#|b)?(m|maj|min|dim|aug|sus|add|\((add|omit|no|sus)?[#b\d\/,+\-M]+\)|[ºø°+\-M0-9()#b,])*(\/([A-G](#|b)?|[#b]?\d{1,2}[M+\-]?))*)$/.test(t);
export const arrumaAcorde=t=>/^n\.?\s?c\.?$/i.test(t.trim())?'N.C.':t.trim().replace(/(^|\/)([a-g])/g,(_,a,b)=>a+b.toUpperCase());
export const tempo=(s)=>{s=Math.max(0,s);return Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0')};
export const compassoTxt=m=>m.terno?(m.comp==2?'6/8':m.comp==4?'12/8':m.comp==3?'9/8':m.comp*3+'/8'):m.comp+'/4';
// posição (em amostras) de cada batida, da contagem até depois do fim
export function grade(m,r=1){const n=m.n/r,b=[],f=[],C=m.comp;let per,pos;
  if(m.batidas){const L=m.batidas,u=m.um;const med=(a,z)=>(L[z]-L[a])/(z-a),p0=med(0,Math.min(8,L.length-1)),p1=med(Math.max(0,L.length-9),L.length-1);pos=k=>{const i=k+u;return i<0?L[0]+i*p0:i>=L.length?L[L.length-1]+(i-L.length+1)*p1:L[i]}}
  else{per=60/m.bpm;pos=k=>m.t0+k*per}
  const o=C*5;for(let k=-o;;k++){const p=pos(k)*SR/r;b.push(p);f.push(((k%C)+C)%C+1);if(p>n+SR*4||k>20000)break}
  return{b:Float64Array.from(b),f:Uint8Array.from(f),comp:C,terno:!!m.terno,o}}
export function fimMusica(m){return m.fim??m.n}
// ---------- BPM de cada trecho ----------
// Quase toda música tem um andamento só; um medley tem um por música. b: batida em que o trecho começa, contada do compasso 1
const rtm=new WeakMap();export function ritmos(m){if(!m.batidas)return[{b:0,bpm:m.bpm,fixa:true}];if(m.ritmo)return m.ritmo;const u=rtm.get(m);if(u&&u.l===m.batidas&&u.um==m.um&&u.c==m.comp)return u.r;let r=ritmoDe(m.batidas,m.um,m.comp);if(r.length<2)r=[{b:0,bpm:m.bpm,fixa:false}];rtm.set(m,{l:m.batidas,um:m.um,c:m.comp,r});return r}
export const trechoEm=(R,b)=>{let k=0;while(R[k+1]&&R[k+1].b<=b)k++;return k};
// a grade de agora, com as batidas que vêm antes do compasso 1, no formato de andamento.js
export function gradeDe(m){if(m.batidas)return{T:m.batidas,um:m.um,comp:m.comp,ritmo:ritmos(m)};const per=60/m.bpm,n=m.n/SR,um=Math.max(0,Math.floor(m.t0/per+1e-6)),T=[];for(let i=-um;m.t0+i*per<n;i++)T.push(m.t0+i*per);return{T,um,comp:m.comp,ritmo:ritmos(m)}}
// grade nova: os acordes e as seções ficam onde soam, na batida e no compasso mais próximos
// em: [amostra em que soa, lugar que ocupa, grade]: ida e volta por uma grade errada não tira nada do lugar
export function porGrade(m,r){const g=grade(m),gk0=marcaGrade(m),em=(b,x,v)=>x.em&&x.em[1]==v&&x.em[2]==gk0?x.em[0]:Math.round(g.b[Math.max(0,Math.min(g.b.length-1,b+g.o))]),
  // junto: acordes que caíram na mesma batida (na metade do BPM, por exemplo). Voltam a ser dois quando couberem
  ac=(m.acordes||[]).flatMap(({junto,...a})=>[...(junto||[]).map(j=>[j.em[0],j]),[em(a.b,a,a.b),a]]).sort((x,y)=>x[0]-y[0]),se=[...m.secoes].sort((a,b)=>a.compasso-b.compasso).flatMap(({junto,...s})=>[[em(s.compasso*m.comp,s,s.compasso),s],...(junto||[]).map(j=>[j.em[0],j])]),Q=r.ritmo,fim=k=>Q[k+1]?r.T[Q[k+1].b+r.um]:m.n/SR,dur=k=>fim(k)-r.T[Q[k].b+r.um];
  if(r.comp)m.comp=r.comp;m.t0=r.T[r.um];if(Q.length<2&&Q[0].fixa){m.bpm=Q[0].bpm;m.batidas=null;m.um=0;m.ritmo=null}else{m.batidas=r.T;m.um=r.um;m.ritmo=Q.length>1?Q:null;/* o número da música é o do trecho mais longo */let k=0;for(let i=1;i<Q.length;i++)if(dur(i)>dur(k))k=i;m.bpm=Q[k].bpm}
  const n=grade(m),B=n.b,perto=p=>{let a=0,z=B.length-1;while(a<z){const q=(a+z)>>1;if(B[q]<p)a=q+1;else z=q}return(a&&p-B[a-1]<B[a]-p?a-1:a)-n.o};
  const gk1=marcaGrade(m),va=new Map(),L=[];for(const[p,a]of ac){const b=perto(p),x={...a,b,em:[p,b,gk1]},u=va.get(b);if(u){const{junto,...v}=u;x.junto=[...(junto||[]),v]}va.set(b,x)}m.acordes=[...va.values()].sort((a,b)=>a.b-b.b);
  const fm=fimMusica(m)-SR*.3,em1=c=>B[n.o+c*m.comp]??1e18;for(const[p,s]of se){let c=0;if(L.length){const q=Math.round(perto(p)/m.comp);c=q;for(const x of[q-1,q+1])if(x>=0&&Math.abs(em1(x)-p)<Math.abs(em1(c)-p))c=x;/* duas no mesmo compasso: a segunda começa no seguinte, e volta ao lugar quando o BPM permitir */c=Math.max(c,L[L.length-1].compasso+1)}
    const x={...s,compasso:c,em:[p,c,gk1]};if(c&&!(em1(c)<fm)){const u=L[L.length-1];u.junto=[...(u.junto||[]),x];continue}L.push(x)}m.secoes=L;return m}
// seções com início/fim em batidas e amostras. As divisas são arredondadas para baixo: para cima, a batida do tempo 1 ficaria fora da seção e o click sumiria.
// A última seção pode acabar no meio de um compasso; bfC e fimC marcam o compasso inteiro mais próximo, usado para repetir, saltar ou seguir para outra seção.
export function trechos(m,r=1,g=grade(m,r)){const S=[...m.secoes].sort((a,b)=>a.compasso-b.compasso),fim=Math.round(fimMusica(m)/r);let bfim=g.b.findIndex((p,i)=>i>=g.o&&p>=fim-SR*.05);if(bfim<0)bfim=g.b.length-1;
  const inteiro=(bi)=>{let k=bi;while(g.b[k+1]!=null&&g.b[k+1]<=fim)k++;const v=k+(g.b[k+1]!=null?(fim-g.b[k])/(g.b[k+1]-g.b[k]):0);let bfC=bi+Math.max(1,Math.round((v-bi)/m.comp))*m.comp;while(bfC>bi+m.comp&&g.b[bfC+m.comp]==null)bfC-=m.comp;return g.b[bfC]==null?{}:{bfC,fimC:Math.floor(g.b[bfC]),fimD:Math.floor(g.b[bfC+m.comp]??g.b[bfC])}};
  return S.map((s,i)=>{const bi=g.o+s.compasso*m.comp,pr=S[i+1],bf=pr?g.o+pr.compasso*m.comp:Math.max(bi+1,bfim);return{...s,bi,bf,ini:Math.floor(g.b[bi]),fim:pr?Math.floor(g.b[bf]):fim,...(pr?{}:inteiro(bi))}}).filter(s=>s.fim>s.ini&&s.ini<fim)}
export function rotulo(s){return s.nome||(TIPOS[s.tipo]||[s.tipo])[0]}
export const cor=s=>(TIPOS[s.tipo]||[0,0,'#a5ab9a'])[2];
export const abrev=s=>(TIPOS[s.tipo]||['','•'])[1];
export function ordem(m,it){const l=(it&&it.arranjo)||m.arranjo;const ok=l&&l.filter(x=>m.secoes.some(s=>s.id==x));return ok&&ok.length?ok:[...m.secoes].sort((a,b)=>a.compasso-b.compasso).map(s=>s.id)}
export const razao=(m,it)=>it&&it.bpm?it.bpm/m.bpm:1;
// nome da versão: semitons e a razão exata entre o andamento pedido e o da gravação
export function chaveVar(m,it){const s=(it&&it.semis)||0,r=razao(m,it);return !s&&Math.abs(r-1)<1e-4?m.id:`${m.id}@${s}@${Math.round(r*1e5)}`}
// identidade da grade: enquanto for a mesma, os acordes da música valem para o que está carregado
const mk=new WeakMap(),marcaB=l=>{let v=mk.get(l);if(!v){let s=0;l.forEach((t,i)=>s+=t*(i%7+1));mk.set(l,v=l.length+'@'+s.toFixed(3))}return v};
export const marcaGrade=m=>[m.bpm,m.comp,m.t0,m.um||0,m.batidas?marcaB(m.batidas):''].join('|');
// tudo o que o motor precisa para tocar um item
export function montar(m,it={},cfg={}){const r=razao(m,it),g=grade(m,r),T=trechos(m,r,g),por=Object.fromEntries(T.map(t=>[t.id,t])),ch=chaveVar(m,it),so=ch!=m.id&&Math.abs(r-1)<1e-4;
  const rota=ordem(m,it).map(k=>por[k]).filter(Boolean).map(s=>({sid:s.id,tipo:s.tipo,nome:rotulo(s),ini:s.ini,fim:s.fim,bi:s.bi,bf:s.bf,bfC:s.bfC,fimC:s.fimC,fimD:s.fimD,voz:s.tipo,guia:s.guia!==false,mudas:s.mudas&&s.mudas.length?s.mudas:null,midi:s.midi||null}));
  const mx=(it.mix||{}),fx=m.faixas.map(f=>{const o={...f,...(mx[f.id]||{})};return{id:f.id,tipo:f.id.replace(/\d+$/,''),chave:so&&/^(bateria|percussao|loop)/.test(f.id)?m.id:ch,g:o.g??1,pan:o.pan||0,mudo:!!o.mudo,solo:!!o.solo}});
  return{n:Math.round(m.n/r),gr:g,rota,fx,chave:ch,r,acordes:m.acordes||[],gk:marcaGrade(m),bpm:it.bpm||m.bpm,ritmo:ritmos(m).map(x=>({b:x.b,bpm:x.bpm*r})),comp:m.comp,semis:it.semis||0}}
// em: batida em que se quer entrar, quando não é o começo da seção
export function contagem(mt,i,comp,bars,em=null){const s=mt.rota[i];if(!s||!bars)return null;const bi=em??s.bi,b0=bi-bars*comp;if(b0<0)return null;const g=mt.gr;let bs=null;
  // num medley, as batidas de antes da entrada podem ser da outra música: a contagem ganha batidas próprias (bs), no andamento de quem entra
  if(mt.ritmo?.some(x=>x.b+g.o>b0&&x.b+g.o<=bi)){const n=Math.min(8,g.b.length-1-bi),per=n>0?(g.b[bi+n]-g.b[bi])/n:g.b[bi]-g.b[bi-1];bs=Array.from({length:bi-b0},(_,j)=>g.b[bi]-(bi-b0-j)*per)}
  return{ini:Math.floor(bs?bs[0]:g.b[b0]),fim:em==null?s.ini:Math.floor(g.b[bi]),bi:b0,bf:bi,mudo:i>0||bi>g.o,bs}} // só a entrada do compasso 1 deixa ouvir o que a banda toca antes dele
export function novaMusica(d){return{id:id(),titulo:'Sem nome',artista:'',criado:Date.now(),n:0,bpm:80,comp:4,terno:false,t0:0,tom:null,acordes:[],secoes:[],faixas:[],notas:'',yt:'',...d}}
// aplica o resultado da análise automática
export function comAnalise(m,a){m.semTempo=!a;if(!a){Object.assign(m,{bpm:80,comp:4,terno:false,t0:0,batidas:null,um:0,ritmo:null,acordes:[],arranjo:null,secoes:[{id:id(),tipo:'introducao',compasso:0}]});return m}
  m.bpm=a.bpm;m.comp=a.comp;m.terno=a.terno;m.tom=a.tom;m.acordes=a.acordes;m.confianca=a.confianca;m.ritmo=a.ritmo?.length>1?a.ritmo:null;if(a.fixa){m.t0=a.batidas[a.um];m.batidas=null;m.um=0}else{m.batidas=a.batidas;m.um=a.um;m.t0=a.batidas[a.um]}
  // seções; a primeira sempre começa no compasso 1
  const q=a.secoes.length?a.secoes:[{compasso:0,tipo:'introducao'}];m.secoes=q.map((s,i)=>({id:id()+i,tipo:s.tipo,compasso:i?s.compasso:0}));m.arranjo=null;return m}
