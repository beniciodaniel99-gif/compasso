// Compasso — trabalhador que escuta a música: uma rede acha as batidas, outras acham os acordes.
import{fontePacote}from'./redes.js';import{mel,notas,RedeBatidas,RedeAcordes}from'./ouvido.js';import{novoNucleo}from'./nucleo-util.js';import{lerAcordes}from'./leitura.js';
onmessage=async({data:m})=>{try{const fonte=fontePacote(m.modelo),anda=p=>postMessage({t:'andando',p});
  if(m.parte=='batidas'){const{B,D}=new RedeBatidas(await novoNucleo(),fonte).ouvir(mel(m.x),anda);postMessage({t:'feito',r:{B,D}},[B.buffer,D.buffer])}
  else{const N=notas(m.x),S=new Float32Array(N.T*100);anda(.1); // cinco redes votam em cada acorde
    for(let k=0;k<m.redes;k++)new RedeAcordes(await novoNucleo(),fonte,k).ouvir(N,S,p=>anda(.1+.9*(k+p)/m.redes));for(let i=0;i<S.length;i++)S[i]/=m.redes;/* centésimos de semitom que a gravação está fora do lá 440 */const afin=Math.round(N.af*100/3);if(m.grade){const{tom,lista}=lerAcordes(S,m.grade);postMessage({t:'feito',r:{tom,acordes:lista,afin}})}else postMessage({t:'feito',r:{S,afin}},[S.buffer])}
}catch(e){postMessage({t:'erro',erro:/memory|grow|alloc/i.test(e.message)?'memoria':e.message})}};
