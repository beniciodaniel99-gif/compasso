// Compasso — prepara outro tom ou andamento em vários processadores ao mesmo tempo, começando pelo ponto em que a música vai tocar.
// Uma versão pela metade já toca: partes[chave] diz que blocos estão prontos, e o motor e o Palco seguem por ali.
import{Trab}from'./motor.js';import{BL,primeiro,temBloco}from'./preparo-util.js';
const SR=44100;export const partes=new Map();
// ---------- trabalhadores: ficam prontos para o próximo pedido, porque abrir um leva mais que fazer o primeiro trecho ----------
const banco=[];let limpa=null;const novo=()=>new Trab('./trabalho-tom.js');
export const quantos=()=>{const c=navigator.hardwareConcurrency||2,m=navigator.deviceMemory||4;return Math.max(1,Math.min(c<3?c:c-1,m<=2?2:m<=4?3:6))};
export function aquecer(q=quantos()){while(banco.length<q){const w=novo();banco.push(w);w.pede({t:'oi',q:2}).catch(()=>{const i=banco.indexOf(w);if(i>=0)banco.splice(i,1)})}clearTimeout(limpa);limpa=setTimeout(()=>{banco.splice(0).forEach(w=>w.mata())},12e4)}
const pega=q=>{clearTimeout(limpa);const l=banco.splice(0,q);while(l.length<q)l.push(novo());return l},devolve=l=>{for(const w of l)if(!w.morto&&banco.length<quantos())banco.push(w);else w.mata();aquecer(0)};
// ---------- quem trabalha quando ----------
// com a música tocando, cada trabalhador descansa entre um bloco e outro: no Palco, tanto quanto trabalhou; no Estúdio, menos. Um pedido da pessoa para os que são só adiantamento
const ativos=new Set();let toca=0,serie=0;const ritmo=()=>{const u=[...ativos].some(a=>a.urgente);for(const a of ativos){const v=u&&!a.urgente?-1:toca&&!a.urgente?1:/* a pessoa espera este com a música tocando: quase sem descanso */a.viva?Math.min(toca,.15):toca;if(a.folga!==v){a.folga=v;for(const w of a.W)w.w.postMessage({t:'folga',v})}}};
export const tocando=v=>{if(v!=toca){toca=v;ritmo()}};
// N: amostras da versão nova; som: [[amostra da gravação em que começa, semitons], ...], um para cada trecho em outro tom; de: de onde ela vai tocar; barras: amostras em que há um tempo 1, para as emendas; faixas: [{id, chave}]
export async function fazerVersao({n,razao,som,chave,faixas,de=0,barras=[],urgente,viva,prog=()=>{},aoAndar=()=>{},sinal={}}){const j=++serie,N=Math.round(n/razao),nb=Math.ceil(N/BL),W0=quantos(),
  // medley: onde o tom muda, na versão nova. Nenhum trecho passa de um tom para outro, e as outras emendas ficam longe dali
  F=som.slice(1).map(([a])=>Math.round(a/razao)),semisEm=p=>{let k=0;while(k<F.length&&F[k]<=p)k++;return som[k][1]},cabe=x=>x>12*BL&&x<N-12*BL&&F.every(f=>Math.abs(f-x)>8*BL),perto=p=>{let b=null;for(const x of barras)if(cabe(x)&&(b==null||Math.abs(x-p)<Math.abs(b-p)))b=x;return b};
  // trechos na ordem em que interessam: do ponto pedido ao fim, e depois o começo. Com processador sobrando, o mais comprido é feito em dois
  let a=0;if(de>14*BL){for(const x of barras)if(x<=de+64&&cabe(x))a=x}for(const f of F)if(f<=de+64&&f>a)a=f;const S=[...new Set([0,a,...F])].sort((x,y)=>x-y).map((p,i,l)=>[p,l[i+1]??N]);S.push(...S.splice(0,S.findIndex(s=>s[0]==a)));
  while(S.length*faixas.length<W0&&S.length<5){let k=0;S.forEach((s,i)=>{if(s[1]-s[0]>S[k][1]-S[k][0])k=i});const[p,q]=S[k],c=q-p>48*BL?perto((p+q)/2):null;if(c==null||c-p<16*BL||q-c<16*BL)break;S.splice(k,1,[p,c],[c,q])}
  const linhas=S.flatMap(([p,z],seg)=>faixas.map(f=>({faixa:f.id,chave:f.chave,a:p,z,seg,semis:semisEm(p)}))).map((x,l)=>({...x,l,ini:primeiro(x.a),ate:primeiro(x.a),fim:false})),q=Math.min(W0,linhas.length),W=pega(q),carga=W.map(()=>[]),peso=W.map(()=>0);
  for(const x of linhas){let k=0;peso.forEach((p,i)=>{if(p<peso[k])k=i});carga[k].push(x);x.w=k;peso[k]+=x.z-x.a}
  const t0=performance.now(),eu={urgente:!!urgente,viva,W,folga:0},avisadas=new Set();ativos.add(eu);sinal.urgir=v=>{eu.urgente=v;ritmo()};
  // o que está pronto em todas as faixas: em cada faixa, do começo de cada linha até onde ela chegou
  let R=[];const conta=()=>{let L=[[0,nb]];for(const f of faixas){const r=linhas.filter(x=>x.faixa==f.id&&x.ate>x.ini);L=L.flatMap(p=>r.map(x=>[Math.max(p[0],x.ini),Math.min(p[1],x.ate)])).filter(p=>p[1]>p[0])}R=[];for(const p of L.sort((x,y)=>x[0]-y[0])){const u=R[R.length-1];if(u&&p[0]<=u[1])u[1]=Math.max(u[1],p[1]);else R.push(p)}};
  const anda=m=>{const x=linhas[m.l];if(m.t=='cortou'){linhas[m.novo]={...x,l:m.novo,a:m.a,ini:primeiro(m.a),ate:primeiro(m.a),fim:false};x.z=m.a;return}
    x.ate=m.ate;x.fim=m.fim;/* quem se emenda nesta linha já pode ler o começo dela */const k=j+'|'+x.faixa+'|'+x.a;if(x.a&&!avisadas.has(k)&&(x.fim||x.ate-x.ini>=2)){avisadas.add(k);for(const w of W)w.w.postMessage({t:'pronta',k})}
    // fim de uma linha que se emenda na seguinte: os blocos da emenda foram refeitos
    const refez=[];if(m.fim&&x.z<N)for(let b=primeiro(x.z);b<x.ate;b++)refez.push(b);conta();let feitos=0,tot=0;for(const y of linhas)if(y){feitos+=y.ate-y.ini;tot+=Math.max(y.ate,Math.ceil(y.z/BL))-y.ini}
    const s=(performance.now()-t0)/1e3,p=Math.min(1,feitos/tot);prog(p,p>.08?s/p*(1-p):null);aoAndar({N,nb,R:R.map(r=>[r[0],r[1]]),vel:feitos/faixas.length/Math.max(.05,s),refez})};
  // a pessoa foi a outro ponto, que ainda falta: em cada faixa, a linha que já está perto dele passa na frente das outras; longe, começa ali uma linha nova, e a que vinha de trás vai até ela
  let cortes=0,vezes=0,prox=linhas.length;sinal.vai=pos=>{const b=Math.floor(pos/BL),p={nb,R};if(temBloco(p,b)&&temBloco(p,b+1)&&temBloco(p,b+2))return;let c=null;for(const x of barras)if(x<=pos+64)c=x;let nova=0;vezes++;
    for(const x of linhas.filter(x=>x&&!x.fim&&x.a<=pos&&pos<x.z&&x.ate<=b+2)){const longe=cortes<9&&c!=null&&x.a<c&&x.ate+3<primeiro(c)&&(x.z<N?x.z-c>3*BL:N-c>SR/4);W[x.w].w.postMessage({t:'corta',j,l:x.l,seg:-vezes,...(longe?{a:c,novo:prox++}:{})});if(longe)nova=1}cortes+=nova};
  let foi=false;try{ritmo();await new Promise((s,e)=>{sinal.aoCancelar=()=>e(new Error('cancelado'));for(const w of W)w.aoAndar=anda;Promise.all(W.map((w,k)=>w.pede({t:'fazer',j,linhas:carga[k],n,N,razao,chaveNova:chave}))).then(s,e)});foi=true}
  finally{ativos.delete(eu);sinal.aoCancelar=sinal.vai=null;for(const w of W){w.aoAndar=null;if(foi)w.w.postMessage({t:'folga',v:0})}/* cancelado ou com erro: quem está no meio do trabalho não serve mais */if(foi)devolve(W);else{W.forEach(w=>w.mata());aquecer(Math.min(2,quantos()))}ritmo()}}
// dá para começar em 'de' e tocar a música inteira sem alcançar o que ainda não foi feito? caminho: [[ini, fim], ...] na ordem em que vai tocar
export function daParaTocar(p,caminho,folga=1){let t=0,falta=0;for(const[a,z]of caminho)for(let b=Math.floor(a/BL);b<=Math.floor((z-1)/BL);b++)if(!temBloco(p,b))falta=1;if(!falta)return true;if(!p.vel)return false;/* quanto do caminho tem de estar pronto de saída */let jan=(caminho.jan||2)*SR;for(const[a,z]of caminho){if(jan<=0)break;const f=Math.min(z,a+jan);for(let b=Math.floor(a/BL);b<=Math.floor((f-1)/BL);b++)if(!temBloco(p,b))return false;jan-=f-a}
  const v=p.vel/folga,resto=p.nb-p.R.reduce((s,r)=>s+r[1]-r[0],0);for(const[a,z]of caminho){for(let b=Math.floor(a/BL);b<=Math.floor((z-1)/BL);b++){if(temBloco(p,b))continue;/* quando este bloco fica pronto: no trecho dele, na ordem; na dúvida, quando tudo acabar */const r=p.R.filter(r=>r[1]>r[0]&&b>=r[1]).sort((x,y)=>y[1]-x[1])[0],q=Math.min(resto,r?(b-r[1]+1)*p.R.length:resto)/v,soa=t+Math.max(0,b*BL-a)/SR;if(q*1.3+1>soa)return false}t+=(z-a)/SR}return true}
