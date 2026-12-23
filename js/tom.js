// Compasso — muda tom e andamento gerando novas faixas, para o palco tocar sem processamento ao vivo.
import Fabrica from'./stretch.js';import{Leitor,Gravador}from'./nucleo-util.js';
const SR=44100;let st=null;
export async function converter(bl,{n,faixas,semis,razao,chaveNova},prog=()=>{}){ // razao: andamento novo / antigo
  if(!st){st=await Fabrica();st._main()}
  const saida={},N=Math.round(n/razao),tot=faixas.length;
  for(let f=0;f<tot;f++){const fx=faixas[f],lt=new Leitor(bl,fx.chave,fx.id,n),gv=new Gravador(bl,chaveNova,fx.id),bat=/bateria|percussao|loop/.test(fx.id);
    st._presetDefault(2,SR);st._reset();st._setTransposeSemitones(bat?0:semis,8000/SR);st._setFormantSemitones(0,/voz|coro/.test(fx.id)&&Math.abs(semis)>2);st._setFormantBase(0);
    const li=st._inputLatency(),lo=st._outputLatency(),BO=8192,MI=Math.ceil(BO*Math.max(1,razao))+8,cap=Math.max(MI,BO,li+8),p=st._setBuffers(2,cap),mem=()=>st.HEAP8.buffer,ent=c=>new Float32Array(mem(),p+cap*4*c,cap),sai=c=>new Float32Array(mem(),p+cap*4*(2+c),cap);
    const por=async(a,m)=>{const x=await lt.trecho(a,m),E=ent(0),D=ent(1);for(let i=0;i<m;i++){E[i]=x[2*i]/32768;D[i]=x[2*i+1]/32768}};
    await por(0,li);st._seek(li,razao);let pi=li,feito=-lo,ac=0;
    while(feito<N){ac+=BO*razao;const m=Math.round(ac)-(pi-li);await por(pi,m);st._process(m,BO);pi+=m;const a=Math.max(0,-feito),z=Math.min(BO,N-feito);if(z>a)await gv.poe(sai(0),sai(1),a,z);feito+=BO;prog((f+Math.min(1,Math.max(0,feito/N)))/tot)}
    saida[fx.id]=await gv.fim()}
  return{n:N,faixas:saida}}
