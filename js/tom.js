// Compasso — muda tom e andamento gerando novas faixas, para o palco tocar sem processamento ao vivo.
// Cada linha faz um trecho de uma faixa, bloco a bloco, a partir de qualquer ponto: a música já toca enquanto o resto é feito.
import Fabrica from'./stretch.js';import{Leitor,Gravador,BL}from'./nucleo-util.js';import*as bd from'./dados.js';import{EMENDA,GUARDA,primeiro}from'./preparo-util.js';
const SR=44100,BO=8192;
// Baixo: nas notas graves o motor de tom erra a altura (até 40 centésimos de semitom), porque os harmônicos ficam perto demais uns dos outros.
// Para ele, a altura muda por reamostragem, que é exata, e o motor só acerta o tempo, com uma janela maior.
const JANELA_BAIXO=[12288,3072],TP=32,FS=2048,FILTROS=new Map();
function filtro(r){const ch=r.toFixed(9);if(FILTROS.has(ch))return FILTROS.get(ch);const o=new Float32Array((FS+1)*TP),fc=Math.min(1,1/r)*.97,H=TP/2;for(let f=0;f<=FS;f++){let s=0;for(let t=0;t<TP;t++){const d=f/FS+H-1-t,a=Math.PI*d*fc,w=Math.abs(d)<H?.5+.5*Math.cos(Math.PI*d/H):0,v=(d?Math.sin(a)/a:1)*w;o[f*TP+t]=v;s+=v}for(let t=0;t<TP;t++)o[f*TP+t]/=s}FILTROS.set(ch,o);return o}
// o motor de tom lembra a fase do som que está fazendo: cada linha tem o seu, e os que sobram servem às próximas
const livres=[];export async function motores(q){while(livres.length<q){const st=await Fabrica();st._main();livres.push(st)}}
export class Linha{
  // n: amostras da gravação; N: da versão nova; a, z: de onde a onde esta linha vale. Com z antes do fim, ela se emenda na linha que começa em z
  constructor(bl,{faixa,chave,chaveNova,n,N,semis,razao,a=0,z=N}){Object.assign(this,{bl,faixa,chaveNova,n,N,a,z});const bat=/bateria|percussao|loop/.test(faixa),bx=/^baixo/.test(faixa),r=bx?2**(semis/12):1;this.r=r;this.rz=razao/r;this.fl=r!=1?filtro(r):null;this.bx=bx;this.semis=bat||bx?0:semis;this.voz=/voz|coro/.test(faixa)&&Math.abs(semis)>2;/* trecho do medley que fica no tom e no andamento da gravação: o som é copiado, sem passar pelo motor de tom */this.cru=!semis&&razao==1;
    this.lt=new Leitor(bl,chave,faixa,n);this.s0=primeiro(a)*BL;this.gv=new Gravador(bl,chaveNova,faixa,this.s0);this.fim=z<N?z-GUARDA:N;/* blocos em que a emenda cai, já feitos pela linha seguinte */this.e0=primeiro(z<N?z:0);this.e1=Math.floor((z-GUARDA-1)/BL);this.pode=z>=N;this.acabou=false}
  // passa a acabar em a, onde outra linha vai começar. Não dá mais se ela já chegou perto
  corta(a){const c=primeiro(a);if(this.acabou||this.viz||this.gv.i+2>c||(this.feito??-1)+BL>a-GUARDA-EMENDA)return false;this.z=a;this.fim=a-GUARDA;this.e0=c;this.e1=Math.floor((a-GUARDA-1)/BL);this.pode=false;return true}
  // blocos já gravados: [início, até]
  get de(){return this.s0/BL}get ate(){return this.gv.fila.length?this.gv.fila[0][0][2]:this.gv.i}
  async liga(){if(this.cru){this.cE=new Float32Array(BO);this.cD=new Float32Array(BO);this.feito=this.s0;return}if(!livres.length)await motores(1);const st=this.st=livres.pop();if(this.bx)st._configure(2,...JANELA_BAIXO,0);else st._presetDefault(2,SR);st._reset();st._setTransposeSemitones(this.semis,8000/SR);st._setFormantSemitones(0,this.voz);st._setFormantBase(0);
    const li=st._inputLatency(),jan=st._blockSamples()+st._intervalSamples(),rz=this.rz,t0=Math.max(0,this.s0-2*st._blockSamples()),L=t0?jan:li;this.cap=Math.max(Math.ceil(BO*Math.max(1,rz))+8,BO,L+8);this.p=st._setBuffers(2,this.cap);
    // começa um pouco antes do ponto pedido, para o som já estar formado quando ele chegar
    const base=Math.round(t0*rz);await this.poe(base+li-L,L);st._seek(L,rz);this.pi=base+li;this.pi0=this.pi;this.ac=0;this.feito=t0-st._outputLatency()}
  ent(c){return new Float32Array(this.st.HEAP8.buffer,this.p+this.cap*4*c,this.cap)}
  sai(c){return new Float32Array(this.st.HEAP8.buffer,this.p+this.cap*4*(2+c),this.cap)}
  // lê m amostras da gravação a partir de a e põe na entrada do motor. Som abaixo de −72 dB vira silêncio, que o motor pula
  async poe(a,m){const{fl,r,lt}=this;if(fl){const H=TP/2,i0=Math.max(0,Math.floor(a*r)-H),x=await lt.trecho(i0,Math.max(0,Math.ceil((a+m)*r)+H+2-i0)),E=this.ent(0),D=this.ent(1),n=x.length;for(let i=0;i<m;i++){const c=(a+i)*r;if(c<-H){E[i]=D[i]=0;continue}const k=Math.floor(c),q=Math.round((c-k)*FS)*TP;let e=0,d=0;for(let t=0,j=2*(k-H+1-i0);t<TP;t++,j+=2){if(j<0||j>=n)continue;const w=fl[q+t];e+=w*x[j];d+=w*x[j+1]}E[i]=e/32768;D[i]=d/32768}return}
    const x=await lt.trecho(a,m),E=this.ent(0),D=this.ent(1);let q=0;for(let i=0;i<2*m;i++){const v=x[i];if(v>8||v<-8){q=1;break}}if(!q){E.fill(0,0,m);D.fill(0,0,m);return}for(let i=0;i<m;i++){E[i]=x[2*i]/32768;D[i]=x[2*i+1]/32768}}
  // o que a linha seguinte já fez nos blocos da emenda
  async vizinha(){const q=(this.e1-this.e0+1)*BL,E=new Float32Array(q),D=new Float32Array(q);for(let i=this.e0;i<=this.e1;i++){const ab=await bd.ler('blocos',[this.chaveNova,this.faixa,i]);if(!ab)continue;const m=Math.min(BL,this.N-i*BL),x=this.bl.abre(ab,m),o=(i-this.e0)*BL;for(let k=0;k<m;k++){E[o+k]=x[2*k]/32767;D[o+k]=x[2*k+1]/32767}}return this.viz={o:this.e0*BL,E,D}}
  // faz um bloco da versão nova. Devolve 'anda', 'espera' (a linha seguinte ainda não chegou à emenda) ou 'fim'
  async passo(lote=1){if(this.acabou)return'fim';if(!this.st&&!this.cE)await this.liga();const{st,gv,s0,fim,N,z}=this,x0=z<N?fim-EMENDA:1e18,alvo=gv.i+1;
    while(gv.i<alvo&&this.feito<fim){if(this.feito+BO>x0&&!this.viz){if(!this.pode){await gv.salva();return'espera'}await this.vizinha()}
      if(this.cru){const x=await this.lt.trecho(this.feito,BO),E=this.cE,D=this.cD;for(let i=0;i<BO;i++){E[i]=x[2*i]/32767;D[i]=x[2*i+1]/32767}}else{this.ac+=BO*this.rz;const m=Math.round(this.ac)-(this.pi-this.pi0);await this.poe(this.pi,m);st._process(m,BO);this.pi+=m}const a=Math.max(0,s0-this.feito),b=Math.min(BO,fim-this.feito);
      if(b>a){const E=this.cru?this.cE:this.sai(0),D=this.cru?this.cD:this.sai(1),v=this.viz;if(v)for(let i=Math.max(a,x0-this.feito);i<b;i++){const p=this.feito+i,w=(p-x0)/EMENDA*Math.PI/2,c=Math.cos(w),s=Math.sin(w);E[i]=E[i]*c+v.E[p-v.o]*s;D[i]=D[i]*c+v.D[p-v.o]*s}await gv.poe(E,D,a,b)}this.feito+=BO}
    if(this.feito<fim){if(gv.fila.length>=lote)await gv.salva();return'anda'}
    // depois da emenda, o resto do bloco é o da linha seguinte
    if(z<N){const v=this.viz||await this.vizinha();await gv.poe(v.E,v.D,fim-v.o,Math.min(v.E.length,N-v.o))}
    this.faixas=await gv.fim();this.acabou=true;this.solta();return'fim'}
  solta(){if(this.st){livres.push(this.st);this.st=null}}
}
