// Compasso — comanda o motor de palco: liga o áudio, carrega os dois lados e manda os comandos.
import{montar,contagem,compassoEm,SR}from'./musica.js';import{gerarClick,PAD_BASE,PAD_NOTAS}from'./sons.js';import{temBloco}from'./preparo-util.js';
export const PADRAO={modo:'estereo',trocaLados:false,contagem:1,contagemMeio:1,clickSom:'madeira',niveis:{ac:1,n:.75,c:0,s:0,mult:1},canais:{click:.8,guia:.85,pad:.55,master:1},mudos:{click:false,guia:false,pad:false,master:false},guia:{liga:true,antes:2,nome:true,conta:true},vozGuia:'masculina',padTipo:'quente',padFade:3,padNotas:[1,1,1],padEspera:4,fade:4,salto:'mesmo',salto2:1,laco:'parte',aparencia:'escura',visual:2,palcoEscuro:true,fadeFica:[],fadePad:true,latencia:'balanced',multi:{},trab:0,manterTela:true,teclas:{},midi:{},estudio:{click:false,guia:false}};
// onde bate a sílaba forte: quando a parte grave da voz (a vogal) chega à metade da força. O “s” de “seis” vem antes disso
export function silaba(x){const a=1-Math.exp(-2*Math.PI*900/SR),n=Math.min(x.length,SR*.5|0),H=220,e=[];let u=0,v=0,s=0;for(let i=0;i<n;i++){u+=a*(x[i]-u);v+=a*(u-v);s+=v*v;if(i%H==H-1){e.push(Math.sqrt(s/H));s=0}}const m=Math.max(...e.slice(0,44)),k=e.findIndex(q=>q>=m*.5);return Math.max(0,Math.min(SR*.2|0,k*H))}
// a que velocidade cada laço toca para sair na altura pedida. A primeira fica entre o Fá de baixo (F2) e o Mi de cima (E3)
export const alturasPad=({r,m,alt=[0,0,0]})=>PAD_NOTAS.map((n,k)=>Math.pow(2,((r+7)%12-(PAD_BASE+7)%12+(k==1&&m?-1:0)+(alt[k]||0))/12));
// o que o leitor de áudio precisa saber de cada trecho. ate: num salto, um trecho cortado à mão pode soar um pouco além do fim, até o compasso fechar
const lida=R=>R.map(s=>({ini:s.ini,fim:s.fim,ate:s.ate||s.fim}));
export class Motor{
  constructor(cfg){this.cfg=cfg;this.ctx=null;this.st=null;this.mt=[null,null];this.ver=[0,0];this.at=0;this.ouv=new Set();this.pronto=[false,false];this.esp=[[],[]];this.vz={};this.padSom=null;this.padAtual=null;this.dono='palco'}
  on(f){this.ouv.add(f);return()=>this.ouv.delete(f)}
  emite(e){for(const f of this.ouv)try{f(e)}catch(x){console.error(x)}}
  get ligado(){return!!this.no}
  // liga uma vez só; se uma parte não carregar (sem internet na página), desfaz tudo para a próxima tentativa funcionar
  async ligar(quieto){if(this.no){if(this.ctx.state!='running')this.ctx.resume().catch(()=>{});if(this.semVoz)this.carregarVoz(this.cfg.vozGuia).then(()=>{this.semVoz=false}).catch(()=>{});return}if(this.ligando)return this.ligando;return this.ligando=(async()=>{
    try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch{} // iPhone: toca mesmo com a chave no silencioso
    const c=this.ctx=new AudioContext({sampleRate:SR,latencyHint:this.cfg.latencia});c.resume();let al;
    try{await c.audioWorklet.addModule(new URL('./motor-worklet.js',import.meta.url));al=new Worker(new URL('./alimentador.js',import.meta.url),{type:'module'});await new Promise((s,n)=>{al.onmessage=({data:m})=>m.t=='oi'?s():n(new Error(m.erro));al.onerror=()=>n(new Error('leitor'));al.postMessage({t:'oi'})})}
    catch(e){al?.terminate();c.close().catch(()=>{});this.ctx=null;const x=new Error('O motor de áudio não carregou. Verifique a internet e toque em play de novo.');x.avisado=true;if(!quieto)this.emite({t:'erro',erro:x.message});throw x}
    const mx=Math.min(16,c.destination.maxChannelCount||2);this.nch=mx;if(mx>2){try{c.destination.channelCount=mx;c.destination.channelInterpretation='discrete'}catch{this.nch=2}}
    const no=new AudioWorkletNode(c,'compasso-motor',{numberOfInputs:0,numberOfOutputs:1,outputChannelCount:[this.nch],channelInterpretation:this.nch>2?'discrete':'speakers'});no.connect(c.destination);c.onstatechange=()=>{if(c.state!='running'&&c.state!='closed'&&this.st?.d.some(x=>x.toca))this.emite({t:'aviso',txt:'O sistema interrompeu o áudio. Toque em play para continuar de onde parou.'})};no.onprocessorerror=()=>this.emite({t:'erro',erro:'O motor de áudio parou. Recarregue a página.'});
    this.no=no;this.padSom=null;no.port.onmessage=({data:m})=>{if(m.t=='st'){this.st=m;this.at=m.at;this.quando=performance.now()}else if(m.t=='trocou'||m.t=='virou'){this.at=m.at;if(m.t=='virou'){this.al?.postMessage({t:'at',d:m.at});/* o lado novo já está tocando: a próxima notícia do motor só chega depois */if(this.st?.d[m.at])this.st.d[m.at].toca=true}}else if(m.t=='tropeco'){(this.registro??=[]).push({quando:Date.now(),motivo:m.erro});console.error('motor:',m.erro)}this.emite(m)};
    this.al=al;this.al.onmessage=({data:m})=>{if(m.t=='pronta'&&m.ver==this.ver[m.d]){this.pronto[m.d]=true;this.esp[m.d].splice(0).forEach(f=>f());this.emite({t:'pronta',d:m.d})}else if(m.t=='falta'){(this.registro??=[]).push({quando:Date.now(),...m});if(this.registro.length>40)this.registro.shift()}else if(m.t=='medidas')this.aoMedir?.(m);else if(m.t=='erro')this.emite({t:'erro',erro:m.erro})};this.al.onerror=e=>this.emite({t:'erro',erro:e.message});
    const ch=new MessageChannel();no.port.postMessage({t:'porta',p:ch.port1},[ch.port1]);this.al.postMessage({t:'porta',p:ch.port2},[ch.port2]);
    this.aplicar();await this.carregarVoz(this.cfg.vozGuia).catch(()=>{this.semVoz=true;this.emite({t:'aviso',erro:1,txt:'A voz da guia não carregou. O app tenta de novo no próximo play.'})});this.emite({t:'ligou'});this.avisaSaida()})().finally(()=>this.ligando=null)}
  manda(m,tr){this.no&&this.no.port.postMessage(m,tr||[]);if(m.t=='ativo'||m.t=='tocar')this.al?.postMessage({t:'at',d:m.d})}
  // quanto o aparelho demora para ler o áudio e quantas vezes atrasou
  medidas(){return this.al?new Promise(r=>{this.aoMedir=r;this.al.postMessage({t:'medidas'})}):Promise.resolve(null)}
  // envia todos os ajustes gerais
  aplicar(){const c=this.cfg;this.manda({t:'click',v:gerarClick(c.clickSom)});this.manda({t:'niveis',v:c.niveis});this.manda({t:'guia',v:c.guia});for(const k of['click','guia','pad','master'])this.manda({t:'canal',c:k,g:c.canais[k],mudo:!!c.mudos[k]});this.manda({t:'padNotas',v:c.padNotas});this.saida()}
  saida(){this.saidasFora=0;const c=this.cfg,n=this.nch||2,L=c.trocaLados?1:0,R=1-L;let v;
    this.semInterface=c.modo=='multi'&&n<=2;if(c.modo=='lr'||this.semInterface)v={nch:n,band:[R,R,1],click:[L,L,1],guia:[L,L,1],pad:[R,R,1],fx:{click:[L,L,1],guia:[L,L,1]}};
    else if(c.modo=='multi'&&n>2){const q=c.multi,fora=[],p=(k,d)=>{let x=q[k]??d;if(x.some(c=>c>=n)){fora.push(k);x=d.every(c=>c<n)?d:[0,1]}return x.length==1?[x[0],x[0],1]:[x[0],x[1],0]};v={nch:n,band:p('banda',[0,1]),click:p('click',[2]),guia:p('guia',[n>3?3:2]),pad:p('pad',[0,1]),padSep:!!q.pad,fx:{click:p('click',[2]),guia:p('guia',[n>3?3:2])}};for(const k in q)if(!/^(banda|click|guia|pad)$/.test(k))v.fx[k]=p(k,[0,1]);this.saidasFora=fora.length?n:0}
    else v={nch:n,band:[0,1,0],click:[0,1,0],guia:[0,1,0],pad:[0,1,0],fx:{}};this.manda({t:'saida',v})}
  avisaSaida(){if(this.saidasFora)this.emite({t:'aviso',erro:1,txt:`A interface ligada tem só ${this.saidasFora} saídas. O que estava nas outras foi para as primeiras: confira em Ajustes, Saída de áudio.`});if(this.semInterface)this.emite({t:'aviso',erro:1,txt:'A interface de áudio não apareceu. Por segurança, click e guia estão só na esquerda e a banda só na direita.'})}
  async carregarVoz(q){if(!this.vz[q]){const j=await(await fetch(new URL(`../dados/voz-${q}.json`,import.meta.url))).json(),o={},pc={};await Promise.all(Object.entries(j).map(async([k,b])=>{const s=atob(b),a=new Uint8Array(s.length);for(let i=0;i<s.length;i++)a[i]=s.charCodeAt(i);const x=(await this.ctx.decodeAudioData(a.buffer)).getChannelData(0);
      let m=0;for(const v of x)m=Math.max(m,Math.abs(v));let p=0,z=x.length;while(p<x.length&&Math.abs(x[p])<m*.03)p++;while(z>p&&Math.abs(x[z-1])<m*.008)z--;o[k]=x.slice(Math.max(0,p-220),z);/* fim macio, sem corte seco */const L=o[k].length,q=Math.min(L,SR*.04|0);for(let i=0;i<q;i++)o[k][L-1-i]*=Math.sin(i/q*Math.PI/2);pc[k]=silaba(o[k])}));this.vz[q]=o;this.vz[q+'|pc']=pc}this.manda({t:'voz',v:this.vz[q],pc:this.vz[q+'|pc']})}
  // carrega uma música em um dos lados (0 ou 1)
  // no: amostra exata em que a música estava parada; sem contagem
  carregar(d,m,it,i=0,no=null){const mt=montar(m,it,this.cfg);if(!mt.rota[i])i=0;mt.musica=m;mt.item=it;mt.parc=this.partes?.get(mt.chave)||null;this.mt[d]=mt;const ver=this.ver[d]=(this.ver[d]+1)%1e6+d*1e6+1;this.pronto[d]=false;const ct=no!=null?null:contagem(mt,i,mt.comp,this.cfg[i?'contagemMeio':'contagem']),pos=no!=null?Math.round(no):ct?ct.ini:mt.rota[i]?mt.rota[i].ini:0;mt.i0=i;mt.pos0=pos;mt.cont0=!!ct;mt.ct=ct;mt.em0=null;
    this.manda({t:'carregar',d,ver,fx:mt.fx,n:mt.n,gr:mt.gr,rota:mt.rota,pos,i,cont:ct});this.al.postMessage({t:'deck',d,v:{ver,n:mt.n,fx:mt.fx.map(f=>({id:f.id,chave:f.chave})),rota:lida(mt.rota),pos,i,cont:ct?ct.fim:null,parc:mt.parc&&{R:mt.parc.R,nb:mt.parc.nb}}});if(mt.parc)this.passaNaFrente(d,ct&&i?ct.fim:pos);return mt}
  // andou o preparo da versão que este lado toca. null: ficou inteira
  parcial(chave,p){this.mt.forEach((t,d)=>{if(t?.chave!=chave||!t.parc&&!p)return;t.parc=p;t.morta=false;this.al?.postMessage({t:'parc',d,ver:this.ver[d],p:p&&{R:p.R,nb:p.nb},refez:p?.refez||[]})})}
  // o preparo parou no meio: o que está carregado não vai até o fim
  parou(chave){this.mt.forEach((t,d)=>{if(t?.chave==chave&&t.parc){t.morta=true;this.emite({t:'parou',d})}})}
  // o ponto pos (amostra da versão) já está pronto, com dois segundos pela frente?
  pode(d,pos){const t=this.mt[d];if(!t?.parc)return true;const a=Math.max(0,Math.floor(pos/65536)),z=Math.min(t.parc.nb-1,Math.floor((pos+88200)/65536));for(let b=a;b<=z;b++)if(!temBloco(t.parc,b))return false;return true}
  naoPode(d,pos){this.aoFaltar?.(this.mt[d].chave,pos);this.emite({t:'aviso',txt:'Este trecho está sendo preparado no tom novo. Toque de novo em um instante.'});return false}
  // versão pela metade: depois de mudar de lugar parado, só está pronta quando o leitor disser de novo
  reconfere(d,pos,i,cont){const t=this.mt[d];if(!t?.parc)return;this.pronto[d]=false;this.al.postMessage({t:'confere',d,ver:this.ver[d],pos,i,cont});this.passaNaFrente(d,cont!=null&&i?cont:pos)}
  // o preparo passa a fazer primeiro o ponto que a pessoa quer agora
  passaNaFrente(d,pos){if(!this.pode(d,pos))this.aoFaltar?.(this.mt[d].chave,pos)}
  // mudou o BPM, o tempo 1 ou as seções, e o áudio é o mesmo: a grade nova entra sem parar de tocar. false: é preciso carregar de novo
  trocarGrade(d,m,it){const a=this.mt[d];if(!a||a.musica!==m||!this.pronto[d]||this.st?.d[d]?.ver!=this.ver[d])return false;const t=montar(m,it,this.cfg);if(!t.rota.length||t.chave!=a.chave||t.n!=a.n||t.fx.length!=a.fx.length||t.fx.some((f,i)=>f.id!=a.fx[i].id))return false;
    for(const k of['gr','rota','ritmo','bpm','comp','acordes','gk','r'])a[k]=t[k];a.item=it;this.manda({t:'grade',d,gr:t.gr,rota:t.rota});this.al.postMessage({t:'rota',d,rota:lida(t.rota)});return true}
  espera(d){return this.pronto[d]?Promise.resolve():new Promise(r=>this.esp[d].push(r))}
  limpar(d){this.mt[d]=null;this.ver[d]++;this.manda({t:'limpar',d});this.al&&this.al.postMessage({t:'deck',d,v:null})}
  // em: batida de entrada, quando a pessoa escolheu um compasso no meio da seção
  // min: compassos de contagem que não podem faltar, mesmo com a contagem desligada em Ajustes
  posicionar(d,i,semContagem,em=null,min=0){const mt=this.mt[d];if(!mt||!mt.rota[i])return;const alvo=em!=null?Math.floor(mt.gr.b[em]):mt.rota[i].ini,ct=semContagem?null:contagem(mt,i,mt.comp,Math.max(min,+this.cfg[i||em!=null&&em>mt.rota[i].bi?'contagemMeio':'contagem']||0),em);mt.i0=i;mt.pos0=ct?ct.ini:alvo;mt.cont0=!!ct;mt.ct=ct;mt.em0=em;this.manda({t:'posicao',d,i,pos:mt.pos0,cont:ct,entra:ct&&em!=null?alvo:null});this.reconfere(d,mt.pos0,i,ct?ct.fim:null)}
  // vai a um ponto exato da onda (sem contagem)
  buscar(d,i,pos){this.manda({t:'posicao',d,i,pos:Math.round(pos),cont:null});this.reconfere(d,Math.round(pos),i,null)}
  async tocar(d=this.at,fade0){await this.ligar();if(this.ctx.state!='running')await this.ctx.resume();this.manda({t:'tocar',d,fade0})}
  pausar(){this.manda({t:'pausar'})}
  // volta: a banda estava no Fade, e volta inteira no instante do salto
  salto(d,i,quando,bi=null,volta=false){const mt=this.mt[d];const p=i==null?0:bi!=null?mt?.gr.b[bi]:mt?.rota[i]?.ini||0;if(i!=null&&mt?.parc&&!this.pode(d,p))return this.naoPode(d,p);this.manda({t:'salto',d,v:i==null?null:{i,quando,bi,volta}})}
  // anda q compassos no tempo da música, a partir da batida em que o pulo cai; pedidos seguidos se somam
  andar(d,q){const mt=this.mt[d],s=mt?.parc&&this.agora(d),p=s?Math.max(0,s.pos+q*mt.comp*60/mt.bpm*SR):0;if(s&&!this.pode(d,p))return this.naoPode(d,p);this.manda({t:'salto',d,v:{i:0,quando:'mesmo',bi:null,rel:q}})}
  // toca noutro ponto sem perder o tempo: acha o compasso que contém pos e salta para ele
  saltoPara(d,pos,quando='mesmo',i=-1){const mt=this.mt[d];if(!mt)return;const R=mt.rota,g=mt.gr,at=this.agora(d);if(i<0)R.forEach((r,k)=>{if(pos>=r.ini-1&&pos<r.fim&&(i<0||at&&Math.abs(k-at.i)<Math.abs(i-at.i)))i=k});if(i<0)i=pos<R[0].ini?0:R.length-1;/* cortado no meio do compasso: antes do primeiro tempo 1 dele, vale o começo dele */this.salto(d,i,quando,compassoEm(g,R[i],pos))}
  loop(d,v,a,z){this.manda({t:'loop',d,v,a,z})}
  segurar(d,v){this.manda({t:'segura',d,v})}
  fade(d,v,s=this.cfg.fade){this.manda({t:'fade',d,v,s})}
  passagem(d,tipo,s){this.manda({t:'trans',d,v:{tipo,s}})}
  cruzar(s){this.manda({t:'cruzar',s})}
  encerrar(d,s){this.manda({t:'encerrar',d,s})}
  faixa(d,id,v){const mt=this.mt[d];if(!mt)return;const k=mt.fx.findIndex(f=>f.id==id);if(k<0)return;Object.assign(mt.fx[k],v);this.manda({t:'fx',d,k,v})}
  canal(c,v){if('g'in v)this.cfg.canais[c]=v.g;if('mudo'in v)this.cfg.mudos[c]=v.mudo;this.manda({t:'canal',c,...v})}
  // o Estúdio tem o próprio liga e desliga de click e guia, para não mexer no que está valendo no Palco
  mudosDe(v){for(const c of['click','guia'])this.manda({t:'canal',c,mudo:!!v[c]})}
  niveis(v){Object.assign(this.cfg.niveis,v);this.manda({t:'niveis',v})}
  novaRota(d,rota,i){const mt=this.mt[d];mt.rota=rota;this.manda({t:'rota',d,rota,i});this.al.postMessage({t:'rota',d,rota:lida(rota)})}
  // pad: o acorde do tom. ac: {r: tom, de 0 a 11; m: menor; alt: semitons a mais ou a menos na primeira, na terça e na quinta}, ou null para calar; s: segundos da troca.
  // Os laços do timbre são gerados uma vez só, no trabalhador; a altura de cada nota é acertada no motor
  async pad(ac,s=this.cfg.padFade){this.padAtual=ac;if(!ac)return this.manda({t:'pad',v:null,s});await this.timbrePad();if(this.padAtual===ac)this.manda({t:'pad',v:alturasPad(ac),s})}
  async timbrePad(){const tp=this.cfg.padTipo;if(this.padSom==tp)return;const v=this.padVem?.tp==tp?this.padVem:this.padVem={tp,p:this.trabPad.pede({t:'pad',tipo:tp})};try{const b=await v.p;if(this.padSom!=tp&&this.cfg.padTipo==tp&&this.no){this.padSom=tp;this.manda({t:'padSom',v:b},b.flatMap(x=>[x.E.buffer,x.D.buffer]))}}finally{if(this.padVem===v)this.padVem=null}}
  // volume de cada nota do pad
  notaPad(n,g){this.cfg.padNotas[n]=g;this.manda({t:'padNotas',v:this.cfg.padNotas})}
  // posição atual estimada, em amostras, para desenhar sem tranco
  agora(d=this.at){const s=this.st,x=s&&s.d[d];
    // o motor ainda não respondeu (áudio à espera do primeiro toque): mostra o ponto de partida
    if(!x||x.ver!=this.ver[d]){const t=this.mt[d];return t?{toca:false,pos:t.pos0||0,i:t.i0||0,cont:t.cont0,loop:0,salto:null,fade:1,fadeAlvo:1,faltas:0,m:t.fx.map(()=>0)}:null}const p=x.toca?x.pos+Math.min(.25,(performance.now()-this.quando)/1e3)*SR:x.pos;return{...x,pos:p}}
}
// conversa por promessas com um trabalhador
export class Trab{constructor(arq,prog){this.arq=arq;this.p={};this.k=0;this.prog=prog;this.abre()}
  abre(){this.caiu=false;const w=this.w=new Worker(new URL(this.arq,import.meta.url),{type:'module'});w.onmessage=({data:m})=>{if(m.t=='progresso'){this.prog&&this.prog(m.p,m.id);return}if(m.t=='andou'||m.t=='cortou'){this.aoAndar?.(m);return}const f=this.p[m.id];if(!f)return;delete this.p[m.id];m.t=='erro'?f[1](new Error(m.erro)):f[0](m.r!==undefined?m.r:m)};w.onerror=e=>{if(this.w!==w)return;/* não carregou, ou parou: no próximo pedido, abre outro */this.caiu=true;w.terminate();const er=new Error(e.message||'Uma parte do app não carregou. Verifique a internet e tente de novo. A versão instalada funciona sem internet.');for(const k in this.p)this.p[k][1](er);this.p={}}}
  pede(m,tr){if(this.caiu&&!this.morto)this.abre();const id=++this.k;return new Promise((s,n)=>{this.p[id]=[s,n];this.w.postMessage({...m,id},tr||[])})}
  mata(){this.morto=true;this.w.terminate();for(const k in this.p)this.p[k][1](new Error('cancelado'));this.p={}}}
