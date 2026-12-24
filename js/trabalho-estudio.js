// Compasso — trabalhador de estúdio: junta os pedaços separados, grava as faixas e analisa a música.
import{Blocos,Gravador,Leitor}from'./nucleo-util.js';import{analisar}from'./analise.js';import{ler,trocas}from'./leitura.js';import{ataques}from'./analise.js';import{apertar}from'./andamento.js';import*as bd from'./dados.js';import{gerarDemo}from'./demo.js';import{gerarPad}from'./sons.js';
let bl=null;const NOM={drums:'bateria',bass:'baixo',other:'outros',vocals:'voz',guitar:'guitarra',piano:'teclas'};
let T=null,L=null,LC=null;
class Reduz{constructor(n){this.x=new Float32Array((n>>1)+4);this.r=[0,0];this.ant=0;this.k=0;this.res=null}
  // soma ao mono de 22 kHz já alinhado pela posição absoluta
  soma(E,D,p){for(let i=p&1;i<E.length;i+=2){const g=j=>j<0||j>=E.length?0:E[j]+D[j];this.x[(p+i)>>1]+=.25*g(i)+.125*(g(i-1)+g(i+1))}}}
async function guarda(k,E,D){let g=T.g[k];if(!g)g=T.g[k]=new Gravador(bl,T.chave,k);const p=g.n;await g.poe(E,D);const a={bateria:'bateria',percussao:'bateria',loop:'bateria',baixo:'baixo',voz:'voz',coro:'voz',click:null,guia:null}[k.replace(/\d+$/,'')];if(a===null)return;const q=a||'harmonia';(T.a[q]??=new Reduz(T.n)).soma(E,D,p)}
// o que a rede ouviu fica guardado com a música, um byte por quadro: o BPM digitado ou batido depois acha as batidas na hora
async function guardaBatidas(chave,a,{B,D,S}){try{const f=a.bateria||(a.harmonia&&(a.baixo||a.voz)?mistura(a):null)||a.harmonia||a.baixo||a.voz;if(!chave||!f)return;const A=ataques(f,128);await bd.gravar('blocos',[chave,'batidas',0],{B:apertar(B),D:apertar(D),N:S?Uint8Array.from(trocas(S,B.length),v=>Math.round(Math.max(0,Math.min(1,v))*255)):null,e:Uint8Array.from(A.env,v=>Math.max(0,Math.min(255,Math.round(v*32)))),fr:A.fr})}catch(e){console.warn('batidas não guardadas:',e.message)}}
// silêncio, ruído ou fala: sem andamento confiável, devolve uma grade simples para a pessoa ajustar
// soma das faixas que tocam nota ou ritmo (sem click e guia), para as redes escutarem
const mistura=a=>{const l=Object.values(a);if(!l.length)return null;const x=l[0].slice();for(const y of l.slice(1))for(let i=0;i<x.length&&i<y.length;i++)x[i]+=y[i];return x};
// leitura com as redes; se elas não tiverem rodado, ou o trecho for curto demais para elas, tenta a análise simples.
// Quando as redes ouvem e dizem que não há pulso (chuva, fala), vale a palavra delas
function lerTudo(a,op,ouv,prog){if(ouv){const f={...a};if(!a.bateria&&!a.baixo&&!a.voz){f.mix=a.harmonia;delete f.harmonia}else if(!a.harmonia)f.mix=mistura(a);let r0=null;try{r0=ler(f,ouv,op,prog)}catch(e){console.error(e)}if(r0?.nada)return{an:null,ouviu:true};const r=segura(()=>r0);if(r){delete r._ac;return{an:r,ouviu:true}}}
  const b={...a};if(!b.harmonia&&!b.bateria&&b.voz)b.mix=b.voz;else if(!b.harmonia)b.mix=b.bateria||b.baixo;return{an:segura(()=>analisar(Object.keys(a).length==1&&a.harmonia?{mix:a.harmonia}:b,op,prog)),ouviu:!!ouv}}
function segura(f){let a=null;try{a=f()}catch{}return a&&a.bpm>20&&a.bpm<400&&isFinite(a.batidas?.[a.um])?a:null}
const M={
  async iniciar(m){bl??=await Blocos.criar();T={chave:m.chave,n:m.n,g:{},a:{},seg:m.seg,passo:m.passo,cauda:null,pend:{},prox:0,tot:m.tot,mix:null};return{}},
  // pedaço separado: emenda com o anterior e grava o trecho já definitivo
  async pedaco(m){T.pend[m.i]=m;while(T.pend[T.prox]){const q=T.pend[T.prox];delete T.pend[T.prox];await junta(q);T.prox++}return{prontos:T.prox}},
  async faixa(m){await guarda(m.k,m.E,m.D);return{}},
  async mistura(){const a={};for(const k in T.a)a[k]=T.a[k].x;const x=mistura(a);return{r:x,tr:x?[x.buffer]:[]}},
  async concluir(m){const f={};for(const k in T.g){f[k]=await T.g[k].fim()}const a={};for(const k in T.a)a[k]=T.a[k].x;let q={an:null,ouviu:false};
    if(!m.semAnalise&&Object.keys(a).length){q=lerTudo(a,m.op||{},m.ouv,p=>postMessage({t:'progresso',p}));if(m.ouv)await guardaBatidas(T.chave,a,m.ouv)}T=null;return{faixas:f,analise:q.an,ouviu:q.ouviu}},
  // lê do aparelho as faixas de uma música já importada; a análise vem depois, com o que as redes ouvirem
  async reler(m){bl??=await Blocos.criar();T=null;const a={};let v=0;for(const k of m.faixas){const q={bateria:'bateria',percussao:'bateria',loop:'bateria',baixo:'baixo',voz:'voz',coro:'voz',click:null,guia:null}[k.replace(/\d+$/,'')];v++;if(q===null)continue;const lt=new Leitor(bl,m.chave,k,m.n),r=(a[q||'harmonia']??=new Reduz(m.n));for(let p=0;p<m.n;p+=65536){const n=Math.min(65536,m.n-p),x=await lt.trecho(p,n),E=new Float32Array(n),D=new Float32Array(n);for(let i=0;i<n;i++){E[i]=x[2*i]/32768;D[i]=x[2*i+1]/32768}r.soma(E,D,p)}postMessage({t:'progresso',p:v/m.faixas.length})}
    L={};LC=m.chave;for(const k in a)L[k]=a[k].x;const x=mistura(L);return{r:x,tr:x?[x.buffer]:[]}},
  async reanalisar(m){const a=L,c=LC;L=null;if(!a||!Object.keys(a).length)return{an:null};const r=lerTudo(a,m.op||{},m.ouv,p=>postMessage({t:'progresso',p}));if(m.ouv)await guardaBatidas(c,a,m.ouv);return r},
  // música analisada por uma versão anterior: só as batidas foram ouvidas agora, para acertar o BPM à mão
  async guardar(m){const a=L,c=LC;L=null;if(a)await guardaBatidas(c,a,m);return{}},
  async demo(){bl??=await Blocos.criar();const d=gerarDemo({},p=>postMessage({t:'progresso',p:p*.7}));T={chave:'demo',n:d.n,g:{},a:{}};let i=0;for(const k in d.faixas){await guarda(k,...d.faixas[k]);d.faixas[k]=null;postMessage({t:'progresso',p:.7+.04*++i})}const f={};for(const k in T.g)f[k]=await T.g[k].fim();T=null;
    // composição do próprio app: andamento, acordes e seções são conhecidos
    const q=60/d.bpm,bt=[];for(let i=0;d.inicio+i*q<d.dur;i++)bt.push(d.inicio+i*q);const ac=[];for(const c of d.acordes)if(ac[ac.length-1]?.nome!=c.nome)ac.push({b:c.compasso*d.comp,nome:c.nome});
    return{faixas:f,roteiro:d.secoes,analise:{bpm:d.bpm,fixa:true,batidas:bt,um:0,comp:d.comp,terno:false,tom:{r:2,m:0},acordes:ac,secoes:[],confianca:1}}},
  async pad(m){const[E,D]=gerarPad(m.raiz,m.tipo);return{r:{E,D},tr:[E.buffer,D.buffer]}},
  async cancelar(){T=L=null;return{}}
};
async function junta({i,r,E,D}){const S=T.seg,P=T.passo,ov=S-P,n=E.length,ult=i==T.tot-1,f={};
  // o que sobrar da mistura vai para "outros": somando tudo, volta a música original
  for(const k in r)f[NOM[k]]=r[k];const nm=Object.keys(f);const o=f.outros;for(let c=0;c<2;c++){const x=c?D:E,y=o[c];for(let q=0;q<n;q++){let s=0;for(const k of nm)s+=f[k][c][q];y[q]+=x[q]-s}}
  const a=ov*.2|0,z=ov*.8|0,pes=q=>q<a?0:q>z?1:(q-a)/(z-a);
  for(const k of nm){const[e,d]=f[k];if(T.cauda){const[ce,cd]=T.cauda[k];const m=Math.min(ov,n);for(let q=0;q<m;q++){const w=pes(q);e[q]=ce[q]*(1-w)+e[q]*w;d[q]=cd[q]*(1-w)+d[q]*w}}
    const fim=ult?n:P;await guarda(k,e.subarray(0,fim),d.subarray(0,fim));f[k]=ult?null:[e.slice(P),d.slice(P)]}
  T.cauda=ult?null:f}
let vez=Promise.resolve();
onmessage=({data:m})=>{vez=vez.then(async()=>{try{const r=await M[m.t](m);postMessage({t:'ok',id:m.id,...('r'in r?{r:r.r}:{r})},r.tr||[])}catch(e){postMessage({t:'erro',id:m.id,erro:/quota|espaço|space/i.test(e.message+e.name)?'espaco':e.message})}})};
