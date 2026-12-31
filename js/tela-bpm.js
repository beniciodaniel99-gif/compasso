// Compasso — bloco BPM do Estúdio: escrever o BPM da gravação, bater junto com a música e dizer onde o andamento muda.
// O som não muda: o que se acerta aqui é a grade de batidas, que o click, a guia, os compassos e os saltos seguem.
import{app,enfileirar,tarefas,novoEst,salvarMusica}from'./estado.js';import{ouvir,Cancelado}from'./processar.js';import*as bd from'./dados.js';
import{medidas,batidaDaBarra,umPerto,batidaDe,grade,barraDe,umAte,umDepois,compEm,trocaEm,medleyDe,SR,gradeDe,porGrade,ritmos,trechoEm}from'./musica.js';import{melhorUm,comecaAntes,acertar,multiplicar,tempoUm,deToques,abrirBatidas}from'./andamento.js';import{bpmTxt,lerBpm}from'./tela-tom.js';import{palco}from'./tela-palco.js';import{$,$$,ic}from'./ui.js';
const MIN=5; // toques para valer
// ---------- o que a rede ouviu nesta música ----------
const guardado=new WeakMap();
export async function batidasDe(m){const u=guardado.get(m);if(u)return u;const x=await bd.ler('blocos',[m.id,'batidas',0]).catch(()=>null);if(!x?.B)return null;const at=abrirBatidas(x);guardado.set(m,at);return at}
// música que entrou antes de o app guardar isso: escuta só as batidas, uma vez
const escutando=m=>tarefas().find(t=>t.mus==m.id&&t.batidas&&!t.sinal.fim);
export function escutar(m){return escutando(m)||enfileirar(m.titulo,async(d,sinal)=>{const est=app.est;sinal.aoCancelar=novoEst;est.prog=p=>d('Lendo as faixas',p*.12);
    const x=await est.pede({t:'reler',chave:m.id,n:m.n,faixas:m.faixas.map(f=>f.id)});if(sinal.fim)throw new Cancelado('cancelado');if(!x)throw new Error('Esta música só tem click e guia: não há batidas para ouvir.');
    const o=await ouvir(x,{sinal,so:'batidas',prog:q=>d(q.fase=='ouvindo'?'Ouvindo as batidas':'Carregando o motor de análise',q.fase=='ouvindo'?.16+.82*q.p:.12+.04*q.p,q.resta)});await est.pede({t:'guardar',B:o.B,D:o.D});guardado.delete(m)},{mus:m.id,batidas:1})}
// ---------- por música ----------
// k, s: o trecho em que a pessoa está mexendo e onde estava o cursor. rec: o que foi feito por último em cada trecho, e o que deu (a aba é refeita a cada mudança, e o recado continua).
// pend: correções feitas antes de o app ter ouvido as batidas; valem como grade fixa e se ajustam à gravação quando ele acabar de ouvir
const est=new WeakMap(),de=m=>{let e=est.get(m);if(!e)est.set(m,e={k:null,s:0,rec:new Map(),pend:new Map(),espera:false,surdo:0,E:null});return e};
let bloco=null; // o que está na tela
// começos de compasso do trecho i
const uns=(m,g,i)=>{const M=medidas(m),z=g.ritmo[i+1]?g.ritmo[i+1].b+g.um:g.T.length,o=[];for(let b=g.ritmo[i].b;b+g.um<z;b=umDepois(M,b))o.push(g.T[b+g.um]);return o};
const avisa=(m,E,marca)=>{if(E?.vivo())return E.mudou(marca);/* saiu do Estúdio enquanto o app ouvia as batidas */palco.mudouMusica(m);salvarMusica(m,true);app.aoMudar?.(m)};
async function quandoOuvir(m){const e=de(m);if(e.espera)return;e.espera=true;const t=escutar(m),sem=x=>{for(const i of e.pend.keys()){const u=e.rec.get(i);if(u?.ouvindo){u.ouvindo=null;u.sem=x}}e.pend.clear();e.espera=false;if(bloco?.m===m)bloco.des()};
  try{await t.fim}catch(x){return sem(t.sinal.fim?'Você cancelou a escuta, e o click pode se afastar da música aos poucos.':'O motor de análise não carregou, e o click pode se afastar da música aos poucos.')}
  // quem está batendo ou escrevendo termina antes
  while(bloco?.m===m&&bloco.ocupado())await new Promise(r=>setTimeout(r,120));
  const at=await batidasDe(m);if(!at)return sem('O app não conseguiu guardar as batidas desta música.');e.espera=false;if(!app.musicas.includes(m))return e.pend.clear();
  const L=[...e.pend].sort((a,b)=>a[0]-b[0]),deu=[];e.pend.clear();
  for(const[i,p]of L){const q=ritmos(m)[i];/* desfeito, juntado ou trocado no meio: fica como a pessoa deixou */if(!q||!q.fixa||Math.abs(q.bpm-p.bpm)>.002)continue;
    const g=gradeDe(m),r=acertar(at,g,m.n/SR,i,{...p.pede,ref:p.ref,...(p.um?{um1:g.T[g.ritmo[i].b+g.um]}:{})});if(r){porGrade(m,r);deu.push([i,{r,pede:p.pede}])}}
  for(const[i,u]of deu)e.rec.set(i,u);if(deu.length)avisa(m,e.E,e.marca);for(const[i,u]of deu)e.rec.set(i,u);if(bloco?.m===m)bloco.des()}
// ---------- na tela ----------
// E: o Estúdio. {cur, batida(s), soando, tocar, ir, ouvida(evento), calar(v), mudou(marca), marca, livre, vivo}
export function blocoBpm(A,m,E){const e=de(m);e.E=E;let k=0,toques=[],modo=false,abrindo=false,tm=0,digitando=false,morto=false,armado=false;
  const R=()=>ritmos(m),umSo=()=>R().length<2,comp=b=>Math.round(barraDe(medidas(m),b))+1,fimT=i=>R()[i+1]?comp(R()[i+1].b)-1:null,limpo=()=>bpmTxt(R()[k].bpm);
  // a divisa entre dois trechos anda alguns milésimos a cada correção: com o cursor parado, vale o trecho de antes
  const noCursor=s=>trechoEm(R(),E.batida(s)+.3),fica=i=>{k=e.k=i;e.s=E.cur()},recebe=u=>e.rec.set(k,u),erro=x=>{recebe({erro:x});bloco?.des()};
  k=e.k!=null&&e.k<R().length&&Math.abs(E.cur()-e.s)<.06?e.k:noCursor(E.cur());
  A.innerHTML=`<div class="bl"><label class="bv"><input id="bpm" type="text" inputmode="decimal" autocomplete="off" enterkeyhint="done" aria-label="BPM da gravação"><span>bpm</span></label><button class="bt" data-b="meta" aria-label="Metade do BPM" title="Metade">½</button><button class="bt" data-b="dob" aria-label="Dobro do BPM" title="Dobro">×2</button></div>
    ${m.faixas.length?`<button class="bate" type="button" aria-describedby="bdc"><span class="lz" aria-hidden="true">${'<i></i>'.repeat(Math.min(12,Math.max(...medidas(m).map(x=>x.comp))))}</span><b></b><span class="sb" id="bdc"></span></button>`:''}
    <p class="dica st" role="status"></p><div class="linha ac"></div><div class="trs"></div>${m.soClick?'':`<button class="bt nu" data-b="divide">${ic('mais')}O BPM muda a partir do cursor</button>`}`;
  const cx=$('#bpm',A),pad=$('.bate',A),st=$('.st',A),ac=$('.ac',A);
  // ---------- recados ----------
  const recado=()=>{const u=e.rec.get(k),r=u?.r,t=bpmTxt;if(m.semTempo&&!u)return['Não achei o andamento desta música. Escreva o BPM ou bata junto com ela.'];if(m.soClick)return['O click toca neste BPM.'];
    if(!u){const q=R()[k];return q.fixa?['Se o click não bate com a música, escreva o BPM certo ou bata junto.']:['A banda oscila, e o click acompanha cada batida.',[['fixo','Deixar fixo em '+t(Math.round(q.bpm))]]]}
    if(u.erro)return[u.erro];const b=t(r.bpm),dito=u.pede.bpm||deToques(u.pede.toques)?.bpm||r.bpm,x=t(dito),bateu=!!u.pede.toques;
    if(u.ouvindo)return[`Fixo em ${b} por enquanto. ${u.ouvindo}`];if(u.sem)return[`Ficou fixo em ${b}. ${u.sem}`];if(u.pede.exato)return[`Ficou fixo em ${b}, sem seguir as batidas da gravação.`,m.faixas.length?[['segue','Seguir a gravação']]:null];if(u.outro)return[u.outro];
    if(!r.seguiu)return r.ouvido?[`Ficou fixo em ${b}, como você ${bateu?'bateu':'escreveu'}. O app ouve batidas de ${t(r.ouvido)} nesta parte.`,[['usa','Usar '+t(r.ouvido),r.ouvido]]]:[`Ficou fixo em ${b}.`];
    if(!r.fixa)return[`${bateu?`Você bateu ${x}. `:''}A banda oscila em volta de ${b}, e o click acompanha cada batida.`,[['exato','Deixar fixo em '+t(bateu?Math.round(r.bpm):dito),bateu?Math.round(r.bpm):dito]]];
    if(Math.abs(r.bpm-dito)<.05||b==x)return[`Pronto: ${b} BPM, junto com a gravação.`];
    return bateu?[`Pronto: você bateu ${x}, e a gravação dá ${b}.`]:[`As batidas da gravação dão ${b}, e não ${x}. Usei ${b} para o click não se afastar da música.`,[['exato',`Usar ${x} mesmo assim`,dito]]]};
  const luz=n=>pad&&[...pad.querySelectorAll('.lz i')].forEach((x,i)=>x.classList.toggle('on',i===n));
  const textoPad=()=>{if(!pad)return;const q=deToques(toques);pad.classList.toggle('vai',modo);A.classList.toggle('batendo',modo);$('b',pad).textContent=abrindo?'Começando a tocar…':modo&&toques.length>2&&q?bpmTxt(q.bpm)+' BPM':modo&&toques.length?'Continue batendo…':'Bater junto';$('.sb',pad).textContent=modo?(toques.length<MIN?'Um toque em cada batida, começando no 1':'Pare de bater, e o click assume'):E.soando()?(matchMedia('(pointer:coarse)').matches?'Toque aqui a cada batida. Comece no 1':'Toque aqui, ou na tecla T, a cada batida. Comece no 1'):'A música começa a tocar, e você bate junto'};
  const des=()=>{if(morto)return;const L=R();k=Math.min(k,L.length-1);if(!digitando)cx.value=bpmTxt(L[k].bpm);$('.trs',A).innerHTML=L.length<2?'':L.map((x,i)=>`<div class="t1${i==k?' on':''}"><button data-t="${i}" aria-pressed="${i==k}"><span>${i==k?'<em>aqui</em> ':''}Compassos ${comp(x.b)}${fimT(i)==null?' ao fim':' a '+fimT(i)}</span><b>${bpmTxt(x.bpm)}</b></button>${i?`<button class="bt nu so" data-junta="${i}" aria-label="Juntar com o trecho de antes" title="Juntar com o trecho de antes">${ic('x',16)}</button>`:''}</div>`).join('');
    const[t,b]=recado();st.textContent=t;ac.innerHTML=(b||[]).map(([a,n,v])=>`<button class="bt" data-b="${a}" ${v!=null?`data-v="${v}"`:''}>${n}</button>`).join('');ac.hidden=!b;textoPad()};
  // ---------- fazer ----------
  const acerta=async(pede,i=k)=>{const dur=m.n/SR;
    if(m.soClick){const v=pede.bpm;if(!v)return;/* sem gravação, os compassos ficam e a duração muda */m.n=Math.round(m.n*m.bpm/v);if(m.fim)m.fim=Math.round(m.fim*m.bpm/v);m.t0=m.t0*m.bpm/v;for(const s of m.secoes)if(s.pos!=null)s.pos=Math.round(s.pos*m.bpm/v);for(const x of m.copias||[]){x.a=Math.round(x.a*m.bpm/v);x.z=Math.round(x.z*m.bpm/v)}m.bpm=v;e.rec.clear();return avisa(m,E)}
    const at=await batidasDe(m),g=gradeDe(m),antes=e.pend.get(i),ref=antes?.ref||{bpm:g.ritmo[i].bpm,uns:uns(m,g,i)},r=acertar(at,g,dur,i,{...pede,ref});if(!r)return erro('Escreva um número entre 30 e 300.');
    porGrade(m,r);m.semTempo=false;e.pend.delete(i);const u={r,pede},falta=!at&&!pede.exato&&m.faixas.length>0;e.rec.set(i,u);k=e.k=i;e.s=E.cur();
    // primeira vez nesta música: a grade fixa já vale, e o app ouve as batidas para o click não se afastar da gravação
    if(falta){u.ouvindo='O app está ouvindo as batidas da gravação para o click não se afastar dela.';e.pend.set(i,{pede,ref,bpm:ritmos(m)[i].bpm})}avisa(m,E);if(falta){e.marca=E.marca?.();quandoOuvir(m)}};
  // outra grade pronta (metade, dobro, trecho novo): sem procurar batidas
  const poe=(r,txt)=>{porGrade(m,r);const b=ritmos(m)[k].bpm;recebe({r:{bpm:b,fixa:true},pede:{bpm:b},outro:txt});e.s=E.cur();e.k=k;avisa(m,E)};
  const vezes=f=>{const b=R()[k].bpm*f;if(b<30||b>300)return erro(f<1?'A metade ficaria abaixo de 30.':'O dobro passaria de 300.');const p=e.pend.get(k);poe(multiplicar(gradeDe(m),k,f),`${f<1?'Metade':'Dobro'}: ${bpmTxt(b)} BPM, com as mesmas batidas.`);/* a escuta ainda não acabou: ela vai procurar já o BPM novo */if(p){p.pede={bpm:(p.pede.bpm||deToques(p.pede.toques).bpm)*f};p.bpm=ritmos(m)[k].bpm;p.um=true}};
  const anda=(de1,d)=>{const L=[...e.pend];e.pend.clear();for(const[i,p]of L)if(i<de1)e.pend.set(i,p);else if(i+d>=de1)e.pend.set(i+d,p);e.rec.clear()};
  // o trecho novo começa no compasso em que o cursor está; meia batida de folga para quem parou um pouco antes dele
  const divide=()=>{const g=gradeDe(m),b=umAte(medidas(m),E.batida(E.cur())+.5),i=trechoEm(g.ritmo,b);if(b<=0||g.ritmo.some(x=>x.b==b)||b+g.um>=g.T.length-m.comp)return erro(b<=0?'Leve o cursor até o compasso em que o BPM muda.':g.ritmo.some(x=>x.b==b)?'Já há uma mudança de BPM neste compasso.':'O cursor está perto demais do fim da música.');
    const N=g.ritmo.map(x=>({...x}));N.splice(i+1,0,{...N[i],b});anda(i+1,1);k=i+1;poe({...g,ritmo:N},`Trecho novo, a partir do compasso ${comp(b)}. Agora escreva o BPM dele ou bata junto.`);$('#bpm')?.focus()};
  const junta=i=>{const g=gradeDe(m),b=g.ritmo[i-1].bpm;m.batidas=g.T;m.um=g.um;m.ritmo=g.ritmo.filter((_,j)=>j!=i);anda(i,-1);k=i-1;acerta({bpm:b},i-1)};
  // ---------- bater junto ----------
  const solta=()=>{clearTimeout(tm);modo=false;toques=[];luz(-1);E.calar(false)};
  const fim=()=>{const t=[...toques];solta();/* apertou o botão, esperou e só depois começou a bater: o primeiro toque não conta */const d=t.slice(2).map((x,i)=>x-t[i+1]).sort((a,b)=>a-b);while(t.length>MIN&&t[1]-t[0]>1.5*d[d.length>>1])t.shift();
    const nao=x=>{erro(x);E.livre?.()};if(t.length<MIN)return nao(t.length?`${t.length>1?`Foram só ${t.length} toques seguidos`:'Foi só um toque'}. Bata pelo menos ${MIN}.`:'Nenhum toque. Bata a cada batida da música.');const v=deToques(t)?.bpm;if(!(v>=30&&v<=300))return nao('Esses toques não formam um BPM entre 30 e 300. Tente de novo.');
    acerta({toques:t},trechoEm(R(),E.batida(t[t.length>>1])))};
  const espera=ms=>{clearTimeout(tm);tm=setTimeout(()=>{if(!morto)fim()},ms)};
  const toque=async ev=>{if(!pad||abrindo)return;if(!E.soando()){/* a música acabou no meio dos toques: os últimos não a fazem recomeçar */if(performance.now()<e.surdo)return;abrindo=true;textoPad();try{await E.tocar();for(let i=0;i<40&&!E.soando();i++)await new Promise(r=>setTimeout(r,50))}finally{abrindo=false}if(morto)return;if(!E.soando()){des();return E.livre?.()}modo=true;toques=[];E.calar(true);espera(12000);return textoPad()}
    if(!modo){modo=true;toques=[];E.calar(true)}const t=E.ouvida(ev),u=toques[toques.length-1];if(t==null)return;if(u!=null&&(t<u-.05||t-u>3.2))toques=[];else if(u!=null&&t-u<.17)return;toques.push(t);luz((toques.length-1)%compEm(medidas(m),E.batida(E.cur())).comp);textoPad();const q=deToques(toques);espera(q?Math.max(1500,Math.min(3000,q.per*2400)):3000)};
  if(pad){pad.addEventListener('pointerdown',ev=>{if(ev.button)return;/* escreveu um número e foi bater: valem os toques */if(digitando){digitando=false;cx.value=limpo()}/* com o dedo e a música parada, pode ser só rolagem da tela: espera o toque se confirmar */if(ev.pointerType!='mouse'&&!modo&&!E.soando()){armado=true;return}ev.preventDefault();pad.focus({preventScroll:true});toque(ev)});
    pad.addEventListener('click',ev=>{if(armado||!ev.detail)toque(ev);armado=false});
    pad.addEventListener('pointercancel',()=>{armado=false;/* era rolagem */if(modo){toques.pop();if(!toques.length){solta();des();E.livre?.()}}});
    pad.addEventListener('keydown',ev=>{if(ev.key=='Enter'){ev.preventDefault();if(!ev.repeat)toque(ev)}})}
  // T bate sempre; o espaço, só no meio dos toques ou com o botão em foco
  app.atalhoBater=(ev,sempre)=>{if(!pad||!sempre&&!modo&&document.activeElement!==pad)return false;if(!ev.repeat)toque(ev);return true};
  // ---------- escrever ----------
  const vale=()=>{digitando=false;const v=lerBpm(cx.value);if(cx.value.trim()==limpo()){des();return E.livre?.()}if(!(v>=30&&v<=300)){erro('Escreva um número entre 30 e 300.');return E.livre?.()}acerta({bpm:v})};
  cx.addEventListener('focus',()=>{digitando=true;cx.select()});cx.addEventListener('keydown',e=>{if(e.key=='Enter'){e.preventDefault();cx.blur()}else if(e.key=='Escape'){cx.value=limpo();cx.blur()}});cx.addEventListener('blur',()=>{if(digitando&&!morto)vale()});
  A.addEventListener('click',e=>{const b=e.target.closest('[data-b]'),t=e.target.closest('[data-t]'),j=e.target.closest('[data-junta]');if(j)return junta(+j.dataset.junta);if(t){const i=+t.dataset.t;E.ir(R()[i].b);fica(i);return des()}if(!b)return;const v=+b.dataset.v||null;
    ({meta:()=>vezes(.5),dob:()=>vezes(2),divide,fixo:()=>acerta({bpm:Math.round(R()[k].bpm),exato:true}),exato:()=>acerta({bpm:v,exato:true}),usa:()=>acerta({bpm:v}),segue:()=>acerta({bpm:R()[k].bpm})})[b.dataset.b]?.()});
  des();let soa=E.soando();
  const eu={m,des,ocupado:()=>modo||abrindo||digitando&&cx.value.trim()!=limpo(),fecha(){morto=true;if(bloco===eu)bloco=null;if(modo)solta();clearTimeout(tm);if(app.atalhoBater)app.atalhoBater=null},
    // o trecho mostrado acompanha o cursor, menos enquanto a pessoa escreve ou bate
    quadro(s){const x=E.soando();if(x!==soa){soa=x;/* a música parou no meio dos toques: valem os que já foram dados */if(!x&&modo){e.surdo=performance.now()+2000;fim()}textoPad()}if(digitando||modo||umSo()||Math.abs(s-e.s)<.06)return;const i=noCursor(s);e.s=s;if(i!=k){if(e.rec.get(k)?.erro)e.rec.delete(k);k=e.k=i;des()}},
    // mostra o andamento da escuta, se houver
    fila(){const u=e.rec.get(k),t=escutando(m);if(u?.ouvindo&&t){const n=`O app está ouvindo as batidas da gravação${t.p>.02?` (${Math.round(t.p*100)}%)`:''} para o click não se afastar dela.`;if(n!=u.ouvindo){u.ouvindo=n;st.textContent=recado()[0]}}},
    get trecho(){return k}};bloco=eu;return eu}
// o tempo 1 passa a ser a batida b (contada do compasso 1), só no trecho em que cai em: o de BPM ou, num medley com mais de um compasso, a música dali
export function moverUm(m,b,k,em=b){const g=gradeDe(m),M=medidas(m),j=trocaEm(M,em),i=k??trechoEm(g.ritmo,em),p=est.get(m)?.pend.get(i);if(j&&M[j].b>g.ritmo[i].b){const C=M[j].comp,f=((b-M[j].b)%C+C)%C,mt=g.mt.map(x=>({...x}));mt[j-1].t=g.T[M[j].b+(f>C/2?f-C:f)+g.um];return porGrade(m,{...g,mt})}porGrade(m,tempoUm(g,i,b));if(p)p.um=true}
// começo do trecho em que o tempo 1 anda junto, na batida b
export const inicioUm=(m,b,k)=>{const Q=ritmos(m);return Math.max(Q[k??trechoEm(Q,b)].b,compEm(medidas(m),b).b)};
// ---------- compasso de cada música ----------
// onde o compasso pode ser outro: cada música do medley; sem medley, cada trecho de BPM; e os lugares que a pessoa marcou. [{b: batida em que começa, comp, terno, nome, mao: só marcado à mão}]
export function partesDeCompasso(m){const M=medidas(m),L=medleyDe(m),R=ritmos(m),o=[{b:0,nome:L?.[0].nome||''}],C=Math.max(...M.map(x=>x.comp)),tem=b=>o.some(x=>Math.abs(x.b-b)<C);
  if(L)for(const x of L.slice(1))o.push({b:Math.max(1,Math.ceil(x.b-.25)),nome:x.nome,mus:1});else for(const x of R.slice(1))o.push({b:x.b});for(const x of M.slice(1)){const p=o.find(q=>q.b&&Math.abs(q.b-x.b)<C);if(p)p.b=x.b;else if(!tem(x.b))o.push({b:x.b,mao:1})}
  o.sort((a,b)=>a.b-b.b);let k=0;return o.map((x,i)=>{const s=compEm(M,x.b);return{...x,comp:s.comp,terno:!!s.terno,medley:!!L,k:L?(x.mao?null:k++):i,ate:o[i+1]?.b??null}})}
// outro compasso só na parte i (de partesDeCompasso). As batidas ficam onde estão: mudam os compassos, e as seções vão para o começo do compasso mais perto. O tempo 1 fica onde a gravação o marca com mais clareza
export async function mudarCompasso(m,nc,terno,i=0,P=partesDeCompasso(m)){const at=m.faixas.length?await batidasDe(m):null,M=medidas(m),x=P[i],de=x.b,ate=x.ate??1e9;let g=gradeDe(m);const R=g.ritmo,u=g.um,tr=[],poe=(b,c)=>{if(b>0&&g.T[b+u]!=null)tr.push({b,comp:c.comp,terno:!!c.terno})};
  for(const y of P)if(y!==x)poe(y.b,y);for(const y of M.slice(1))if((y.b<de||y.b>=ate)&&!tr.some(q=>q.b==y.b))poe(y.b,y);if(i)poe(de,{comp:nc,terno});tr.sort((a,b)=>a.b-b.b);
  const mt=tr.map(y=>{const r=R.findIndex((q,k)=>k&&q.b==y.b);return{...y,t:g.T[y.b+u],...(r>0?{r}:{})}}),comp0=i?m.comp:nc,fim=Math.min(g.T.length,ate+u,...R.filter(q=>q.b>de).map(q=>q.b+u)),f=x.mao?0:melhorUm(at,g.T,de+u,fim,nc),tras=f>0&&comecaAntes(at,g.T,de+u,f,nc),d=f>nc/2||tras?f-nc:f,/* a parte da música que abre este trecho continua abrindo */abre=i?m.secoes.find(s=>s.pos==null&&Math.abs(batidaDaBarra(M,s.compasso)-de)<.01)?.id:null,k0=R.findIndex(q=>q.b==de);
  /* não está no começo de um trecho de BPM: só a troca anda */if(d&&i&&k0<1){const y=mt.find(y=>y.b==de);if(y&&g.T[de+d+u]!=null)y.t=g.T[de+d+u]}
  g={...g,comp:comp0,mt};if(!i&&f)g={...tempoUm(g,0,f),mt};for(let k=1;k<R.length;k++){g={...tempoUm(g,k,g.ritmo[k].b+(k==k0&&i?f:0),k==k0&&tras),mt};const y=mt.find(y=>y.r==k);if(y)y.t=g.T[g.ritmo[k].b+g.um]}if(!i)m.terno=terno;porGrade(m,g);const s=abre&&m.secoes.find(s=>s.id==abre),nb=k0>0&&m.ritmo?.[k0]?m.ritmo[k0].b:s&&umPerto(medidas(m),Math.round(batidaDe(grade(m),(mt.find(y=>y.b==de)?.t??0)*SR)-grade(m).o));if(s&&nb>0){const c=Math.round(barraDe(medidas(m),nb)),L=[...m.secoes].sort((a,b)=>a.compasso-b.compasso),q=L.indexOf(s);if(c!=s.compasso&&c>(L[q-1]?.compasso??-1)&&c<(L[q+1]?.compasso??1e9)){s.compasso=c;delete s.em}}}
export const esqueceRecado=m=>est.get(m)?.rec.clear();
