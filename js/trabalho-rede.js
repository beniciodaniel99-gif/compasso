// Compasso — trabalhador que roda a rede de separação em um pedaço da música por vez.
import{SCNet,HTDemucs6,fonteTH,fontePacote}from'./redes.js';import{novoNucleo}from'./nucleo-util.js';
let rede=null;
onmessage=async({data:m})=>{try{
  if(m.t=='iniciar'){const n=await novoNucleo();rede=m.motor=='6'?new HTDemucs6(n,fonteTH(m.modelo,m.mapa)):new SCNet(n,fontePacote(m.modelo));m.modelo=null;postMessage({t:'pronto'})}
  else if(m.t=='pedaco'){const t=performance.now(),r=rede.separar(m.E,m.D,p=>postMessage({t:'andando',i:m.i,p}));const tr=[];for(const k in r)for(const c of r[k])tr.push(c.buffer);postMessage({t:'feito',i:m.i,r,ms:performance.now()-t},tr)}
}catch(e){postMessage({t:'erro',i:m.i,erro:/memory|grow|alloc/i.test(e.message)?'memoria':e.message})}};
