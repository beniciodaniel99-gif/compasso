// Compasso — mantém o motor de palco abastecido: lê do aparelho os próximos segundos e o começo de cada seção.
import{Blocos,BL}from'./nucleo-util.js';import*as bd from'./dados.js';import{temBloco}from'./preparo-util.js';
let bl=null,porta=null,rodando=false,at=0;const D=[null,null];
// PERTO: o mínimo para começar; LONGE: folga contra um aparelho que engasga na leitura; CAB: começo de cada seção, para saltar sem espera
const SR=44100,PERTO=9*SR,LONGE=24*SR,CAB=1.7*SR;
const med={n:0,soma:0,pior:0,faltas:0,ult:null}; // medição mostrada em Ajustes
// blocos que o lado k precisa, do mais urgente ao menos urgente
function precisa(k){const x=D[k],s=x.st,o=[],viu=new Set(),poe=(a,b)=>{for(let i=Math.max(0,Math.floor(a/BL));i<=Math.min(Math.ceil(x.n/BL)-1,Math.floor(b/BL));i++)if(!viu.has(i)){viu.add(i);o.push(i)}};
  const adiante=qt=>{let p=s?s.pos:x.pos,i=s?s.i:x.i,r=qt,lo=s?s.loop:0,sa=s?s.salto:null,v=0;const ct=s?s.cont:x.cont;if(ct!=null&&p<ct){if(i==0)poe(Math.max(0,p),ct); /* o que a banda toca antes do tempo 1 soa durante a contagem */r-=ct-p;p=x.rota[i].ini}
    while(r>0&&v++<80){const g=x.rota[i];if(!g)break;const f=Math.min(p+r,g.fim);/* a emenda de um salto ainda usa 20 ms do trecho que ficou para trás; e, cortado à mão, ele pode soar até o compasso fechar */if(f>p)poe(p,f==g.fim?Math.max(f+1200,g.ate||0):f+1200);else if(v==1)poe(p,Math.max(p+SR,g.ate||0));r-=Math.max(0,f-p);if(sa!=null){if(sa<s.la||sa>s.lz)lo=0;i=sa;sa=null;p=s.para??(x.rota[i]?x.rota[i].ini:0);continue}else if(lo&&i>=s.lz){lo=lo==1?0:lo;i=s.la}else i++;p=x.rota[i]?x.rota[i].ini:0}};
  if(s?.para!=null)poe(s.para,s.para+2*SR);adiante(PERTO);const jan=o.length;if(k==at){for(const g of x.rota)poe(g.ini,g.ini+CAB);adiante(LONGE)}return{o,viu,jan}}
async function roda(){if(rodando||!bl)return;rodando=true;try{for(let volta=0;volta<400;volta++){let fez=false;for(const k of[at,1-at]){const x=D[k];if(!x)continue;const{o,viu,jan}=precisa(k);/* versão pela metade: só lê o que já foi feito, e só está pronta quando o primeiro trecho estiver */const f=o.find(i=>!x.on.has(i)&&temBloco(x.parc,i)),q=x.parc?o.findIndex(i=>!x.on.has(i)):f==null?-1:o.indexOf(f);
      if(q<0||q>=jan){if(!x.avisou){x.avisou=true;postMessage({t:'pronta',d:k,ver:x.ver})}}
      if(f!=null){const t0=performance.now();x.on.set(f,Infinity);const v=await bd.lerVarios('blocos',x.fx.map(q=>[q.chave,q.id,f]));if(D[k]!==x){fez=true;break}const m=Math.min(BL,x.n-f*BL);v.forEach((ab,j)=>{const a=ab?bl.abre(ab,Math.min(m,BL)):null;porta.postMessage({t:'bloco',d:k,ver:x.ver,k:j,i:f,a},a?[a.buffer]:[])});const t1=performance.now(),ms=t1-t0;x.on.set(f,t1);med.n++;med.soma+=ms;if(ms>med.pior)med.pior=ms;fez=true}
      // devolve o que não serve mais, com folga: logo depois de um salto, a emenda ainda usa o trecho que ficou para trás
      for(const i of x.on.keys())if(viu.has(i))x.fora.delete(i);else if(!x.fora.has(i))x.fora.set(i,performance.now());
      if(x.on.size>viu.size+10){const l=[...x.fora].filter(([i,t])=>x.on.has(i)&&performance.now()-t>1500).map(q=>q[0]).slice(0,x.on.size-viu.size-4);l.forEach(i=>{x.on.delete(i);x.fora.delete(i)});if(l.length)porta.postMessage({t:'soltar',d:k,ver:x.ver,l})}
      if(fez)break}if(!fez)break}}catch(e){postMessage({t:'erro',erro:e.message})}rodando=false}
onmessage=async({data:m})=>{if(m.t=='oi'){try{bl??=await Blocos.criar();postMessage({t:'oi'})}catch(e){postMessage({t:'erro',erro:e.message})}}
  else if(m.t=='porta'){porta=m.p;porta.onmessage=({data:s})=>{at=s.at;s.d.forEach((x,k)=>{const y=D[k];if(!y||y.ver!=x.ver)return;y.st=x;
        // bloco que o motor não tinha na hora de tocar: se já foi enviado e se perdeu, envia de novo
        for(const i of x.falt||[]){const q=y.on.get(i);if(!y.perdi.has(i)){y.perdi.add(i);med.faltas++;med.ult={bloco:i,pos:Math.round(x.pos/SR*10)/10,motivo:q==null?'não pedido':q==Infinity?'lendo':'enviado há '+Math.round(performance.now()-q)+' ms'};postMessage({t:'falta',d:k,...med.ult})}if(q!=null&&q!=Infinity&&performance.now()-q>250)y.on.delete(i)}});roda()};bl??=await Blocos.criar();roda()}
  else if(m.t=='deck'){D[m.d]=m.v?{...m.v,on:new Map(),fora:new Map(),perdi:new Set(),st:null,avisou:false}:null;roda()}
  else if(m.t=='parc'){const x=D[m.d];if(x&&x.ver==m.ver){x.parc=m.p;/* o bloco da emenda foi refeito: lê de novo */for(const b of m.refez)if(x.on.has(b)&&x.on.get(b)!=Infinity)x.on.delete(b);roda()}}
  else if(m.t=='confere'){const x=D[m.d];if(x&&x.ver==m.ver){Object.assign(x,{pos:m.pos,i:m.i,cont:m.cont,st:null,avisou:false});roda()}}
  else if(m.t=='rota'){const x=D[m.d];if(x){x.rota=m.rota;roda()}}
  else if(m.t=='at'){at=m.d;roda()}
  else if(m.t=='medidas')postMessage({t:'medidas',...med})};
