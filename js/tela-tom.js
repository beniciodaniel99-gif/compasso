// Compasso — janela de tom e BPM, a mesma no Estúdio, no Palco, no Repertório e na Biblioteca.
import{esc,janela,$,$$}from'./ui.js';import{nomeTom,ritmos,comoGravado}from'./musica.js';import{tempoTom}from'./estado.js';import{aquecer}from'./preparo.js';
export const bpmTxt=v=>String(Math.round(v*10)/10).replace('.',',');
// o que a pessoa escreveu: 96, 96,5 ou 96.5
export const lerBpm=t=>{const x=/(\d+(?:[.,]\d+)?)/.exec(String(t));return x?+x[1].replace(',','.'):NaN};
// BPM da música para as listas: num medley, o de cada parte, na ordem. r: velocidade em que toca, em relação à gravação
export const bpmsTxt=(m,r=1)=>{const l=ritmos(m).map(x=>bpmTxt(x.bpm*r)).filter((x,i,a)=>x!=a[i-1]);return l.length<2?bpmTxt(m.bpm*r):l.length>3?l.slice(0,3).join(' → ')+'…':l.join(' → ')};
// um passo no BPM: vai ao próximo número inteiro e para também no BPM exato da gravação (72 → 72,5 → 73); de 70% a 140% dele
export function passoBpm(m,at,d){const o=m.bpm,mn=Math.ceil(o*.7),mx=Math.floor(o*1.4),nele=Math.abs(at-o)<.01;let n=d>0?Math.floor(at+.001)+1:Math.ceil(at-.001)-1;
  if(Math.abs(n-o)<.25)n=nele?n+d:o;else if(!nele&&(n-o)*(at-o)<0)n=o;return n==o?o:Math.max(mn,Math.min(mx,n))}
export const ouNulo=(m,b)=>!b||Math.abs(b-m.bpm)<.01?null:b;
const espera=m=>{const s=tempoTom(m);return`A música já toca no tom novo quase na hora. O resto é preparado enquanto ela toca${s>8?`, em cerca de ${s<50?Math.ceil(s/5)*5+' segundos':s<100?'1 minuto':Math.round(s/60)+' minutos'} neste aparelho`:''}.`};
// ini: {semis,bpm}; usar(semis,bpm ou null) recebe a escolha e pode devolver false para manter a janela aberta
// acertar: abre o lugar em que se corrige o BPM da gravação
export function janelaTom(m,ini,usar,acertar){if(m.faixas.length)aquecer();let s=ini.semis||0,b=ini.bpm||m.bpm;const varios=ritmos(m).length>1;const ordem=Array.from({length:12},(_,i)=>i-5),sinal=k=>k?(k>0?'+':'−')+Math.abs(k):'0';
  const j=janela('Tom e BPM',`<p class="nota">${esc(m.titulo)}${m.tom&&m.sobe?`. Na cifra: ${nomeTom(m.tom)}. A gravação soa em ${nomeTom(m.tom,-m.sobe)}, a ${bpmsTxt(m)} bpm`:m.tom?`. Na gravação: ${nomeTom(m.tom)}, ${bpmsTxt(m)} bpm`:`. Na gravação: ${bpmsTxt(m)} bpm`}. ${m.faixas.length?espera(m):''}</p>
    <div class="campo"><span>Tocar no tom de</span><div class="tons" role="radiogroup" aria-label="Tom">${ordem.map(k=>`<button role="radio" data-s="${k}"><b>${m.tom?nomeTom(m.tom,k):sinal(k)}</b><small>${!k?m.sobe?'da cifra':'original':m.sobe&&k==comoGravado(m).semis?'gravação':m.tom?sinal(k):Math.abs(k)>1?'semitons':'semitom'}</small></button>`).join('')}</div></div>
    <div class="campo"><span>Tocar a</span><div class="linha"><span class="passo gr"><button data-b="-1" aria-label="Mais lento">−</button><label class="vbl"><input id="vb" type="text" inputmode="decimal" autocomplete="off" enterkeyhint="done" aria-label="BPM em que a música vai tocar"><small>bpm</small></label><button data-b="1" aria-label="Mais rápido">+</button></span><span class="dica" id="vd" aria-live="polite"></span></div></div>${acertar&&m.faixas.length?`<div class="errado"><span>O click não bate com a gravação?</span><button class="bt" data-e>Acertar o BPM da gravação</button></div>`:''}`,`<button class="bt nu" data-o>Voltar ao original</button><button class="bt pri" data-ok>Usar</button>`,{larga:560});
  const p=()=>{$$('[data-s]',j.d).forEach(x=>{const v=+x.dataset.s==s;x.setAttribute('aria-checked',v);x.tabIndex=v?0:-1});if(document.activeElement!==vb)vb.value=bpmTxt(b);const q=Math.round((b/m.bpm-1)*100);$('#vd',j.d).textContent=(q?`${Math.abs(q)}% mais ${q>0?'rápido':'lento'} que a gravação`:'igual à gravação')+(varios?`: ${bpmsTxt(m,b/m.bpm)}`:'')},vb=$('#vb',j.d);p();
  // escrever o BPM: vale de 70% a 140% do da gravação, que é até onde o som aguenta
  vb.onfocus=()=>vb.select();vb.oninput=()=>{const v=lerBpm(vb.value),mn=m.bpm*.7,mx=m.bpm*1.4;if(v>=mn&&v<=mx){b=Math.abs(v-m.bpm)<.05?m.bpm:v;p()}else $('#vd',j.d).textContent=`de ${Math.ceil(mn)} a ${Math.floor(mx)}`};vb.onblur=p;vb.onkeydown=e=>{if(e.key=='Enter'){e.preventDefault();vb.blur()}else if(e.key=='ArrowUp'||e.key=='ArrowDown'){e.preventDefault();b=passoBpm(m,b,e.key=='ArrowUp'?1:-1);p();vb.value=bpmTxt(b)}};
  j.d.querySelector('[data-e]')?.addEventListener('click',()=>{j.fecha();acertar()});
  // setas andam meio tom por vez, como em toda lista de escolha única
  j.d.addEventListener('keydown',e=>{const q={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[e.key];if(!q||!e.target.closest('.tons'))return;e.preventDefault();s=(s+q+17)%12-5;p();$(`[data-s="${s}"]`,j.d).focus()});
  j.d.addEventListener('click',e=>{const a=e.target.closest('[data-s]'),c=e.target.closest('[data-b]');if(a)s=+a.dataset.s;if(c)b=passoBpm(m,b,+c.dataset.b);if(e.target.closest('[data-o]')){s=0;b=m.bpm}p()});
  $('[data-ok]',j.d).onclick=()=>{if(usar(s,ouNulo(m,b))!==false)j.fecha()}}
