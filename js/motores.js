// Compasso — motores de cálculo (os pesos das redes). Vêm em pedaços pequenos e cada um fica guardado no aparelho:
// se a internet cair ou o app fechar no meio, o download continua de onde parou.
import*as bd from'./dados.js';
export const MOTORES={ouvido:{nome:'motor de análise',arq:'ouvido',n:3,tam:8858936,h:'f93f39c75cee33098564bcd67fcef90b18c6544f9989d98ef17215eeb9599916'},quatro:{nome:'motor de separação',arq:'scnet',n:7,tam:21180256,h:'cd77cd58728d34050dee550ce91244c866fddfe26d1191465954a4a90d1c2c00'},coral:{nome:'motor de voz e coral',arq:'coral',n:3,tam:7483344,h:'91d0fe44828b8895b6c9aa34e44d4012d67750a752c42c558d1298fe7a363cfd'},letra:{nome:'motor de letra',arq:'letra',n:7,tam:20394004,h:'e3b489eb06811932f2f5ffff01a4ae83dcaae3349602518f68c7cfee08f76912'}};
const mem={},indo={},ouv=new Set();
export const aoBaixar=f=>{ouv.add(f);return()=>ouv.delete(f)};const avisa=()=>ouv.forEach(f=>f());
const hex=async b=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].map(x=>x.toString(16).padStart(2,'0')).join('');
export const guardado=async k=>!!mem[k]||await bd.existe('modelos',k).catch(()=>false);
// quanto já está neste aparelho, de 0 a 1, contando os pedaços de um download interrompido
export async function quanto(k){if(await guardado(k))return 1;let n=0;for(let i=0;i<MOTORES[k].n;i++)if(await bd.existe('modelos',k+'#'+i).catch(()=>false))n++;return Math.max(n/MOTORES[k].n,indo[k]?.p||0)}
// devolve o motor inteiro; prog recebe de 0 a 1. ocupado(): enquanto for verdade, segura entre um pedaço e outro (o Palco tocando tem prioridade).
// Quem precisa do motor agora chama sem ocupado(), e o download em segundo plano deixa de esperar
export function motor(k,prog,ocupado){const M=MOTORES[k];if(mem[k]){prog&&prog(1);return Promise.resolve(mem[k])}let q=indo[k];if(!q){q=indo[k]={p:0,l:new Set(),ocupado};q.fim=(async()=>{
      const g=await bd.ler('modelos',k).catch(()=>null);if(g&&g.byteLength==M.tam)return g;const v=await antigo(k,M);if(v)return v;
      const ps=[],anda=v=>{q.p=v;q.l.forEach(f=>f(v));avisa()};
      for(let i=0;i<M.n;i++){let b=await bd.ler('modelos',k+'#'+i).catch(()=>null);if(!b){while(q.ocupado&&q.ocupado())await new Promise(s=>setTimeout(s,700));b=await pedaco(M,i,v=>anda((i+v)/M.n));await bd.gravar('modelos',k+'#'+i,b).catch(()=>{})}ps.push(b);anda((i+1)/M.n)}
      const o=new Uint8Array(M.tam);let u=0;for(const b of ps){if(u+b.byteLength>M.tam)break;o.set(new Uint8Array(b),u);u+=b.byteLength}
      const limpa=()=>Promise.all(ps.map((_,i)=>bd.apagar('modelos',k+'#'+i).catch(()=>{})));
      if(u!=M.tam||self.crypto?.subtle&&await hex(o)!=M.h){await limpa();throw new Error(`O ${M.nome} veio incompleto. Tente de novo.`)}
      if(!bd.soMemoria)await bd.gravar('modelos',k,o.buffer).catch(()=>{});await limpa();return o.buffer})().then(b=>mem[k]=b).finally(()=>{delete indo[k];avisa()})}
  if(prog)q.l.add(prog);if(!ocupado)q.ocupado=null;return q.fim}
// a versão instalada antes desta guardava o motor de separação junto com o app: aproveita, em vez de baixar de novo
async function antigo(k,M){if(k!='quatro'||!self.caches)return null;try{if(!await caches.has('motor-antigo'))return null;const r=await caches.match('scnet.bin',{cacheName:'motor-antigo'}),b=r&&await r.arrayBuffer();if(b?.byteLength==M.tam&&(!self.crypto?.subtle||await hex(b)==M.h)){if(!bd.soMemoria)await bd.gravar('modelos',k,b);await caches.delete('motor-antigo');return b}await caches.delete('motor-antigo')}catch{}return null}
async function pedaco(M,i,prog){let r;for(let v=0;;v++){const ab=new AbortController();let tm;/* conexão parada, sem cair: desiste depois de 25 s sem receber nada */const vive=()=>{clearTimeout(tm);tm=setTimeout(()=>ab.abort(),25e3)};vive();try{r=await fetch(new URL(`../modelo/${M.arq}-${i}.bin`,import.meta.url),{signal:ab.signal});if(r.status==404)throw Object.assign(new Error(`O ${M.nome} não acompanha links compartilhados. Use a versão instalável ou receba a música já separada, por uma cópia.`),{fim:1});if(!r.ok)throw new Error('rede');
      const tot=+r.headers.get('content-length')||3e6,l=r.body.getReader(),ps=[];let u=0;while(true){const{done,value}=await l.read();if(done)break;vive();ps.push(value);u+=value.length;prog(Math.min(.99,u/tot))}const o=new Uint8Array(u);let p=0;for(const x of ps){o.set(x,p);p+=x.length}return o.buffer}
    catch(e){if(e.fim)throw e;if(v>=3)throw new Error(`O ${M.nome} não terminou de baixar. O que já veio está guardado: verifique a internet e tente de novo.`);await new Promise(s=>setTimeout(s,1500*(v+1)))}finally{clearTimeout(tm)}}}
// na versão instalável, baixa os motores com calma, um pedaço por vez, para separar e analisar também sem internet
export const MB=Object.values(MOTORES).reduce((s,m)=>s+m.tam,0)/1e6;
// celular ou economia de dados: só baixa se a pessoa pedir (para tocar o que já foi separado, os motores não fazem falta)
export const comPena=()=>{const c=navigator.connection;return/Android|iPhone|iPad/i.test(navigator.userAgent)||navigator.platform=='MacIntel'&&navigator.maxTouchPoints>1||!!c&&(c.saveData||c.type=='cellular')};
let indoTudo=null;export const baixando=()=>!!indoTudo;
export async function tudoGuardado(){for(const k in MOTORES)if(!await guardado(k))return false;return true}
export function adiantar(ocupado){if(indoTudo||bd.soMemoria)return;let t=0;const livre=async()=>{while(ocupado())await new Promise(s=>setTimeout(s,4000))},vai=async()=>{clearTimeout(t);if(indoTudo)return;indoTudo=1;let ok=true;try{for(const k in MOTORES)if(!await guardado(k)){await livre();await motor(k,null,ocupado);/* só para guardar: não ocupa memória à toa */delete mem[k]}}catch{ok=false;t=setTimeout(vai,45e3)}indoTudo=null;if(ok)removeEventListener('online',vai);avisa()};addEventListener('online',vai);vai()}
