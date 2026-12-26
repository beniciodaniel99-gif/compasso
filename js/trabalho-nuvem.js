// Compasso — trabalhador da biblioteca compartilhada: comprime as faixas que saem e guarda no aparelho as que chegam.
import{Blocos,Leitor,Gravador}from'./nucleo-util.js';import{comprimir,descomprimir,embalar,desembalar,abrirDescompressor,amostrasDe}from'./som.js';import{apagarFaixa}from'./dados.js';
let bl=null;const M={
  // cru: o arquivo Ogg sozinho, para o pacote; senão, o vídeo com capa parada, que é o que o Claude aceita guardar
  async enviar(m,p){const lt=new Leitor(bl,m.chave,m.faixa,m.n),o=await comprimir((a,n)=>lt.trecho(a,n),m.n,p);return m.cru?new Blob([o],{type:'audio/ogg'}):embalar(o,m.n)},
  // o som antigo sai antes: bloco em silêncio não é gravado, e o de antes ficaria no lugar dele
  async guardar(m,p){const o=m.cru?new Uint8Array(m.ab):desembalar(m.ab);/* confere antes de apagar o que já está aqui */await abrirDescompressor();if(amostrasDe(o)<m.n-SOBRA)throw new Error('Uma faixa chegou incompleta. Tente baixar de novo.');await apagarFaixa(m.chave,m.faixa);const g=new Gravador(bl,m.chave,m.faixa),k=await descomprimir(o,m.n,(E,D,q)=>g.poe(E,D,0,q),p);if(k<m.n-SOBRA)throw new Error('Uma faixa chegou incompleta. Tente baixar de novo.');return g.fim()}
};const SOBRA=44100*2;let vez=Promise.resolve();
onmessage=({data:m})=>{vez=vez.then(async()=>{try{bl??=await Blocos.criar();let u=0;const r=await M[m.t](m,p=>{const q=performance.now();if(q-u>90||p>=1){u=q;postMessage({t:'progresso',id:m.id,p})}});postMessage({t:'ok',id:m.id,r})}catch(e){postMessage({t:'erro',id:m.id,erro:/quota|space|espaço/i.test(e.name+e.message)?'espaco':e.message||'Não consegui preparar esta faixa.'})}})};
