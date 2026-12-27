// Compasso — trabalhador da cifra: escuta a voz (uma vez só por música) e liga a cifra à gravação.
import{Blocos,Leitor,novoNucleo,BL}from'./nucleo-util.js';import{fontePacote}from'./redes.js';import{RedeLetra,Para16,NL}from'./letra.js';import{ligar}from'./alinhar.js';import{semTortos,abrirBatidas}from'./andamento.js';import{afinacao,metade}from'./ouvido.js';import*as bd from'./dados.js';
// o que foi ouvido fica guardado com a música, um byte por letra e por quadro: trocar ou corrigir a cifra depois é imediato
const ESC=16,CH=k=>[k,'letra',0];
const M={
  async ouvir({chave,vozes,n,modelo},prog){const bl=await Blocos.criar(),L=vozes.map(k=>new Leitor(bl,chave,k,n)),r=new Para16(n);for(let p=0;p<n;p+=BL){const m=Math.min(BL,n-p),x=new Float32Array(m);for(const l of L){const y=await l.trecho(p,m);for(let i=0;i<m;i++)x[i]+=(y[2*i]+y[2*i+1])/65536}r.poe(x);prog(.04*(p+m)/n)}
    const x=r.fim(),{T,d}=new RedeLetra(await novoNucleo(),fontePacote(modelo)).escutar(x,p=>prog(.04+.96*p)),o=new Uint8Array(T*NL);for(let i=0;i<o.length;i++)o[i]=Math.min(255,Math.round(-d[i]*ESC));await bd.gravar('blocos',CH(chave),o.buffer);return{T}},
  // quanto a gravação está fora do lá 440, em centésimos de semitom: 40 pedaços espalhados pela música bastam
  async afinar({chave,faixas,n}){const bl=await Blocos.criar(),L=faixas.map(k=>new Leitor(bl,chave,k,n)),N=Math.ceil(n/BL),Q=Math.min(40,N),o=[];for(let q=0;q<Q;q++){const p=Math.floor((q+.5)*N/Q)*BL;if(p+BL>n)continue;const x=new Float32Array(BL);for(const l of L){const y=await l.trecho(p,BL);for(let i=0;i<BL;i++)x[i]+=(y[2*i]+y[2*i+1])/65536}o.push(metade(x))}
    const y=new Float32Array(o.length*(BL>>1));o.forEach((x,i)=>y.set(x,i*(BL>>1)));return{afin:Math.round(afinacao(y)*100/3)}},
  // música de uma versão anterior: a grade com os trechos calmos refeitos, ou null
  async calmar({chave,g,dur}){const x=await bd.ler('blocos',[chave,'batidas',0]).catch(()=>null);return x?.B?semTortos(abrirBatidas(x),g,dur):null},
  async ligar({chave,cifra,x}){const b=await bd.ler('blocos',CH(chave)).catch(()=>null);if(b){const u=new Uint8Array(b),d=new Float32Array(u.length);for(let i=0;i<d.length;i++)d[i]=-u[i]/ESC;x.LP={T:d.length/NL,d}}return ligar(cifra,x)}
};
let vez=Promise.resolve();
onmessage=({data:m})=>{vez=vez.then(async()=>{try{let u=0;const r=await M[m.t](m,p=>{const q=performance.now();if(q-u>90||p>=1){u=q;postMessage({t:'progresso',id:m.id,p})}});postMessage({t:'ok',id:m.id,r})}catch(e){postMessage({t:'erro',id:m.id,erro:/quota|space/i.test(e.name+e.message)?'espaco':/memory|grow|alloc/i.test(e.message)?'Faltou memória para escutar a letra. Feche outras abas e programas e tente de novo.':e.message||'Não consegui ligar a cifra.'})}})};
