// Compasso — teclado, pedal de virar página e controladores MIDI comandando o Palco.
import{app,salvarCfg}from'./estado.js';import{palco}from'./tela-palco.js';import{avisar}from'./ui.js';
export const ACOES={tocar:['Tocar ou pausar',' '],inicio:['Voltar ao início','Home'],proxSec:['Próxima seção','PageDown'],antSec:['Seção anterior','PageUp'],proxMus:['Próxima música','n'],antMus:['Música anterior','b'],loop1:['Repetir a seção uma vez','l'],loop2:['Repetir a seção sempre','i'],fade:['Fade da banda','f'],pad:['Ligar ou desligar o pad','p'],guia:['Ligar ou desligar a guia','g'],click:['Ligar ou desligar o click','c'],cifra:['Mostrar a cifra ou a mesa','v'],cruzar:['Cruzar para a próxima música','x']};
for(let i=1;i<=9;i++)ACOES['sec'+i]=['Ir para a seção '+i,String(i)];
const EXTRA={ArrowRight:'proxSec',ArrowLeft:'antSec',Enter:null};
export const teclaDe=a=>app.cfg.teclas[a]??ACOES[a][1];
export const nomeTecla=k=>({' ':'Espaço',ArrowRight:'→',ArrowLeft:'←',ArrowUp:'↑',ArrowDown:'↓',PageDown:'Page Down',PageUp:'Page Up',Home:'Home',Enter:'Enter','':'—'}[k]??(k.length==1?k.toUpperCase():k));
export function fazer(a){const mo=app.motor;if(!palco.itens.length)return;if(/^sec\d/.test(a))return palco.secao(+a.slice(3)-1);const liga=c=>{mo.canal(c,{mudo:!app.cfg.mudos[c]});salvarCfg();const x=document.querySelector(`.fx[data-fx=${c}]`);if(x){x.classList.toggle('mud',app.cfg.mudos[c]);x.querySelector('.m').setAttribute('aria-pressed',app.cfg.mudos[c])}palco.avisa()};
  return({tocar:()=>palco.tocar(),inicio:()=>palco.inicio(),proxSec:()=>palco.vizinha(1),antSec:()=>palco.vizinha(-1),proxMus:()=>palco.irMusica(palco.i+1),antMus:()=>palco.irMusica(palco.i-1),loop1:()=>palco.loop(1),loop2:()=>palco.loop(2),fade:()=>palco.fade(),pad:()=>palco.pad(),guia:()=>liga('guia'),click:()=>liga('click'),cifra:()=>palco.trocaVista(),cruzar:()=>palco.irMusica(palco.i+1)})[a]?.()}
let aprende=null;export function aprender(f){aprende=f;return()=>{if(aprende===f)aprende=null}}
export function ligarControles(){addEventListener('keydown',e=>{if(aprende){if(e.key=='Shift'||e.key=='Control'||e.key=='Alt'||e.key=='Meta')return;e.preventDefault();e.stopPropagation();const f=aprende;aprende=null;f(e.key=='Escape'?null:{tecla:e.key});return}
    if(e.ctrlKey||e.metaKey||e.altKey||/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)&&e.target.type!='range'&&e.target.type!='checkbox'||document.querySelector('dialog[open]'))return;
    if(app.tela=='estudio'){if(e.key==' '&&!e.target.closest?.('.menu')){e.preventDefault();if(e.repeat)return;if(e.target.tagName=='BUTTON')e.target.blur();/* marcando as linhas da cifra: o espaço marca */if(!app.atalhoMarcar?.())app.atalhoTocar?.()}return}if(app.tela!='palco')return;if(e.key==' '&&e.target.tagName=='BUTTON')e.target.blur();
    const k=e.key.length==1?e.key.toLowerCase():e.key;let a=Object.keys(ACOES).find(x=>teclaDe(x)==k)||EXTRA[k];if(!a)return;e.preventDefault();/* tecla ou pedal preso não dispara de novo */if(!e.repeat)fazer(a)},true);
  if(app.cfg.midiLigado)ligarMidi().catch(()=>{})}
// ---------- MIDI ----------
let mid=null;export const midiAberto=()=>mid;
export async function ligarMidi(){if(!navigator.requestMIDIAccess)throw new Error('Este navegador não tem MIDI. Use o Chrome ou o Edge.');try{mid=await navigator.requestMIDIAccess()}catch{throw new Error(app.naPagina?'Esta página não tem acesso ao MIDI. Use a versão instalada.':'O acesso ao MIDI foi negado.')}
  const ouve=()=>{for(const i of mid.inputs.values())i.onmidimessage=recebe};ouve();mid.onstatechange=ouve;app.cfg.midiLigado=true;salvarCfg();return mid}
const chave=d=>{const t=d[0]&0xf0,c=(d[0]&15)+1;if(t==0x90&&d[2]>0)return`nota ${d[1]} · canal ${c}`;if(t==0xb0&&d[2]>=64)return`CC ${d[1]} · canal ${c}`;if(t==0xc0)return`PC ${d[1]} · canal ${c}`;return null};
function recebe(e){const k=chave(e.data);if(!k)return;if(aprende){const f=aprende;aprende=null;f({midi:k});return}const a=Object.keys(app.cfg.midi).find(x=>app.cfg.midi[x]==k);if(a)fazer(a)}
export function midiSecao(s){if(!mid||!s||!s.midi)return;const q=s.midi,c=q.canal-1;const m=q.tipo=='pc'?[[0xc0|c,q.num]]:q.tipo=='cc'?[[0xb0|c,q.num,q.val]]:[[0x90|c,q.num,q.val],[0x80|c,q.num,0]];for(const o of mid.outputs.values())m.forEach((x,i)=>{try{o.send(x,performance.now()+i*120)}catch{}})}
