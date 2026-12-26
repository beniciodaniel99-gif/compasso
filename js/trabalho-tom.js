// Compasso — trabalhador que prepara a música em outro tom ou andamento. Vários trabalham juntos, cada um com algumas linhas (preparo.js).
import{Blocos}from'./nucleo-util.js';import{Linha,motores}from'./tom.js';let bl=null,vez=Promise.resolve(),folga=0,cortes=[];const prontas=new Set(),dorme=ms=>new Promise(r=>setTimeout(r,ms));
// a mensagem que chega no meio do trabalho precisa de uma brecha para ser lida
const canal=new MessageChannel();let acorda=null;canal.port1.onmessage=()=>acorda?.();const brecha=()=>new Promise(r=>{acorda=r;canal.port2.postMessage(0)});
async function fazer({id,j,linhas,n,N,semis,razao,chaveNova}){for(const k of prontas)if(!k.startsWith(j+'|'))prontas.delete(k);cortes=cortes.filter(c=>c.j==j);const nova=x=>({...x,o:new Linha(bl,{...x,n,N,semis,razao,chaveNova})}),L=linhas.map(nova),marca=x=>j+'|'+x.faixa+'|'+x.z;
  for(;;){/* cortes pedidos no meio do caminho: valem entre um bloco e outro */for(const c of cortes.splice(0)){const x=c.j==j&&L.find(x=>x.l==c.l);if(!x||x.fim)continue;/* já está perto dali: só passa na frente */if(c.a==null||!x.o.corta(c.a)){x.seg=c.seg;continue}const{faixa,chave,z}=x;postMessage({t:'cortou',id,l:c.l,novo:c.novo,a:c.a});L.push(nova({faixa,chave,a:c.a,z,l:c.novo,seg:c.seg}));x.z=c.a;x.parada=false}
    const A=L.filter(x=>!x.fim);if(!A.length)break;for(const x of A)if(!x.o.pode&&prontas.has(marca(x)))x.o.pode=true;const F=A.filter(x=>!x.parada||x.o.pode);if(!F.length){await dorme(8);continue}
    // primeiro o trecho que vai tocar antes; dentro dele, a faixa mais atrasada
    F.sort((a,b)=>a.seg-b.seg||(a.o.ate-a.o.de)-(b.o.ate-b.o.de));const x=F[0],t0=performance.now(),feito=x.o.ate-x.o.de,r=await x.o.passo(feito<14?1:4);x.parada=r=='espera';x.fim=r=='fim';postMessage({t:'andou',id,l:x.l,ate:x.o.ate,fim:x.fim});
    await brecha();if(folga<0)while(folga<0)await dorme(25);else if(folga)await dorme(Math.min(200,(performance.now()-t0)*folga))}
  return{}}
const M={async oi({q=2}){await motores(q);return{}},fazer};
onmessage=({data:m})=>{if(m.t=='folga'){folga=m.v;return}if(m.t=='pronta'){prontas.add(m.k);return}if(m.t=='corta'){cortes.push(m);return}vez=vez.then(async()=>{try{bl??=await Blocos.criar();const r=await M[m.t](m);postMessage({t:'ok',id:m.id,...r})}catch(e){postMessage({t:'erro',id:m.id,erro:/quota|space/i.test(e.name+e.message)?'espaco':e.message||'Não consegui preparar esta versão.'})}})};
