// Compasso — sons gerados por conta: timbres de click e as notas do pad.
const SR=44100;
const bip=(dur,fn)=>{const n=dur*SR|0,a=new Float32Array(n);for(let i=0;i<n;i++)a[i]=fn(i/SR,i);return a};
const rui=()=>Math.random()*2-1,sen=(f,t)=>Math.sin(2*Math.PI*f*t);
const ton=(f,d,h=0)=>bip(d*6,t=>(sen(f,t)+h*sen(f*2.76,t)*Math.exp(-t/d*3))*Math.exp(-t/d)*Math.min(1,t*4000));
export const CLICKS={
  madeira:{nome:'Madeira',f:()=>({ac:ton(1980,.016,.6),n:ton(1480,.015,.5),c:ton(1050,.011,.3),s:ton(860,.008,.2)})},
  digital:{nome:'Digital',f:()=>({ac:ton(1760,.022),n:ton(1175,.02),c:ton(880,.013),s:ton(698,.01)})},
  cowbell:{nome:'Cowbell',f:()=>{const c=(a,b,d)=>bip(d*5,t=>(Math.sign(sen(a,t))*.5+Math.sign(sen(b,t))*.5)*Math.exp(-t/d)*Math.min(1,t*4000)*.7);return{ac:c(845,1260,.045),n:c(560,845,.04),c:c(560,845,.018),s:c(470,700,.012)}}},
  baqueta:{nome:'Baqueta',f:()=>{const b=(f,d,g)=>{let z1=0,z2=0;const r=.93,c=2*r*Math.cos(2*Math.PI*f/SR);const a=bip(.09,t=>{const x=rui()*Math.exp(-t/d*2.5)+(t<.0005?2:0),y=x+c*z1-r*r*z2;z2=z1;z1=y;return y});let m=0;for(const v of a)m=Math.max(m,Math.abs(v));return a.map(v=>v/m*g)};return{ac:b(2900,.008,1),n:b(2200,.007,.9),c:b(1800,.004,.8),s:b(1500,.003,.7)}}},
  suave:{nome:'Suave',f:()=>({ac:ton(1046,.05),n:ton(784,.045),c:ton(587,.03),s:ton(523,.02)})}
};
export function gerarClick(id){const c=(CLICKS[id]||CLICKS.madeira).f();for(const k in c){let m=0;for(const v of c[k])m=Math.max(m,Math.abs(v));for(let i=0;i<c[k].length;i++)c[k][i]*=.9/m}return c}
export const PADS={quente:'Quente',cordas:'Cordas',brilho:'Brilho',orgao:'Órgão'};
// O pad é um acorde: primeira, terça e quinta. Cada nota tem o próprio laço de som, e o motor toca cada laço na altura pedida: trocar de tom, ou subir uma nota só, não espera nada.
// Os três laços saem no tom de Si (B2); a terça, maior e uma oitava acima, para o grave não embolar.
// Laço perfeito: toda frequência completa ciclos inteiros dentro do laço; o reverb roda duas voltas e fica a segunda.
export const PAD_BASE=11,PAD_NOTAS=[0,4,7];
export function gerarNotas(tipo='quente',T=14){const N=T*SR|0,q=f=>Math.round(f*T)/T,P=2*Math.PI,f0=440*Math.pow(2,-22/12),et=n=>f0*Math.pow(2,n/12),forte={quente:.5,cordas:.443,brilho:.585,orgao:.468}[tipo]||.5;
  // o que cada papel soa: semitons acima da fundamental e a força de cada um. No Brilho, também umas notas finas bem em cima
  const PAPEL=[[[0,.9],[12,.7],[24,.34]],[[16,.46],[28,.2]],[[7,.55],[19,.42]]],FINAS=[[24,36],[28],[31,43]];
  return PAPEL.map((pp,k)=>{const E=new Float32Array(N),D=new Float32Array(N);let s=k*7919+tipo.length*977+13;const R=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296};
    const voz=(f,g,p,serra,lfo)=>{f=q(f);const inc=f/SR,la=P*q(lfo||.07+R()*.1)/SR,cl=Math.cos(la),sl=Math.sin(la),gl=g*Math.SQRT1_2*Math.sqrt(1-p)*1.2,gr=g*Math.SQRT1_2*Math.sqrt(1+p)*1.2,cw=Math.cos(P*inc),sw=Math.sin(P*inc);let ph=R(),l=P*R(),x=Math.cos(l),y=Math.sin(l),u=Math.cos(P*ph),v=Math.sin(P*ph);
      for(let i=0;i<N;i++){let w;if(serra){ph+=inc;if(ph>=1)ph-=1;w=2*ph-1}else{const t=u*cw-v*sw;v=u*sw+v*cw;u=t;w=v}const m=.72+.28*y,t=x*cl-y*sl;y=x*sl+y*cl;x=t;E[i]+=w*m*gl;D[i]+=w*m*gr}};
    if(tipo=='orgao')for(const[n,g]of pp)for(const[h,a]of[[.5,.5],[1,1],[1.5,.4],[2,.55],[3,.2],[4,.18]])voz(et(n)*h,g*a*.35,(R()-.5)*.8,false,.8+R()*.1);
    else{const nd=tipo=='brilho'?2:3;for(const[n,g]of pp)for(let j=0;j<nd;j++)voz(et(n)*(1+(j-1)*.0032+(R()-.5)*.001),g*.36,(j-1)*.7||.1,true);if(tipo=='brilho')for(const n of FINAS[k])voz(et(n),.085,(R()-.5)*1.6,false,.1+R()*.25)}
    if(!k)voz(f0*.5,.5,0,false);
    // filtro passa-baixa com respiração lenta
    if(tipo!='orgao')for(const c of[E,D]){let a=0,b=0;const base={quente:520,cordas:1500,brilho:900}[tipo],lf=q(.07),fi=c==E?0:.3;for(let v=0;v<2;v++)for(let i=0;i<N;){const f=1-Math.exp(-P*base*(1+.35*Math.sin(P*(lf*i/SR+fi)))/SR);for(const z=Math.min(N,i+64);i<z;i++){a+=f*(c[i]-a);b+=f*(a-b);if(v)c[i]=b}}}
    // reverberação simples: 6 atrasos realimentados com mistura
    const L=[1687,1933,2179,2437,2707,3109].map(x=>x*1.6|0),B=L.map(n=>new Float32Array(n)),I=[0,0,0,0,0,0],lp=[0,0,0,0,0,0],y=new Float64Array(6);
    const oE=new Float32Array(N),oD=new Float32Array(N);for(let v=0;v<2;v++)for(let i=0;i<N;i++){const x=(E[i]+D[i])*.18;let so=0;for(let j=0;j<6;j++)so+=y[j]=B[j][I[j]];so/=3;for(let j=0;j<6;j++){lp[j]+=.38*((y[j]-so)*.86-lp[j]);B[j][I[j]]=x+lp[j];if(++I[j]>=L[j])I[j]=0}if(v){oE[i]=y[0]-y[2]+y[4];oD[i]=y[1]-y[3]+y[5]}}
    let m=0;for(let i=0;i<N;i++){E[i]=E[i]*.62+oE[i]*.55;D[i]=D[i]*.62+oD[i]*.55;m=Math.max(m,Math.abs(E[i]),Math.abs(D[i]))}
    // 16 bits, metade da memória; três amostras de sobra nas pontas, para o motor afinar sem olhar onde o laço fecha
    const c16=a=>{const o=new Int16Array(N+3),f=32000/m;for(let i=-1;i<N+2;i++)o[i+1]=Math.round(a[(i+N)%N]*f);return o};return{E:c16(E),D:c16(D),g:m*forte/32000}})}
