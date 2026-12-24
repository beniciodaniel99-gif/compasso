// Compasso — estado do app e fila de tarefas demoradas (separar, preparar tom, exportar).
import*as bd from'./dados.js';import{Motor,Trab,PADRAO}from'./motor.js';import{chaveVar,montar,id,escolhido,nomeTom,razao}from'./musica.js';import{avisar}from'./ui.js';
export const app={cfg:structuredClone(PADRAO),musicas:[],reps:[],motor:null,est:null,pads:null,prontos:[],tela:'biblioteca',par:{},naPagina:location.hostname.endsWith('claudeusercontent.com'),baixar:null};
const junta=(a,b)=>{for(const k in b)if(b[k]&&typeof b[k]=='object'&&!Array.isArray(b[k])&&a[k]&&typeof a[k]=='object')junta(a[k],b[k]);else a[k]=b[k];return a};
export async function carregarTudo(){await bd.abrir();const c=await bd.ler('ajustes','cfg').catch(()=>null);if(c){junta(app.cfg,c);if(!c.salto2)app.cfg.salto=PADRAO.salto}app.cfg.mudos.master=false;if(app.cfg.canais.master<.05)app.cfg.canais.master=1;app.musicas=(await bd.todos('musicas')).sort((a,b)=>b.criado-a.criado);app.reps=await bd.todos('repertorios');ordenarReps();app.motor=new Motor(app.cfg);novoEst();app.pads=new Trab('./trabalho-pad.js');for(const m of app.musicas)if(!(m.bpm>0)){m.bpm=80;m.batidas=null;m.um=0;m.t0=0}app.musicas.forEach(acompanhaBpm);
  // versões feitas quando o baixo ainda saía um pouco desafinado: são refeitas quando forem usadas
  for(const m of app.musicas)if(!m.vb&&Object.keys(m.vars||{}).length&&m.faixas.some(f=>/^baixo/.test(f.id))){m.vars={};m.vb=1;await bd.gravar('musicas',m.id,limpa(m))}try{navigator.storage?.persist?.()}catch{}}
// cancelar uma análise em andamento: encerra o trabalhador e abre outro
export function novoEst(){app.est?.mata();app.est=new Trab('./trabalho-estudio.js')}
export function ordenarReps(){app.reps.sort((a,b)=>(b.data||'').localeCompare(a.data||'')||b.criado-a.criado)}
let tc;const gravaCfg=()=>bd.gravar('ajustes','cfg',JSON.parse(JSON.stringify(app.cfg))).catch(()=>{});export function salvarCfg(){clearTimeout(tc);tc=setTimeout(()=>{tc=null;gravaCfg()},250)}
// músicas apagadas nesta sessão: um preparo ou uma gravação atrasada não pode trazê-las de volta
export const apagadas=new Set();
const tm={},pend=new Map();export function gravarPendentes(){try{const l=[];for(const[k,m]of pend){clearTimeout(tm[k]);if(vale(m))l.push([k,limpa(m)])}pend.clear();bd.gravarJa('musicas',l);if(tc){clearTimeout(tc);tc=null;bd.gravarJa('ajustes',[['cfg',JSON.parse(JSON.stringify(app.cfg))]])}}catch(e){console.error(e)}}
const vale=m=>!apagadas.has(m.id)&&!app.musicas.some(x=>x.id==m.id&&x!==m);
export function salvarMusica(m,ja){clearTimeout(tm[m.id]);pend.delete(m.id);const f=()=>!vale(m)?null:bd.gravar('musicas',m.id,limpa(m)).catch(e=>avisar('Não consegui salvar: '+e.message,1));if(ja)return f();pend.set(m.id,m);tm[m.id]=setTimeout(()=>{pend.delete(m.id);f()},300)}
const limpa=m=>{const o={...m};delete o._;return o};
export function salvarRep(r){if(!app.reps.includes(r))return Promise.resolve();ordenarReps();return bd.gravar('repertorios',r.id,JSON.parse(JSON.stringify(r))).catch(e=>avisar('Não consegui salvar: '+e.message,1))}
export const musica=i=>app.musicas.find(m=>m.id==i);
export async function apagarMusica(m){apagadas.add(m.id);for(const t of tarefas())if(t.mus==m.id)cancelar(t);app.musicas=app.musicas.filter(x=>x!=m);for(const r of app.reps){const n=r.itens.length;r.itens=r.itens.filter(i=>i.m!=m.id);if(n!=r.itens.length)salvarRep(r)}await bd.apagar('musicas',m.id);await bd.apagarBlocos(m.id);for(const v in m.vars||{})await bd.apagarBlocos(v)}
// Corrigir o BPM da gravação (metade, dobro, valor digitado ou nova análise) não pode mudar a velocidade do que já foi escolhido:
// o BPM pedido na música e em cada repertório acompanha na mesma proporção. Acerto pequeno, de até 3%, mantém o número pedido.
// Ao restaurar uma cópia, a música e os repertórios que vieram nela (novos) já estão certos entre si; só os outros repertórios acompanham.
const bpmDe=new WeakMap();export function acompanhaBpm(m,novos){const a=bpmDe.get(m),b=m.bpm;bpmDe.set(m,b);if(!a||!b||a==b)return;const k=b/a,d=Math.abs(Math.log2(k));/* correção de até 3%: vale o número que a pessoa escolheu. Maior que isso, ou de milésimos, vale a velocidade: ninguém ouve a diferença, e a versão pronta continua servindo */if(d>.002&&d<.045)return;if(m.bpmT&&!novos)m.bpmT*=k;for(const r of app.reps){if(novos?.has(r.id))continue;let v=0;for(const i of r.itens)if(i.m==m.id&&i.bpm){i.bpm*=k;v=1}if(v)salvarRep(r)}for(const i of app.filaPalco?.()||[])if(i.m==m.id&&i.bpm&&!app.reps.some(r=>r.itens.includes(i)))i.bpm*=k}
export function novoItem(m){return{id:id(),m:m.id,...escolhido(m),trans:'parar',transS:4,padContinua:true}}
// ---------- filas de tarefas ----------
// uma para separar, analisar e exportar; outra para preparar tom e andamento, que não espera uma separação longa
const filas={geral:[],tom:[]},atual={geral:null,tom:null};const ouv=new Set();export const aoMudarFila=f=>{ouv.add(f);return()=>ouv.delete(f)};const avisaFila=()=>ouv.forEach(f=>f());
export const tarefas=()=>Object.keys(filas).flatMap(v=>[...(atual[v]?[atual[v]]:[]),...filas[v]]);
export function enfileirar(nome,faz,extra={}){const t={nome,faz,via:'geral',sinal:{fim:false},p:0,txt:'Na fila',ini:0,...extra};t.fim=new Promise((s,n)=>{t.s=s;t.n=n});t.fim.catch(()=>{});filas[t.via].push(t);anda(t.via);avisaFila();return t}
export function cancelar(t){t.sinal.fim=true;const l=filas[t.via],i=l.indexOf(t);if(i>=0){l.splice(i,1);t.n(new Error('cancelado'))}else{t.txt='Cancelando…';t.resta=null;t.sinal.aoCancelar&&t.sinal.aoCancelar()}avisaFila()}
let uv=0;const andou=()=>{const n=performance.now();if(n-uv>110){uv=n;avisaFila()}};
// enquanto uma tarefa roda, outra aba do app não faz a limpeza de sobras
const comTrava=f=>navigator.locks?navigator.locks.request('compasso-tarefas',{mode:'shared'},f):f();
// sobra: áudio de música que não existe mais, ou de faixa que a música não tem mais. As partes que esperam para entrar (m.troca) têm dono
export async function limpeza(){if(!navigator.locks||tarefas().length)return;await navigator.locks.request('compasso-tarefas',{ifAvailable:true},async l=>{if(!l)return;const v=new Map();for(const m of await bd.todos('musicas')){const f=[...m.faixas,...m.troca?.novas||[]].map(q=>q.id);/* registro sem faixas: na dúvida, nada dele é apagado */v.set(m.id,f.length?new Set([...f,'letra','batidas']):null);for(const k in m.vars||{})v.set(k,f.length?new Set(f):null)}/* o que está carregado para tocar também tem dono, mesmo que a música já tenha mudado por baixo */for(const t of app.motor?.mt||[])for(const f of t?.fx||[]){const s=v.get(f.chave);if(s!==null)v.set(f.chave,(s||new Set()).add(f.id))}await bd.limparOrfaos(v)})}
let trava=null;async function anda(v){if(atual[v]||!filas[v].length)return;const t=atual[v]=filas[v].shift();t.ini=performance.now();try{trava??=await navigator.wakeLock?.request('screen').catch(()=>null)}catch{}
  try{t.s(await comTrava(()=>t.faz((txt,p,resta)=>{if(t.sinal.fim)return;t.txt=txt;if(p!=null)t.p=p;t.resta=resta;andou()},t.sinal)))}catch(e){t.n(e);if(!t.sinal.fim&&e.message!='cancelado'){console.error(e);avisar(e.message=='espaco'||e.name=='QuotaExceededError'?'O navegador ficou sem espaço para guardar as faixas. Apague músicas que não usa ou libere espaço no aparelho.':e.message||'Algo deu errado.',1)}}
  atual[v]=null;avisaFila();if(filas[v].length)anda(v);else if(!tarefas().length){trava?.release?.().catch(()=>{});trava=null}}
// ---------- outro tom ou andamento ----------
const soa=c=>(app.motor?.mt||[]).some(t=>t?.chave==c); // versão carregada no Palco: nunca é apagada
export const varPronta=(m,it)=>{const c=chaveVar(m,it);return c==m.id||!m.faixas.length||!!(m.vars&&m.vars[c])};
// tom e BPM que já dá para tocar: o escolhido, ou o último que estava pronto enquanto o novo é preparado
const ultPronto=new WeakMap();export function usavel(m){const e=escolhido(m);if(varPronta(m,e)){ultPronto.set(m,e);return e}const p=ultPronto.get(m);return p&&varPronta(m,p)?p:{semis:0,bpm:null}}
// o preparo foi cancelado ou falhou: a música volta ao que estava pronto, para a tela não prometer um tom que não soa
function volta(m,c,pediu){if(!app.musicas.includes(m)||chaveVar(m,escolhido(m))!=c||varPronta(m,escolhido(m))||emPreparo(c))return;const p=usavel(m);m.semis=p.semis;m.bpmT=p.bpm;salvarMusica(m);avisar(`${pediu?'Preparo cancelado. ':''}“${m.titulo}” continua ${nomeVersao(m,p)}.`);avisaFila()}
export const nomeVersao=(m,e)=>e.semis||e.bpm&&Math.abs(e.bpm-m.bpm)>.005?[m.tom?'em '+nomeTom(m.tom,e.semis):'',String(Math.round((e.bpm||m.bpm)*10)/10).replace('.',',')+' BPM'].filter(Boolean).join(', '):'como na gravação';
// versões que uma exportação está esperando ou lendo: não podem ser canceladas nem apagadas
export const emUso=new Set();
export const emPreparo=c=>tarefas().find(t=>t.chave==c&&!t.sinal.fim);
// versões que alguém ainda usa: chave → semitons e razão do andamento. É uma fotografia: o repertório pode mudar depois
export function versoesEmUso(m,outros=[]){const v=new Map();for(const i of[escolhido(m),...[...app.reps.flatMap(r=>r.itens),...app.filaPalco?.()||[],...outros].filter(i=>i.m==m.id)])v.set(chaveVar(m,i),{semis:i.semis||0,r:razao(m,i)});return v}
// urgente: a música que está no ponto no Palco passa na frente das outras versões à espera
export function prepararVar(m,it,urgente){if(varPronta(m,it))return null;const c=chaveVar(m,it),l=filas.tom,ja=emPreparo(c);if(ja){const k=l.indexOf(ja);if(urgente&&k>0){l.splice(k,1);l.unshift(ja);avisaFila()}return ja}const s=it.semis||0,r=(it.bpm||m.bpm)/m.bpm;
  const t=enfileirar(m.titulo,async(diz,sinal)=>{/* há uma divisão pronta, esperando a música parar: as partes dela também são feitas neste tom */const nv=m.troca?.novas||[],rot='Preparando '+[s?(s>0?'+':'')+s+(Math.abs(s)>1?' semitons':' semitom'):'',Math.abs(r-1)>1e-4?(Math.round((it.bpm||m.bpm)*10)/10+' BPM').replace('.',','):''].filter(Boolean).join(' e ');diz(rot,0);const t0=performance.now(),w=new Trab('./trabalho-tom.js',p=>diz(rot,p));sinal.aoCancelar=()=>w.mata();try{const fx=[...m.faixas,...nv].filter(f=>!(Math.abs(r-1)<1e-4&&/^(bateria|percussao|loop)/.test(f.id))).map(f=>({id:f.id,chave:m.id}));await w.pede({n:m.n,faixas:fx,semis:s,razao:r,chaveNova:c});if(fx.length)app.cfg.velTom=(performance.now()-t0)/1e3/(m.n/44100*fx.length)}catch(e){if(!soa(c))await bd.apagarBlocos(c).catch(()=>{});throw e}finally{w.mata()}if(sinal.fim){if(!soa(c))await bd.apagarBlocos(c);throw new Error('cancelado')}
    m.vars={...(m.vars||{}),[c]:Date.now()};if(nv.length&&m.troca?.novas===nv)m.troca.vars.push(c);m.vb=1;await salvarMusica(m,true);salvarCfg();limparVars(m,c);return c},{chave:c,mus:m.id,via:'tom'});t.fim.catch(()=>t.calado||volta(m,c,t.sinal.fim));if(urgente&&l.length>1){l.splice(l.indexOf(t),1);l.unshift(t)}return t}
// quanto este aparelho leva para preparar outra versão desta música, em segundos (aprendido no último preparo)
export const tempoTom=m=>app.cfg.velTom?app.cfg.velTom*m.n/44100*m.faixas.length:null;
// a seção foi dividida no Estúdio: onde o repertório tem ordem própria, a parte nova entra logo depois da antiga
export function dividiu(m,velha,nova){for(const r of app.reps){let v=0;for(const i of r.itens)if(i.m==m.id&&i.arranjo?.includes(velha)){i.arranjo=i.arranjo.flatMap(x=>x==velha?[velha,nova]:[x]);v=1}if(v)salvarRep(r)}}
// repertórios em que esta música toca numa ordem própria de seções
export const comOrdem=(m,s)=>app.reps.filter(r=>r.itens.some(i=>i.m==m.id&&i.arranjo&&(!s||i.arranjo.includes(s)))).map(r=>r.nome);
// a pessoa trocou o tom de novo: desiste de preparar versões que ninguém usa mais
export function soltarVersoes(m,outros=[]){const uso=versoesEmUso(m,outros);for(const t of tarefas())if(t.chave&&t.chave.startsWith(m.id+'@')&&!uso.has(t.chave)&&!emUso.has(t.chave))cancelar(t)}
// guarda só as versões em uso em algum repertório (e a mais nova)
async function limparVars(m,nova){const uso=new Set([nova,...versoesEmUso(m).keys(),...emUso]);for(const t of app.motor?.mt||[])if(t)uso.add(t.chave);for(const k of Object.keys(m.vars||{}))if(!uso.has(k)&&Object.keys(m.vars).length>3){delete m.vars[k];await bd.apagarBlocos(k)}salvarMusica(m)}
