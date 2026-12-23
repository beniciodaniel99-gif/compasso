// Compasso — música de demonstração. Composição própria, sintetizada na hora: nada de gravação de terceiros.
const SR=44100;
const NOTA=n=>440*Math.pow(2,(n-69)/12);
// acordes: [baixo, notas do acorde] em números MIDI
const AC={D:[38,[62,66,69,74]],A:[33,[61,64,69,73]],Bm:[35,[62,66,71,74]],G:[31,[62,67,71,74]],Em:[40,[64,67,71,76]],F:[41,[60,65,69,72]],C:[36,[60,64,67,72]],Am:[33,[60,64,69,72]]};
export const ROTEIRO_DEMO=[['introducao','Introdução',4,['D','G','Bm','A'],.35],['verso1','Verso 1',8,['D','A','Bm','G'],.5],['prerefrao','Pré-refrão',4,['Em','G','A','A'],.7],['refrao','Refrão',8,['G','D','A','Bm'],1],['instrumental','Instrumental',4,['D','G','Bm','A'],.8],['ponte','Ponte',8,['Bm','G','D','A'],.6],['refrao','Refrão',8,['G','D','A','Bm'],1],['final','Final',4,['D','G','D','D'],.3]];
function semente(s){return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296*2-1}}
export function gerarDemo({bpm=74,roteiro=ROTEIRO_DEMO,comp=4,inicio=0.35,terno=false}={},progresso){
  const q=60/bpm,compassos=roteiro.reduce((a,s)=>a+s[2],0),dur=inicio+compassos*comp*q+3,N=Math.ceil(dur*SR);
  const nova=()=>[new Float32Array(N),new Float32Array(N)],voz=nova(),bat=nova(),bx=nova(),gt=nova(),pn=nova(),ou=nova(),R=semente(7);
  const soma=(f,t,i,v,p=0)=>{if(i<N&&i>=0){f[0][i]+=v*(1-Math.max(0,p));f[1][i]+=v*(1+Math.min(0,p))}};
  const bumbo=(t,g)=>{const a=t*SR|0;let f=0;for(let i=0;i<SR*.32;i++){const s=i/SR;f+=2*Math.PI*(46+110*Math.exp(-s*38))/SR;soma(bat,0,a+i,(Math.sin(f)*Math.exp(-s*11)+R()*.25*Math.exp(-s*400))*.8*g)}};
  const caixa=(t,g)=>{const a=t*SR|0;let l=0;for(let i=0;i<SR*.22;i++){const s=i/SR,r=R();l+=.45*(r-l);soma(bat,0,a+i,((r-l)*.55*Math.exp(-s*20)+Math.sin(2*Math.PI*188*s)*.4*Math.exp(-s*28))*.6*g)}};
  const chimbal=(t,g,ab)=>{const a=t*SR|0;let l=0;for(let i=0;i<SR*(ab?.35:.05);i++){const s=i/SR,r=R();l+=.75*(r-l);soma(bat,0,a+i,(r-l)*.35*Math.exp(-s*(ab?10:70))*g,.25)}};
  const prato=(t,g)=>{const a=t*SR|0;let l=0;for(let i=0;i<SR*1.8;i++){const s=i/SR,r=R();l+=.6*(r-l);soma(bat,0,a+i,(r-l)*.3*Math.exp(-s*2.4)*g,-.3)}};
  const corda=(f,t,d,freq,g,brilho,pan,deca)=>{const a=t*SR|0,n=Math.min(N-a,d*SR|0);let lp=0,p1=0,p2=.3;const c=1-Math.exp(-2*Math.PI*brilho/SR);
    for(let i=0;i<n;i++){const s=i/SR;p1+=freq/SR;p2+=freq*1.003/SR;const w=(p1%1)*2-1+((p2%1)*2-1)*.6;lp+=c*(w-lp);const e=Math.min(1,s*180)*Math.exp(-s*deca)*Math.min(1,(d-s)*40);soma(f,0,a+i,lp*e*g,pan)}};
  const piano=(t,d,freq,g,pan)=>{const a=t*SR|0,n=Math.min(N-a,(d+.5)*SR|0);for(let i=0;i<n;i++){const s=i/SR,e=Math.min(1,s*400)*Math.exp(-s*2.2)*(s>d?Math.exp(-(s-d)*14):1);const w=2*Math.PI*freq*s;soma(pn,0,a+i,(Math.sin(w)+.45*Math.sin(2*w)*Math.exp(-s*2)+.22*Math.sin(3*w)*Math.exp(-s*4)+.1*Math.sin(5*w)*Math.exp(-s*8))*e*g,pan)}};
  const cama=(t,d,ns,g)=>{const a=t*SR|0,n=Math.min(N-a,(d+.6)*SR|0);ns.forEach((m,k)=>{const f=NOTA(m);let l=0,p=k*.21,q2=k*.37;for(let i=0;i<n;i++){const s=i/SR;p+=f*.998/SR;q2+=f*1.003/SR;const w=(p%1)+(q2%1)-1;l+=.045*(w-l);const e=Math.min(1,s/.5)*(s>d?Math.max(0,1-(s-d)/.6):1);soma(ou,0,a+i,l*e*g,k%2?.5:-.5)}})};
  const canto=(t,d,freq,g)=>{const a=t*SR|0,n=Math.min(N-a,d*SR|0);let ph=0;const F=[[700,.9],[1150,.55],[2700,.2]],st=F.map(()=>[0,0]);
    for(let i=0;i<n;i++){const s=i/SR,v=freq*(1+.006*Math.sin(2*Math.PI*5.4*s)*Math.min(1,s*3));ph+=v/SR;const x=((ph%1)<.35?1:-.5)+R()*.06;let y=0;F.forEach(([fc,ga],k)=>{const w=2*Math.sin(Math.PI*fc/SR),z=st[k];z[0]+=w*z[1];const hp=x-z[0]-.12*z[1];z[1]+=w*hp;y+=z[1]*ga});
      soma(voz,0,a+i,y*g*.16*Math.min(1,s*14)*Math.min(1,(d-s)*10))}};
  let c=0;const secoes=[],acordes=[];
  roteiro.forEach(([id,nome,nc,prog,en],k)=>{secoes.push({id,nome,compasso:c});const T0=inicio+c*comp*q;
    if(en>=.8)prato(T0,en);
    for(let b=0;b<nc;b++){const t=T0+b*comp*q,ch=prog[b%prog.length],[rb,ns]=AC[ch];acordes.push({compasso:c+b,nome:ch});const fim=b==nc-1,ult=k==roteiro.length-1&&fim;
      // bateria
      if(en>.4)for(let s=0;s<comp;s++){const u=t+s*q;if(s==0||(en>=.8&&s==2))bumbo(u,en);if(s==2&&en<.8)bumbo(u+(terno?2*q/3:q/2),.7*en);if(comp==4?s%2==1:s==1)caixa(u,en*(en>=.8?1:.6));const nd=terno?3:2;for(let j=0;j<nd;j++)chimbal(u+j*q/nd,(j?.55:.9)*en,en>=1&&j==1);if(fim&&s==comp-1&&en<1)for(let j=1;j<(terno?3:4);j++)caixa(u+j*q/(terno?3:4),.5+.12*j)}
      else if(b%2==0)chimbal(t,.4,1);
      // baixo
      if(en>.4){const f=NOTA(rb);const pad=terno?(en>=.8?[0,1,5/3,2,3,11/3]:[0,2]):en>=.8?[0,1,1.5,2,3,3.5]:[0,2.5];pad.filter(x=>x<comp).forEach((x,i)=>corda(bx,t+x*q,(en>=.8?.9:1.9)*q*(i?.8:1),f,.42*en+.12,480,0,1.2))}
      // guitarra com eco em colcheia pontuada
      if(en!=.5)(terno?[0,1/3,2/3,1,5/3,2,8/3,3]:[0,.75,1.5,2.25,3]).filter(x=>x<comp).forEach((x,i)=>{const f=NOTA(ns[(i*2+b)%4]+12);(terno?[0,1/3,2/3]:[0,.75,1.5]).forEach((e,j)=>corda(gt,t+(x+e)*q,.5,f,.16*en*Math.pow(.45,j),2600,j%2?.6:-.4,6))});
      // teclas
      (en>=.8?[0,1,2,3]:[0,2]).filter(x=>x<comp).forEach(x=>ns.forEach((m,i)=>piano(t+x*q,(en>=.8?.95:1.9)*q,NOTA(m),(x?.075:.1)*(.6+.5*en),(i-1.5)*.2)));
      piano(t,comp*q*.95,NOTA(rb+12),.09,0);
      cama(t,comp*q,[ns[0]-12,ns[1],ns[2]],.16+.12*en);
      // voz: melodia simples sobre o acorde
      if(!/introducao|instrumental|final/.test(id)){const mel=en>=1?[[0,1,3],[1,terno?2/3:.5,2],[terno?5/3:1.5,1,3],[terno?8/3:2.5,1.3,1]]:[[terno?1/3:.5,.9,1],[terno?4/3:1.5,.5,0],[2,1.6,2]];mel.filter(m=>m[0]<comp).forEach(([x,d,i])=>canto(t+x*q,d*q,NOTA(ns[(i+(b%4==3?1:0))%4]-(en>=1?0:0)),.55+.35*en))}
    }
    c+=nc;progresso&&progresso(c/compassos)});
  const f={voz,bateria:bat,baixo:bx,guitarra:gt,teclas:pn,outros:ou};const eq={voz:.6,bateria:1.7,baixo:.9,guitarra:2.4,teclas:1.2,outros:.9};for(const k in f)for(const ch of f[k])for(let i=0;i<N;i++)ch[i]*=eq[k];let pico=0;for(let i=0;i<N;i+=3){let s=0;for(const k in f)s+=f[k][0][i];pico=Math.max(pico,Math.abs(s))}
  const g=.85/pico;for(const k in f)for(const ch of f[k])for(let i=0;i<N;i++)ch[i]*=g;
  return{faixas:f,n:N,bpm,comp,inicio,secoes,acordes,dur}}
