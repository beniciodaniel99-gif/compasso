// Compasso — troca de faixas depois de dividir ou juntar.
// As partes novas ficam prontas antes, também nos outros tons e andamentos que alguém usa, e só entram quando a música não está soando.
// Até lá ficam guardadas com a música (m.troca): recarregar a página não perde o trabalho, e a fila segue livre para outras tarefas.
import{app,tarefas,enfileirar,salvarMusica,salvarRep,versoesEmUso,emPreparo}from'./estado.js';import{fazerVersao}from'./preparo.js';import{palco}from'./tela-palco.js';import{apagarFaixa,apagarBlocos}from'./dados.js';
import{rotulo,pedacosDeTodas}from'./musica.js';import{avisar}from'./ui.js';import{Cancelado}from'./processar.js';import{trocaNoHistorico}from'./tela-estudio.js';
const RITMO=/^(bateria|percussao|loop)/,indo=new WeakSet();
// a percussão em outro tom é a mesma da gravação: só outro andamento pede uma versão dela
export const precisa=(id,v)=>Math.abs(v.r-1)>=1e-4||!RITMO.test(id);
// faz as faixas novas nas versões L: [[chave, {som, r}]]
export async function emVersoes(m,novas,L,diz,sinal){for(const[i,[c,v]]of L.entries()){const fx=novas.filter(f=>precisa(f.id,v)).map(f=>({id:f.id,chave:m.id}));if(!fx.length)continue;
    await fazerVersao({n:m.n,faixas:fx,som:v.som,razao:v.r,chave:c,sinal,prog:p=>diz((i+p)/L.length)});if(sinal.fim)throw new Cancelado('cancelado')}}
// versões prontas e em uso, fora a da gravação
export const versoesDe=m=>[...versoesEmUso(m)].filter(([c])=>c!=m.id&&m.vars?.[c]);
export async function apagaPartes(m,novas,vs){for(const c of[m.id,...vs])for(const f of novas)await apagarFaixa(c,f.id).catch(()=>{})}
// a pessoa está com a mão no Estúdio desta música: janela ou menu aberto, texto sendo escrito, controle sendo arrastado. A troca refaz essa tela, e tudo isso se perderia
let toque=-9e9,dedo=false;for(const e of['pointerdown','pointerup','pointercancel','keydown','input','wheel'])addEventListener(e,()=>{toque=performance.now();if(e[0]=='p')dedo=e=='pointerdown'},{capture:true,passive:true});
const mexendo=m=>{if(app.tela!='estudio'||app.ultEst!=m.id)return false;if(document.querySelector('dialog[open],.menu'))return true;const q=performance.now()-toque,e=document.activeElement;return q<700||dedo&&q<15e3||q<8e3&&/^(INPUT|TEXTAREA|SELECT)$/.test(e?.tagName)&&!/^(range|checkbox)$/.test(e.type)};
// uma cópia de segurança está sendo restaurada por cima desta música
const restaurando=m=>tarefas().some(t=>t.restaura?.has(m.id));
// a música soa agora, vai soar já, é a próxima do Palco, está sendo marcada à mão, ou outra tarefa lê as faixas dela
export const ocupada=m=>{const mo=app.motor;return restaurando(m)||mexendo(m)||mo?.vai?.m===m&&performance.now()-mo.vai.t<2500||!!mo?.st?.d.some((x,k)=>x.toca&&mo.mt[k]?.musica===m)||palco.tocando&&palco.itens[palco.i+1]?.m==m.id||app.marcando===m||tarefas().some(t=>t.copia||t.mus==m.id&&!t.div&&!t.vem&&(!/^(tom|agora|envio)$/.test(t.via)||t.ini))};
// guarda a troca e tenta fazer na hora. Devolve true se já entrou
export async function pedirTroca(m,q){m.troca=q;await salvarMusica(m,true);const foi=tentar(m);if(!foi)vigiar();return foi}
let relogio=null;export function vigiar(){relogio??=setInterval(()=>{const l=app.musicas.filter(m=>m.troca);for(const m of l)tentar(m);if(!l.length){clearInterval(relogio);relogio=null}},600)}
function tentar(m){const q=m.troca;if(!q||indo.has(m)||ocupada(m))return false;
  // alguém escolheu outro tom depois da divisão: faz as partes nele antes de trocar, para o play não esperar
  const L=versoesDe(m).filter(([c])=>!q.vars.includes(c)&&!q.sem?.includes(c));if(!L.length)return aplicar(m,q);
  indo.add(m);const t=enfileirar(m.titulo,async(d,sinal)=>emVersoes(m,q.novas,L,p=>d('Preparando as partes em outro tom',p),sinal),{mus:m.id,via:'tom',div:1});t.fim.then(()=>q.vars.push(...L.map(v=>v[0])),()=>{(q.sem??=[]).push(...L.map(v=>v[0]))}).finally(()=>{indo.delete(m);if(m.troca===q)salvarMusica(m)});return false}
// ---------- a troca ----------
// volume, mudo e solo escolhidos para as faixas antigas passam para as novas
function mixNovo(mix,velhas,novas){if(!velhas.some(f=>mix[f.id]))return mix;const o={...mix};for(const f of velhas)delete o[f.id];if(velhas.length==1){for(const f of novas)o[f.id]={...mix[velhas[0].id]};return o}
  // juntar: só fica muda se todas as partes estavam; vale o volume da parte mais alta
  const v=(f,k,d)=>mix[f.id]?.[k]??f[k]??d,tem=k=>velhas.some(f=>mix[f.id]&&k in mix[f.id]),n={};if(tem('mudo'))n.mudo=velhas.every(f=>v(f,'mudo',false));if(tem('solo'))n.solo=velhas.some(f=>v(f,'solo',false));
  if(tem('g')){const a=velhas.filter(f=>!v(f,'mudo',false));n.g=Math.max(...(a.length?a:velhas).map(f=>v(f,'g',1)))}if(tem('pan')){const p=velhas.map(f=>v(f,'pan',0));n.pan=p.every(x=>x==p[0])?p[0]:0}o[novas[0].id]=n;return o}
const algumas=(l,f)=>l.some(f)&&!l.every(f);
// o lado do motor que ainda tem as faixas de antes, e não está soando, passa a ter as de agora ou fica vazio
export function renovarLados(m){const mo=app.motor;if(palco.meu&&!palco.tocando){if(palco.mt)palco.mus===m?palco.recarregar():palco.preparar()}else if(!palco.meu)for(const d of[0,1])if(mo.mt[d]?.musica===m&&!mo.st?.d[d]?.toca)mo.limpar(d)}
// volume, lado, mudo e solo que as faixas antigas têm agora: a pessoa pode ter mexido neles enquanto a divisão esperava. Ao juntar, só fica muda se todas as partes estavam
const valores=l=>{const a=l.filter(f=>!f.mudo),p=l.map(f=>f.pan||0);return{g:Math.max(...(a.length?a:l).map(f=>f.g??1)),pan:p.every(v=>v==p[0])?p[0]:0,mudo:l.every(f=>f.mudo),solo:l.some(f=>f.solo)}};
function aplicar(m,q){const sai=new Set(q.velhas),velhas=m.faixas.filter(f=>sai.has(f.id)),novas=q.novas;delete m.troca;
  // a faixa que seria dividida foi apagada nesse meio-tempo
  if(velhas.length!=sai.size){salvarMusica(m,true);apagaPartes(m,novas,q.vars);return false}
  const ped=pedacosDeTodas(velhas);for(const f of novas){Object.assign(f,valores(velhas));if(ped)f.ped=ped.map(x=>({...x}));else delete f.ped}const ids=novas.map(f=>f.id),fica=new Set(q.vars),fora=Object.keys(m.vars||{}).filter(c=>!fica.has(c)),L=m.faixas.filter(f=>!sai.has(f.id)),conf=[];L.splice(m.faixas.indexOf(velhas[0]),0,...novas);m.faixas=L;for(const c of fora)delete m.vars[c];if(velhas.length>1&&algumas(velhas,f=>f.mudo))conf.push('no Estúdio');
  const vistos=new Set(),mexe=(x,onde)=>{if(x.m!=m.id||!x.mix||vistos.has(x))return 0;vistos.add(x);const a=x.mix;x.mix=mixNovo(a,velhas,novas);if(velhas.length>1&&algumas(velhas,f=>a[f.id]?.mudo??f.mudo))conf.push(onde);return x.mix!==a};
  for(const r of app.reps){let v=0;for(const x of r.itens)v|=mexe(x,`“${r.nome}”`);if(v)salvarRep(r)}for(const x of app.filaPalco?.()||[])mexe(x,'no Palco');
  // faixas mudas numa seção: a parte segue a faixa inteira; a faixa inteira só fica muda se todas as partes estavam
  const mudas=(s,junto)=>{if(!s.mudas?.some(k=>sai.has(k)))return;if(junto&&algumas(q.velhas,k=>s.mudas.includes(k)))junto.push(rotulo(s));const vale=velhas.length==1||q.velhas.every(k=>s.mudas.includes(k));s.mudas=[...s.mudas.filter(k=>!sai.has(k)),...vale?ids:[]]};for(const s of[...m.secoes,...(m.copias||[])])mudas(s,conf);trocaNoHistorico(m,l=>l.forEach(s=>mudas(s)),velhas,novas);
  palco.mudouMusica(m);limpando.set(m,limpa(m,q,fora,salvarMusica(m,true)));
  renovarLados(m);palco.avisa();
  if(app.tela=='estudio'&&app.ultEst==m.id){/* a tela volta igual: mesmo ponto, mesma aba, mesmo zoom, e o texto em que a pessoa estava */const e=document.activeElement,k=/^(INPUT|TEXTAREA)$/.test(e?.tagName)&&e.id,a=k&&e.selectionStart,z=k&&e.selectionEnd;app.ir('estudio',{id:m.id,...app.vistaEst?.()});if(k){const n=document.getElementById(k);n?.focus({preventScroll:true});try{a!=null&&n?.setSelectionRange(a,z)}catch{}}}
  avisar(q.aviso+(conf.length?` Uma das partes estava muda em ${[...new Set(conf)].join(', ')}: a faixa inteira ficou ligada, confira lá.`:''),conf.length?1:0);return true}
// o áudio antigo só sai quando nenhum lado do motor o tem carregado. Outra divisão da mesma música espera isso: ela pode reaproveitar o nome da faixa que está saindo
const limpando=new WeakMap();export const limpou=m=>limpando.get(m);
async function limpa(m,q,fora,salvou){await salvou;for(let i=0;i<600&&(restaurando(m)||app.motor.mt.some(t=>t?.musica===m&&t.fx.some(f=>q.velhas.includes(f.id))));i++)await new Promise(r=>setTimeout(r,500));if(!app.musicas.includes(m))return;for(const c of[m.id,...q.vars])for(const k of q.velhas)if(!m.faixas.some(f=>f.id==k))await apagarFaixa(c,k).catch(()=>{});for(const c of fora)if(!m.vars?.[c]&&!emPreparo(c))await apagarBlocos(c).catch(()=>{})}
