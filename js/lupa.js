// Compasso — a música andando no Palco: uns segundos de perto, com a agulha parada e as seções passando por ela, na ordem em que vão ser tocadas.
import{cor,abrev,SR,acordeDe}from'./musica.js';import{cores,mistura}from'./tema.js';
const forca=new WeakMap();
// força do som a cada 10 ms, somando as faixas da banda; feita uma vez por música
function energia(m){const ch=m.faixas.map(f=>f.id+(f.picos?.length||0)).join(),u=forca.get(m);if(u?.ch==ch)return u.e;const fs=m.faixas.filter(f=>f.picos&&!/^(click|guia)/.test(f.id)),n=Math.max(0,...fs.map(f=>f.picos.length)),e=new Float32Array(n);let mx=1e-6;for(const f of fs)for(let i=0;i<f.picos.length;i++){const v=f.picos[i]/255;e[i]+=v*v*v*v}for(let i=0;i<n;i++){e[i]=Math.sqrt(e[i]);if(e[i]>mx)mx=e[i]}for(let i=0;i<n;i++)e[i]=Math.min(1,e[i]/mx*1.15);forca.set(m,{ch,e});return e}
const LACO=new Path2D('M17 3l3 3-3 3M4 11V9a3 3 0 0 1 3-3h13M7 21l-3-3 3-3M20 13v2a3 3 0 0 1-3 3H4'),ALTO=28,PE=21,AG=.24; // altura da faixa das seções e da dos acordes; onde fica a agulha
// el: a caixa. m, mt: a música e o que o motor carregou. A: {secao(k), armar(k), armado(k)}
export function lupa(el,m,mt,A){const C=el.querySelector('canvas'),x=C.getContext('2d'),R=mt.rota,g=mt.gr,E=energia(m);let W=0,H=0,pps=90,alvos=[],morto=false,ult='',ultK=null,hq=0,hd=0,med=16,ate=0;
  // onde cada seção começa, em segundos, na ordem em que toca
  const T0=[];R.reduce((t,s,k)=>(T0[k]=t,t+(s.fim-s.ini)/SR),0);
  const medir=()=>{const r=el.getBoundingClientRect(),d=Math.min(2,devicePixelRatio||1);if(!r.width||!r.height)return;W=r.width;H=r.height;if(C.width!=Math.round(W*d)||C.height!=Math.round(H*d)){C.width=Math.round(W*d);C.height=Math.round(H*d)}x.setTransform(d,0,0,d,0,0);pps=Math.max(58,Math.min(120,W/13))},ro=new ResizeObserver(medir);ro.observe(el);medir();
  const LET=(p,t)=>`${p} ${t}px Archivo,"Segoe UI",sans-serif`,laco=(p,y,on,K)=>{x.save();x.translate(p,y);if(on){x.fillStyle='#0c1116';x.beginPath();x.roundRect(-11,-10,22,20,5);x.fill()}x.strokeStyle=on?'#ffffff':'#0c1116';x.globalAlpha=on?1:.62;x.lineWidth=1.8;x.lineCap='round';x.lineJoin='round';x.scale(.62,.62);x.translate(-12,-12);x.stroke(LACO);x.restore()};
  // o que não muda com o tempo (som, cores das seções, compassos e acordes) é desenhado uma vez, em ladrilhos, e só desliza. Assim, a tela anda lisa também em computador fraco
  const L=360,LAD=new Map();let nomes=null,base='';
  // acordes na ordem em que passam, sem um cobrir o outro: [x, texto, claro]
  const poeNomes=()=>{nomes=[];x.font=LET(700,14.5);R.forEach((q,k)=>{const t0=T0[k]*pps;let ult=null,up=-1e9;const poe=(p,n,f)=>{nomes.push([p+5,n,f]);up=p+x.measureText(n).width+12};for(const ac of mt.acordes){const b=ac.b+g.o;if(b>=q.bf)break;if(b<q.bi){ult=ac;continue}const p=t0+(g.b[b]-q.ini)/SR*pps;if(ult&&b>q.bi&&p>t0+30)poe(t0,acordeDe(mt,ult),1);ult=null;if(p<up)continue;poe(p,acordeDe(mt,ac),0)}if(ult)poe(t0,acordeDe(mt,ult),1)})};
  const ladrilho=(n,k0,K,d)=>{const a=n*L/pps,z=(n+1)*L/pps,tem=T0[k0]<z&&T0[k0]+(R[k0].fim-R[k0].ini)/SR>a,ch=n+(tem?':'+k0:'');let c=LAD.get(ch);if(c){LAD.delete(ch);LAD.set(ch,c);return c}
    c=LAD.size>11?LAD.values().next().value:document.createElement('canvas');if(LAD.size>11)LAD.delete(LAD.keys().next().value);c.width=Math.ceil(L*d);c.height=Math.ceil(H*d);const y=c.getContext('2d');y.setTransform(d,0,0,d,-n*L*d,0);const yO=ALTO,hO=H-ALTO-PE,x0=n*L,x1=x0+L;
    for(let k=0;k<R.length;k++){const q=R[k],t0=T0[k],p0=t0*pps,p1=p0+(q.fim-q.ini)/SR*pps;if(p1<x0||p0>x1)continue;const c=cor(q),at=k==k0;y.fillStyle=mistura(K.f1,c,at?.26:.15);y.fillRect(p0,yO,p1-p0-1.5,H-yO);
      // som: cada coluna é o mais forte dos instantes que ela cobre
      y.fillStyle=mistura(c,'#ffffff',at?.55:.3);y.globalAlpha=at?.95:.6;const pas=3,am=hO/2-3;for(let u=Math.floor(Math.max(p0,x0)/pas)*pas;u<Math.min(p1,x1);u+=pas){const ta=u/pps;if(ta<t0)continue;const i0=Math.floor((q.ini/SR+ta-t0)*mt.r*100),i1=Math.max(i0+1,Math.floor((q.ini/SR+ta-t0+pas/pps)*mt.r*100));let v=0;for(let i=i0;i<i1;i++)if(E[i]>v)v=E[i];const h=Math.max(.8,Math.pow(v,.9)*am);y.fillRect(u,yO+hO/2-h,pas-1,h*2)}y.globalAlpha=1;
      y.fillStyle=K.escuro?'rgba(255,255,255,.17)':'rgba(16,24,31,.17)';for(let b=q.bi;b<q.bf;b++){if(g.f[b]!=1)continue;const p=p0+(g.b[b]-q.ini)/SR*pps;if(p>=x0-2&&p<=x1)y.fillRect(p,yO,1,H-yO)}}
    y.font=LET(700,14.5);y.textBaseline='middle';y.fillStyle=K.t;for(const[p,n,f]of nomes)if(p<x1&&p>x0-90){y.globalAlpha=f?.75:1;y.fillText(n,p,H-PE/2)}LAD.set(ch,c);return c};
  // s: o estado do motor; pos: amostra da versão
  // ct: a contagem, quando a banda ainda vai entrar; alvo: a amostra em que ela entra
  const desenha=(s,pos,ct,alvo)=>{if(!W||morto)return;const K=cores(),k0=s.i,s0=R[k0];if(!s0)return;/* nada mudou: poupa bateria */const ch=[pos|0,k0,W,H,K.f1,s.cont,A.marca()].join();if(ch==ult&&K===ultK)return;ult=ch;ultK=K;/* computador que não dá conta de 60 quadros por segundo: passa a 30 por um tempo, para a tela não engasgar */const hj=performance.now(),dq=hj-hq;hq=hj;if(dq<200)med+=(dq-med)*.04;if(med>20.5)ate=hj+2e4;if(hj<ate&&hj-hd<30)return;hd=hj;const d0=C.width/W,b0=[W,H,d0,K.f1,K.t,pps,document.fonts?.status].join();if(b0!=base){base=b0;LAD.clear();poeNomes()}
    const agora=T0[k0]+(pos-s0.ini)/SR,xa=W*AG,X=t=>xa+(t-agora)*pps,a=agora-xa/pps,z=agora+(W-xa)/pps;x.clearRect(0,0,W,H);alvos=[];const yO=ALTO,hO=H-ALTO-PE,fim=T0[R.length-1]+(R[R.length-1].fim-R[R.length-1].ini)/SR;
    for(let n=Math.max(0,Math.floor(a*pps/L));n*L<Math.min(z,fim)*pps;n++)x.drawImage(ladrilho(n,k0,K,d0),Math.round(X(n*L/pps)*d0)/d0,0,L,H);
    x.textBaseline='middle';x.textAlign='left';for(let k=0;k<R.length;k++){const q=R[k],t0=T0[k],t1=t0+(q.fim-q.ini)/SR;if(t1<a||t0>z)continue;const c=cor(q),p0=X(t0),p1=X(t1),l=Math.max(0,p0),d=Math.min(W,p1);
      // a seção: cor cheia e letra escura, com o laço à direita. O nome não some enquanto ela está passando
      x.fillStyle=c;x.beginPath();x.roundRect(p0,0,p1-p0-1.5,ALTO-2,[4,4,0,0]);x.fill();const arm=A.armado(k),cabe=d-l>74;if(cabe){laco(Math.min(W-16,p1-16),ALTO/2-1,arm,K);alvos.push([Math.min(W-34,p1-36),Math.min(W,p1),k,1])}alvos.push([p0,p1,k,0]);
      x.save();x.beginPath();x.rect(l+2,0,Math.max(0,d-l-(cabe?34:4)),ALTO);x.clip();x.fillStyle='#0c1116';x.font=LET(750,15.5);const nm=q.aviso?`${q.nome}: ${q.aviso}`:q.nome;x.fillText(d-l>46?nm:abrev(q),l+9,ALTO/2);x.restore()}
    // a contagem: um traço e um número em cada batida até a entrada
    if(ct&&ct.bf>ct.bi){const n=ct.bf-ct.bi,t1=T0[k0]+(alvo-s0.ini)/SR,d=(ct.fim-ct.ini)/SR/n;x.textAlign='center';for(let q=0;q<n;q++){const p=X(t1-(n-q)*d),f=ct.f0!=null?(ct.f0+q)%ct.comp:((ct.bi+q-g.o)%g.comp+g.comp)%g.comp;if(p<-20||p>W)continue;x.fillStyle=K.f1;x.fillRect(p,0,d*pps+1,yO+hO+PE);x.fillStyle=K.t;x.globalAlpha=f?.28:.7;x.fillRect(p,yO,2,H-yO);x.globalAlpha=f?.5:.95;x.font=LET(750,Math.min(46,hO*.42));x.fillText(f+1,p+d*pps/2,yO+hO/2);x.globalAlpha=1}x.textAlign='left'}
    // agulha
    x.fillStyle='#ffffff';if(!K.escuro)x.fillStyle='#10181f';x.fillRect(xa-1.25,0,2.5,H);x.beginPath();x.moveTo(xa-7,0);x.lineTo(xa+7,0);x.lineTo(xa,9);x.fill()};
  const acha=e=>{const r=el.getBoundingClientRect(),u=e.clientX-r.left,y=e.clientY-r.top;return alvos.find(([a,z,,l])=>(!l||y<ALTO+8)&&u>=a&&u<=z)};
  el.onclick=e=>{const q=acha(e);if(q)q[3]?A.armar(q[2]):A.secao(q[2])};el.onpointermove=e=>{const q=acha(e);el.title=!q?'':q[3]?A.armado(q[2])?'Não repetir mais esta seção':'Repetir esta seção quando chegar nela':'Ir para '+R[q[2]].nome};
  return{desenha,fecha(){morto=true;ro.disconnect();el.onclick=el.onpointermove=null}}}
