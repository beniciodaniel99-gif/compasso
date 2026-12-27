// Compasso — ponto de partida: abre os dados, monta o menu e troca de tela.
import{app,carregarTudo,tarefas,aoMudarFila,cancelar,soando,limpeza,gravarPendentes,musica}from'./estado.js';import{$,ic,marca,icone,esc,avisar}from'./ui.js';import{soMemoria}from'./dados.js';import{tema}from'./tema.js';import{tempo}from'./musica.js';
import{telaBiblioteca}from'./tela-biblioteca.js';import{telaRepertorios}from'./tela-repertorio.js';import{telaEstudio}from'./tela-estudio.js';import{telaPalco,palco}from'./tela-palco.js';import{telaAjustes}from'./tela-ajustes.js';import{ligarControles}from'./controle.js';import{oferecerTodos}from'./exportar.js';import{receberArquivos}from'./importar.js';import{adiantar,comPena}from'./motores.js';import{vigiar}from'./troca.js';import{acertarMusicas,acertarNomes}from'./acertos.js';import{tocando}from'./preparo.js';import{N,ligarNuvem,entrarEquipe,aoMudarNuvem,comAudio}from'./nuvem.js';import{chaveDe}from'./equipe.js';import{chegouNova,pintaNova}from'./versao.js';
// ---------- link da equipe ----------
// No iPhone, o app posto na Tela de Início não enxerga o que foi guardado no Safari: ele abre pelo endereço que estava na tela. Por isso a chave fica no endereço, e o manifesto, que traria outro, sai
const ios=/iPhone|iPad/i.test(navigator.userAgent)||navigator.platform=='MacIntel'&&navigator.maxTouchPoints>1,fixar=()=>{if(!ios||!N.cfg?.k||N.cfg.tk||navigator.standalone)return;app.fixa=true;document.querySelector('link[rel=manifest]')?.remove();try{history.replaceState(null,'','#equipe='+N.cfg.k)}catch{}};
async function peloLink(k){try{const novo=await entrarEquipe(k);fixar();if(novo&&app.tela!='palco')ir('biblioteca')}catch(e){avisar(e.message,1)}}
const doHash=()=>app.naPagina?'':/^#equipe=/.test(location.hash)?chaveDe(location.hash.slice(1)):'';
addEventListener('hashchange',()=>{const k=doHash();if(k&&!app.fixa)peloLink(k)});
const TELAS={biblioteca:['Biblioteca','bib',telaBiblioteca],repertorios:['Repertórios','rep',telaRepertorios],estudio:['Estúdio','est',telaEstudio],palco:['Palco','palco',telaPalco],ajustes:['Ajustes','aj',telaAjustes]};
let sair=null;
// Estúdio: música compartilhada por outra pessoa aqui só se toca, e vai para o Palco; a que ainda não está neste aparelho é baixada antes
const desvia=par=>{const m=musica(par.id||app.ultEst)||app.musicas[0];if(m?.nv?.le){if(par.id){palco.avulsa(m);return true}const p=app.musicas.find(x=>!x.nv?.le);if(!p){ir('biblioteca');return true}par.id=p.id;return desvia(par)}if(m?.nv?.falta){const de=app.tela;avisar(`Baixando “${m.titulo}”. Ela abre assim que terminar.`);comAudio(m).then(foi=>{if(foi&&app.tela==de&&!document.querySelector('dialog'))ir('estudio',{...par,id:m.id})});return true}};
export function ir(tela,par={}){if(tela=='estudio'&&desvia(par={...par}))return;if(sair){try{sair()}catch(e){console.error(e)}}sair=null;app.tela=tela;app.par=par;document.body.dataset.tela=tela;papel();tema(app.cfg);const t=$('#tela');document.body.append($('#fila'));t.scrollTop=0;t.innerHTML='';for(const b of document.querySelectorAll('nav.lado button'))b.toggleAttribute('aria-current',0),b.dataset.ir==tela?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current');sair=TELAS[tela][2](t,par)||null;pintaFila();if(!app.naPagina&&'serviceWorker'in navigator)pintaNova();if(tela!='palco'&&app.prontos.length)setTimeout(()=>{if(app.tela!='palco'&&!document.querySelector('dialog'))oferecerTodos(app.prontos.splice(0))},150);try{if(!app.fixa&&location.hash.slice(1)!=tela)history.replaceState(null,'','#'+tela)}catch{}}
app.ir=ir;
$('nav.lado').innerHTML=`<div class="marca">${marca(34)}</div>`+Object.entries(TELAS).map(([k,[n,i]])=>`<button data-ir="${k}" class="${k=='ajustes'?'fim':''}">${ic(i,22)}<span>${n}</span></button>`).join('');
$('nav.lado').onclick=e=>{const b=e.target.closest('[data-ir]');if(b)ir(b.dataset.ir)};
// cartão de tarefas em andamento
let fAt=null;
const emPe=matchMedia('(max-width:899px) and (orientation:portrait)');
const pintaFila=()=>{const l=tarefas(),f=$('#fila');
  // no Estúdio do celular em pé, o cartão entra embaixo do cabeçalho: flutuando, ele cobria o botão de tocar
  const lar=document.body.dataset.tela=='estudio'&&emPe.matches&&$('.eh')||document.body;if(f.parentNode!=lar)lar.append(f);f.hidden=!l.length||document.body.dataset.tela=='palco';if(!l.length){fAt=null;return}const t=l[0];
  // o cartão só é montado uma vez por tarefa: refeito a cada passo, ele engolia o toque no X
  if(fAt!==t){fAt=t;f.innerHTML=`<div class="l1"><b></b><button class="bt nu so" aria-label="Cancelar">${ic('x',17)}</button></div><div class="barra"><i></i></div><div class="sua" style="font-size:14.5px"></div>`;$('b',f).textContent=t.nome;$('button',f).onclick=()=>soando(t)?avisar(`“${t.nome}” está tocando nesta versão. O preparo termina em alguns segundos.`):cancelar(t)}
  $('.barra i',f).style.width=(t.p*100).toFixed(1)+'%';$('.sua',f).textContent=t.txt+(t.p&&!t.sinal.fim?', '+Math.round(t.p*100)+'%':'')+(t.resta?'. Faltam uns '+(t.resta<90?Math.max(5,Math.round(t.resta/5)*5)+' s':Math.round(t.resta/60)+' min'):'')+(l.length>1?`. ${l.length-1} na fila`:'')};aoMudarFila(pintaFila);
// quem recebeu uma biblioteca compartilhada e não tem música própria não vê o Estúdio, que é para editar
const papel=()=>{document.body.dataset.papel=N.estado;document.body.toggleAttribute('data-minhas',app.musicas.some(m=>!m.nv?.le))};aoMudarNuvem(papel);
// fora do Palco, uma barra mostra o que continua soando e deixa pausar
let tAt='';const pintaToca=()=>{tocando(!app.motor?.st?.d.some(x=>x.toca)?0:app.motor.dono=='estudio'?.3:1);const x=$('#tocando'),tc=palco.tocando,pd=palco.padOn,fora=app.tela!='palco'&&(tc||pd),k=[fora,tc,pd,palco.mus?.titulo].join('|');if(k==tAt)return;tAt=k;x.hidden=!fora;if(!fora)return;x.innerHTML=`<span class="q"><b></b><span class="sua">${tc?'tocando no Palco':'pad soando'}</span></span>${tc?`<button class="bt so" data-t="pausa" aria-label="Pausar">${ic('pausa')}</button>`:''}${pd?`<button class="bt" data-t="pad">Desligar pad</button>`:''}<button class="bt" data-t="ir">Palco</button>`;$('b',x).textContent=palco.mus?.titulo||'Pad'};
$('#tocando').onclick=e=>{const b=e.target.closest('[data-t]')?.dataset.t;if(b=='pausa')palco.tocar();if(b=='pad')palco.pad(false);if(b=='ir')ir('palco')};
// arquivo solto em qualquer ponto da janela: importa, em vez de o navegador sair do app para abri-lo
const temArq=e=>[...(e.dataTransfer?.types||[])].includes('Files');addEventListener('dragover',e=>{if(temArq(e))e.preventDefault()});addEventListener('drop',e=>{if(e.defaultPrevented||!temArq(e))return;e.preventDefault();receberArquivos([...e.dataTransfer.files])});
addEventListener('unhandledrejection',e=>{if(e.reason?.avisado)e.preventDefault()});addEventListener('error',e=>console.error('erro',e.message));addEventListener('beforeinstallprompt',e=>{e.preventDefault();app.convite=e;app.aoInstalar?.()});addEventListener('appinstalled',()=>{app.convite=null;app.aoInstalar?.()});
(async()=>{try{await carregarTudo()}catch(e){console.error(e);$('#tela').innerHTML=`<div class="pag"><h1>Não consegui abrir seus dados</h1><p class="sua">${esc(e.message)}. Recarregue a página.</p></div>`;return}
  if(app.naPagina&&self.claude?.use){claude.use('downloads').then(d=>app.baixar=d).catch(()=>{});claude.use('desktop').then(d=>{app.desk=d;d?.app?.dock?.setIcon(icone(256).toDataURL('image/png')).catch(()=>{});if(app.tela=='ajustes')app.aoInstalar?.()}).catch(()=>{})}
  // versão instalável: guarda o app inteiro para abrir sem internet
  if(!app.naPagina&&'serviceWorker'in navigator&&document.querySelector('link[rel=manifest]')){navigator.serviceWorker.addEventListener('message',e=>{if(e.data?.t=='guardando'){app.guardando=e.data.p;app.aoInstalar?.()}});navigator.serviceWorker.register('sw.js').then(r=>{const f=()=>app.aoInstalar?.();(r.installing||r.waiting||r.active)?.addEventListener('statechange',f);navigator.serviceWorker.ready.then(f);
    // versão nova já guardada: entra sozinha se o app acabou de abrir; senão, avisa, e a pessoa escolhe a hora
    const nova=()=>{if(!r.waiting||!r.active)return;f();chegouNova()};nova();r.addEventListener('updatefound',()=>{const w=r.installing;w?.addEventListener('statechange',()=>{if(w.state=='installed')nova()})})}).catch(e=>{app.semGuardar=e.message;console.warn('sem modo offline:',e.message)});app.adiantar=()=>adiantar(()=>palco.tocando||tarefas().some(t=>!t.copia));if(!comPena())setTimeout(app.adiantar,6000)}
  palco.iniciar();await palco.restaurar();ligarControles();setInterval(pintaToca,300);
  // deixa o motor de áudio carregado desde já: se a internet cair antes do primeiro play, o Palco toca assim mesmo
  setTimeout(()=>{app.motor.ligar(true).catch(()=>{});app.pads.pede({t:'oi'}).catch(()=>{})},1200);
  // sair logo depois de editar não perde a edição
  addEventListener('pagehide',gravarPendentes);document.addEventListener('visibilitychange',()=>{if(document.visibilityState=='hidden')gravarPendentes()});
  // pede confirmação antes de fechar com música tocando ou separação em andamento
  addEventListener('beforeunload',e=>{if(palco.tocando||tarefas().length){e.preventDefault();e.returnValue=''}});setTimeout(()=>limpeza().catch(()=>{}),4000);
  // divisão que ficou pronta e esperava a música parar quando a página foi fechada
  vigiar();setTimeout(()=>acertarNomes().then(acertarMusicas).catch(e=>console.error(e)),5000);
  // duas abas gravariam uma por cima da outra
  navigator.locks?.request('compasso-aba',{ifAvailable:true},l=>{if(l)return new Promise(()=>{});app.outraAba=true;avisar('O Compasso já está aberto em outra janela. Use uma só, para não perder mudanças.',1)}).catch(()=>{});const h=location.hash.slice(1),kq=doHash();ir(TELAS[h]&&h!='estudio'?h:'biblioteca');if(soMemoria)avisar('Este navegador não deixou guardar dados: o que você importar some ao fechar.',1);papel();(kq?peloLink(kq):ligarNuvem().then(fixar)).catch(e=>console.error(e));window.compasso=app;document.body.dataset.pronto=1})();
