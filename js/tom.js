// Compasso — muda tom e andamento gerando novas faixas, para o palco tocar sem processamento ao vivo.
import Fabrica from'./stretch.js';import{Leitor,Gravador}from'./nucleo-util.js';
const SR=44100;let st=null;
// Baixo: nas notas graves o motor de tom erra a altura (até 40 centésimos de semitom), porque os harmônicos ficam perto demais uns dos outros.
// Para ele, a altura muda por reamostragem, que é exata, e o motor só acerta o tempo, com uma janela maior.
const JANELA_BAIXO=[12288,3072],TP=32,FS=2048;
function filtro(r){const o=new Float32Array((FS+1)*TP),fc=Math.min(1,1/r)*.97,H=TP/2;for(let f=0;f<=FS;f++){let s=0;for(let t=0;t<TP;t++){const d=f/FS+H-1-t,a=Math.PI*d*fc,w=Math.abs(d)<H?.5+.5*Math.cos(Math.PI*d/H):0,v=(d?Math.sin(a)/a:1)*w;o[f*TP+t]=v;s+=v}for(let t=0;t<TP;t++)o[f*TP+t]/=s}return o}
export async function converter(bl,{n,faixas,semis,razao,chaveNova},prog=()=>{}){ // razao: andamento novo / antigo
  if(!st){st=await Fabrica();st._main()}
  const saida={},N=Math.round(n/razao),tot=faixas.length;
  for(let f=0;f<tot;f++){const fx=faixas[f],lt=new Leitor(bl,fx.chave,fx.id,n),gv=new Gravador(bl,chaveNova,fx.id),bat=/bateria|percussao|loop/.test(fx.id),bx=/^baixo/.test(fx.id),r=bx?2**(semis/12):1,rz=razao/r,fl=r!=1?filtro(r):null;
    if(bx)st._configure(2,...JANELA_BAIXO,0);else st._presetDefault(2,SR);st._reset();st._setTransposeSemitones(bat||bx?0:semis,8000/SR);st._setFormantSemitones(0,/voz|coro/.test(fx.id)&&Math.abs(semis)>2);st._setFormantBase(0);
    const li=st._inputLatency(),lo=st._outputLatency(),BO=8192,MI=Math.ceil(BO*Math.max(1,rz))+8,cap=Math.max(MI,BO,li+8),p=st._setBuffers(2,cap),mem=()=>st.HEAP8.buffer,ent=c=>new Float32Array(mem(),p+cap*4*c,cap),sai=c=>new Float32Array(mem(),p+cap*4*(2+c),cap);
    const por=async(a,m)=>{if(fl){const H=TP/2,i0=Math.max(0,Math.floor(a*r)-H),x=await lt.trecho(i0,Math.ceil((a+m)*r)+H+2-i0),E=ent(0),D=ent(1);for(let i=0;i<m;i++){const c=(a+i)*r,k=Math.floor(c),q=Math.round((c-k)*FS)*TP;let e=0,d=0;for(let t=0,j=2*(k-H+1-i0);t<TP;t++,j+=2){if(j<0)continue;const w=fl[q+t];e+=w*x[j];d+=w*x[j+1]}E[i]=e/32768;D[i]=d/32768}return}
      const x=await lt.trecho(a,m),E=ent(0),D=ent(1);for(let i=0;i<m;i++){E[i]=x[2*i]/32768;D[i]=x[2*i+1]/32768}};
    await por(0,li);st._seek(li,rz);let pi=li,feito=-lo,ac=0;
    while(feito<N){ac+=BO*rz;const m=Math.round(ac)-(pi-li);await por(pi,m);st._process(m,BO);pi+=m;const a=Math.max(0,-feito),z=Math.min(BO,N-feito);if(z>a)await gv.poe(sai(0),sai(1),a,z);feito+=BO;prog((f+Math.min(1,Math.max(0,feito/N)))/tot)}
    saida[fx.id]=await gv.fim()}
  return{n:N,faixas:saida}}
