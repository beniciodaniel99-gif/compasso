// Compasso — modelo da música: seções, faixas, tom, grade de batidas e roteiro que o motor segue.
import{NOMES,escala}from'./analise.js';import{ritmoDe,compEm,barraDe,batidaDaBarra,umPerto,umAte,umDepois,alturaDe,trocaEm,montaCompassos}from'./andamento.js';export{compEm,barraDe,batidaDaBarra,umPerto,umAte,umDepois,alturaDe,trocaEm,montaCompassos};export{NOMES,escala};
export const SR=44100;
export const TIPOS={introducao:['Introdução','I','#7fdccb'],verso:['Verso','V','#8cc8ff'],verso1:['Verso 1','V1','#8cc8ff'],verso2:['Verso 2','V2','#8cc8ff'],verso3:['Verso 3','V3','#8cc8ff'],verso4:['Verso 4','V4','#8cc8ff'],prerefrao:['Pré-refrão','PR','#c9b6ff'],refrao:['Refrão','R','#ffb054'],refrao1:['Refrão 1','R1','#ffb054'],refrao2:['Refrão 2','R2','#ffb054'],posrefrao:['Pós-refrão','PS','#ffcb8f'],ponte:['Ponte','P','#ff9dbb'],ponte1:['Ponte 1','P1','#ff9dbb'],ponte2:['Ponte 2','P2','#ff9dbb'],instrumental:['Instrumental','IN','#ffe15a'],interludio:['Interlúdio','IT','#ffe15a'],solo:['Solo','S','#ffe15a'],tag:['Tag','T','#a9e07a'],vamp:['Vamp','VP','#a9e07a'],ministracao:['Ministração','M','#a9b8ff'],espontaneo:['Espontâneo','E','#a9b8ff'],quebra:['Quebra','Q','#dcc7a6'],subida:['Subida','SB','#dcc7a6'],virada:['Virada','VR','#dcc7a6'],final:['Final','F','#cdcac4']};
// o que a guia pode falar ao entrar num mini trecho, além do nome das seções
export const FALAS={voz:'Só voz',acustico:'Acústico',tudo:'Banda toda',cresce:'Cresce',baixa:'Baixa',segura:'Segura',parada:'Parada',repete:'Repete',ultima:'Última vez',quebra:'Quebra',subida:'Subida',virada:'Virada',solo:'Solo',instrumental:'Instrumental'};
export const FAIXAS={voz:['Voz','#d8483a'],coro:['Coro','#e2806c'],bateria:['Bateria','#d58a00'],percussao:['Percussão','#b9741c'],loop:['Loop','#a8923a'],baixo:['Baixo','#5f9c2d'],guitarra:['Guitarra','#1b9c6c'],violao:['Violão','#3fae95'],teclas:['Teclas','#2a7fd0'],sintetizador:['Sintetizador','#5a6fe0'],cordas:['Cordas','#8a62d8'],metais:['Metais','#bf5ac8'],outros:['Outros','#8d6aa6'],click:['Click (faixa)','#7a766f'],guia:['Guia (faixa)','#6470c4'],original:['Original','#7c7871']};
export const nomeFaixa=f=>f.nome||(FAIXAS[f.id.replace(/\d+$/,'')]||[f.id])[0]+(/\d+$/.exec(f.id)?' '+/\d+$/.exec(f.id)[0]:'');
export const corFaixa=id=>(FAIXAS[id.replace(/\d+$/,'')]||['','#7c7871'])[1];
export const id=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const T_MAIOR=['C','Db','D','Eb','E','F','F#','G','Ab','A','Bb','B'],T_MENOR=['C','C#','D','Eb','E','F','F#','G','G#','A','Bb','B'];
export const nomeTom=(t,semis=0)=>t?(t.m?T_MENOR:T_MAIOR)[((t.r+semis)%12+12)%12]+(t.m?'m':''):'–';
// ---------- pad ----------
// as três notas do acorde do pad, escritas no tom: a terça de G é B, e não outra letra. alt: semitons a mais ou a menos em cada uma
export function notasPad({r,m,alt=[0,0,0]}){const E=escala({r,m:m?1:0}),l=LET.indexOf((m?T_MENOR:T_MAIOR)[r][0]);return[0,m?3:4,7].map((n,k)=>{const a=alt[k]||0,p=m12(r+n+a),/* a primeira, meio tom abaixo, é a sétima do tom: em G, F#, e não Gb */L=LET[(l+(k||a!=-1?k*2:6))%7],d=m12(p-NOTA[L]+6)-6,x=L+(d>0?'#':d<0?'b':'');return Math.abs(d)>1||a>0||a<-1||a&&(k==1&&m||/Cb|Fb|E#|B#/.test(x))?E[p]:x})}
// acorde de passagem entre dois tons: tem nota em comum com os dois lados e cabe nas duas escalas. null: um vira o outro direto, porque já são vizinhos
export function passagemPad(a,b){const tri=(r,m)=>[r,r+(m?3:4),r+7].map(x=>x%12),esc=(r,m)=>(m?[0,2,3,5,7,8,10]:[0,2,4,5,7,9,11]).map(x=>(x+r)%12),em=(x,l)=>x.filter(n=>l.includes(n)).length,A=tri(a.r,a.m),B=tri(b.r,b.m),q=m12(b.r-a.r);if(em(A,B)>1||q==5||q==7)return null;let x=null,mx=-1;
  for(let r=0;r<12;r++)for(const m of[0,1]){const X=tri(r,m),cA=em(X,A),cB=em(X,B),g=m12(r-b.r);if(cA>2||cB>2)continue;const v=3*(!!cA+!!cB)+(cA+cB)*.6+(em(X,esc(a.r,a.m))+em(X,esc(b.r,b.m)))*.7+(g==7?m?.3:1.3:g==5?.9:0);if(v>mx+1e-9){mx=v;x={r,m}}}return x}
// tom e BPM que a pessoa escolheu para esta música; valem no Estúdio e em cada repertório novo
export const escolhido=m=>({semis:m.semis||0,bpm:m.bpmT||null,...(m.tonsT?{tons:{...m.tonsT}}:{})});
const NOMES0=NOMES,NOTA={C:0,D:2,E:4,F:5,G:7,A:9,B:11};const LET='CDEFGAB',alt=(n,a)=>NOTA[n]+(a=='#'?1:a=='b'?-1:0),m12=x=>((x%12)+12)%12;
// a nota do baixo é escrita a partir da fundamental: D/F# um tom acima é E/G#, e não E/Ab
// tom: o da cifra recebida; com ele, os acidentes saem na escrita do tom novo
export function transpor(ac,s,tom){if(!(s%12))return ac;let raiz=null;const NOMES=tom?escala({r:tom.r+s,m:tom.m}):NOMES0;return ac.replace(/(^|\/)([A-G])(#|b)?/g,(_,b,n,a)=>{const p=m12(alt(n,a)+s);if(!b){raiz=[n,NOMES[p]];return NOMES[p]}if(!raiz)return b+NOMES[p];const l=LET[(LET.indexOf(raiz[1][0])+LET.indexOf(n)-LET.indexOf(raiz[0])+7)%7],d=m12(p-NOTA[l]+6)-6;return b+(d==0?l:d==1?l+'#':d==-1?l+'b':NOMES[p])})}
// aceita também a escrita brasileira (C7/9, G4/7) e N.C. para trecho sem acorde
export const ehAcorde=t=>/^(N\.C\.|[A-G](#|b)?(m|maj|min|dim|aug|sus|add|\((add|omit|no|sus)?[#b\d\/,+\-M]+\)|[ºø°+\-M0-9()#b,])*(\/([A-G](#|b)?|[#b]?\d{1,2}[M+\-]?))*)$/.test(t);
export const arrumaAcorde=t=>/^n\.?\s?c\.?$/i.test(t.trim())?'N.C.':t.trim().replace(/(^|\/)([a-g])/g,(_,a,b)=>a+b.toUpperCase());
export const tempo=(s)=>{s=Math.max(0,s);return Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0')};
// os compassos de uma música ou de uma grade. m.comps: [{b, c, comp, terno}], só quando há mais de um (veja andamento.js); m.comp e m.terno são os do começo
export const medidas=x=>x.mc||x.comps||[{b:0,c:0,comp:x.comp,terno:!!x.terno}];
export const compassosTxt=m=>medidas(m).map(compassoTxt).filter((x,i,a)=>a.indexOf(x)==i).join(' e ');
export const compassoTxt=m=>m.terno?(m.comp==2?'6/8':m.comp==4?'12/8':m.comp==3?'9/8':m.comp*3+'/8'):m.comp+'/4';
// posição (em amostras) de cada batida, da contagem até depois do fim
export function grade(m,r=1){const n=m.n/r,b=[],f=[],C=m.comp,M=m.comps||null,Cm=M?Math.max(...M.map(x=>x.comp)):C;let per,pos;
  if(m.batidas){const L=m.batidas,u=m.um;const med=(a,z)=>(L[z]-L[a])/(z-a),p0=med(0,Math.min(8,L.length-1)),p1=med(Math.max(0,L.length-9),L.length-1);pos=k=>{const i=k+u;return i<0?L[0]+i*p0:i>=L.length?L[L.length-1]+(i-L.length+1)*p1:L[i]}}
  else{per=60/m.bpm;pos=k=>m.t0+k*per}
  const o=C*5;for(let k=-o;;k++){const p=pos(k)*SR/r;b.push(p);f.push(M?alturaDe(M,k)+1:((k%C)+C)%C+1);/* sobra depois do fim: numa música lenta, um salto pode esperar mais de um compasso */if(p>n+Math.max(SR*4,(p-b[b.length-2])*Cm*2.5)||k>20000)break}
  return{b:Float64Array.from(b),f:Uint8Array.from(f),comp:C,terno:!!m.terno,o,...(M?{mc:M}:{})}}
export function fimMusica(m){return m.fim??m.n}
// ---------- corte no ponto exato ----------
// batida em que cai a amostra p, contada do começo da grade, com a parte quebrada (12.5 é o meio da batida 12)
export function batidaDe(g,p){const b=g.b;let a=0,z=b.length-1;while(a<z){const q=(a+z+1)>>1;if(b[q]<=p)a=q;else z=q-1}const d=(b[a+1]??2*b[a]-b[a-1])-b[a];return a+Math.max(0,Math.min(.9999999,(p-b[a])/d))}
// tempo 1 do compasso em que pos cai, dentro do trecho s. null: o trecho foi cortado no meio desse compasso, e o começo dele é o próprio corte
export function compassoEm(g,s,pos){let u=null;for(let k=s.bi;k<s.bf&&g.b[k]<=pos+60;k++)if(g.f[k]==1)u=k;return u}
// Uma divisa feita no ponto exato guarda a amostra da gravação em pos, e o compasso dela é um número quebrado (12.4), que serve para a ordem. Sem pos, ela começa num compasso inteiro
export const compassoDe=(m,p,g=grade(m))=>barraDe(medidas(m),batidaDe(g,p)-g.o);
// a grade mudou: o que está preso ao som continua no lugar, e só o número do compasso é refeito
export function acertaLivres(m,g){if(!m.secoes.some(s=>s.pos!=null))return m;g??=grade(m);const L=[];for(const s of[...m.secoes].sort((a,b)=>a.compasso-b.compasso)){if(s.pos!=null)depoisDe(m,g,L.length?L[L.length-1].compasso:0,s);else encosta(m,g,L,s.compasso);L.push(s)}return m}
// põe uma divisa solta na altura c, que não é a do som dela. era: onde ela estava, para voltar quando couber
const poe=(m,g,s,c)=>{const v=g.o+batidaDaBarra(medidas(m),c),k=Math.floor(v);s.era??=s.pos;s.compasso=c;s.pos=Math.round(g.b[k]+(v-k)*(g.b[k+1]-g.b[k]));return s};
// a seção que começa no compasso c passou para antes de divisas soltas que vinham antes dela: elas ficam encostadas nela
const encosta=(m,g,L,c)=>{let t=c;for(let k=L.length-1;k>0&&L[k].pos!=null&&L[k].compasso>t-.02;k--)poe(m,g,L[k],t-=.03)};
// o começo da seção de antes (c0) pode ter passado para depois do corte: aí ele fica logo depois dela, para a ordem não virar. era: onde ele estava, para voltar quando couber
const depoisDe=(m,g,c0,s)=>{const p=s.era??s.pos,c=compassoDe(m,p,g);delete s.era;s.pos=p;if(c>c0+.02){s.compasso=c;return s}return poe(m,g,s,c0+.03)};
// ---------- BPM de cada trecho ----------
// Quase toda música tem um andamento só; um medley tem um por música. b: batida em que o trecho começa, contada do compasso 1
const rtm=new WeakMap();export function ritmos(m){if(!m.batidas)return[{b:0,bpm:m.bpm,fixa:true}];if(m.ritmo)return m.ritmo;const u=rtm.get(m);if(u&&u.l===m.batidas&&u.um==m.um&&u.c==m.comp&&u.M===m.comps)return u.r;let r=ritmoDe(m.batidas,m.um,m.comp,medidas(m));if(r.length<2)r=[{b:0,bpm:m.bpm,fixa:false}];rtm.set(m,{l:m.batidas,um:m.um,c:m.comp,M:m.comps,r});return r}
export const trechoEm=(R,b)=>{let k=0;while(R[k+1]&&R[k+1].b<=b)k++;return k};
// a grade de agora, com as batidas que vêm antes do compasso 1, no formato de andamento.js
export function gradeDe(m){const g=gradeDe0(m);if(m.comps)g.mt=m.comps.slice(1).map(x=>({t:g.T[x.b+g.um]??1e9,comp:x.comp,terno:x.terno}));return g}
function gradeDe0(m){if(m.batidas)return{T:m.batidas,um:m.um,comp:m.comp,ritmo:ritmos(m)};const per=60/m.bpm,n=m.n/SR,um=Math.max(0,Math.floor(m.t0/per+1e-6)),T=[];for(let i=-um;m.t0+i*per<n;i++)T.push(m.t0+i*per);return{T,um,comp:m.comp,ritmo:ritmos(m)}}
// grade nova: os acordes e as seções ficam onde soam, na batida e no compasso mais próximos
// em: [amostra em que soa, lugar que ocupa, grade]: ida e volta por uma grade errada não tira nada do lugar
// r.mt: as trocas de compasso, quando mudaram: [{t: segundo, comp, terno}]; sem ele, as de agora ficam onde soam, e a que cai no começo de um trecho de BPM vai com ele
export function porGrade(m,r){const g=grade(m),gk0=marcaGrade(m),M0=medidas(m),R0=m.comps?ritmos(m):null,em=(b,x,v)=>x.em&&x.em[1]==v&&x.em[2]==gk0?x.em[0]:Math.round(g.b[Math.max(0,Math.min(g.b.length-1,b+g.o))]),
  // junto: acordes que caíram na mesma batida (na metade do BPM, por exemplo). Voltam a ser dois quando couberem
  ac=(m.acordes||[]).flatMap(({junto,...a})=>[...(junto||[]).map(j=>[j.em[0],j]),[em(a.b,a,a.b),a]]).sort((x,y)=>x[0]-y[0]),se=[...m.secoes].sort((a,b)=>a.compasso-b.compasso).flatMap(({junto,...s})=>[[s.era??s.pos??em(batidaDaBarra(M0,s.compasso),s,s.compasso),s],...(junto||[]).map(j=>[j.era??j.pos??j.em[0],j])]),Q=r.ritmo,fim=k=>Q[k+1]?r.T[Q[k+1].b+r.um]:m.n/SR,dur=k=>fim(k)-r.T[Q[k].b+r.um],
  MT=r.mt?r.mt.map(x=>({...x,p:x.r&&Q[x.r]?r.T[Q[x.r].b+r.um]*SR:x.t*SR})):M0.slice(1).map(x=>{const j=Q.length==R0.length?R0.findIndex((q,i)=>i&&q.b==x.b):-1;return{comp:x.comp,terno:x.terno,p:j>0?r.T[Q[j].b+r.um]*SR:em(x.b,x,x.b)}});
  if(r.comp)m.comp=r.comp;m.comps=null;m.t0=r.T[r.um];if(Q.length<2&&Q[0].fixa){m.bpm=Q[0].bpm;m.batidas=null;m.um=0;m.ritmo=null}else{m.batidas=r.T;m.um=r.um;m.ritmo=Q.length>1?Q:null;/* o número da música é o do trecho mais longo */let k=0;for(let i=1;i<Q.length;i++)if(dur(i)>dur(k))k=i;m.bpm=Q[k].bpm}
  const n=grade(m),B=n.b,perto=p=>{let a=0,z=B.length-1;while(a<z){const q=(a+z)>>1;if(B[q]<p)a=q+1;else z=q}return(a&&p-B[a-1]<B[a]-p?a-1:a)-n.o};m.comps=montaCompassos(m.comp,m.terno,MT.map(({p,comp,terno})=>({b:perto(p),comp,terno,p})));const M1=medidas(m);
  const gk1=marcaGrade(m);for(const x of M1)if(x.p!=null){x.em=[x.p,x.b,gk1];delete x.p}if(!m.comps)delete m.comps;const va=new Map(),L=[];for(const[p,a]of ac){const b=perto(p),x={...a,b,em:[p,b,gk1]},u=va.get(b);if(u){const{junto,...v}=u;x.junto=[...(junto||[]),v]}va.set(b,x)}m.acordes=[...va.values()].sort((a,b)=>a.b-b.b);
  const fm=fimMusica(m)-SR*.3,em1=c=>B[n.o+batidaDaBarra(M1,c)]??1e18;for(const[p,s]of se){if(s.pos!=null&&L.length){/* presa ao som, e não ao compasso */L.push(depoisDe(m,n,L[L.length-1].compasso,{...s}));continue}let c=0;if(L.length){const q=Math.round(barraDe(M1,perto(p)));c=q;for(const x of[q-1,q+1])if(x>=0&&Math.abs(em1(x)-p)<Math.abs(em1(c)-p))c=x;/* uma seção vale mais que o mini trecho que ficou no compasso dela: ele espera, guardado, até caber de novo */while(!s.p&&L.length>1&&L[L.length-1].p&&L[L.length-1].compasso>=c){const{junto,...v}=L.pop(),u=L[L.length-1];u.junto=[...(u.junto||[]),v,...(junto||[])]}/* uma divisa solta passou um pouco do compasso desta: anda menos quem encosta, e é ela */{const u=L[L.length-1],a=L.findLast(x=>x.pos==null);if(u.pos!=null&&u.compasso>c-.02&&(a?.compasso??-1)<c&&u.pos-em1(c)<em1(Math.floor(u.compasso)+1)-p)encosta(m,n,L,c)}/* duas no mesmo compasso: a segunda começa no seguinte, e volta ao lugar quando o BPM permitir */c=Math.max(c,Math.floor(L[L.length-1].compasso)+1)}
    const x={...s,compasso:c,em:[p,c,gk1]};if(c&&!(em1(c)<fm)){const u=L[L.length-1];u.junto=[...(u.junto||[]),x];continue}L.push(x)}m.secoes=L;return m}
// seções com início/fim em batidas e amostras. As divisas são arredondadas para baixo: para cima, a batida do tempo 1 ficaria fora da seção e o click sumiria.
// A última seção pode acabar no meio de um compasso; bfC e fimC marcam o compasso inteiro mais próximo, usado para repetir, saltar ou seguir para outra seção.
// Uma divisa no ponto exato fica na amostra dela. bi e bf são sempre a primeira batida que soa dali em diante; vi e vf, a altura exata, com a parte quebrada; bg e bgf, o tempo 1 mais perto, por onde a guia conta.
// música sem seção nenhuma (cópia antiga ou incompleta): toca inteira, como uma seção só
const SEM=[{id:'toda',tipo:'introducao',compasso:0}],secoesDe=m=>m.secoes?.length?m.secoes:SEM;
export function trechos(m,r=1,g=grade(m,r)){const M=medidas(m),bd=x=>g.o+batidaDaBarra(M,x.compasso),em=x=>x.pos!=null?Math.round(x.pos/r):Math.floor(g.b[bd(x)]),prim=p=>{let a=0,z=g.b.length-1;while(a<z){const q=(a+z)>>1;if(g.b[q]<p-.5)a=q+1;else z=q}return a},um=v=>g.o+umPerto(M,v-g.o);
  const fim=Math.round(fimMusica(m)/r),S=[...secoesDe(m)].sort((a,b)=>a.compasso-b.compasso).filter((x,i)=>!i||(x.pos!=null?em(x):g.b[bd(x)])<fim-441);let bfim=g.b.findIndex((p,i)=>i>=g.o&&p>=fim-SR*.05);if(bfim<0)bfim=g.b.length-1;
  const inteiro=(bi)=>{let k=bi;while(g.b[k+1]!=null&&g.b[k+1]<=fim)k++;const v=k+(g.b[k+1]!=null?(fim-g.b[k])/(g.b[k+1]-g.b[k]):0);const s=compEm(M,v-g.o-1e-3),C=s.comp,b0=Math.max(bi,g.o+s.b);let bfC=b0+Math.round((v-b0)/C)*C;if(bfC<=bi)bfC=b0+C;while(bfC>b0+C&&g.b[bfC+C]==null)bfC-=C;return g.b[bfC]==null?{}:{bfC,fimC:Math.floor(g.b[bfC]),fimD:Math.floor(g.b[bfC+C]??g.b[bfC])}};
  const N=nomesDe(m);return S.map((s,i)=>{const pr=S[i+1],ini=em(s),bi=s.pos!=null?prim(ini):bd(s),f=pr?em(pr):fim,bf=pr?pr.pos!=null?prim(f):bd(pr):Math.max(bi+1,bfim),vi=s.pos!=null?batidaDe(g,ini):bi,vf=pr&&pr.pos==null?bf:batidaDe(g,f),t=pr||s.pos!=null?{}:inteiro(bi);
    return{...s,...N.get(s.id),ult:!pr,bi,bf,ini,fim:f,vi,vf,bg:um(vi),bgf:pr||s.pos!=null?um(vf):t.bfC??bf,...t}}).filter(s=>s.fim>s.ini&&s.ini<fim)}
export function rotulo(s){return s.nome||(TIPOS[s.tipo]||[s.tipo])[0]}
// Mini trechos: uma seção pode ter partes. A parte é uma seção com p:1, que começa no meio da anterior e é dela: mesmo tipo e mesma cor.
// Sem nome próprio, as partes são A, B, C (Verso 1A, Refrão B). A divisa pode cair em qualquer ponto; nos saltos e nas repetições, quem mantém o tempo é o motor.
const letra=k=>k<26?String.fromCharCode(65+k):String(k+1);
export const ordenadas=m=>[...secoesDe(m)].sort((a,b)=>a.compasso-b.compasso);
export function gruposDe(m){const L=[];for(const s of ordenadas(m))s.p&&L.length?L[L.length-1].push(s):L.push([s]);return L}
// id → tipo (o da seção inteira), base (nome da seção), cheio (nome a mostrar), curto (só a parte), parte (ordem dela), partes (quantas são), cab (id da seção)
export function nomesDe(m){const o=new Map();for(const g of gruposDe(m)){const c=g[0],b=rotulo(c),n=g.length,cola=/\d$/.test(b)?'':' ';g.forEach((s,k)=>{const v=(k?s.nome:c.nomeA)||k&&s.fala!=c.tipo&&FALAS[s.fala]||'',curto=n>1?v||letra(k):'';o.set(s.id,{tipo:c.tipo,base:b,cheio:n>1?v||b+cola+letra(k):b,curto,letra:n>1&&!v?letra(k):'',parte:k,partes:n,cab:c.id})})}for(const x of m.copias||[])o.set(x.id,nomeCopia(x));return o}
// ---------- trechos copiados ----------
// m.arranjo: a ordem em que a música toca, quando não é a da gravação; tem ids de seções e de cópias.
// m.copias: trechos tirados da gravação com começo e fim próprios: [{id, tipo, nome, a, z: amostras da gravação, la, lz: 1 se a ponta está solta, no ponto exato, em vez de presa à batida mais perto, mudas, guia…}]. O áudio não é duplicado
const nomeCopia=x=>({tipo:x.tipo,base:rotulo(x),cheio:rotulo(x),curto:'',letra:'',parte:0,partes:1,cab:x.id});
export const copiasDe=(m,it)=>it?.copias||m.copias||[];
// as cópias, com as mesmas medidas que trechos() dá às seções
export function pecas(m,it,r=1,g=grade(m,r)){const M=medidas(m),N=Math.round(fimMusica(m)/r),um=v=>g.o+umPerto(M,v-g.o),prim=p=>{let a=0,z=g.b.length-1;while(a<z){const q=(a+z)>>1;if(g.b[q]<p-.5)a=q+1;else z=q}return a},
  ponta=(p,solta)=>{p=Math.max(0,Math.min(N,Math.round(p/r)));const k=Math.round(batidaDe(g,p)),b=Math.floor(g.b[k]);/* solta a menos de 2 milésimos da batida: é a batida */if((!solta||Math.abs(b-p)<90)&&b<=N)return{p:b,b:k,v:k};return{p,b:prim(p),v:batidaDe(g,p)}};
  return copiasDe(m,it).map(x=>{const a=ponta(x.a,x.la),z=ponta(x.z,x.lz);return{...x,...nomeCopia(x),copia:1,ult:false,ini:a.p,fim:z.p,bi:a.b,bf:z.b,vi:a.v,vf:z.v,bg:um(a.v),bgf:um(z.v)}}).filter(x=>x.fim>x.ini)}
// a cópia de um trecho (de trechos ou de pecas, na velocidade da gravação), com o que estava combinado nele
export function copiar1(m,s){const g=grade(m),solta=(p,v)=>Math.abs(p-g.b[Math.round(v)])>2?1:0,o={id:id(),tipo:s.tipo,a:s.ini,z:s.fim};if(solta(s.ini,s.vi))o.la=1;if(solta(s.fim,s.vf))o.lz=1;if(s.cheio!=(TIPOS[s.tipo]||[])[0])o.nome=s.cheio;for(const k of['mudas','guia','midi','pad','aviso','laco'])if(s[k]!=null)o[k]=k=='mudas'?[...s.mudas]:s[k];return o}
// fn mexe nas seções. A ordem própria da música continua tocando os mesmos pedaços de som: o que foi dividido entra dividido, o que foi juntado entra junto, e o que não corresponde a seção nenhuma vira cópia
export function manterOrdem(m,fn){if(!m.arranjo?.length)return fn();const V=new Map(trechos(m).map(s=>[s.id,s])),A=ordem(m,{}),r=fn(),N=trechos(m),o=[],C=[...(m.copias||[])];
  for(let k=0;k<A.length;){const v=V.get(A[k]);if(!v){if(C.some(x=>x.id==A[k]))o.push(A[k]);k++;continue}let j=k+1;while(j<A.length&&V.get(A[j])?.ini==V.get(A[j-1]).fim)j++;const i0=N.findIndex(s=>s.ini==v.ini);let foi=0;
    for(;i0>=0&&j>k&&!foi;j--){const i1=N.findIndex(s=>s.fim==V.get(A[j-1]).fim);if(i1>=i0){o.push(...N.slice(i0,i1+1).map(s=>s.id));k=j;foi=1}}if(!foi){const x=copiar1(m,v);C.push(x);o.push(x.id);k++}}
  m.copias=C.length?C:null;m.arranjo=o;arrumaOrdem(m);return r}
// muda só onde a marcação do pedaço que vai da seção de até a seção ate (ids) começa ('a') ou acaba ('z'); l: {compasso, pos}. Som, letra, acordes e BPM não mudam.
// O vizinho cede espaço, mas nunca some: fica com pelo menos um compasso. Devolve 1 se mudou, 0 se parou no limite do vizinho, ou -1 se não cabe
export function esticar(m,de,ate,k,l){const e=.12*m.bpm/60/m.comp,fim=compassoDe(m,fimMusica(m)),L=ordenadas(m),i=L.findIndex(s=>s.id==de),j=L.findIndex(s=>s.id==ate),fica=s=>({compasso:s.compasso,pos:s.pos}),poe=(s,q)=>{s.compasso=q.compasso;delete s.era;if(q.pos!=null)s.pos=q.pos;else delete s.pos};if(i<0||j<0)return-1;
  if(k=='z'){const N=L[j+1];if(!N||l.compasso<L[j].compasso+e)return-1;const px=L[j+2]?.compasso??fim;let lim=Math.ceil(px-1e-6)-1;/* a divisa do outro lado não está num tempo 1: a parte não pode ficar só com um fiapo */if(px-lim<.5)lim--;if(l.compasso>lim){poe(N,lim>N.compasso?{compasso:lim}:fica(N));return 0}poe(N,l);return 1}
  const P=L[i-1];if(!P||l.compasso>(L[i+1]?.compasso??fim)-e)return-1;let lim=Math.floor(P.compasso+1e-6)+1;if(lim-P.compasso<.5)lim++;if(l.compasso<lim){poe(L[i],lim<L[i].compasso?{compasso:lim}:fica(L[i]));return 0}poe(L[i],l);return 1}
// ordem igual à da gravação não é ordem própria
export function arrumaOrdem(m){if(m.arranjo&&ordenadas(m).map(s=>s.id).join()==m.arranjo.join())m.arranjo=null;if(!m.copias?.length)m.copias=null}
// divide a seção em que cai o compasso c (com pos, o ponto exato na gravação); devolve a parte nova, ou null se já há uma divisa ali
export function dividirSecao(m,c,pos=null){if(!m.secoes?.length)m.secoes=[{...SEM[0],id:id()}];const L=ordenadas(m);if(!(c>0)||L.some(s=>s.compasso==c))return null;const v=L.filter(s=>s.compasso<c).pop();if(!v)return null;const cab=gruposDe(m).find(g=>g.includes(v))[0],n={id:id(),tipo:cab.tipo,compasso:c,p:1,...(pos!=null?{pos}:{})};if(v.mudas?.length)n.mudas=[...v.mudas];if(cab.guia===false)n.guia=false;m.secoes.push(n);return{nova:n,velha:v}}
// a seção ou parte s deixa de existir e o trecho dela passa para a anterior. Se ela tinha partes, a primeira vira a seção
export function juntarSecao(m,s){const g=gruposDe(m).find(g=>g.includes(s));if(!g)return;if(g[0]===s&&g[1]){const n=g[1];delete n.p;n.tipo=s.tipo;if(n.nome)n.nomeA=n.nome;n.nome=s.nome;if(!n.nome)delete n.nome;delete n.fala;if(s.mus)n.mus??=s.mus;if(s.guia===false)n.guia=false;else delete n.guia}m.secoes=m.secoes.filter(x=>x!==s)}
// ---------- medley ----------
// Uma gravação pode trazer várias músicas emendadas. s.mus marca a seção em que começa outra: {k: nome interno, r e m: o tom dela, escrito como o da música inteira, nome}.
// O tom pedido para cada uma é contado a partir do pedido para o medley inteiro: {k: semitons a mais ou a menos}. Na música, m.tonsT; no item de um repertório, i.tons.
const CURTO=SR*8,mdl=new WeakMap(); // mais curto que isso não tem tom próprio: a emenda precisa de espaço
// as músicas de dentro da gravação, na ordem: [{k, tom, nome, ini: amostra em que começa, b: batida, contada do compasso 1, sid: seção}]. null: é uma música só
export function medleyDe(m){const S=m.secoes;if(!S?.some(s=>s.mus))return null;const ch=JSON.stringify([marcaGrade(m),m.fim??m.n,m.tom,S.filter(s=>s.mus).map(s=>[s.id,s.compasso,s.pos,s.mus])]),u=mdl.get(m);if(u?.ch==ch)return u.L;
  const g=grade(m),MM=medidas(m),fim=fimMusica(m),L=[{k:'',tom:m.tom,nome:'',ini:0,b:-1e9,sid:null}];for(const s of ordenadas(m)){const q=s.mus;if(!q||!(s.compasso>0))continue;const ini=s.pos??Math.floor(g.b[g.o+batidaDaBarra(MM,s.compasso)]??1e18);if(ini<L[L.length-1].ini+CURTO||ini>fim-CURTO)continue;L.push({k:q.k,tom:{r:q.r,m:q.m?1:0},nome:q.nome||'',ini,b:s.pos!=null?batidaDe(g,ini)-g.o:batidaDaBarra(MM,s.compasso),sid:s.id})}
  const v=L.length>1?L:null;mdl.set(m,{ch,L:v});return v}
const meio=x=>{x=m12(x);return x>6?x-12:x},ateSeis=s=>s>6?s-12:s<-6?s+12:s;
export const soa=(t,s)=>t?{r:m12(t.r+s),m:t.m?1:0}:null;
// semitons que cada música do medley anda, do tom escrito ao pedido, de −5 a +6
export function tonsDe(m,it){const L=medleyDe(m),s=it?.semis||0;return L?L.map(x=>x.k&&it?.tons?.[x.k]?meio(s+it.tons[x.k]):s):[s]}
// quanto o som da gravação anda em cada trecho: [[amostra em que começa, semitons], ...], só onde muda. m.sobe: o que falta para a gravação chegar ao tom da música, quando a cifra diz outro
export function somDe(m,it){const L=medleyDe(m),o=[];tonsDe(m,it).forEach((s,k)=>{const v=ateSeis(s+(m.sobe||0));if(!o.length||o[o.length-1][1]!=v)o.push([L?L[k].ini:0,v])});return o}
// tom em que a música começa ou, com fim, em que ela acaba, na ordem em que vai ser tocada: {r, m}, ou null
export function tomDas(m,it,fim){const L=medleyDe(m),T=tonsDe(m,it);if(!L)return soa(m.tom,T[0]);const o=ordem(m,it),S=ordenadas(m),onde=id=>S.findIndex(s=>s.id==id),q=o[fim?o.length-1:0],at=onde(q),cp=at<0&&copiasDe(m,it).find(x=>x.id==q);let k=0;L.forEach((x,i)=>{if(i&&(cp?x.ini<=cp.a+SR*.1:onde(x.sid)<=at))k=i});return soa(L[k].tom,T[k])}
// semitons para a música começar no tom alvo. Entre um tom maior e um menor, vale o relativo: G e Em têm as mesmas notas
export function semisPara(m,it,alvo){const t=tomDas(m,{...it,semis:0});return t&&alvo?meio((!t.m==!alvo.m?alvo.r:alvo.m?alvo.r+3:alvo.r-3)-t.r):null}
// o nome desse tom, na escrita do modo da música
export const mesmoTom=(t,alvo)=>nomeTom({r:m12(!t.m==!alvo.m?alvo.r:alvo.m?alvo.r+3:alvo.r-3),m:t.m});
// tom para as listas: num medley, o de cada música, na ordem
export function tonsTxt(m,it={}){const L=medleyDe(m);if(!L)return nomeTom(m.tom,it.semis||0);const T=tonsDe(m,it),l=L.map((x,k)=>nomeTom(x.tom,T[k])).filter((x,i,a)=>x!=a[i-1]);return l.length>3?l.slice(0,3).join(' → ')+'…':l.join(' → ')}
// no que o motor carregou: a música do medley que soa na batida b, contada do compasso 1, e o acorde a como aparece nela
export const musEm=(mt,b)=>{let k=0;while(mt.tons[k+1]&&mt.tons[k+1].b<=b+1e-6)k++;return mt.tons[k]};
export const acordeDe=(mt,a)=>{const x=musEm(mt,a.b);return transpor(a.nome,x.semis,x.tom)};
export const tonsPara=(m,it,r=1)=>{const L=medleyDe(m),T=tonsDe(m,it);return(L||[{k:'',tom:m.tom,nome:'',ini:0,b:-1e9}]).map((x,k)=>({k:x.k,b:x.b,ini:x.ini/r,tom:x.tom,nome:x.nome,semis:T[k]}))};
// ---------- pedaços de uma faixa ----------
// f.ped: onde cada pedaço começa (amostra da gravação) e se está calado: [{a:0,m:0},{a:88200,m:1}]. O áudio guardado não muda
export const pedacos=f=>f.ped?.length?f.ped:[{a:0,m:0}];
const arruma=(f,L)=>{if(L.length<2&&!L[0]?.m)delete f.ped;else f.ped=L};
export const pedacoEm=(f,p)=>{const L=pedacos(f);let k=0;while(L[k+1]&&L[k+1].a<=p)k++;return k};
export function cortarFaixa(f,p){const L=pedacos(f).map(x=>({...x})),k=pedacoEm(f,p);if(L[k].a==p||p<=0)return false;L.splice(k+1,0,{a:Math.round(p),m:L[k].m});arruma(f,L);return true}
// tira o corte que abre o pedaço k; o pedaço junto só continua calado se os dois lados estavam
export function juntarFaixa(f,k){const L=pedacos(f).map(x=>({...x}));if(!k||!L[k])return;L[k-1].m=L[k-1].m&&L[k].m?1:0;L.splice(k,1);arruma(f,L)}
export function calarPedaco(f,k){const L=pedacos(f).map(x=>({...x}));if(!L[k])return;L[k].m=L[k].m?0:1;arruma(f,L)}
// de várias faixas para uma só: todos os cortes, e calado só onde todas estavam
export function pedacosDeTodas(l){if(!l.some(f=>f.ped))return null;const P=[...new Set(l.flatMap(f=>pedacos(f).map(x=>x.a)))].sort((a,b)=>a-b),o={};arruma(o,P.map(a=>({a,m:l.every(f=>pedacos(f)[pedacoEm(f,a)].m)?1:0})));return o.ped||null}
// trechos calados, em amostras da versão que toca: [[início, fim], ...]
export function silencios(f,n,r=1){if(!f.ped)return null;const L=f.ped,o=[];L.forEach((x,k)=>{if(!x.m)return;const a=Math.round(x.a/r),z=Math.round((L[k+1]?.a??n)/r),u=o[o.length-1];if(u&&u[1]==a)u[1]=z;else o.push([a,z])});return o.length?o:null}
export const cor=s=>(TIPOS[s.tipo]||[0,0,'#cdcac4'])[2];
export const abrev=s=>(TIPOS[s.tipo]||['','•'])[1];
export function ordem(m,it){const l=(it&&it.arranjo)||m.arranjo;const C=copiasDe(m,it),ok=l&&l.filter(x=>m.secoes.some(s=>s.id==x)||C.some(s=>s.id==x));return ok&&ok.length?ok:[...secoesDe(m)].sort((a,b)=>a.compasso-b.compasso).map(s=>s.id)}
export const razao=(m,it)=>it&&it.bpm?it.bpm/m.bpm:1;
// a versão que é a própria gravação, sem mexer no som
export const comoGravado=m=>({semis:-(m.sobe||0)||0,bpm:null});
// nome da versão: semitons, a razão exata entre o andamento pedido e o da gravação e, num medley com mais de um tom, onde cada um começa
export function chaveVar(m,it){const[[,s],...P]=somDe(m,it),r=razao(m,it);return !s&&!P.length&&Math.abs(r-1)<1e-4?m.id:`${m.id}@${s}@${Math.round(r*1e5)}${P.length?'@'+P.map(p=>p.join(':')).join(','):''}`}
// batida em que se sai do trecho s para entrar no q sem o click perder o passo (a mesma conta do motor)
export function saidaPara(g,s,q){if(q.ini==s.fim)return s.vf;const M=medidas(g),o=g.o,zera=(x,C)=>x<1e-3||x>C-1e-3?0:x,a=compEm(M,q.vi-o),k=trocaEm(M,s.vf-o-1e-3),b=M[k],z=M[k+1]?o+M[k+1].b:1/0,f=zera(alturaDe(M,q.vi-o),a.comp),C=b.comp,fi=f&&M.length>1?(C-(a.comp-f)%C)%C:f;if(!fi&&s.bfC!=null)return s.bfC;const o1=o+b.b;let x=o1+fi+C*Math.round((s.vf-o1-fi)/C);if(!fi&&(x>z||z-s.vf<=Math.abs(x-s.vf)))x=z;while(x<s.vi+.5)x=fi?x+C:o+umDepois(M,x-o);return x}
// identidade da grade: enquanto for a mesma, os acordes da música valem para o que está carregado
const mk=new WeakMap(),marcaB=l=>{let v=mk.get(l);if(!v){let s=0;l.forEach((t,i)=>s+=t*(i%7+1));mk.set(l,v=l.length+'@'+s.toFixed(3))}return v};
export const marcaGrade=m=>[m.bpm,m.comp,m.t0,m.um||0,m.batidas?marcaB(m.batidas):'',...(m.comps||[]).map(x=>x.b+':'+x.comp+(x.terno?'t':''))].join('|');
// tudo o que o motor precisa para tocar um item
export function montar(m,it={},cfg={}){const r=razao(m,it),g=grade(m,r),T=[...trechos(m,r,g),...pecas(m,it,r,g)],por=Object.fromEntries(T.map(t=>[t.id,t])),ch=chaveVar(m,it),so=ch!=m.id&&Math.abs(r-1)<1e-4;
  const rota=ordem(m,it).map(k=>por[k]).filter(Boolean).map((s,i,L)=>({sid:s.id,...(s.copia?{copia:1}:{}),tipo:s.tipo,nome:s.cheio,base:s.base,curto:s.curto,letra:s.letra,cab:s.cab,parte:s.parte,partes:s.partes,/* continua a parte de antes, sem corte: a guia não anuncia */liso:!!s.parte&&!s.fala&&L[i-1]?.cab==s.cab&&L[i-1].parte==s.parte-1,ini:s.ini,fim:s.fim,bi:s.bi,bf:s.bf,vi:s.vi,vf:s.vf,bg:s.bg,bgf:s.bgf,bfC:s.bfC,fimC:s.fimC,fimD:s.fimD,ult:s.ult,/* 'secao', ou o nome de um tipo guardado por uma versão anterior: o da seção, seja qual for agora */voz:FALAS[s.fala]?s.fala:s.tipo,guia:s.guia!==false,mudas:s.mudas&&s.mudas.length?s.mudas:null,midi:s.midi||null,/* ao entrar aqui: 1 liga o pad, 0 desliga; e o recado escrito para quem toca */pad:s.pad??null,aviso:s.aviso||'',laco:s.laco?1:0}));
  const mx=(it.mix||{}),fx=m.faixas.map(f=>{const o={...f,...(mx[f.id]||{})};return{id:f.id,tipo:f.id.replace(/\d+$/,''),chave:so&&/^(bateria|percussao|loop)/.test(f.id)?m.id:ch,g:o.g??1,pan:o.pan||0,mudo:!!o.mudo,solo:!!o.solo,sil:silencios(f,m.n,r)}});
  if(m.secoes.some(s=>s.pos!=null)||rota.some(s=>s.copia)){const N=Math.round(m.n/r);for(const s of rota)s.ate=Math.min(N,Math.max(s.fim,Math.floor(g.b[Math.min(g.b.length-1,s.bf+Math.max(...medidas(m).map(x=>x.comp)))])))}
  return{n:Math.round(m.n/r),gr:g,rota,fx,chave:ch,r,acordes:m.acordes||[],gk:marcaGrade(m),bpm:it.bpm||m.bpm,ritmo:ritmos(m).map(x=>({b:x.b,bpm:x.bpm*r})),comp:m.comp,semis:it.semis||0,tons:tonsPara(m,it,r),pede:{semis:it.semis||0,tons:it.tons}}}
// em: batida em que se quer entrar, quando não é o começo da seção
// Um trecho que começa no meio do compasso é contado do tempo 1: a contagem inteira e mais as batidas até ele. Se faltava pouco para acabar o compasso, esse compasso já é a contagem
export function contagem(mt,i,comp,bars,em=null){const s=mt.rota[i];if(!s||!bars)return null;const g=mt.gr,bi=em??s.bi,M=medidas(g);comp=compEm(M,bi-g.o).comp;const alt=em==null&&s.vi!=null?g.mc?alturaDe(M,s.vi-g.o):(s.vi-g.o)%comp:0,b0=alt?Math.floor(s.vi-alt+1e-6)-(alt>=comp*.75?bars-1:bars)*comp:bi-bars*comp;if(b0<0)return null;let bs=null;
  // num medley, as batidas de antes da entrada podem ser da outra música: a contagem ganha batidas próprias (bs), no andamento de quem entra
  if(mt.ritmo?.some(x=>x.b+g.o>b0&&x.b+g.o<=bi)){const n=Math.min(8,g.b.length-1-bi),per=n>0?(g.b[bi+n]-g.b[bi])/n:g.b[bi]-g.b[bi-1];bs=Array.from({length:bi-b0},(_,j)=>g.b[bi]-(bi-b0-j)*per)}
  return{ini:Math.floor(bs?bs[0]:g.b[b0]),fim:em==null?s.ini:Math.floor(g.b[bi]),bi:b0,bf:bi,vf:em==null?s.vi??bi:bi,bg:em==null?s.bg??bi:bi,mudo:i>0||bi>g.o,bs,/* num medley, a contagem é a do compasso de quem entra: altura da primeira batida dela */...(g.mc?{comp,terno:!!compEm(M,bi-g.o).terno,f0:((alturaDe(M,bi-g.o)-(bi-b0))%comp+comp)%comp}:{})}} // só a entrada do compasso 1 deixa ouvir o que a banda toca antes dele
export function novaMusica(d){return{id:id(),titulo:'Sem nome',artista:'',criado:Date.now(),n:0,bpm:80,comp:4,terno:false,t0:0,tom:null,acordes:[],secoes:[],faixas:[],notas:'',yt:'',...d}}
// aplica o resultado da análise automática
export const comAnalise=(m,a)=>manterOrdem(m,()=>daAnalise(m,a));
function daAnalise(m,a){delete m.comps;m.semTempo=!a;/* leitura com os trechos calmos já cuidados */m.lv=2;if(!a){Object.assign(m,{bpm:80,comp:4,terno:false,t0:0,batidas:null,um:0,ritmo:null,acordes:[],secoes:[{id:id(),tipo:'introducao',compasso:0}]});return m}
  m.bpm=a.bpm;m.comp=a.comp;m.terno=a.terno;m.tom=a.tom;m.acordes=a.acordes;m.confianca=a.confianca;m.ritmo=a.ritmo?.length>1?a.ritmo:null;if(a.fixa){m.t0=a.batidas[a.um];m.batidas=null;m.um=0}else{m.batidas=a.batidas;m.um=a.um;m.t0=a.batidas[a.um]}
  // seções; a primeira sempre começa no compasso 1
  const q=a.secoes.length?a.secoes:[{compasso:0,tipo:'introducao'}];m.secoes=q.map((s,i)=>({id:id()+i,tipo:s.tipo,compasso:i?s.compasso:0}));return m}
