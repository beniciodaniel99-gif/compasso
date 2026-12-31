// Compasso — motor de palco. Roda na linha de áudio do navegador: mistura as faixas, dispara click e guia,
// faz loops, saltos e passagens entre músicas com precisão de amostra.
const BL=65536,XF=882,CALA=350; // bloco de áudio; emenda de 20 ms nos saltos; 8 ms para calar um pedaço
// vi e vf: onde o trecho começa e acaba, em batidas, com a parte quebrada quando a divisa não caiu numa batida; bg e bgf: o tempo 1 mais perto, por onde a guia conta
const comAltura=R=>{for(const s of R){s.vi??=s.bi;s.vf??=s.bf;s.bg??=s.bi;s.bgf??=s.bfC??s.bf}return R},comFim=c=>{if(c){c.vf??=c.bf;c.bg??=c.bf}return c||null};
// compasso da batida v (contada do começo da grade): num medley, cada música pode ter o dela. b: batida em que ele começa a valer; z: onde outro o substitui
const med=(g,v)=>{const M=g.mc;if(!M)return g.M1??={b:g.o,comp:g.comp,terno:g.terno,z:1/0};const L=g.ML??=M.map((x,k)=>({b:g.o+x.b,comp:x.comp,terno:x.terno,z:M[k+1]?g.o+M[k+1].b:1/0}));let k=0;while(L[k+1]&&L[k+1].b<=v+1e-6)k++;return L[k]};
// q tempos 1 para a frente (ou para trás) a partir do tempo 1 b
const tempos1=(g,b,q)=>{while(q>0){const s=med(g,b);b=Math.min(b+s.comp,s.z);q--}while(q<0){const s=med(g,b-1);b=s.b+Math.floor((b-1-s.b)/s.comp)*s.comp;q++}return b};
class Deck{constructor(){this.zera()}
  zera(){this.segura=0;this.fx=[];this.n=0;this.gr=null;this.rota=[];this.i=0;this.pos=0;this.toca=false;this.loop=0;this.la=0;this.lz=0;this.salto=null;this.entraEm=null;this.xf=null;this.entra=XF;this.porta=0;this.portaAlvo=0;this.bi=0;this.fade=1;this.fadeAlvo=1;this.fadePasso=0;this.semClick=false;this.trans=null;this.encerra=false;this.disparou=false;this.faltas=0;this.falt=[];this.ver=0;this.cont=null;this.sobra=null;this.morre=false;this.acabou=false;this.ag=null;this.vir=null;this.viva=false}
  get seg(){return this.cont||this.rota[this.i]}
  // próxima batida em ou depois de p
  // posição da batida k; na contagem, a dela, que pode ter outro andamento
  // sobra: a contagem acabou, mas o trecho começa um pouco antes do tempo 1, ainda no andamento de antes: as últimas batidas dela continuam até ele
  bt(k){const c=this.cont||this.sobra;return c&&c.bs&&k>=c.bi&&k-c.bi<c.bs.length?c.bs[k-c.bi]:this.gr.b[k]}
  // amostra em que cai uma altura medida em batidas: 12.5 é o meio da batida 12
  em(v){const k=Math.floor(v+1e-9),b=this.bt(k),q=v-k;return q<1e-9?Math.floor(b):Math.round(b+q*((this.bt(k+1)??2*b-this.bt(k-1))-b))}
  // amostra em que se sai daqui, na altura x, para entrar no trecho q. Se ele começa no meio de uma batida, a primeira batida dele cai onde cairia a próxima daqui: num medley, o pedaço antes dela pode ter outro andamento
  sai(x,q){const k=Math.ceil(x-1e-6),f=this.gr.b[q.bi]-q.ini,b=this.bt(k);return k-x>1e-6&&f>0&&f<b-this.bt(k-1)?Math.round(b-f):this.em(x)}
  achaBatida(p){this.sobra=null;const b=this.gr.b,c=this.cont;p-=.5;if(c&&c.bs&&p<c.fim){let k=c.bi;while(k<c.bf&&this.bt(k)<p)k++;this.bi=k;return}let a=0,z=b.length;while(a<z){const m=(a+z)>>1;if(b[m]<p)a=m+1;else z=m}this.bi=a}
}
class Motor extends AudioWorkletProcessor{
  constructor(){super();this.d=[new Deck(),new Deck()];this.at=0;this.vozes=[];this.click={};this.voz={};this.pc={};this.guia={liga:true,antes:2,nome:true,conta:true};
    this.niv={ac:1,n:.75,c:0,s:0,mult:1};this.can={click:{g:.8,a:.8},guia:{g:.8,a:.8},pad:{g:.6,a:.6},master:{g:1,a:1}};this.mudo={click:false,guia:false,pad:false};
    this.pads=[];this.padSom=null;this.pn=[1,1,1].map(g=>({g,a:g}));this.sai={nch:2,band:[0,1,0],click:[0,1,0],guia:[0,1,0],pad:[0,1,0],fx:{}};this.lim=1;this.cont=0;this.md={click:0,guia:0,pad:0,master:0};this.bus=[new Float32Array(128),new Float32Array(128)];
    this.cedo=new Map();this.port.onmessage=e=>this.msg(e.data)}
  msg(m){const D=m.d!=null?this.d[m.d]:null;switch(m.t){
    case'porta':this.pa=m.p;m.p.onmessage=e=>this.msg(e.data);break;
    case'carregar':{this.calar(D);D.zera();D.fx=m.fx.map(f=>({...f,l:0,r:0,b:[],pk:0}));D.n=m.n;D.gr=m.gr;D.rota=comAltura(m.rota);D.i=m.i||0;D.ent=D.i;D.cont=comFim(m.cont);D.pos=m.pos;D.ver=m.ver;D.achaBatida(D.pos);
      // o abastecedor usa outro canal: um bloco pode ter chegado antes deste aviso
      const g=this.cedo.get(m.ver);if(g)for(const q of g)if(D.fx[q.k])D.fx[q.k].b[q.i]=q.a||0;for(const v of[...this.cedo.keys()])if(Math.floor(v/1e6)==Math.floor(m.ver/1e6))this.cedo.delete(v);break}
    case'limpar':this.calar(D);D.zera();break;
    case'bloco':if(D.ver==m.ver){if(D.fx[m.k])D.fx[m.k].b[m.i]=m.a||0}else if(m.ver>D.ver){const l=this.cedo.get(m.ver)||[];if(l.length<400)l.push(m);this.cedo.set(m.ver,l)}break;
    case'soltar':if(D.ver==m.ver)for(const i of m.l)for(const f of D.fx)delete f.b[i];break;
    case'fx':{const f=D.fx[m.k];if(!f)break;const a='sil'in m.v&&D.toca?this.vale(f.sil,D.pos,D.n):0;Object.assign(f,m.v);if('sil'in m.v&&D.toca&&this.vale(f.sil,D.pos,D.n)!=a){f.cv=a;f.cq=CALA}break}
    case'rota':{this.calar(D);D.rota=comAltura(m.rota);if(m.i!=null)D.i=D.ent=m.i;D.salto=null;D.loop=0;D.la=D.lz=D.i;break}
    // mesma música e mesmo áudio, com outra grade de batidas: continua de onde está
    case'grade':{this.calar(D);D.gr=m.gr;D.rota=comAltura(m.rota);const i=m.rota.findIndex(r=>D.pos<r.fim-1);D.i=i<0?m.rota.length-1:i;D.cont=null;D.salto=null;D.loop=0;D.entraEm=null;D.disparou=false;D.achaBatida(D.pos);break}
    case'posicao':this.calar(D);for(const f of D.fx)f.cq=0;D.xf=D.toca&&D.porta>0?{p:D.pos,r:XF}:null;D.pos=m.pos;D.i=m.i;D.cont=comFim(m.cont);D.entraEm=m.entra??null;D.entra=D.toca?0:XF;D.fade=D.fadeAlvo=1;D.semClick=false;D.morre=D.encerra=false;D.acabou=false;D.salto=null;this.volta(D);D.ent=D.i;this.confere(D);D.achaBatida(D.pos);break;
    case'tocar':this.at=m.d;D.toca=true;D.portaAlvo=1;D.disparou=false;D.semClick=false;D.morre=D.encerra=false;if(m.fade0){D.fade=0;D.fadeAlvo=1;D.fadePasso=1/(m.fade0*sampleRate)}break;
    case'pausar':for(const x of this.d)x.portaAlvo=0;break;
    case'ativo':this.at=m.d;break;
    case'salto':if(D.cont&&D.toca){if(m.v&&D.rota[m.v.i]&&!m.v.rel){D.i=m.v.i;D.ent=D.i;this.confere(D);const b=m.v.bi!=null?D.gr.b[m.v.bi]:null;D.entraEm=b!=null?Math.floor(b):null;this.acertaCont(D)}D.salto=null;break} // na contagem, escolhe em qual seção ela vai entrar
      if(m.v&&m.v.rel){const A=D.salto,v=m.v;v.i=D.i;if(A&&A.quando=='mesmo'){if(A.rel){v.rel+=A.rel;if(!v.rel){D.salto=null;break}}else{v.i=A.i;{const b=A.bi??D.rota[A.i].bi;v.bi=D.gr.mc?tempos1(D.gr,b,v.rel):b+v.rel*D.gr.comp}v.rel=0;this.cabe(D,v)}}}
      D.salto=m.v&&D.rota[m.v.i]?{i:m.v.i,quando:m.v.quando,em:null,bi:m.v.bi??null,rel:m.v.rel||0,volta:!!m.v.volta}:null;if(D.salto&&D.salto.quando!='fim'){this.marcaSalto(D);if(D.salto.em!=null)this.calar(D)}break;
    case'loop':D.loop=m.v;D.la=m.a??D.i;D.lz=m.z??D.i;this.confere(D);break; // de la até lz: um trecho só, ou todas as partes da seção
    // só o click: a contagem se repete até a pessoa mandar a banda entrar. 1: segura; 2: conta mais uma vez, com a guia, e entra
    case'segura':D.segura=m.v;break;
    case'fade':/* ia acabar antes do fim, e a banda foi levantada de novo: a música segue, com click e guia */if(m.v>0&&D.encerra){D.semClick=D.morre=D.encerra=false;if(!D.disparou)this.port.postMessage({t:'voltou',d:m.d})}D.fadeAlvo=m.v;D.fadePasso=1/(Math.max(.02,m.s)*sampleRate);break;
    case'trans':/* o aviso de fim era do pad: outra passagem escolhida nos últimos segundos ainda vale */if(D.trans?.tipo=='pad'&&m.v?.tipo!='pad'&&D.toca)D.disparou=false;D.trans=m.v;break;
    // acaba antes do fim: a banda abaixa, o click para, e depois é como se a música tivesse chegado ao fim
    case'encerrar':if(!D.toca)break;this.calar(D);D.semClick=D.morre=D.encerra=true;D.fadeAlvo=0;D.fadePasso=1/(Math.max(.02,m.s)*sampleRate);if(D.fade<=0)D.fade=1e-6;break;
    // a mesma música, em outro tom ou BPM, já carregada do outro lado: a troca acontece na batida k, a amostra em do trecho i, sem parar
    case'viva':D.viva=true;break;
    case'virar':D.vir=m.v;break;
    case'cruzar':this.cruzar(this.d[this.at],this.d[1-this.at],m.s);break;
    case'canal':if('g'in m)this.can[m.c].a=m.g;if('mudo'in m)this.mudo[m.c]=m.mudo;break;
    case'niveis':Object.assign(this.niv,m.v);break;
    case'guia':Object.assign(this.guia,m.v);break;
    case'click':this.click=m.v;break;
    case'voz':this.voz=m.v;this.pc=m.pc||{};break;
    // pad. som: os laços das três notas do timbre; v: a altura de cada nota, como velocidade do laço dela, ou null para calar; s: segundos da troca
    case'padSom':this.padSom=m.v;break;
    case'pad':{const f=1/(Math.max(.02,m.s)*sampleRate),fica=new Set();if(m.v&&this.padSom)m.v.forEach((r,n)=>{const b=this.padSom[n],u=this.pads.find(p=>p.n==n&&p.b===b&&p.r==r);/* a nota que os dois acordes têm no mesmo lugar continua soando */if(u){u.alvo=1;u.passo=f;fica.add(u);return}const a=this.pads.filter(p=>p.n==n).pop(),x={n,b,r,p:a?a.p:0,g:0,alvo:1,passo:f};this.pads.push(x);fica.add(x)});for(const p of this.pads)if(!fica.has(p)){p.alvo=0;p.passo=f}break}
    case'padNotas':m.v.forEach((g,n)=>this.pn[n].a=g);break;
    case'saida':this.sai=m.v;break;
    case'som':this.toca1(m.v,0,m.g??1,m.c||'click');break;
  }}
  // em que altura do compasso fica v: 0 é o tempo 1
  fase(D,v){const s=med(D.gr,v),C=s.comp,x=(((v-s.b)%C)+C)%C;return x<1e-6||x>C-1e-6?0:x}
  // altura, no compasso que soa em torno de v, que corresponde a entrar no trecho q: 0 se ele começa num tempo 1; senão, faltam para o tempo 1 as mesmas batidas que faltam nele
  altura(D,q,v){const f=this.fase(D,q);if(!f||!D.gr.mc)return f;const a=med(D.gr,q),b=med(D.gr,v),r=Math.min(a.comp-f,a.z-q);return(b.comp-r%b.comp)%b.comp}
  // batida k na contagem ou na música: em que tempo do compasso cai
  tempoDe(D,k){const c=D.cont;return c&&c.f0!=null?(c.f0+k-c.bi)%c.comp+1:D.gr.f[k]}
  // salto marcado: 'mesmo' pula na próxima batida e cai no mesmo tempo do compasso escolhido; 'compasso' espera o ponto do compasso em que o destino começa: o próximo tempo 1 ou, num trecho cortado à mão, a altura do corte
  marcaSalto(D){const g=D.gr,R=D.rota,S=D.salto,N=g.b.length;let k=D.bi;S.em=null;S.para=S.bi!=null&&g.b[S.bi]!=null?Math.floor(g.b[S.bi]):null;
    if(S.quando=='mesmo'){while(k<N&&g.b[k]-D.pos<sampleRate*.06)k++;if(S.rel&&k<N){S.i=D.i;S.bi=tempos1(g,k-g.f[k]+1,S.rel);this.cabe(D,S);S.para=Math.floor(g.b[S.bi])}
      const r=R[S.i],em=g.b[k],onde=q=>{/* o tempo escolhido pode já ser de outro trecho */let j=-1;const p=g.b[q];if(p!=null)R.forEach((r,x)=>{if(p>r.ini-1&&p<r.fim-.5&&(j<0||Math.abs(x-S.i)<Math.abs(j-S.i)))j=x});return j};
      const C=med(g,S.bi??r.bi).comp,fk=(g.f[k]-1)%C+1;let q=S.bi!=null?S.bi+fk-1:r.bi+(fk-g.f[r.bi]+C)%C,j=S.bi==null&&!(g.b[q]<r.fim)?-1:onde(q);
      // este compasso acaba antes desse tempo: vale o último do trecho em que ele cabe; ou o primeiro, se o trecho só começa depois
      if(j<0){while(q-C>=r.bi&&!(g.b[q]<r.fim-.5))q-=C;while(q<r.bi)q+=C;if(g.b[q]<r.fim-.5)j=S.i}
      if(j<0){/* nem um: trecho cortado à mão, menor que um compasso. Espera a altura em que ele começa */S.quando='compasso';S.bi=S.para=null}
      else{if(em!=null&&em<this.limite(D)[0]+1){S.em=Math.floor(em);S.i=j;S.para=Math.max(R[j].ini,Math.floor(g.b[q]))}else S.quando='fim';return}}
    const fi=S.bi!=null?0:this.altura(D,R[S.i].vi,k),C=med(g,k).comp;let em;
    if(fi){let x=k-(g.f[k]??1)+1-C+fi;while(D.sai(x,R[S.i])<D.pos+sampleRate*.06)x+=C;em=D.sai(x,R[S.i])}
    else{if(S.quando=='compasso')while(k<N&&g.f[k]!=1)k++;em=g.b[k]??D.pos;if(em-D.pos<sampleRate*.06){k++;if(S.quando=='compasso')while(k<N&&g.f[k]!=1)k++;em=g.b[k]??em}em=Math.floor(em)}
    if(em<this.limite(D)[0])S.em=em;else S.quando='fim'}
  // na contagem, a pessoa escolheu outro trecho. Se ele começa noutra altura do compasso, a contagem acaba nela, e o tempo não quebra
  acertaCont(D){const c=D.cont,C=c.comp||D.gr.comp,r=D.rota[D.i],v=D.entraEm!=null?D.gr.o:r.vi,/* num medley, a contagem é a do compasso em que ela começou */alt=x=>{x=((x%C)+C)%C;return x<1e-6||x>C-1e-6?0:x},d=c.f0!=null?alt((D.entraEm!=null?0:this.fase(D,r.vi)?this.fase(D,r.vi)-med(D.gr,r.vi).comp:0)-(c.f0+c.vf-c.bi)):this.fase(D,v-c.vf+D.gr.o);if(d){let x=c.vf+(d>=C/2?d-C:d);const sai=()=>D.entraEm!=null?D.em(x):D.sai(x,r);while(sai()<D.pos+sampleRate*.06)x+=C;c.fim=sai();c.vf=x;c.bf=Math.ceil(x-1e-6)}c.bg=Math.round(c.vf+(D.entraEm!=null?0:r.bg-r.vi))}
  // compasso pedido em S.bi: não sai da música, e acha a seção em que ele cai (a mais perto da que toca)
  cabe(D,S){const g=D.gr,R=D.rota,a=R.reduce((v,r)=>Math.min(v,r.bi),1/0);let z=-1;for(const r of R)z=Math.max(z,r.bf);while(S.bi>=z)S.bi=tempos1(g,S.bi,-1);while(S.bi<a)S.bi=tempos1(g,S.bi,1);let i=-1;R.forEach((r,j)=>{if(S.bi>=r.bi&&S.bi<r.bf&&(i<0||Math.abs(j-D.i)<Math.abs(i-D.i)))i=j});if(i>=0){S.i=i;return}
    // este compasso não está na ordem que toca: fica no primeiro ou no último do trecho de agora
    const r=R[D.i];let p=r.bi;while(g.f[p]!=1&&p<g.f.length)p++;S.i=D.i;if(S.bi<p)S.bi=p;else{S.bi=p;for(let k=p;k<r.bf;k++)if(g.f[k]==1)S.bi=k}}
  // o áudio do destino já chegou do aparelho?
  chegou(D,p){for(let i=Math.max(0,Math.floor(p/BL)),z=Math.min(Math.ceil(D.n/BL)-1,Math.floor((p+4410)/BL));i<=z;i++)for(const f of D.fx)if(f.b[i]===undefined)return false;return true}
  // para onde a música vai quando o trecho i acaba: [trecho, é repetição, amostra exata, se não for o começo dele]; -1: a música acaba
  vai(D,i=D.i,S=D.salto,L=D.loop){return S?[S.i,0,S.para]:L&&i>=D.lz?[D.la,1,null]:[i+1<D.rota.length?i+1:-1,0,null]}
  // onde se sai do trecho i para entrar no j, estando em p: [amostra, primeira batida depois dela, tempo 1 em que a guia conta a entrada].
  // Um logo depois do outro: na divisa. Senão, no ponto mais perto do fim em que o compasso está na altura em que o destino começa, para o click não perder o passo.
  // Repetindo um pedaço menor que um compasso, cortado à mão, basta fechar em batidas inteiras. O último valor diz isso: o compasso não fecha, e a guia não tem o que contar
  saida(D,i,j,volta,para,p){const R=D.rota,s=R[i],q=R[j],me=med(D.gr,s.vf-1e-3),C=me.comp,o=me.b,ok=[s.fim,s.bf,s.bgf];if(!q||!volta&&para==null&&q.ini==s.fim)return ok;
    const fi=para!=null?0:this.altura(D,q.vi,s.vf-1e-3);if(!fi&&s.fimC!=null)return p<=s.fimC?[s.fimC,s.bfC,s.bfC]:[s.fimD,s.bfC+C,s.bfC+C];
    let tam=0;if(volta)for(let k=j;k<=i;k++)tam+=R[k].vf-R[k].vi;const pa=volta&&!s.ult&&tam<C-.5&&(fi||this.fase(D,s.vf))?1:C;let x=pa==1?q.vi+Math.round(s.vf-q.vi):o+fi+C*Math.round((s.vf-o-fi)/C);/* a troca de compasso é um tempo 1, mesmo que o compasso de antes fique curto */if(pa!=1&&!fi&&(x>me.z||me.z-s.vf<=Math.abs(x-s.vf)))x=me.z;const mais=()=>{x=pa==1||fi||!D.gr.mc?x+pa:tempos1(D.gr,x,1)};while(x<s.vi+(volta?1:.5)-1e-6)mais();const sai=()=>para!=null?D.em(x):D.sai(x,q);let e=sai();while(e<p){mais();e=sai()}
    return e>=0?[e,Math.ceil(x-1e-6),Math.round(x+(para!=null?0:q.bg-q.vi)),pa==1&&Math.abs(this.fase(D,x)-fi)>1e-6]:ok}
  // onde o trecho atual acaba
  limite(D){const s=D.seg,S=D.salto;if(!s)return[D.n,0,0];if(s===D.cont)return[s.fim,s.bf,s.bg];if(S&&S.em!=null)return[Math.max(s.fim,S.em),s.bf,s.bgf];const[j,v,para]=this.vai(D);return this.saida(D,D.i,j,v,para,D.pos)}
  pular(D,i,p){this.calar(D);for(const f of D.fx)f.cq=0;D.xf={p:D.pos,r:XF};D.entra=0;D.i=i;D.ent=i;D.cont=null;D.pos=p;D.achaBatida(p);this.volta(D);this.port.postMessage({t:'secao',d:this.d.indexOf(D),i})}
  // saiu do fim da música, por um salto: o que já tinha começado por causa do fim é desfeito
  volta(D){if(D.disparou&&D.trans?.tipo=='pad')this.port.postMessage({t:'voltou',d:this.d.indexOf(D)});D.disparou=false}
  vira(A,o,n){const v=A.vir,B=this.d[1-this.d.indexOf(A)];A.vir=null;if(!B.gr||!B.viva||B.ver!=v.ver||B.toca||!B.rota[A.i]){this.port.postMessage({t:'naovirou'});return}
    B.viva=false;B.i=A.i;B.ent=A.ent;B.cont=null;B.pos=Math.floor(B.gr.b[v.k]);B.achaBatida(B.pos);B.loop=A.loop;B.la=A.la;B.lz=A.lz;B.trans=null;B.disparou=false;B.fade=A.fade;B.fadeAlvo=A.fadeAlvo;B.fadePasso=A.fadePasso;B.ag=A.ag;A.ag=null;for(const x of this.vozes)if(x.ag===A)x.ag=B;
    for(const f of B.fx){const a=A.fx.find(a=>a.id==f.id);if(a)Object.assign(f,{g:a.g,pan:a.pan,mudo:a.mudo,solo:a.solo,fica:a.fica,l:a.l,r:a.r})}
    B.toca=true;B.porta=A.porta;B.portaAlvo=A.portaAlvo;B.entra=0;A.semClick=A.morre=true;A.salto=null;A.loop=0;A.trans=null;A.fadeAlvo=0;A.fadePasso=1/(.03*sampleRate);if(A.fade<=0){A.toca=false;A.acabou=true}this.at=this.d.indexOf(B);this.port.postMessage({t:'virou',at:this.at,i:B.i});this.rodar(B,o,n)}
  cruzar(A,B,s){if(!B.gr||B.toca||B.acabou||B.viva)return;this.calar(A);B.toca=true;B.portaAlvo=1;B.porta=1;B.fade=0;B.fadeAlvo=1;B.fadePasso=1/(s*sampleRate);A.fadeAlvo=0;A.fadePasso=1/(s*sampleRate);A.semClick=true;A.morre=true;if(A.fade<=0){A.toca=false;A.acabou=true} /* já estava em silêncio pelo Fade */this.at=1-this.at;this.port.postMessage({t:'trocou',at:this.at})}
  toca1(b,off,g,c,ag){if(b&&g>0)this.vozes.push({b,p:-off,g,c,fim:null,ag})}
  confere(D){if(D.i<D.la||D.i>D.lz)D.la=D.lz=D.i}
  // desiste da palavra marcada para a próxima batida: a música pulou, parou ou mudou de rumo
  calar(D){D.ag=null;this.vozes=this.vozes.filter(v=>v.ag!==D||v.soou)}
  // ---------- click e guia numa batida ----------
  batida(D,k,off){const g=D.gr,f=this.tempoDe(D,k),mk=D.cont?.f0!=null?D.cont:med(g,k),s=D.seg;if(!s)return;const ct=s===D.cont;const sub=(D.bt(k+1)??D.bt(k))-D.bt(k);
    if(!D.semClick){const n=this.niv,m=n.mult;let v=f==1?n.ac:n.n;if(m==.5&&(mk.comp%2?f!=1:f%2==0))v=0; /* compasso ímpar: só o tempo 1, para o click ficar regular */this.toca1(f==1?this.click.ac:this.click.n,off,v,'click');
      const q=[];if(mk.terno){if(n.c||m==2)q.push([1/3,'c',n.c||n.n*.7],[2/3,'c',n.c||n.n*.7]);if(n.s)q.push([1/6,'s',n.s],[.5,'s',n.s],[5/6,'s',n.s])}else{if(m==2||n.c)q.push([.5,m==2?'n':'c',m==2?n.n:n.c]);if(n.s)q.push([.25,'s',n.s],[.75,'s',n.s])}
      for(const[x,t,v]of q)this.vozes.push({b:this.click[t]||this.click.n,p:-(off+Math.round(x*sub)),g:v,c:'click',fim:null,sub:D})}
    const sem=!this.guia.liga||D.semClick,lim=this.limite(D)[0],prox=D.bt(k+1),q=D.ag===k?null:!sem&&this.dizer(D,k);D.ag=null;if(q)this.toca1(this.voz[q[0]],off,q[1],'guia');if(sem||prox==null||D.salto&&D.salto.em!=null&&prox>=D.salto.em-.5)return;
    // a palavra da próxima batida começa um pouco antes: é a sílaba forte, e não a consoante, que cai na batida
    let w=null;if(prox<lim-.5)w=this.dizer(D,k+1);else if(!D.salto&&!(D.loop&&D.i>=D.lz)){/* primeira batida da seção que vem em seguida */const c=D.cont,R=D.rota;if(c){if(R[D.i].bi==k+1){D.cont=null;w=this.dizer(D,k+1);D.cont=c}}else if(R[D.i+1]&&R[D.i+1].bi==k+1){D.i++;w=this.dizer(D,k+1);D.i--}}const pc=w&&this.pc[w[0]]||0;if(pc>0&&pc<sub*.7){D.ag=k+1;this.toca1(this.voz[w[0]],off+Math.round(sub-pc),w[1],'guia',D)}}
  // o que a guia fala na batida k: [palavra, volume]. Ela conta por compassos inteiros: a entrada num trecho cortado no meio do compasso vale no tempo 1 mais perto
  dizer(D,k){const g=D.gr,R=D.rota,s=D.seg,ct=s===D.cont,ent=D.ent||0,[,,ate,solto]=ct?[]:this.limite(D);/* repetindo um pedaço menor que um compasso: não há o que contar */if(solto||ct&&D.segura)return null;let falta=ct?s.bg-k:0,tot=ct?s.bg-s.bi:0,px;
    if(ct&&falta>0)px=R[D.i];/* já entrou no trecho, e o tempo 1 dele ainda vem: termina de contar */else if(!ct&&k<s.bg&&(D.i==ent||!s.liso)){px=s;falta=s.bg-k;tot=1e9}
    else{let i=D.i,a=i,S=D.salto&&D.salto.em==null?D.salto:null,L=D.loop;if(!ct){falta=ate-k;tot=ate-s.bg;while(a>ent&&R[a].liso){a--;tot+=R[a].bgf-R[a].bg}}
      // partes que seguem direto uma na outra valem como uma seção só: a guia passa por elas sem falar e avisa o que vem depois da última
      for(let n=0;n<40;n++){const[j,volta]=ct&&!n?[i,0]:this.vai(D,i,S,L),q=R[j];if(!q)return null;const segue=!S&&!volta&&q.liso;if(falta>0&&!segue){px=q;break}if(!segue)tot=0;if(volta&&L==1)L=0;S=null;const[z,v,para]=this.vai(D,j,null,L),[,,f,solto]=this.saida(D,j,z,v,para,q.ini),t=f-q.bg;if(solto)return null;falta+=t;tot+=t;i=j}}
    if(!px||!px.voz||px.guia===false)return null;
    const cm=(ct&&s.f0!=null?s:med(g,k)).comp,M=cm<3?cm*2:cm,A=this.guia.antes*M,nomeEm=ct?(tot>=2*M?2*M:0):Math.min(A,tot);
    if(this.guia.nome&&nomeEm&&falta==nomeEm)return[this.voz[px.voz]?px.voz:'proxima',1];
    if(this.guia.conta&&px.conta!==false&&falta<=M){const num=M-falta+1;if(nomeEm<=M&&!(ct&&!nomeEm)&&num<3)return null;if(num<=8)return[num,.92]}return null}
  // pedaço calado de uma faixa. A descida e a subida acabam na divisa: o fim do pedaço de antes sai macio, e o ataque da batida seguinte, inteiro
  cala(S,p,m,fim){let i=0,z=S.length;while(i<z){const k=(i+z)>>1;if(S[k][1]<=p)i=k+1;else z=k}if(!S[i]||p+m<=S[i][0]-CALA)return 1;if(p>=S[i][0]&&(p+m<=S[i][1]-CALA||S[i][1]>=fim))return 0;
    const E=this.env??=new Float32Array(128);for(let q=0;q<m;q++){const x=p+q;while(S[i]&&x>=S[i][1])i++;const s=S[i];E[q]=!s||x<s[0]-CALA||s[0]<=0&&x<s[0]?1:x<s[0]?(s[0]-x)/CALA:x<s[1]-CALA||s[1]>=fim?0:1-(s[1]-x)/CALA}return E}
  // quanto a faixa soa neste ponto: 1, 0 ou um valor no meio da descida
  vale(S,p,fim){const v=S?this.cala(S,p,1,fim):1;return typeof v=='number'?v:v[0]}
  // um pedaço foi calado ou religado enquanto soava: vai do valor de antes ao de agora em 8 ms
  passa(f,ev,m){const E=this.env2??=new Float32Array(128);for(let q=0;q<m;q++){const a=typeof ev=='number'?ev:ev[q],w=f.cq>0?f.cq--/CALA:0;E[q]=a+(f.cv-a)*w}return E}
  // ---------- mistura das faixas de um trecho contínuo ----------
  // L: ganho das faixas que continuam no Fade, ou null
  mixar(D,pos,o,n,ga0,ga1,medir,L=null){const[bE,bD]=this.bus;const algum=D.fx.some(f=>f.solo),s=D.seg,mu=s&&s.mudas;if(s&&(s.mudo||D.segura&&s===D.cont))return;
    for(const f of D.fx){const g0=L&&f.fica?L[0]:ga0,g1=L&&f.fica?L[1]:ga1,on=(algum?f.solo:!f.mudo)&&!(mu&&mu.includes(f.id)),v=on?f.g:0,pl=f.pan>0?1-f.pan:1,pr=f.pan<0?1+f.pan:1;const c=medir?.12*(n/128):0;const l0=f.l,r0=f.r;f.l+=(v*pl-f.l)*c;f.r+=(v*pr-f.r)*c;if(f.l<1e-5&&v==0)f.l=0;if(f.r<1e-5&&v==0)f.r=0;if(!l0&&!r0&&!f.l&&!f.r)continue;
      let feito=0;while(feito<n){const p=pos+feito;if(p<0){feito=Math.min(n,feito-p);continue}if(p>=D.n)break;const bi=(p/BL)|0,j=p-bi*BL,m=Math.min(n-feito,BL-j,D.n-p),b=f.b[bi];
        let ev=f.sil?this.cala(f.sil,p,m,D.n):1;if(f.cq>0&&medir)ev=this.passa(f,ev,m);if(ev===0){feito+=m;continue}if(b){const V=ev===1?null:ev,rota=this.sai.fx[f.tipo];let E=bE,R=bD,oo=o+feito,mono=0;if(rota){E=this.saidas[rota[0]]||bE;R=this.saidas[rota[1]]||bD;mono=rota[2]}let pk=f.pk;
          for(let q=0;q<m;q++){const x=(feito+q)/n,ga=(V?V[q]:1)*(g0+(g1-g0)*x)*3.0517578125e-5,a=b[(j+q)*2]*ga*(l0+(f.l-l0)*x),c2=b[(j+q)*2+1]*ga*(r0+(f.r-r0)*x);if(mono)E[oo+q]+=.5*(a+c2);else{E[oo+q]+=a;R[oo+q]+=c2}const t=a<0?-a:a;if(t>pk)pk=t}f.pk=pk}
        else if(b===undefined){D.faltas++;if(D.falt.length<8&&!D.falt.includes(bi))D.falt.push(bi)}
        feito+=m}}}
  rodar(D,o,n){const outro=this.d[1-this.d.indexOf(D)];let u=0,volta=0;
    while(u<n&&D.toca){
      // posição inválida ou laço sem saída: para esta música em vez de travar o áudio inteiro
      if(++volta>400||!(D.pos>-1e12)){D.toca=false;D.acabou=true;this.port.postMessage({t:'tropeco',erro:'posição inválida'});this.port.postMessage({t:'fim',d:this.d.indexOf(D)});break}
      const s=D.seg,F=this.limite(D)[0];let lim=F-D.pos;if(D.salto&&D.salto.em!=null)lim=Math.min(lim,D.salto.em-D.pos);const vr=D.vir&&D.vir.i==D.i&&!D.cont&&!D.salto?D.vir:null;if(vr){if(D.pos>vr.em+1){D.vir=null;this.port.postMessage({t:'naovirou'})}else if(D.pos>=vr.em){this.vira(D,o+u,n-u);continue}else lim=Math.min(lim,vr.em-D.pos)}
      const m=Math.min(n-u,Math.max(0,Math.ceil(lim)));
      if(m>0){
        // batidas dentro do trecho
        const nb=D.gr.b.length,X=D.salto&&D.salto.em!=null?Math.min(F,D.salto.em):F;let b;/* a batida que cai em cima da divisa é do trecho que entra */while(D.bi<nb&&(b=D.bt(D.bi))<D.pos+m&&!(s&&b>=X-.5)){if(b>=D.pos-.5)this.batida(D,D.bi,o+u+Math.max(0,Math.round(b-D.pos)));D.bi++}
        // portas e fades: ganho no início e no fim do trecho
        const p0=D.porta,g0=p0*this.curva(D.fade);if(D.porta!=D.portaAlvo){const p=m/220;D.porta=D.portaAlvo>D.porta?Math.min(1,D.porta+p):Math.max(0,D.porta-p)}
        if(D.fade!=D.fadeAlvo){const p=D.fadePasso*m;D.fade=D.fadeAlvo>D.fade?Math.min(D.fadeAlvo,D.fade+p):Math.max(D.fadeAlvo,D.fade-p);if(D.fade==D.fadeAlvo&&D.fade==0&&D.morre){D.toca=false;if(D.encerra){D.encerra=false;D.porta=0;D.acabou=true;this.port.postMessage({t:'fim',d:this.d.indexOf(D)})}}}
        const g1=D.porta*this.curva(D.fade);let e0=1,e1=1;if(D.entra<XF){e0=D.entra/XF;D.entra+=m;e1=Math.min(1,D.entra/XF)}
        /* no Fade, as faixas escolhidas ficam; quando a música está acabando, todas abaixam */const fica=D.fadeAlvo<1||D.fade<1?!D.morre&&D.fx.some(f=>f.fica):false;this.mixar(D,D.pos,o+u,m,g0*e0,g1*e1,true,fica?[p0*e0,D.porta*e1]:null);
        if(D.xf){const x=D.xf,r0=x.r/XF;x.r-=m;const r1=Math.max(0,x.r/XF);this.mixar(D,x.p,o+u,m,g0*r0,g1*r1,false,fica?[p0*r0,D.porta*r1]:null);x.p+=m;if(x.r<=0)D.xf=null}
        D.pos+=m;u+=m;
        if(D.porta==0&&D.portaAlvo==0){D.toca=false;this.calar(D);this.vozes=this.vozes.filter(v=>v.c=='guia'||!v.sub);this.port.postMessage({t:'parou',d:this.d.indexOf(D)});break}
        // passagem automática para a próxima música
        const T=D.trans;let resta=s.fim-D.pos;for(let q=D.i+1;q<D.rota.length;q++)resta+=D.rota[q].fim-D.rota[q].ini;const ult=!D.cont&&!D.loop&&!D.salto;/* ligada à próxima por um pad: avisa um pouco antes do fim, para o pad entrar por baixo */if(ult&&T&&D.toca&&!D.disparou&&T.tipo=='pad'&&resta<=T.s*sampleRate){D.disparou=true;this.port.postMessage({t:'acabando',d:this.d.indexOf(D)})}
        if(ult&&T&&!D.disparou&&(T.tipo=='sobrepor'||T.tipo=='crossfade')&&resta<=T.s*sampleRate&&outro.gr&&!outro.toca&&!outro.acabou&&!outro.viva){D.disparou=true;D.semClick=true;if(T.tipo=='crossfade')this.cruzar(D,outro,T.s);else{outro.toca=true;outro.portaAlvo=1;outro.porta=1;this.at=1-this.at;this.port.postMessage({t:'trocou',at:this.at})}}
      }
      if(D.salto&&D.salto.em!=null&&D.pos>=D.salto.em){const i=D.salto.i,p=D.salto.para??D.rota[i].ini,vt=D.salto.volta;
        // destino ainda não lido: tenta na batida seguinte, sem perder o tempo
        if(D.salto.quando!='fim'&&!this.chegou(D,p)&&(D.salto.vez=(D.salto.vez||0)+1)<(D.salto.quando=='mesmo'?9:3)){this.marcaSalto(D);if(D.salto.em==null||D.salto.em>D.pos)continue}
        D.salto=null;if(i<D.la||i>D.lz)D.loop=0;if(vt)D.fade=D.fadeAlvo=1;this.pular(D,i,p);continue}
      if(s&&D.pos>=F){
        if(D.cont&&D.segura){const c=D.cont;if(D.segura==2)D.segura=0;this.calar(D);D.pos=c.ini+(D.pos-F);D.bi=c.bi;continue}
        if(D.cont){const c=D.cont,p=D.entraEm??D.rota[D.i].ini;D.entraEm=null;/* antes de procurar a batida: ela é da grade da música, e a contagem pode ter outro BPM */D.cont=null;if(p!=D.pos){D.xf=c.mudo?null:{p:D.pos,r:XF};D.pos=p;D.achaBatida(p)}else if(c.bs&&D.bi<c.bf)D.sobra=c;D.entra=0;this.port.postMessage({t:'secao',d:this.d.indexOf(D),i:D.i});continue}
        if(D.salto){const{i,para,volta}=D.salto,p=para??D.rota[i].ini;D.salto=null;if(volta)D.fade=D.fadeAlvo=1;if(i<D.la||i>D.lz||D.loop==1)D.loop=0;/* a música já tinha entrado no trecho pedido, à espera do ponto de outro salto: só continua */if(para==null&&D.pos>F&&p==s.fim){D.i=i;this.port.postMessage({t:'secao',d:this.d.indexOf(D),i});continue}this.pular(D,i,p);continue}
        if(D.loop&&D.i>=D.lz){const a=D.la;if(D.loop==1)D.loop=0;this.pular(D,a,D.rota[a].ini);continue}
        const x=D.rota[D.i+1];if(x){if(x.ini==F){D.i++;this.port.postMessage({t:'secao',d:this.d.indexOf(D),i:D.i})}else this.pular(D,D.i+1,x.ini);continue}
        D.toca=false;D.porta=0;D.acabou=true;const era=this.d.indexOf(D)==this.at;this.port.postMessage({t:'fim',d:this.d.indexOf(D)});
        if(era&&D.trans&&D.trans.tipo=='ligar'&&outro.gr&&!outro.toca&&!outro.acabou&&!outro.viva){outro.toca=true;outro.porta=1;outro.portaAlvo=1;this.at=1-this.at;this.port.postMessage({t:'trocou',at:this.at});this.rodar(outro,o+u,n-u)}
        break}
      if(m<=0&&lim>0)break}}
  curva(x){return x>=1?1:x<=0?0:Math.sin(x*Math.PI/2)}
  // um erro num instante não pode calar o culto: registra, avisa e segue no próximo bloco
  process(_,saidas){try{return this.processa(saidas)}catch(e){for(const c of saidas[0])c.fill(0);this.erros=(this.erros||0)+1;if(this.erros<4)this.port.postMessage({t:'tropeco',erro:String(e&&e.message||e)});return true}}
  processa(saidas){const out=this.saidas=saidas[0],n=out[0].length,[bE,bD]=this.bus;bE.fill(0);bD.fill(0);
    const A=this.d[0].toca,B=this.d[1].toca,a0=this.at;if(this.d[a0].toca)this.rodar(this.d[a0],0,n);const o=1-a0;if(o==0?A:B)this.rodar(this.d[o],0,n);
    // pads
    const cp=this.can.pad,gp0=cp.g;cp.g+=(((this.mudo.pad?0:cp.a))-cp.g)*.03;for(const q of this.pn){q.p=q.g;q.g+=(q.a-q.g)*.03}for(const p of this.pads){const g0=p.g;p.g=p.alvo>p.g?Math.min(p.alvo,p.g+p.passo*n):Math.max(p.alvo,p.g-p.passo*n);const{E:F,D:H,g:gs}=p.b,N=F.length-3,r=p.r,q=this.pn[p.n];let E=bE,R=bD,mono=0;if(this.sai.padSep){E=out[this.sai.pad[0]]||bE;R=out[this.sai.pad[1]]||bD;mono=this.sai.pad[2]}
      if(!(q.p>1e-4||q.g>1e-4)){p.p=(p.p+r*n)%N;continue}
      // o laço é lido na velocidade que dá a altura pedida, com curva de quatro pontos entre as amostras
      for(let i=0;i<n;i++){const x=i/n,g=gs*this.curva(g0+(p.g-g0)*x)*(gp0+(cp.g-gp0)*x)*(q.p+(q.g-q.p)*x),k=p.p|0,f=p.p-k,w=f*f,c0=f*(w*-.5+f-.5),c1=1+w*(1.5*f-2.5),c2=f*(.5+2*f-1.5*w),c3=w*(f-1)*.5,a=(F[k]*c0+F[k+1]*c1+F[k+2]*c2+F[k+3]*c3)*g,b=(H[k]*c0+H[k+1]*c1+H[k+2]*c2+H[k+3]*c3)*g;if(mono)E[i]+=.5*(a+b);else{E[i]+=a;R[i]+=b}if((p.p+=r)>=N)p.p-=N;const t=a<0?-a:a;if(t>this.md.pad)this.md.pad=t}}
    if(this.pads.length&&this.pads.some(p=>p.g==0&&p.alvo==0))this.pads=this.pads.filter(p=>p.g>0||p.alvo>0);
    // volume geral e limitador da banda
    const cm=this.can.master,m0=cm.g;cm.g+=((this.mudo.master?0:cm.a)-cm.g)*.03;let pk=0;for(let i=0;i<n;i++){const a=Math.abs(bE[i]),b=Math.abs(bD[i]);if(a>pk)pk=a;if(b>pk)pk=b}pk*=Math.max(m0,cm.g);const l0=this.lim,al=pk>.97?.97/pk:1;this.lim=al<l0?al:Math.min(1,l0+(al-l0)*.012);
    const[ia,ib,mo]=this.sai.band,X=out[ia],Y=out[ib]||X;for(let i=0;i<n;i++){const g=(m0+(cm.g-m0)*i/n)*(l0+(this.lim-l0)*Math.min(1,i/32));const a=bE[i]*g,b=bD[i]*g;if(mo)X[i]+=.5*(a+b);else{X[i]+=a;Y[i]+=b}}if(pk*this.lim>this.md.master)this.md.master=pk*this.lim;
    // click e guia
    for(const c of['click','guia']){const k=this.can[c];k.p=k.g;k.g+=((this.mudo[c]?0:k.a)-k.g)*.08}
    for(const v of this.vozes){const k=this.can[v.c],[a,b,mono]=this.sai[v.c],E=out[a],R=out[b]||E;if(v.p+n<=0){if(v.sub&&!v.sub.toca)v.b=null;v.p+=n;continue}if(!v.b){v.acabou=true;continue}if(!v.soou){v.soou=true;/* palavra nova corta a anterior */if(v.c=='guia')for(const w of this.vozes)if(w!==v&&w.c=='guia'&&w.soou)w.fim=w.fim??400}const L=v.b.length;
      for(let i=Math.max(0,-v.p);i<n;i++){const q=v.p+i;if(q>=L)break;let g=v.g*(k.p+(k.g-k.p)*i/n);if(v.fim!=null){if(v.fim<=0)break;g*=v.fim/400;v.fim--}const x=v.b[q]*g;E[i]+=x;if(!mono)R[i]+=x;const t=x<0?-x:x;if(t>this.md[v.c])this.md[v.c]=t}
      v.p+=n;if(v.p>=L||v.fim===0)v.acabou=true}
    if(this.vozes.length)this.vozes=this.vozes.filter(v=>!v.acabou&&v.b);
    for(const c of out)for(let i=0;i<n;i++)if(c[i]>1)c[i]=1;else if(c[i]<-1)c[i]=-1;
    this.cont+=n;if(this.cont>=1280){this.cont=0;const f=D=>({toca:D.toca,pos:D.pos,i:D.i,loop:D.loop,la:D.la,lz:D.lz,salto:D.salto?{i:D.salto.i,q:D.salto.quando}:null,fade:D.fade,fadeAlvo:D.fadeAlvo,faltas:D.faltas,ver:D.ver,cont:!!D.cont,seg:D.cont&&D.segura||0,bat:D.gr?this.tempoDe(D,Math.max(0,D.bi-1)):0,m:D.fx.map(x=>{const v=x.pk;x.pk=0;return v})});
      this.port.postMessage({t:'st',at:this.at,q:currentTime,d:[f(this.d[0]),f(this.d[1])],md:this.md});this.pa&&this.pa.postMessage({t:'st',at:this.at,d:this.d.map(D=>({pos:D.pos,i:D.i,loop:D.loop,la:D.la,lz:D.lz,salto:D.salto?D.salto.i:null,para:D.salto?D.salto.para:null,ver:D.ver,cont:D.cont?D.cont.fim:null,falt:D.falt}))});this.md={click:0,guia:0,pad:0,master:0};for(const D of this.d){D.faltas=0;D.falt=[]}}
    return true}
}
registerProcessor('compasso-motor',Motor);
