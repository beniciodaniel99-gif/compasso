// Compasso — guarda tudo no próprio aparelho (IndexedDB). Se o navegador não deixar, usa a memória e avisa.
const NOME='compasso',LOJAS=['musicas','repertorios','blocos','ajustes','modelos'];
let bd=null,mem=null;export let soMemoria=false;
const pr=r=>new Promise((s,n)=>{r.onsuccess=()=>s(r.result);r.onerror=()=>n(r.error)});
export async function abrir(){if(bd||mem)return;try{bd=await new Promise((s,n)=>{const r=indexedDB.open(NOME,1);r.onupgradeneeded=()=>{for(const l of LOJAS)if(!r.result.objectStoreNames.contains(l))r.result.createObjectStore(l)};r.onsuccess=()=>s(r.result);r.onerror=()=>n(r.error);r.onblocked=()=>n(new Error('banco ocupado'))});bd.onversionchange=()=>bd.close()}
  catch(e){mem=Object.fromEntries(LOJAS.map(l=>[l,new Map()]));soMemoria=true}}
const ch=k=>Array.isArray(k)?k.join('|'):k;
export async function ler(l,k){await abrir();return mem?mem[l].get(ch(k)):pr(bd.transaction(l).objectStore(l).get(k))}
export async function gravar(l,k,v){await abrir();if(mem){mem[l].set(ch(k),v);return}const t=bd.transaction(l,'readwrite',{durability:'relaxed'});t.objectStore(l).put(v,k);return fim(t)}
// grava sem esperar nada: usado quando a página está sendo fechada
export function gravarJa(l,pares){if(mem)return pares.forEach(([k,v])=>mem[l].set(ch(k),v));if(!bd||!pares.length)return;const t=bd.transaction(l,'readwrite',{durability:'relaxed'}),o=t.objectStore(l);for(const[k,v]of pares)o.put(v,k);t.commit?.()}
export async function gravarVarios(l,pares){await abrir();if(mem){for(const[k,v]of pares)mem[l].set(ch(k),v);return}const t=bd.transaction(l,'readwrite',{durability:'relaxed'}),o=t.objectStore(l);for(const[k,v]of pares)o.put(v,k);return fim(t)}
export async function lerVarios(l,ks){await abrir();if(mem)return ks.map(k=>mem[l].get(ch(k)));const o=bd.transaction(l).objectStore(l);return Promise.all(ks.map(k=>pr(o.get(k))))}
// diz se a chave existe sem trazer o conteúdo (os motores têm dezenas de MB)
export async function existe(l,k){await abrir();return mem?mem[l].has(ch(k)):(await pr(bd.transaction(l).objectStore(l).count(k)))>0}
export async function apagar(l,k){await abrir();if(mem){mem[l].delete(ch(k));return}const t=bd.transaction(l,'readwrite');t.objectStore(l).delete(k);return fim(t)}
export async function todos(l){await abrir();return mem?[...mem[l].values()]:pr(bd.transaction(l).objectStore(l).getAll())}
function fim(t){return new Promise((s,n)=>{t.oncomplete=()=>s();t.onerror=()=>n(t.error);t.onabort=()=>n(t.error||new Error('sem espaço'))})}
// apaga todos os blocos de áudio cuja chave começa com 'prefixo'
export async function apagarBlocos(chave){await abrir();if(mem){for(const k of[...mem.blocos.keys()])if(k.startsWith(chave+'|'))mem.blocos.delete(k);return}
  const t=bd.transaction('blocos','readwrite');t.objectStore('blocos').delete(IDBKeyRange.bound([chave],[chave,[]]));return fim(t)}
// apaga blocos sem dono: sobra de uma separação ou divisão interrompida pelo fechamento da aba. vale: chave → faixas que existem
export async function limparOrfaos(vale){await abrir();if(mem)return 0;const lixo=[];await new Promise((s,n)=>{const c=bd.transaction('blocos').objectStore('blocos').openKeyCursor();c.onerror=()=>n(c.error);c.onsuccess=()=>{const k=c.result;if(!k)return s();const[q,f]=k.key,v=vale.get(q);if(v===undefined){lixo.push([q]);k.continue([q,[]])}else{if(v&&!v.has(f))lixo.push([q,f]);k.continue([q,f,[]])}}});for(const[q,f]of lixo)await(f===undefined?apagarBlocos(q):apagarFaixa(q,f));return lixo.length}
export async function apagarFaixa(chave,faixa){await abrir();if(mem){for(const k of[...mem.blocos.keys()])if(k.startsWith(chave+'|'+faixa+'|'))mem.blocos.delete(k);return}
  const t=bd.transaction('blocos','readwrite');t.objectStore('blocos').delete(IDBKeyRange.bound([chave,faixa],[chave,faixa,[]]));return fim(t)}
export async function espaco(){try{const e=await navigator.storage.estimate();return{usado:e.usage||0,total:e.quota||0}}catch{return{usado:0,total:0}}}
