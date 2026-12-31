// Compasso — segurar um botão do Palco e apertar o pedal, a tecla ou o botão MIDI que vai fazer o mesmo que ele.
import{app,salvarCfg}from'./estado.js';import{ic,esc,janela,avisar,$}from'./ui.js';import{ACOES,teclaDe,nomeTecla,aprender,vincular,ligarMidi,midiAberto}from'./controle.js';
let aberta=null;
export function vincularBotao(a){if(aberta)return;let larga=null,erro='',vivo=true,feito='';
  const j=aberta=janela(ACOES[a][0],'<div class="vinc"></div>','<button class="bt pri" data-fecha>Pronto</button>',{aoFechar:()=>{vivo=false;aberta=null;larga?.();mid?.removeEventListener?.('statechange',des)}}),V=$('.vinc',j.d);let mid=null;
  const ouve=()=>{larga?.();larga=aprender(v=>{larga=null;if(!vivo)return;if(!v)return j.fecha();const era=vincular(a,v);feito=v.midi?'midi':'tecla';if(era)avisar(`“${era}” usava o mesmo e ficou sem.`);des();ouve()})};
  const des=()=>{if(!vivo)return;const c=app.cfg,m=c.midi[a],k=teclaDe(a),n=mid?.inputs.size??0,nomes=mid?[...mid.inputs.values()].map(i=>i.name).filter(Boolean):[];
    V.innerHTML=`<p class="espera" role="status">${feito?`${ic('ok',20)}Vinculado. Para trocar, aperte outro.`:'Aperte agora o pedal, o botão MIDI ou a tecla.'}</p>
      <dl><div><dt>MIDI</dt><dd>${m?esc(m.replace(' · ',', ')):'Nenhum'}</dd>${m?'<button class="bt nu" data-tira="midi">Tirar</button>':''}</div><div><dt>Tecla ou pedal</dt><dd>${k?esc(nomeTecla(k)):'Nenhuma'}</dd>${k?'<button class="bt nu" data-tira="teclas">Tirar</button>':''}</div></dl>
      <p class="nota">${erro?`${esc(erro)}${/iPhone|iPad/.test(navigator.userAgent)||navigator.platform=='MacIntel'&&navigator.maxTouchPoints>1?' No iPhone e no iPad o navegador não recebe MIDI: use um pedal Bluetooth no modo teclado.':''}`:!mid?'Ligando o MIDI. Se o navegador perguntar, permita.':n?`MIDI ligado: ${esc(nomes.join(', ')||n+' entrada'+(n>1?'s':''))}.`:'MIDI ligado, mas nenhum aparelho apareceu. Conecte o cabo USB ou o Bluetooth e ele aparece aqui.'}</p>`};
  V.addEventListener('click',e=>{const q=e.target.closest('[data-tira]')?.dataset.tira;if(!q)return;if(q=='midi')delete app.cfg.midi[a];else app.cfg.teclas[a]='';salvarCfg();feito='';des()});
  des();ouve();(midiAberto()?Promise.resolve(midiAberto()):ligarMidi()).then(m=>{if(!vivo)return;mid=m;m.addEventListener?.('statechange',des);des()}).catch(x=>{erro=x.message;des()})}
