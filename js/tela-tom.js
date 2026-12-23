// Compasso — janela de tom e BPM, a mesma no Estúdio, no Palco, no Repertório e na Biblioteca.
import{esc,janela,$,$$}from'./ui.js';import{nomeTom}from'./musica.js';import{tempoTom}from'./estado.js';
export const bpmTxt=v=>String(Math.round(v*10)/10).replace('.',',');
// um passo no BPM: vai ao próximo número inteiro e para também no BPM exato da gravação (72 → 72,5 → 73); de 70% a 140% dele
export function passoBpm(m,at,d){const o=m.bpm,mn=Math.ceil(o*.7),mx=Math.floor(o*1.4),nele=Math.abs(at-o)<.01;let n=d>0?Math.floor(at+.001)+1:Math.ceil(at-.001)-1;
  if(Math.abs(n-o)<.25)n=nele?n+d:o;else if(!nele&&(n-o)*(at-o)<0)n=o;return n==o?o:Math.max(mn,Math.min(mx,n))}
export const ouNulo=(m,b)=>!b||Math.abs(b-m.bpm)<.01?null:b;
const espera=m=>{const s=tempoTom(m);return s?`A nova versão leva cerca de ${s<50?Math.max(5,Math.ceil(s/5)*5)+' segundos':s<100?'1 minuto':Math.round(s/60)+' minutos'} para ficar pronta neste aparelho.`:'A nova versão pode levar até 1 minuto para ficar pronta.'};
// ini: {semis,bpm}; usar(semis,bpm ou null) recebe a escolha e pode devolver false para manter a janela aberta
export function janelaTom(m,ini,usar){let s=ini.semis||0,b=ini.bpm||m.bpm;const ordem=Array.from({length:12},(_,i)=>i-5),sinal=k=>k?(k>0?'+':'−')+Math.abs(k):'0';
  const j=janela('Tom e BPM',`<p class="nota">${esc(m.titulo)}${m.tom?`. Na gravação: ${nomeTom(m.tom)}, ${bpmTxt(m.bpm)} bpm`:`. Na gravação: ${bpmTxt(m.bpm)} bpm`}. ${m.faixas.length?espera(m):''}</p>
    <div class="campo"><span>Tocar no tom de</span><div class="tons" role="radiogroup" aria-label="Tom">${ordem.map(k=>`<button role="radio" data-s="${k}"><b>${m.tom?nomeTom(m.tom,k):sinal(k)}</b><small>${!k?'original':m.tom?sinal(k):Math.abs(k)>1?'semitons':'semitom'}</small></button>`).join('')}</div></div>
    <div class="campo"><span>Tocar a</span><div class="linha"><span class="passo gr"><button data-b="-1" aria-label="Mais lento">−</button><b id="vb"></b><button data-b="1" aria-label="Mais rápido">+</button></span><span class="dica" id="vd" aria-live="polite"></span></div></div>`,`<button class="bt nu" data-o>Voltar ao original</button><button class="bt pri" data-ok>Usar</button>`,{larga:560});
  const p=()=>{$$('[data-s]',j.d).forEach(x=>{const v=+x.dataset.s==s;x.setAttribute('aria-checked',v);x.tabIndex=v?0:-1});$('#vb',j.d).innerHTML=`${bpmTxt(b)}<small>bpm</small>`;const q=Math.round((b/m.bpm-1)*100);$('#vd',j.d).textContent=q?`${Math.abs(q)}% mais ${q>0?'rápido':'lento'} que a gravação`:'igual à gravação'};p();
  // setas andam meio tom por vez, como em toda lista de escolha única
  j.d.addEventListener('keydown',e=>{const q={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[e.key];if(!q||!e.target.closest('.tons'))return;e.preventDefault();s=(s+q+17)%12-5;p();$(`[data-s="${s}"]`,j.d).focus()});
  j.d.addEventListener('click',e=>{const a=e.target.closest('[data-s]'),c=e.target.closest('[data-b]');if(a)s=+a.dataset.s;if(c)b=passoBpm(m,b,+c.dataset.b);if(e.target.closest('[data-o]')){s=0;b=m.bpm}p()});
  $('[data-ok]',j.d).onclick=()=>{if(usar(s,ouNulo(m,b))!==false)j.fecha()}}
