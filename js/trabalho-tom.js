// Compasso — trabalhador que prepara a música em outro tom ou andamento.
import{Blocos}from'./nucleo-util.js';import{converter}from'./tom.js';let bl=null,vez=Promise.resolve();
onmessage=({data:m})=>{vez=vez.then(async()=>{try{bl??=await Blocos.criar();const r=await converter(bl,m,p=>postMessage({t:'progresso',id:m.id,p}));postMessage({t:'ok',id:m.id,...r})}catch(e){postMessage({t:'erro',id:m.id,erro:/quota|space/i.test(e.name+e.message)?'espaco':e.message||'Não consegui preparar esta versão.'})}})};
