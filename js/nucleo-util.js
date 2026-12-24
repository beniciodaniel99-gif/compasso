// Compasso — carrega o núcleo em WebAssembly e lê/grava blocos de áudio comprimidos sem perda.
import{Nucleo}from'./redes.js';import*as bd from'./dados.js';
export const BL=65536;
let rapido=null;
// o navegador aceita a instrução de multiplicar-e-somar (mais rápida)?
export function temFMA(){return rapido??=WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,19,1,17,0,65,0,253,17,65,0,253,17,65,0,253,17,253,133,2,11]))}
export async function novoNucleo(){const r=await fetch(new URL(temFMA()?'./nucleo-fma.wasm':'./nucleo-base.wasm',import.meta.url));if(!r.ok)throw new Error('núcleo de áudio não carregou');return Nucleo.criar(await r.arrayBuffer())}
export class Blocos{
  static async criar(n){const b=new Blocos();b.n=n||await novoNucleo();b.a=b.n.aloc(BL);b.b=b.n.aloc(BL*4);return b}
  // Int16 intercalado -> ArrayBuffer comprimido (ou null se for silêncio)
  fecha(x){const m=x.length/2;new Int16Array(this.n.mem.buffer,this.a,x.length).set(x);const z=this.n.f.codifica(this.a,m,this.b);return z?this.n.mem.buffer.slice(this.b,this.b+z):null}
  abre(ab,m=BL){new Uint8Array(this.n.mem.buffer,this.b,ab.byteLength).set(new Uint8Array(ab));this.n.f.decodifica(this.b,m,this.a);return new Int16Array(this.n.mem.buffer.slice(this.a,this.a+m*4))}
}
// lê um trecho contínuo de uma faixa como Int16 intercalado
export class Leitor{
  constructor(blocos,chave,faixa,n){Object.assign(this,{blocos,chave,faixa,n});this.ultimo=null;this.i=-1}
  async bloco(i){if(i==this.i)return this.ultimo;const m=Math.min(BL,this.n-i*BL),ab=m>0?await bd.ler('blocos',[this.chave,this.faixa,i]):null;this.i=i;return this.ultimo=ab?this.blocos.abre(ab,m):null}
  async trecho(p,n){const o=new Int16Array(n*2);let u=0;while(u<n){const q=p+u;if(q<0){u=Math.min(n,-p);continue}if(q>=this.n)break;const i=q/BL|0,j=q-i*BL,m=Math.min(n-u,BL-j,this.n-q),b=await this.bloco(i);if(b)o.set(b.subarray(j*2,(j+m)*2),u*2);u+=m}return o}
}
// recebe áudio em ordem e grava em blocos; calcula os picos para o desenho da onda
export class Gravador{
  // ini: amostra em que começa, múltipla do bloco, quando dois trabalhadores gravam partes da mesma faixa
  constructor(blocos,chave,faixa,ini=0){Object.assign(this,{blocos,chave,faixa});this.buf=new Int16Array(BL*2);this.u=0;this.i=ini/BL;this.n=0;this.picos=[];this.pk=0;this.pn=ini%441;this.fila=[];this.soma=0}
  async poe(E,D,ini=0,fim=E.length){for(let k=ini;k<fim;k++){let a=E[k],b=D[k];a=a>1?1:a<-1?-1:a;b=b>1?1:b<-1?-1:b;const x=Math.round(a*32767),y=Math.round(b*32767);this.buf[this.u*2]=x;this.buf[this.u*2+1]=y;const t=Math.max(x<0?-x:x,y<0?-y:y);if(t>this.pk)this.pk=t;this.soma+=a*a;if(++this.pn==441){this.picos.push(Math.min(255,Math.round(Math.sqrt(this.pk/32767)*255)));this.pk=0;this.pn=0}if(++this.u==BL)this.descarga()}this.n+=fim-ini;if(this.fila.length>=8)await this.salva()}
  descarga(){const x=this.u==BL?this.buf:this.buf.subarray(0,this.u*2),z=this.blocos.fecha(x);if(z)this.fila.push([[this.chave,this.faixa,this.i],z]);this.i++;this.u=0}
  async salva(){const f=this.fila;this.fila=[];if(f.length)await bd.gravarVarios('blocos',f)}
  async fim(){if(this.u)this.descarga();if(this.pn)this.picos.push(Math.min(255,Math.round(Math.sqrt(this.pk/32767)*255)));await this.salva();return{n:this.n,picos:Uint8Array.from(this.picos),rms:Math.sqrt(this.soma/Math.max(1,this.n))}}
}
