// Compasso — versão em uso, e como passar para a mais nova.
// No endereço do GitHub o app fica guardado no aparelho (sw.js): a versão nova é baixada ao lado da que está em uso e entra quando a pessoa pede, ou sozinha, logo que o app abre, antes do primeiro toque.
// Dentro do Claude não há cópia guardada: recarregar a página traz a mais nova.
import{app,tarefas}from'./estado.js';import{avisar}from'./ui.js';import{palco}from'./tela-palco.js';
export const VERSAO=['2.5.2','31/12/2026'];
const guarda=()=>navigator.serviceWorker?.getRegistration().catch(()=>null)??Promise.resolve(null);
// motivo para não trocar agora
const agoraNao=()=>palco.tocando?'Pause a música do Palco antes de atualizar.':palco.padOn?'O pad está soando no Palco. Desligue antes de atualizar.':tarefas().length?'Espere a tarefa em andamento terminar para atualizar.':'';
export const haNova=async()=>!!(await guarda())?.waiting;
// passa para a versão que já está guardada e recarrega. Devolve false se não há nenhuma à espera
export async function trocar(){const r=await guarda();if(!r?.waiting)return false;navigator.serviceWorker.addEventListener('controllerchange',()=>location.reload(),{once:true});r.waiting.postMessage('atualizar');return true}
// procura, baixa e troca. diz: o que mostrar enquanto isso. Devolve o recado para a pessoa, ou nada se a página vai recarregar
export async function atualizar(diz=()=>{}){const n=agoraNao();if(n)return n;if(app.naPagina){location.reload();return}const r=await guarda();if(!r){location.reload();return}
  if(!r.waiting&&!r.installing){diz('Procurando…');try{await r.update()}catch{return'Não consegui procurar agora. Confira a internet e tente de novo.'}}
  const w=r.installing;if(w){const p=()=>diz(`Baixando${app.guardando?': '+Math.round(app.guardando*100)+'%':'…'}`),t=setInterval(p,300);p();const foi=await new Promise(s=>{const v=()=>/installed|activated|redundant/.test(w.state)&&s(w.state!='redundant');w.addEventListener('statechange',v);v()});clearInterval(t);if(!foi)return'A versão nova não terminou de baixar. Confira a internet e tente de novo.'}
  if(await trocar()){diz('Atualizando…');return}return'Você já está na versão mais nova.'}
// ---------- aviso de versão nova ----------
// Recém-aberto, antes de qualquer toque e sem nada andando, a troca é feita na hora: quem abre o link da equipe já entra na versão mais nova. Depois disso, um aviso fica na tela até a pessoa decidir
let mexeu=false;for(const e of['pointerdown','keydown'])addEventListener(e,()=>mexeu=true,{capture:true,once:true,passive:true});
const cedo=()=>!mexeu&&performance.now()<9e4&&!document.querySelector('dialog[open]')&&!agoraNao();
let depois=false;export async function chegouNova(){if(!await haNova())return;if(cedo()&&await trocar())return;app.aoInstalar?.();pintaNova()}
// fora do Palco, onde nada pode cobrir a tela no meio do culto
export async function pintaNova(){let x=document.querySelector('#nova');const vale=!depois&&!app.naPagina&&app.tela!='palco'&&await haNova();if(!vale){x?.remove();return}if(x)return;x=document.createElement('div');x.id='nova';x.setAttribute('role','status');x.innerHTML='<span>Há uma versão nova do Compasso.</span><button class="bt pri" data-v="1">Atualizar agora</button><button class="bt nu" data-v="0">Depois</button>';
  x.onclick=async e=>{const b=e.target.closest('[data-v]');if(!b)return;if(b.dataset.v=='0'){depois=true;return x.remove()}const r=await atualizar(t=>b.textContent=t);if(r){b.textContent='Atualizar agora';avisar(r,1)}};document.body.append(x)}
