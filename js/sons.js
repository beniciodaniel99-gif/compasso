// Compasso — sons gerados por conta: timbres de click e camas de pad nos 12 tons.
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
// Laço perfeito: toda frequência completa ciclos inteiros dentro do laço; o reverb roda duas voltas e fica a segunda.
export function gerarPad(raiz,tipo='quente',T=14){
  const N=T*SR|0,E=new Float32Array(N),D=new Float32Array(N),q=f=>Math.round(f*T)/T,f0=440*Math.pow(2,((raiz<5?raiz+12:raiz)-9-24)/12); // entre F2 e E3
  let s=raiz*977+13;const R=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296};
  const voz=(f,g,p,serra,lfo)=>{f=q(f);const fi=R(),la=q(lfo||.07+R()*.1),lf=R();let ph=fi;const gl=g*Math.SQRT1_2*Math.sqrt(1-p)*1.2,gr=g*Math.SQRT1_2*Math.sqrt(1+p)*1.2;for(let i=0;i<N;i++){ph=(fi+f*i/SR)%1;const w=serra?2*ph-1:Math.sin(2*Math.PI*ph),m=.72+.28*Math.sin(2*Math.PI*(la*i/SR+lf));E[i]+=w*m*gl;D[i]+=w*m*gr}};
  const notas=[[1,.9],[1.5,.55],[2,.7],[3,.42],[4,.34]];
  if(tipo=='orgao')for(const[r,g]of notas)for(const[h,a]of[[.5,.5],[1,1],[1.5,.4],[2,.55],[3,.2],[4,.18]])voz(f0*r*h,g*a*.35,(R()-.5)*.8,false,.8+R()*.1);
  else{const nd=tipo=='brilho'?2:3;for(const[r,g]of notas)for(let k=0;k<nd;k++)voz(f0*r*(1+(k-1)*.0032+(R()-.5)*.001),g*.36,(k-1)*.7||.1,true);
    if(tipo=='brilho')for(const r of[4,6,8,9,12])voz(f0*r,.085,(R()-.5)*1.6,false,.1+R()*.25);
    voz(f0*.5,.5,0,false)}
  // filtro passa-baixa com respiração lenta
  if(tipo!='orgao')for(const c of[E,D]){let a=0,b=0;const base={quente:520,cordas:1500,brilho:900}[tipo],lf=q(.07),fi=c==E?0:.3;for(let v=0;v<2;v++)for(let i=0;i<N;i++){const k=1-Math.exp(-2*Math.PI*base*(1+.35*Math.sin(2*Math.PI*(lf*i/SR+fi)))/SR);a+=k*(c[i]-a);b+=k*(a-b);if(v)c[i]=b}}
  // reverberação simples: 6 atrasos realimentados com mistura
  const L=[1687,1933,2179,2437,2707,3109].map(x=>x*1.6|0),bf=L.map(n=>new Float32Array(n)),ix=L.map(()=>0),lp=L.map(()=>0),oE=new Float32Array(N),oD=new Float32Array(N);
  for(let v=0;v<2;v++)for(let i=0;i<N;i++){const x=(E[i]+D[i])*.18;let so=0;const y=[];for(let k=0;k<6;k++){const o=bf[k][ix[k]];y.push(o);so+=o}for(let k=0;k<6;k++){const fb=(y[k]-so/3)*.86;lp[k]+=.38*(fb-lp[k]);bf[k][ix[k]]=x+lp[k];if(++ix[k]>=L[k])ix[k]=0}if(v){oE[i]=y[0]-y[2]+y[4];oD[i]=y[1]-y[3]+y[5]}}
  let p=0;for(let i=0;i<N;i++){E[i]=E[i]*.62+oE[i]*.55;D[i]=D[i]*.62+oD[i]*.55;p=Math.max(p,Math.abs(E[i]),Math.abs(D[i]))}const g=.5/p;for(let i=0;i<N;i++){E[i]*=g;D[i]*=g}return[E,D]}
