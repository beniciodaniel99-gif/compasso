// Compasso — acertos que o app faz sozinho em músicas de uma versão anterior: o tom escrito na cifra, e os acordes de gravações fora da afinação.
import{app,tarefas,salvarMusica,enfileirar,musica}from'./estado.js';import{Trab}from'./motor.js';import{palco}from'./tela-palco.js';import{avisar}from'./ui.js';import{nomeTom}from'./musica.js';import{acertaTom,ligarCifra,ligando,reler}from'./tela-cifra.js';import{ouvirAcordes}from'./refazer.js';import{arrumar}from'./nomes.js';
const RITMO=/^(bateria|percussao|loop|click|guia)/,espera=ms=>new Promise(r=>setTimeout(r,ms));
const daqui=m=>!m.nv?.eq&&!m.demo&&!m.soClick&&m.faixas.length&&!m.nv?.falta&&!m.nv?.le,livre=()=>!palco.algumToca()&&!tarefas().length;
// até a versão anterior, uma gravação 20 a 45 centésimos de semitom abaixo do lá 440 era ouvida um semitom abaixo. Mede uma vez cada música que já estava aqui
const FORA=15,semMedida=m=>daqui(m)&&m.an>1&&m.afin==null;
async function medir(m){const w=new Trab('./trabalho-cifra.js');try{const f=m.faixas.map(f=>f.id),h=f.filter(k=>!RITMO.test(k)&&!/^(voz|coro)/.test(k)),r=await w.pede({t:'afinar',chave:m.id,n:m.n,faixas:h.length?h:f.filter(k=>!/^(click|guia)/.test(k))});m.afin=r.afin;if(Math.abs(r.afin)>FORA)m.reouve=1}finally{w.mata()}}
// a música tem cifra ligada, e o tom dela ainda não foi levado em conta
const semTom=m=>daqui(m)&&m.cifra?.vez?.length&&m.cifra.s!='X'&&!m.tomDe;
// músicas que entraram com sobras do nome do arquivo: ficam só com o nome e o artista. O nome que a pessoa escreveu não muda
export async function acertarNomes(){const L=app.musicas.filter(m=>!m.nv?.le&&!m.nv?.eq),q=L.map(m=>m.artista),mud=[];for(const m of L){const r=arrumar(m,q);if(!r)continue;Object.assign(m,r);await salvarMusica(m,true);mud.push(m)}if(!mud.length)return;app.aoAcertar?.();for(const m of mud)app.aoMudar?.(m,1);avisar(mud.length>1?`O nome de ${mud.length} músicas ficou só com o título e o artista.`:`O nome de “${mud[0].titulo}” ficou só com o título e o artista.`)}
// lida antes de o app cuidar dos trechos sem bateria e das repetições escritas só com a letra
const velha=m=>daqui(m)&&m.an===3&&(m.lv||0)<2&&(!!m.batidas||!!m.cifra?.vez?.length);
export async function acertarMusicas(){let relidas=0;for(const m of app.musicas.filter(m=>semMedida(m)||semTom(m)||velha(m)||m.reouve&&m.cifra?.vez?.length)){while(!livre())await espera(2000);if(app.outraAba||!app.musicas.includes(m)||!daqui(m)||ligando(m))continue;
    try{if(semMedida(m)){await medir(m);await salvarMusica(m,true)}
      if(semTom(m)){const era=nomeTom(m.tom),q=acertaTom(m,{incerto:m.reouve});if(q){palco.mudouMusica(m);await salvarMusica(m,true);app.aoMudar?.(m);palco.avisa();app.aoAcertar?.();if(q.mudou)avisar(`O tom de “${m.titulo}” passou de ${era} para ${nomeTom(m.tom)}, como está na cifra.${q.sobe?' '+q.sobe:''}`)}}
      /* os acordes ouvidos estavam errados: escuta de novo e liga a cifra outra vez, com as marcas feitas à mão */if(m.reouve&&m.cifra?.vez?.length){await ouvirAcordes(m).fim;if(musica(m.id)===m)await ligarCifra(m,0,1)?.fim}
      if(velha(m)&&musica(m.id)===m&&await reler(m)){relidas++;app.aoMudar?.(m)}}catch(e){if(e.message!='cancelado')console.warn('acerto:',m.titulo,e.message)}}
  if(relidas)avisar(relidas>1?`A cifra e o compasso de ${relidas} músicas foram acertados pela leitura nova.`:'A cifra e o compasso de uma música foram acertados pela leitura nova.')}
