// Compasso — trabalhador só dos pads: responde na hora mesmo com uma separação em andamento.
import{gerarPad}from'./sons.js';
onmessage=({data:m})=>{try{if(m.t!='pad'){postMessage({t:'ok',id:m.id});return}const[E,D]=gerarPad(m.raiz,m.tipo);postMessage({t:'ok',id:m.id,r:{E,D}},[E.buffer,D.buffer])}catch(e){postMessage({t:'erro',id:m.id,erro:e.message})}};
