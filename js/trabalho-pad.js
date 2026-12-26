// Compasso — trabalhador só dos pads: responde na hora mesmo com uma separação em andamento.
import{gerarNotas}from'./sons.js';
onmessage=({data:m})=>{try{if(m.t!='pad'){postMessage({t:'ok',id:m.id});return}const r=gerarNotas(m.tipo);postMessage({t:'ok',id:m.id,r},r.flatMap(x=>[x.E.buffer,x.D.buffer]))}catch(e){postMessage({t:'erro',id:m.id,erro:e.message})}};
