// Compasso — acertos que o app faz sozinho em músicas de uma versão anterior: o tom escrito na cifra, e os acordes de gravações fora da afinação.
import{app,tarefas,salvarMusica,enfileirar,musica}from'./estado.js';import{Trab}from'./motor.js';import{palco}from'./tela-palco.js';import{avisar}from'./ui.js';import{nomeTom}from'./musica.js';import{acertaTom,ligarCifra,ligando}from'./tela-cifra.js';import{ouvirAcordes}from'./refazer.js';
const RITMO=/^(bateria|percussao|loop|click|guia)/,espera=ms=>new Promise(r=>setTimeout(r,ms));
const daqui=m=>!m.demo&&!m.soClick&&m.faixas.length&&!m.nv?.falta&&!m.nv?.le,livre=()=>!palco.algumToca()&&!tarefas().length;
// até a versão anterior, uma gravação 20 a 45 centésimos de semitom abaixo do lá 440 era ouvida um semitom abaixo. Mede uma vez cada música que já estava aqui
const FORA=15,semMedida=m=>daqui(m)&&m.an>1&&m.afin==null;
async function medir(m){const w=new Trab('./trabalho-cifra.js');try{const f=m.faixas.map(f=>f.id),h=f.filter(k=>!RITMO.test(k)&&!/^(voz|coro)/.test(k)),r=await w.pede({t:'afinar',chave:m.id,n:m.n,faixas:h.length?h:f.filter(k=>!/^(click|guia)/.test(k))});m.afin=r.afin;if(Math.abs(r.afin)>FORA)m.reouve=1}finally{w.mata()}}
// a música tem cifra ligada, e o tom dela ainda não foi levado em conta
const semTom=m=>daqui(m)&&m.cifra?.vez?.length&&m.cifra.s!='X'&&!m.tomDe;
export async function acertarMusicas(){for(const m of app.musicas.filter(m=>semMedida(m)||semTom(m)||m.reouve&&m.cifra?.vez?.length)){while(!livre())await espera(2000);if(app.outraAba||!app.musicas.includes(m)||!daqui(m)||ligando(m))continue;
    try{if(semMedida(m)){await medir(m);await salvarMusica(m,true)}
      if(semTom(m)){const era=nomeTom(m.tom),q=acertaTom(m,{incerto:m.reouve});if(q){palco.mudouMusica(m);await salvarMusica(m,true);app.aoMudar?.(m);palco.avisa();app.aoAcertar?.();if(q.mudou)avisar(`O tom de “${m.titulo}” passou de ${era} para ${nomeTom(m.tom)}, como está na cifra.${q.sobe?' '+q.sobe:''}`)}}
      /* os acordes ouvidos estavam errados: escuta de novo e liga a cifra outra vez, com as marcas feitas à mão */if(m.reouve&&m.cifra?.vez?.length){await ouvirAcordes(m).fim;if(musica(m.id)===m)await ligarCifra(m,0,1)?.fim}}catch(e){if(e.message!='cancelado')console.warn('acerto:',m.titulo,e.message)}}}
