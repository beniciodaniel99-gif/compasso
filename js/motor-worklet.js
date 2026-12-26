// Compasso — motor de palco. Roda na linha de áudio do navegador: mistura as faixas, dispara click e guia,
// faz loops, saltos e passagens entre músicas com precisão de amostra.
const BL=65536,XF=882,CALA=350; // bloco de áudio; emenda de 20 ms nos saltos; 8 ms para calar um pedaço
class Deck{constructor(){this.zera()}
  zera(){this.fx=[];this.n=0;this.gr=null;this.rota=[];this.i=0;this.pos=0;this.toca=false;this.loop=0;this.la=0;this.lz=0;this.salto=null;this.entraEm=null;this.xf=null;this.entra=XF;this.porta=0;this.portaAlvo=0;this.bi=0;this.fade=1;this.fadeAlvo=1;this.fadePasso=0;this.semClick=false;this.trans=null;this.disparou=false;this.faltas=0;this.falt=[];this.ver=0;this.cont=null;this.morre=false;this.acabou=false;this.ag=null}
  get seg(){return this.cont||this.rota[this.i]}
  // próxima batida em ou depois de p
  // posição da batida k; na contagem, a dela, que pode ter outro andamento
  bt(k){const c=this.cont;return c&&c.bs&&k>=c.bi&&k<c.bf?c.bs[k-c.bi]:this.gr.b[k]}
  achaBatida(p){const b=this.gr.b,c=this.cont;if(c&&c.bs&&p<c.fim){let k=c.bi;while(k<c.bf&&c.bs[k-c.bi]<p)k++;this.bi=k;return}let a=0,z=b.length;while(a<z){const m=(a+z)>>1;if(b[m]<p)a=m+1;else z=m}this.bi=a}
}
class Motor extends AudioWorkletProcessor{
  constructor(){super();this.d=[new Deck(),new Deck()];this.at=0;this.vozes=[];this.click={};this.voz={};this.pc={};this.guia={liga:true,antes:2,nome:true,conta:true};
    this.niv={ac:1,n:.75,c:0,s:0,mult:1};this.can={click:{g:.8,a:.8},guia:{g:.8,a:.8},pad:{g:.6,a:.6},master:{g:1,a:1}};this.mudo={click:false,guia:false,pad:false};
    this.pads=[];this.sai={nch:2,band:[0,1,0],click:[0,1,0],guia:[0,1,0],pad:[0,1,0],fx:{}};this.lim=1;this.cont=0;this.md={click:0,guia:0,pad:0,master:0};this.bus=[new Float32Array(128),new Float32Array(128)];
    this.cedo=new Map();this.port.onmessage=e=>this.msg(e.data)}
  msg(m){const D=m.d!=null?this.d[m.d]:null;switch(m.t){
    case'porta':this.pa=m.p;m.p.onmessage=e=>this.msg(e.data);break;
    case'carregar':{this.calar(D);D.zera();D.fx=m.fx.map(f=>({...f,l:0,r:0,b:[],pk:0}));D.n=m.n;D.gr=m.gr;D.rota=m.rota;D.i=m.i||0;D.ent=D.i;D.cont=m.cont||null;D.pos=m.pos;D.ver=m.ver;D.achaBatida(D.pos);
      // o abastecedor usa outro canal: um bloco pode ter chegado antes deste aviso
      const g=this.cedo.get(m.ver);if(g)for(const q of g)if(D.fx[q.k])D.fx[q.k].b[q.i]=q.a||0;for(const v of[...this.cedo.keys()])if(Math.floor(v/1e6)==Math.floor(m.ver/1e6))this.cedo.delete(v);break}
    case'limpar':this.calar(D);D.zera();break;
    case'bloco':if(D.ver==m.ver){if(D.fx[m.k])D.fx[m.k].b[m.i]=m.a||0}else if(m.ver>D.ver){const l=this.cedo.get(m.ver)||[];if(l.length<400)l.push(m);this.cedo.set(m.ver,l)}break;
    case'soltar':if(D.ver==m.ver)for(const i of m.l)for(const f of D.fx)delete f.b[i];break;
    case'fx':{const f=D.fx[m.k];if(!f)break;const a='sil'in m.v&&D.toca?this.vale(f.sil,D.pos,D.n):0;Object.assign(f,m.v);if('sil'in m.v&&D.toca&&this.vale(f.sil,D.pos,D.n)!=a){f.cv=a;f.cq=CALA}break}
    case'rota':{const s=D.rota[D.i];D.rota=m.rota;if(m.i!=null)D.i=m.i;D.salto=null;break}
    // mesma música e mesmo áudio, com outra grade de batidas: continua de onde está
    case'grade':{this.calar(D);D.gr=m.gr;D.rota=m.rota;const i=m.rota.findIndex(r=>D.pos<r.fim-1);D.i=i<0?m.rota.length-1:i;D.cont=null;D.salto=null;D.loop=0;D.entraEm=null;D.disparou=false;D.achaBatida(D.pos);break}
    case'posicao':this.calar(D);for(const f of D.fx)f.cq=0;D.xf=D.toca&&D.porta>0?{p:D.pos,r:XF}:null;D.pos=m.pos;D.i=m.i;D.cont=m.cont||null;D.entraEm=m.entra??null;D.entra=D.toca?0:XF;D.fade=D.fadeAlvo=1;D.semClick=false;D.morre=false;D.acabou=false;D.salto=null;D.disparou=false;D.ent=D.i;this.confere(D);D.achaBatida(D.pos);break;
    case'tocar':this.at=m.d;D.toca=true;D.portaAlvo=1;D.disparou=false;D.semClick=false;D.morre=false;if(m.fade0){D.fade=0;D.fadeAlvo=1;D.fadePasso=1/(m.fade0*sampleRate)}break;
    case'pausar':for(const x of this.d)x.portaAlvo=0;break;
    case'ativo':this.at=m.d;break;
    case'salto':if(D.cont&&D.toca){if(m.v&&D.rota[m.v.i]&&!m.v.rel){D.i=m.v.i;D.ent=D.i;this.confere(D);const b=m.v.bi!=null?D.gr.b[m.v.bi]:null;D.entraEm=b!=null?Math.floor(b):null}D.salto=null;break} // na contagem, escolhe em qual seção ela vai entrar
      if(m.v&&m.v.rel){const A=D.salto,v=m.v;v.i=D.i;if(A&&A.quando=='mesmo'){if(A.rel){v.rel+=A.rel;if(!v.rel){D.salto=null;break}}else{v.i=A.i;v.bi=(A.bi??D.rota[A.i].bi)+v.rel*D.gr.comp;v.rel=0;this.cabe(D,v)}}}
      D.salto=m.v&&D.rota[m.v.i]?{i:m.v.i,quando:m.v.quando,em:null,bi:m.v.bi??null,rel:m.v.rel||0}:null;if(D.salto&&D.salto.quando!='fim'){this.marcaSalto(D);if(D.salto.em!=null)this.calar(D)}break;
    case'loop':D.loop=m.v;D.la=m.a??D.i;D.lz=m.z??D.i;this.confere(D);break; // de la até lz: um trecho só, ou todas as partes da seção
    case'fade':D.fadeAlvo=m.v;D.fadePasso=1/(Math.max(.02,m.s)*sampleRate);break;
    case'trans':D.trans=m.v;break;
    case'cruzar':this.cruzar(this.d[this.at],this.d[1-this.at],m.s);break;
    case'canal':if('g'in m)this.can[m.c].a=m.g;if('mudo'in m)this.mudo[m.c]=m.mudo;break;
    case'niveis':Object.assign(this.niv,m.v);break;
    case'guia':Object.assign(this.guia,m.v);break;
    case'click':this.click=m.v;break;
    case'voz':this.voz=m.v;this.pc=m.pc||{};break;
    case'pad':for(const p of this.pads){p.alvo=0;p.passo=1/(m.s*sampleRate)}if(m.v)this.pads.push({E:m.v[0],D:m.v[1],p:0,g:0,alvo:1,passo:1/(m.s*sampleRate)});break;
    case'saida':this.sai=m.v;break;
    case'som':this.toca1(m.v,0,m.g??1,m.c||'click');break;
  }}
  // salto marcado: 'mesmo' pula na próxima batida e cai no mesmo tempo do compasso escolhido; 'compasso' espera o próximo tempo 1
  marcaSalto(D){const g=D.gr;let k=D.bi;const S=D.salto;S.para=null;
    if(S.quando=='mesmo'){while(k<g.b.length&&g.b[k]-D.pos<sampleRate*.06)k++;if(S.rel&&k<g.b.length){S.i=D.i;S.bi=k-g.f[k]+1+S.rel*g.comp;this.cabe(D,S)}const R=D.rota,fm=R.reduce((v,r)=>Math.max(v,r.fim),0),em=g.b[k];let q=(S.bi??R[S.i].bi)+g.f[k]-1;while(q-g.comp>=R[S.i].bi&&!(g.b[q]<fm))q-=g.comp; // o último compasso pode acabar antes desse tempo
     
      if(em!=null&&g.b[q]!=null&&em<this.limite(D)[0]+1){S.em=Math.floor(em);S.para=Math.floor(g.b[q]);/* o tempo escolhido pode já ser da seção seguinte */if(S.para>=R[S.i].fim){let j=-1;R.forEach((r,x)=>{if(S.para>=r.ini&&S.para<r.fim&&(j<0||Math.abs(x-S.i)<Math.abs(j-S.i)))j=x});if(j>=0)S.i=j;else S.para=R[S.i].ini}return}S.quando='fim';S.em=null;if(S.bi!=null&&g.b[S.bi]!=null)S.para=Math.floor(g.b[S.bi]);return}
    if(S.bi!=null&&g.b[S.bi]!=null)S.para=Math.floor(g.b[S.bi]);
    if(D.salto.quando=='compasso')while(k<g.b.length&&g.f[k]!=1)k++;let em=g.b[k]??D.pos;if(em-D.pos<sampleRate*.06){k++;if(D.salto.quando=='compasso')while(k<g.b.length&&g.f[k]!=1)k++;em=g.b[k]??em}em=Math.floor(em);if(em>=this.limite(D)[0]){D.salto.quando='fim';D.salto.em=null}else D.salto.em=em}
  // compasso pedido em S.bi: não sai da música, e acha a seção em que ele cai (a mais perto da que toca)
  cabe(D,S){const R=D.rota,c=D.gr.comp,a=R.reduce((v,r)=>Math.min(v,r.bi),1/0);let z=-1;for(const r of R)z=Math.max(z,r.bf);while(S.bi>=z)S.bi-=c;S.bi=Math.max(a,S.bi);let i=-1;R.forEach((r,j)=>{if(S.bi>=r.bi&&S.bi<r.bf&&(i<0||Math.abs(j-D.i)<Math.abs(i-D.i)))i=j});if(i>=0)S.i=i}
  // o áudio do destino já chegou do aparelho?
  chegou(D,p){for(let i=Math.max(0,Math.floor(p/BL)),z=Math.min(Math.ceil(D.n/BL)-1,Math.floor((p+4410)/BL));i<=z;i++)for(const f of D.fx)if(f.b[i]===undefined)return false;return true}
  // onde a seção atual acaba, em amostras e em batidas
  limite(D){const s=D.seg;if(!s)return[D.n,0];if(D.cont||s.fimC==null||!D.loop&&!D.salto&&D.i==D.rota.length-1)return[s.fim,s.bf];return D.pos<=s.fimC?[s.fimC,s.bfC]:[s.fimD,s.bfC+D.gr.comp]}
  pular(D,i,p){this.calar(D);for(const f of D.fx)f.cq=0;D.xf={p:D.pos,r:XF};D.entra=0;D.i=i;D.ent=i;D.cont=null;D.pos=p;D.achaBatida(p);D.disparou=false;this.port.postMessage({t:'secao',d:this.d.indexOf(D),i})}
  cruzar(A,B,s){if(!B.gr||B.toca||B.acabou)return;this.calar(A);B.toca=true;B.portaAlvo=1;B.porta=1;B.fade=0;B.fadeAlvo=1;B.fadePasso=1/(s*sampleRate);A.fadeAlvo=0;A.fadePasso=1/(s*sampleRate);A.semClick=true;A.morre=true;if(A.fade<=0){A.toca=false;A.acabou=true} /* já estava em silêncio pelo Fade */this.at=1-this.at;this.port.postMessage({t:'trocou',at:this.at})}
  toca1(b,off,g,c,ag){if(b&&g>0)this.vozes.push({b,p:-off,g,c,fim:null,ag})}
  confere(D){if(D.i<D.la||D.i>D.lz)D.la=D.lz=D.i}
  // desiste da palavra marcada para a próxima batida: a música pulou, parou ou mudou de rumo
  calar(D){D.ag=null;this.vozes=this.vozes.filter(v=>v.ag!==D||v.soou)}
  // ---------- click e guia numa batida ----------
  batida(D,k,off){const g=D.gr,f=g.f[k],s=D.seg;if(!s)return;const ct=s===D.cont;const sub=(D.bt(k+1)??D.bt(k))-D.bt(k);
    if(!D.semClick){const n=this.niv,m=n.mult;let v=f==1?n.ac:n.n;if(m==.5&&(g.comp%2?f!=1:f%2==0))v=0; /* compasso ímpar: só o tempo 1, para o click ficar regular */this.toca1(f==1?this.click.ac:this.click.n,off,v,'click');
      const q=[];if(g.terno){if(n.c||m==2)q.push([1/3,'c',n.c||n.n*.7],[2/3,'c',n.c||n.n*.7]);if(n.s)q.push([1/6,'s',n.s],[.5,'s',n.s],[5/6,'s',n.s])}else{if(m==2||n.c)q.push([.5,m==2?'n':'c',m==2?n.n:n.c]);if(n.s)q.push([.25,'s',n.s],[.75,'s',n.s])}
      for(const[x,t,v]of q)this.vozes.push({b:this.click[t]||this.click.n,p:-(off+Math.round(x*sub)),g:v,c:'click',fim:null,sub:D})}
    const sem=!this.guia.liga||D.semClick,lim=this.limite(D)[0],prox=D.bt(k+1),q=D.ag===k?null:!sem&&this.dizer(D,k);D.ag=null;if(q)this.toca1(this.voz[q[0]],off,q[1],'guia');if(sem||prox==null||D.salto&&D.salto.em!=null&&prox>=D.salto.em-.5)return;
    // a palavra da próxima batida começa um pouco antes: é a sílaba forte, e não a consoante, que cai na batida
    let w=null;if(prox<lim-.5)w=this.dizer(D,k+1);else if(!D.salto&&!(D.loop&&D.i>=D.lz)){/* primeira batida da seção que vem em seguida */const c=D.cont,R=D.rota;if(c){if(R[D.i].bi==k+1){D.cont=null;w=this.dizer(D,k+1);D.cont=c}}else if(R[D.i+1]&&R[D.i+1].bi==k+1){D.i++;w=this.dizer(D,k+1);D.i--}}const pc=w&&this.pc[w[0]]||0;if(pc>0&&pc<sub*.7){D.ag=k+1;this.toca1(this.voz[w[0]],off+Math.round(sub-pc),w[1],'guia',D)}}
  // o que a guia fala na batida k: [palavra, volume]
  dizer(D,k){const g=D.gr,R=D.rota,s=D.seg,ct=s===D.cont,bf=this.limite(D)[1];if(bf<=k)return null;let falta=bf-k,tot=bf-s.bi,px;
    // partes que seguem direto uma na outra valem como uma seção só: a guia passa por elas sem falar e avisa o que vem depois da última
    if(ct)px=R[D.i];else{let j=D.i,a=j;while(a>(D.ent||0)&&R[a].liso){a--;tot+=R[a].bf-R[a].bi}if(D.salto&&D.salto.em==null)px=R[D.salto.i];else{while(!(D.loop&&j>=D.lz)&&R[j+1]?.liso){j++;const t=((D.loop&&j>=D.lz||R[j+1])&&R[j].bfC||R[j].bf)-R[j].bi;falta+=t;tot+=t}px=D.loop&&j>=D.lz?R[D.la]:R[j+1]}}if(!px||!px.voz||px.guia===false)return null;
    const M=g.comp<3?g.comp*2:g.comp,A=this.guia.antes*M,nomeEm=ct?(tot>=2*M?2*M:0):Math.min(A,tot);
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
  mixar(D,pos,o,n,g0,g1,medir){const[bE,bD]=this.bus;const algum=D.fx.some(f=>f.solo),s=D.seg,mu=s&&s.mudas;if(s&&s.mudo)return;
    for(const f of D.fx){const on=(algum?f.solo:!f.mudo)&&!(mu&&mu.includes(f.id)),v=on?f.g:0,pl=f.pan>0?1-f.pan:1,pr=f.pan<0?1+f.pan:1;const c=medir?.12*(n/128):0;const l0=f.l,r0=f.r;f.l+=(v*pl-f.l)*c;f.r+=(v*pr-f.r)*c;if(f.l<1e-5&&v==0)f.l=0;if(f.r<1e-5&&v==0)f.r=0;if(!l0&&!r0&&!f.l&&!f.r)continue;
      let feito=0;while(feito<n){const p=pos+feito;if(p<0){feito=Math.min(n,feito-p);continue}if(p>=D.n)break;const bi=(p/BL)|0,j=p-bi*BL,m=Math.min(n-feito,BL-j,D.n-p),b=f.b[bi];
        let ev=f.sil?this.cala(f.sil,p,m,D.n):1;if(f.cq>0&&medir)ev=this.passa(f,ev,m);if(ev===0){feito+=m;continue}if(b){const V=ev===1?null:ev,rota=this.sai.fx[f.tipo];let E=bE,R=bD,oo=o+feito,mono=0;if(rota){E=this.saidas[rota[0]]||bE;R=this.saidas[rota[1]]||bD;mono=rota[2]}let pk=f.pk;
          for(let q=0;q<m;q++){const x=(feito+q)/n,ga=(V?V[q]:1)*(g0+(g1-g0)*x)*3.0517578125e-5,a=b[(j+q)*2]*ga*(l0+(f.l-l0)*x),c2=b[(j+q)*2+1]*ga*(r0+(f.r-r0)*x);if(mono)E[oo+q]+=.5*(a+c2);else{E[oo+q]+=a;R[oo+q]+=c2}const t=a<0?-a:a;if(t>pk)pk=t}f.pk=pk}
        else if(b===undefined){D.faltas++;if(D.falt.length<8&&!D.falt.includes(bi))D.falt.push(bi)}
        feito+=m}}}
  rodar(D,o,n){const outro=this.d[1-this.d.indexOf(D)];let u=0,volta=0;
    while(u<n&&D.toca){
      // posição inválida ou laço sem saída: para esta música em vez de travar o áudio inteiro
      if(++volta>400||!(D.pos>-1e12)){D.toca=false;D.acabou=true;this.port.postMessage({t:'tropeco',erro:'posição inválida'});this.port.postMessage({t:'fim',d:this.d.indexOf(D)});break}
      const s=D.seg,F=this.limite(D)[0];let lim=F-D.pos;if(D.salto&&D.salto.em!=null)lim=Math.min(lim,D.salto.em-D.pos);
      const m=Math.min(n-u,Math.max(0,Math.ceil(lim)));
      if(m>0){
        // batidas dentro do trecho
        const nb=D.gr.b.length;let b;while(D.bi<nb&&(b=D.bt(D.bi))<D.pos+m){if(b>=D.pos-.5&&(!s||b<F-.5))this.batida(D,D.bi,o+u+Math.max(0,Math.round(b-D.pos)));D.bi++}
        // portas e fades: ganho no início e no fim do trecho
        const g0=D.porta*this.curva(D.fade);if(D.porta!=D.portaAlvo){const p=m/220;D.porta=D.portaAlvo>D.porta?Math.min(1,D.porta+p):Math.max(0,D.porta-p)}
        if(D.fade!=D.fadeAlvo){const p=D.fadePasso*m;D.fade=D.fadeAlvo>D.fade?Math.min(D.fadeAlvo,D.fade+p):Math.max(D.fadeAlvo,D.fade-p);if(D.fade==D.fadeAlvo&&D.fade==0&&D.morre){D.toca=false}}
        const g1=D.porta*this.curva(D.fade);let e0=1,e1=1;if(D.entra<XF){e0=D.entra/XF;D.entra+=m;e1=Math.min(1,D.entra/XF)}
        this.mixar(D,D.pos,o+u,m,g0*e0,g1*e1,true);
        if(D.xf){const x=D.xf,r0=x.r/XF;x.r-=m;const r1=Math.max(0,x.r/XF);this.mixar(D,x.p,o+u,m,g0*r0,g1*r1,false);x.p+=m;if(x.r<=0)D.xf=null}
        D.pos+=m;u+=m;
        if(D.porta==0&&D.portaAlvo==0){D.toca=false;this.calar(D);this.vozes=this.vozes.filter(v=>v.c=='guia'||!v.sub);this.port.postMessage({t:'parou',d:this.d.indexOf(D)});break}
        // passagem automática para a próxima música
        const T=D.trans;let resta=s.fim-D.pos;for(let q=D.i+1;q<D.rota.length;q++)resta+=D.rota[q].fim-D.rota[q].ini;const ult=!D.cont&&!D.loop&&!D.salto;if(ult&&T&&!D.disparou&&(T.tipo=='sobrepor'||T.tipo=='crossfade')&&resta<=T.s*sampleRate&&outro.gr&&!outro.toca&&!outro.acabou){D.disparou=true;D.semClick=true;if(T.tipo=='crossfade')this.cruzar(D,outro,T.s);else{outro.toca=true;outro.portaAlvo=1;outro.porta=1;this.at=1-this.at;this.port.postMessage({t:'trocou',at:this.at})}}
      }
      if(D.salto&&D.salto.em!=null&&D.pos>=D.salto.em){const i=D.salto.i,p=D.salto.para??D.rota[i].ini;
        // destino ainda não lido: tenta na batida seguinte, sem perder o tempo
        if(D.salto.quando!='fim'&&!this.chegou(D,p)&&(D.salto.vez=(D.salto.vez||0)+1)<(D.salto.quando=='mesmo'?9:3)){this.marcaSalto(D);if(D.salto.em==null||D.salto.em>D.pos)continue}
        D.salto=null;if(i<D.la||i>D.lz)D.loop=0;this.pular(D,i,p);continue}
      if(s&&D.pos>=F){
        if(D.cont){const p=D.entraEm??D.rota[D.i].ini;D.entraEm=null;if(p!=D.pos){D.xf=D.cont.mudo?null:{p:D.pos,r:XF};D.pos=p;D.achaBatida(p)}D.cont=null;D.entra=0;this.port.postMessage({t:'secao',d:this.d.indexOf(D),i:D.i});continue}
        if(D.salto){const i=D.salto.i,p=D.salto.para??D.rota[i].ini;D.salto=null;if(i<D.la||i>D.lz||D.loop==1)D.loop=0;this.pular(D,i,p);continue}
        if(D.loop&&D.i>=D.lz){const a=D.la;if(D.loop==1)D.loop=0;this.pular(D,a,D.rota[a].ini);continue}
        const x=D.rota[D.i+1];if(x){if(x.ini==F){D.i++;this.port.postMessage({t:'secao',d:this.d.indexOf(D),i:D.i})}else this.pular(D,D.i+1,x.ini);continue}
        D.toca=false;D.porta=0;D.acabou=true;const era=this.d.indexOf(D)==this.at;this.port.postMessage({t:'fim',d:this.d.indexOf(D)});
        if(era&&D.trans&&D.trans.tipo=='ligar'&&outro.gr&&!outro.toca&&!outro.acabou){outro.toca=true;outro.porta=1;outro.portaAlvo=1;this.at=1-this.at;this.port.postMessage({t:'trocou',at:this.at});this.rodar(outro,o+u,n-u)}
        break}
      if(m<=0&&lim>0)break}}
  curva(x){return x>=1?1:x<=0?0:Math.sin(x*Math.PI/2)}
  // um erro num instante não pode calar o culto: registra, avisa e segue no próximo bloco
  process(_,saidas){try{return this.processa(saidas)}catch(e){for(const c of saidas[0])c.fill(0);this.erros=(this.erros||0)+1;if(this.erros<4)this.port.postMessage({t:'tropeco',erro:String(e&&e.message||e)});return true}}
  processa(saidas){const out=this.saidas=saidas[0],n=out[0].length,[bE,bD]=this.bus;bE.fill(0);bD.fill(0);
    const A=this.d[0].toca,B=this.d[1].toca,a0=this.at;if(this.d[a0].toca)this.rodar(this.d[a0],0,n);const o=1-a0;if(o==0?A:B)this.rodar(this.d[o],0,n);
    // pads
    const cp=this.can.pad,gp0=cp.g;cp.g+=(((this.mudo.pad?0:cp.a))-cp.g)*.03;for(const p of this.pads){const g0=p.g;p.g=p.alvo>p.g?Math.min(1,p.g+p.passo*n):Math.max(0,p.g-p.passo*n);const N=p.E.length;const r=this.sai.pad==this.sai.band?null:this.sai.pad;let E=bE,R=bD,mono=0;if(this.sai.padSep){E=out[this.sai.pad[0]]||bE;R=out[this.sai.pad[1]]||bD;mono=this.sai.pad[2]}
      for(let i=0;i<n;i++){const x=i/n,g=this.curva(g0+(p.g-g0)*x)*(gp0+(cp.g-gp0)*x),a=p.E[p.p]*g,b=p.D[p.p]*g;if(mono)E[i]+=.5*(a+b);else{E[i]+=a;R[i]+=b}if(++p.p>=N)p.p=0;const t=a<0?-a:a;if(t>this.md.pad)this.md.pad=t}}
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
    this.cont+=n;if(this.cont>=1280){this.cont=0;const f=D=>({toca:D.toca,pos:D.pos,i:D.i,loop:D.loop,la:D.la,lz:D.lz,salto:D.salto?{i:D.salto.i,q:D.salto.quando}:null,fade:D.fade,fadeAlvo:D.fadeAlvo,faltas:D.faltas,ver:D.ver,cont:!!D.cont,bat:D.gr?D.gr.f[Math.max(0,D.bi-1)]:0,m:D.fx.map(x=>{const v=x.pk;x.pk=0;return v})});
      this.port.postMessage({t:'st',at:this.at,q:currentTime,d:[f(this.d[0]),f(this.d[1])],md:this.md});this.pa&&this.pa.postMessage({t:'st',at:this.at,d:this.d.map(D=>({pos:D.pos,i:D.i,loop:D.loop,la:D.la,lz:D.lz,salto:D.salto?D.salto.i:null,para:D.salto?D.salto.para:null,ver:D.ver,cont:D.cont?D.cont.fim:null,falt:D.falt}))});this.md={click:0,guia:0,pad:0,master:0};for(const D of this.d){D.faltas=0;D.falt=[]}}
    return true}
}
registerProcessor('compasso-motor',Motor);
