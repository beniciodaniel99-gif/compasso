// Compasso — estado do app e fila de tarefas demoradas (separar, preparar tom, exportar).
import*as bd from'./dados.js';import{Motor,Trab,PADRAO}from'./motor.js';import{chaveVar,montar,id,escolhido,razao,somDe,tonsTxt,comoGravado,grade}from'./musica.js';import{avisar}from'./ui.js';import{partes,fazerVersao,daParaTocar}from'./preparo.js';
export const app={cfg:structuredClone(PADRAO),musicas:[],reps:[],motor:null,est:null,pads:null,prontos:[],tela:'biblioteca',par:{},naPagina:location.hostname.endsWith('claudeusercontent.com')||!!self.claude?.use,baixar:null};
const junta=(a,b)=>{for(const k in b)if(b[k]&&typeof b[k]=='object'&&!Array.isArray(b[k])&&a[k]&&typeof a[k]=='object')junta(a[k],b[k]);else a[k]=b[k];return a};
export async function carregarTudo(){await bd.abrir();const c=await bd.ler('ajustes','cfg').catch(()=>null);if(c){junta(app.cfg,c);if(!c.salto2)app.cfg.salto=PADRAO.salto;/* o visual novo é escuro; quem tinha escolhido o claro continua nele */if(!c.visual){app.cfg.visual=2;if(c.aparencia!='clara')app.cfg.aparencia='escura'}}app.cfg.mudos.master=false;if(app.cfg.canais.master<.05)app.cfg.canais.master=1;app.musicas=(await bd.todos('musicas')).sort((a,b)=>b.criado-a.criado);app.reps=await bd.todos('repertorios');ordenarReps();for(const r of app.reps)if(passaPad(r))salvarRep(r);app.motor=new Motor(app.cfg);app.motor.partes=partes;app.motor.aoFaltar=(c,pos)=>{const t=emPreparo(c);if(t?.sinal.vai)t.sinal.vai(pos)};novoEst();app.pads=app.motor.trabPad=new Trab('./trabalho-pad.js');for(const m of app.musicas)if(!(m.bpm>0)){m.bpm=80;m.batidas=null;m.um=0;m.t0=0}app.musicas.forEach(acompanhaBpm);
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
const naoSalvou=e=>avisar(e?.name=='QuotaExceededError'?'Não consegui salvar: o navegador ficou sem espaço. Apague músicas que não usa.':'Não consegui salvar: '+(e?.message||'o navegador recusou a gravação.'),1);
// so: gravação do próprio compartilhamento, que não é mudança da pessoa
export function salvarMusica(m,ja,so){if(!so)app.aoSalvar?.(m);clearTimeout(tm[m.id]);pend.delete(m.id);const f=()=>!vale(m)?null:bd.gravar('musicas',m.id,limpa(m)).catch(e=>naoSalvou(e));if(ja)return f();pend.set(m.id,m);tm[m.id]=setTimeout(()=>{pend.delete(m.id);f()},300)}
const limpa=m=>{const o={...m};delete o._;return o};
export function salvarRep(r,so){if(!app.reps.includes(r))return Promise.resolve();if(!so)app.aoSalvar?.(r);ordenarReps();return bd.gravar('repertorios',r.id,JSON.parse(JSON.stringify(r))).catch(e=>naoSalvou(e))}
export const musica=i=>app.musicas.find(m=>m.id==i);
// so: saiu da biblioteca compartilhada, e não por um pedido daqui; os repertórios ficam como estão
export async function apagarMusica(m,so){if(!so)app.aoApagar?.(m);apagadas.add(m.id);for(const t of tarefas())if(t.mus==m.id)cancelar(t);app.musicas=app.musicas.filter(x=>x!=m);if(!so)for(const r of app.reps){const n=r.itens.length;r.itens=r.itens.filter(i=>i.m!=m.id);if(n!=r.itens.length)salvarRep(r)}await bd.apagar('musicas',m.id);await bd.apagarBlocos(m.id);for(const v in m.vars||{})await bd.apagarBlocos(v)}
// Corrigir o BPM da gravação (metade, dobro, valor digitado ou nova análise) não pode mudar a velocidade do que já foi escolhido:
// o BPM pedido na música e em cada repertório acompanha na mesma proporção. Acerto pequeno, de até 3%, mantém o número pedido.
// Ao restaurar uma cópia, a música e os repertórios que vieram nela (novos) já estão certos entre si; só os outros repertórios acompanham.
// A gravação passou a tocar em outro tom de partida (o da cifra): quem tinha pedido um tom pelo nome continua com ele; quem toca no original vai para o novo original
const sobeDe=new WeakMap();function acompanhaTom(m,novos){const a=sobeDe.get(m),b=m.sobe||0;sobeDe.set(m,b);if(a==null||a==b)return;const f=i=>{if(!i.semis)return 0;const x=(((i.semis+a-b)%12)+12)%12;i.semis=x>6?x-12:x;return 1};if(!novos)f(m);for(const r of app.reps){if(novos?.has(r.id))continue;let v=0;for(const i of r.itens)if(i.m==m.id)v|=f(i);if(v)salvarRep(r)}for(const i of app.filaPalco?.()||[])if(i.m==m.id&&!app.reps.some(r=>r.itens.includes(i)))f(i)}
// quanto o BPM pedido anda quando o da gravação é corrigido de a para b. Correção de até 3%: vale o número que a pessoa escolheu
export const fatorBpm=(a,b)=>{if(!a||!b||a==b)return 1;const k=b/a,d=Math.abs(Math.log2(k));return d>.002&&d<.045?1:k};
// o mesmo tom que se ouvia, contado a partir do novo tom de partida
export const semisDe=(s,a,b)=>{if(!s)return 0;const x=(((s+a-b)%12)+12)%12;return x>6?x-12:x};
const bpmDe=new WeakMap();export function acompanhaBpm(m,novos){acompanhaTom(m,novos);const a=bpmDe.get(m),b=m.bpm;bpmDe.set(m,b);if(!a||!b||a==b)return;const k=b/a,d=Math.abs(Math.log2(k));/* correção de até 3%: vale o número que a pessoa escolheu. Maior que isso, ou de milésimos, vale a velocidade: ninguém ouve a diferença, e a versão pronta continua servindo */if(d>.002&&d<.045)return;if(m.bpmT&&!novos)m.bpmT*=k;for(const r of app.reps){if(novos?.has(r.id))continue;let v=0;for(const i of r.itens)if(i.m==m.id&&i.bpm){i.bpm*=k;v=1}if(v)salvarRep(r)}for(const i of app.filaPalco?.()||[])if(i.m==m.id&&i.bpm&&!app.reps.some(r=>r.itens.includes(i)))i.bpm*=k}
// entre uma música e a seguinte, o pad fica ligado até o play. É assim que toda música entra num repertório
export function novoItem(m){return{id:id(),m:m.id,...escolhido(m),trans:'pad',transS:4,padContinua:true}}
// repertório feito quando o normal era parar em silêncio: passa para o pad uma vez só. Quem escolher o silêncio depois disso continua com ele
export function passaPad(r){if(r.vp||r.nv?.le||r.nv?.eq)return false;r.vp=1;for(const i of r.itens)if(!i.trans||i.trans=='parar')i.trans='pad';return true}
// ---------- filas de tarefas ----------
// uma para separar, analisar e exportar; outra para preparar tom e andamento, que não espera uma separação longa; outra para o que chega da biblioteca compartilhada, e outra para o que vai para lá
const filas={fundo:[],agora:[],geral:[],tom:[],nuvem:[],envio:[]},atual={fundo:null,agora:null,geral:null,tom:null,nuvem:null,envio:null};const ouv=new Set();export const aoMudarFila=f=>{ouv.add(f);return()=>ouv.delete(f)};const avisaFila=()=>ouv.forEach(f=>f());
export const tarefas=()=>Object.keys(filas).flatMap(v=>[...(atual[v]?[atual[v]]:[]),...filas[v]]);
export function enfileirar(nome,faz,extra={}){const t={nome,faz,via:'geral',sinal:{fim:false},p:0,txt:'Na fila',ini:0,...extra};t.fim=new Promise((s,n)=>{t.s=s;t.n=n});t.fim.catch(()=>{});filas[t.via].push(t);/* parado: quem pediu ainda vai dizer em que fila ela anda */if(!t.parado)anda(t.via);avisaFila();return t}
export function cancelar(t){t.sinal.fim=true;const l=filas[t.via],i=l.indexOf(t);if(i>=0){l.splice(i,1);t.n(new Error('cancelado'))}else{t.txt='Cancelando…';t.resta=null;t.sinal.aoCancelar&&t.sinal.aoCancelar()}avisaFila()}
// passa um pedido na frente dos outros que esperam na mesma fila
app.naFrente=t=>{const l=filas[t.via],k=l.indexOf(t);if(k>0){l.splice(k,1);l.unshift(t);avisaFila()}};
let uv=0;const andou=()=>{const n=performance.now();if(n-uv>110){uv=n;avisaFila()}};
// enquanto uma tarefa roda, outra aba do app não faz a limpeza de sobras
const comTrava=f=>navigator.locks?navigator.locks.request('compasso-tarefas',{mode:'shared'},f):f();
// sobra: áudio de música que não existe mais, ou de faixa que a música não tem mais. As partes que esperam para entrar (m.troca) têm dono
export async function limpeza(){if(!navigator.locks||tarefas().length)return;await navigator.locks.request('compasso-tarefas',{ifAvailable:true},async l=>{if(!l)return;const v=new Map();for(const m of await bd.todos('musicas')){const f=[...m.faixas,...m.troca?.novas||[]].map(q=>q.id);/* registro sem faixas: na dúvida, nada dele é apagado */v.set(m.id,f.length?new Set([...f,'letra','batidas']):null);for(const k in m.vars||{})v.set(k,f.length?new Set(f):null)}/* o que está carregado para tocar também tem dono, mesmo que a música já tenha mudado por baixo */for(const t of app.motor?.mt||[])for(const f of t?.fx||[]){const s=v.get(f.chave);if(s!==null)v.set(f.chave,(s||new Set()).add(f.id))}await bd.limparOrfaos(v)})}
let trava=null;async function anda(v){if(atual[v]||!filas[v].length)return;const t=atual[v]=filas[v].shift();t.ini=performance.now();try{trava??=await navigator.wakeLock?.request('screen').catch(()=>null)}catch{}
  try{t.s(await comTrava(()=>t.faz((txt,p,resta)=>{if(t.sinal.fim)return;t.txt=txt;if(p!=null)t.p=p;t.resta=resta;andou()},t.sinal)))}catch(e){t.n(e);if(!t.sinal.fim&&e.message!='cancelado'){console.error(e);avisar(e.message=='espaco'||e.name=='QuotaExceededError'?'O navegador ficou sem espaço para guardar as faixas. Apague músicas que não usa ou libere espaço no aparelho.':e.message||'Algo deu errado.',1)}}
  /* passou para outra fila no meio: é o lugar de lá que fica livre */if(atual[t.via]===t)atual[t.via]=null;avisaFila();if(filas[v].length)anda(v);else if(!tarefas().length){trava?.release?.().catch(()=>{});trava=null}}
// ---------- outro tom ou andamento ----------
const soa=c=>(app.motor?.mt||[]).some(t=>t?.chave==c); // versão carregada no Palco: nunca é apagada
// versão pela metade, mas já com o bastante para tocar do ponto pedido até o fim sem alcançar o que falta
export const podeTocar=(m,it)=>varPronta(m,it)||!m.nv?.falta&&!!partes.get(chaveVar(m,it))?.toca;
export const varPronta=(m,it)=>{const c=chaveVar(m,it);return m.nv?.falta?false:c==m.id||!m.faixas.length||!!(m.vars&&m.vars[c])};
// tom e BPM que já dá para tocar: o escolhido, ou o último que estava pronto enquanto o novo é preparado
const ultPronto=new WeakMap();export function usavel(m){const e=escolhido(m);if(podeTocar(m,e)){/* pela metade não conta: o preparo ainda pode ser cancelado */if(varPronta(m,e))ultPronto.set(m,e);return e}const p=ultPronto.get(m);return p&&varPronta(m,p)?p:comoGravado(m)}
// tom e BPM que vieram da biblioteca compartilhada, e não de um pedido feito aqui
const deFora=new WeakMap();export const veioDeFora=m=>deFora.set(m,chaveVar(m,escolhido(m)));
// o preparo foi cancelado ou falhou: a música volta ao que estava pronto, para a tela não prometer um tom que não soa
function volta(m,c,pediu){if(!app.musicas.includes(m)||chaveVar(m,escolhido(m))!=c||varPronta(m,escolhido(m))||emPreparo(c))return;const p=usavel(m);/* a escolha foi feita em outro aparelho: cancelar aqui não a desfaz lá */if(deFora.get(m)==c){if(pediu)avisar(`Preparo cancelado. Por enquanto, “${m.titulo}” toca ${nomeVersao(m,p)} neste aparelho.`);return avisaFila()}m.semis=p.semis;m.bpmT=p.bpm;if(p.tons)m.tonsT=p.tons;else delete m.tonsT;salvarMusica(m);avisar(`${pediu?'Preparo cancelado. ':''}“${m.titulo}” continua ${nomeVersao(m,p)}.`);avisaFila()}
export const nomeVersao=(m,e)=>chaveVar(m,{...e,bpm:null})!=m.id||e.bpm&&Math.abs(e.bpm-m.bpm)>.005?[m.tom?'em '+tonsTxt(m,e):'',String(Math.round((e.bpm||m.bpm)*10)/10).replace('.',',')+' BPM'].filter(Boolean).join(', '):'como na gravação';
// versões que uma exportação está esperando ou lendo: não podem ser canceladas nem apagadas
export const emUso=new Set();
export const emPreparo=c=>tarefas().find(t=>t.chave==c&&!t.sinal.fim);
// versões que alguém ainda usa: chave → quanto o som anda e razão do andamento. É uma fotografia: o repertório pode mudar depois
export function versoesEmUso(m,outros=[]){const v=new Map();for(const i of[escolhido(m),...[...app.reps.flatMap(r=>r.itens),...app.filaPalco?.()||[],...outros].filter(i=>i.m==m.id)])v.set(chaveVar(m,i),{som:somDe(m,i),r:razao(m,i)});return v}
// o pedido da pessoa é feito agora, e quem estava sendo adiantado espera. O pedido anterior dela, se ainda serve, volta para a fila
const naVez=t=>{const a=atual.agora,l=filas.tom,k=l.indexOf(t);t.urgente=true;if(a===t)return;if(k>=0)l.splice(k,1);/* a que está soando acaba primeiro: parar no meio deixaria a música sem som */if(a&&!a.sinal.fim&&!soando(a)){a.calado=1;const volta=()=>a.refaz?.();a.fim.then(volta,volta);cancelar(a)}
  /* trocando ao vivo: a que soa já tem música pronta pela frente. Ela dá lugar à nova, e só volta a andar se a folga dela acabar (folgaViva) */else if(a&&!a.sinal.fim&&t.caminho?.viva&&!atual.fundo){a.via='fundo';atual.fundo=a;atual.agora=null;a.sinal.urgir?.(false)}
  for(const q of filas.agora.splice(0))if(q!==t){q.via='tom';q.urgente=false;l.unshift(q)}if(atual.tom===t)t.sinal.urgir?.(true);else{t.via='agora';filas.agora.push(t);anda('agora')}anda('tom');avisaFila()};
// s: segundos que a versão que soa ainda tem prontos. Com pouca folga, o preparo dela volta a andar junto com o da nova. null: não há mais troca à espera
export function folgaViva(s){const a=atual.fundo;if(!a)return;const v=s==null||s<9?true:s>14?false:null;if(v!=null&&a.corre!==v){a.corre=v;a.sinal.urgir?.(v)}}
// urgente: a música que está no ponto no Palco, ou aberta no Estúdio. caminho: [[início, fim], ...] em amostras da versão nova, na ordem em que ela vai tocar.
// O pedido tem .toca, que se cumpre quando já dá para tocar dali, e .fim, quando a versão está inteira
export function prepararVar(m,it,urgente,caminho){if(varPronta(m,it))return null;
  // música da biblioteca compartilhada que ainda não está neste aparelho: baixa, e depois prepara o tom
  if(m.nv?.falta){const b=app.baixarMusica?.(m,urgente);if(!b||chaveVar(m,it)==m.id)return b||null;const fim=b.fim.then(()=>prepararVar(m,it,urgente,caminho)?.fim);fim.catch(()=>{});return{chave:chaveVar(m,it),mus:m.id,fim}}
  const c=chaveVar(m,it),ja=emPreparo(c);if(ja){if(caminho&&ja.sinal){ja.caminho=caminho;ja.sinal.vai?.(caminho[0][0])}if(urgente&&ja.sinal&&ja.via!='agora')naVez(ja);return ja}const som=somDe(m,it),s=som.length>1?1:som[0][1],r=(it.bpm||m.bpm)/m.bpm;
  const t=enfileirar(m.titulo,async(diz,sinal)=>{/* a música foi trocada na biblioteca compartilhada com este pedido na fila: primeiro chegam as faixas */if(m.nv?.falta){diz('Baixando as faixas',0);await app.baixarMusica?.(m,urgente)?.fim}const era=m.faixas.map(f=>[f.id,f.picos]);/* há uma divisão pronta, esperando a música parar: as partes dela também são feitas neste tom */const nv=m.troca?.novas||[],rot='Preparando '+[s?m.tom?'em '+tonsTxt(m,it):(s>0?'+':'')+s+(Math.abs(s)>1?' semitons':' semitom'):'',Math.abs(r-1)>1e-4?(s?'':'a ')+(Math.round((it.bpm||m.bpm)*10)/10+' BPM').replace('.',','):''].filter(Boolean).join(' e ');diz(rot,0);const t0=performance.now(),g=grade(m,r),barras=[];for(let i=g.o;i<g.b.length;i++)if(g.f[i]==1)barras.push(Math.floor(g.b[i]));try{const fx=[...m.faixas,...nv].filter(f=>!(Math.abs(r-1)<1e-4&&/^(bateria|percussao|loop)/.test(f.id))).map(f=>({id:f.id,chave:m.id}));await fazerVersao({n:m.n,razao:r,som,chave:c,faixas:fx,barras,sinal,de:t.caminho?.[0]?.[0]||0,urgente:t.urgente,viva:!!t.caminho?.viva,prog:(p,resta)=>diz(rot,p,resta),aoAndar:e=>{if(sinal.fim)return;const a=partes.get(c),p={...e,toca:!!a?.toca||daParaTocar(e,t.caminho||[[0,e.N]])};partes.set(c,p);app.motor?.parcial(c,p);if(p.toca&&!a?.toca)t.tocou()}});if(fx.length)app.cfg.velTom=(performance.now()-t0)/1e3/(m.n/44100*fx.length);if(m.faixas.length!=era.length||m.faixas.some((f,k)=>f.id!=era[k][0]||f.picos!==era[k][1])){/* as faixas mudaram no meio: esta versão já nasceu velha */t.calado=1;setTimeout(()=>t.refaz());throw new Error('cancelado')}if(sinal.fim)throw new Error('cancelado')}catch(e){partes.delete(c);app.motor?.parou(c);if(!soa(c))await bd.apagarBlocos(c).catch(()=>{});throw e}
    m.vars={...(m.vars||{}),[c]:Date.now()};partes.delete(c);app.motor?.parcial(c,null);if(nv.length&&m.troca?.novas===nv)m.troca.vars.push(c);m.vb=1;await salvarMusica(m,true);salvarCfg();limparVars(m,c);return c},{chave:c,mus:m.id,via:'tom',parado:1,caminho,refaz:()=>{if(app.musicas.includes(m)&&versoesEmUso(m).has(c))prepararVar(m,it)}});t.toca=new Promise(s=>t.tocou=s);t.fim.then(t.tocou,()=>{});t.fim.catch(()=>t.calado||volta(m,c,t.sinal.fim));if(urgente)naVez(t);else anda('tom');return t}
// quando já dá para tocar, ou, se o preparo não sabe dizer isso, quando acaba
export const assimQueToca=t=>t.toca?Promise.race([t.toca,t.fim]):t.fim;
// a versão que este preparo faz está soando agora: cancelar deixaria a música sem som no meio
export const soando=t=>!!t.chave&&partes.has(t.chave)&&!!app.motor?.st?.d.some((x,k)=>x.toca&&app.motor.mt[k]?.chave==t.chave);
// a tarefa que deixa esta versão pronta: o preparo do tom ou, antes dele, a busca na biblioteca compartilhada
export const tarefaDe=(m,it)=>{const c=chaveVar(m,it);return tarefas().find(t=>t.chave==c||m.nv?.falta&&t.chave==m.id)};
// quanto este aparelho leva para preparar outra versão desta música, em segundos (aprendido no último preparo)
export const tempoTom=m=>app.cfg.velTom?app.cfg.velTom*m.n/44100*m.faixas.length:null;
// a seção foi dividida no Estúdio: onde o repertório tem ordem própria, a parte nova entra logo depois da antiga
export function dividiu(m,velha,nova){for(const r of app.reps){let v=0;for(const i of r.itens)if(i.m==m.id&&i.arranjo?.includes(velha)){i.arranjo=i.arranjo.flatMap(x=>x==velha?[velha,nova]:[x]);v=1}if(v)salvarRep(r)}}
// o trecho s vai se juntar ao de antes (a). Repertórios em que isso muda o que toca: onde os dois não vêm sempre um atrás do outro
export const separados=(m,a,s)=>app.reps.filter(r=>r.itens.some(i=>i.m==m.id&&i.arranjo?.some((x,k)=>x==s&&i.arranjo[k-1]!=a||x==a&&i.arranjo[k+1]!=s))).map(r=>r.nome);
// repertórios em que esta música toca numa ordem própria de seções
export const comOrdem=(m,s)=>app.reps.filter(r=>r.itens.some(i=>i.m==m.id&&i.arranjo&&(!s||i.arranjo.includes(s)))).map(r=>r.nome);
// a pessoa trocou o tom de novo: desiste de preparar versões que ninguém usa mais
export function soltarVersoes(m,outros=[]){const uso=versoesEmUso(m,outros);for(const t of tarefas())if(t.chave&&t.chave.startsWith(m.id+'@')&&!uso.has(t.chave)&&!emUso.has(t.chave)&&!soando(t))cancelar(t)}
// guarda só as versões em uso em algum repertório (e a mais nova)
async function limparVars(m,nova){const uso=new Set([nova,...versoesEmUso(m).keys(),...emUso]);for(const t of app.motor?.mt||[])if(t)uso.add(t.chave);for(const k of Object.keys(m.vars||{}))if(!uso.has(k)&&Object.keys(m.vars).length>3){delete m.vars[k];await bd.apagarBlocos(k)}salvarMusica(m)}
