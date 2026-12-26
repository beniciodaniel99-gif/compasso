// Compasso — comprime uma faixa em Vorbis (um décimo do tamanho) para enviar, e descomprime a que chega.
// Compressor: libvorbis (Xiph.Org) pelo pacote wasm-media-encoders. Descompressor: stb_vorbis (Sean Barrett).
import{pacotesDeOgg,oggDe,fazWebm,lerWebm,duracao}from'./webm.js';
const pega=async n=>{const r=await fetch(new URL(n,import.meta.url)).catch(()=>null);if(!r?.ok)throw new Error('O app não conseguiu abrir o som comprimido. Verifique a internet e tente de novo.');return r.arrayBuffer()};
export const SR=44100,QUAL=3;
let mE=null,mD=null;
// le(p, n): devolve n amostras Int16 intercaladas a partir de p. Resultado: os bytes de um arquivo Ogg
export async function comprimir(le,n,prog=()=>{},q=QUAL){mE??=await WebAssembly.compile(await pega('./vorbis-enc.wasm'));const e=(await WebAssembly.instantiate(mE,{wasi_snapshot_preview1:{proc_exit(){throw new Error('compressor')}},env:{emscripten_notify_memory_growth(){}}})).exports;e._initialize();
  const c=e.malloc(16);new Int32Array(e.memory.buffer,c,2).set([2,SR]);new Float32Array(e.memory.buffer,c+8,1)[0]=q;new Int32Array(e.memory.buffer,c+12,1)[0]=Math.random()*2**31|0;const r=e.enc_init(c);e.free(c);if(!r)throw new Error('O compressor de som não abriu.');
  const o=[],sai=k=>{if(k<0)throw new Error('O compressor de som parou.');if(k)o.push(new Uint8Array(e.memory.buffer,e.enc_get_out_buf(r),k).slice())},P=32768;for(let p=0;p<n;p+=P){const m=Math.min(P,n-p),x=await le(p,m),b=e.enc_get_pcm(r,m),[a,z]=new Int32Array(e.memory.buffer,b,2),E=new Float32Array(e.memory.buffer,a,m),D=new Float32Array(e.memory.buffer,z,m);for(let i=0;i<m;i++){E[i]=x[2*i]/32767;D[i]=x[2*i+1]/32767}sai(e.enc_encode(r,m));prog((p+m)/n)}sai(e.enc_flush(r));e.enc_free(r);const t=new Uint8Array(o.reduce((a,x)=>a+x.length,0));let u=0;for(const x of o){t.set(x,u);u+=x.length}return t}
export const abrirDescompressor=async()=>{mD??=await WebAssembly.compile(await pega('./vorbis-dec.wasm'))};
// quantas amostras o som comprimido tem, contadas pelos pacotes dele
export const amostrasDe=o=>duracao(pacotesDeOgg(o));
// recebe(E, D, quantas): cada trecho já descomprimido, em ordem. Para exatamente em n amostras
export async function descomprimir(ogg,n,recebe,prog=()=>{}){mD??=await WebAssembly.compile(await pega('./vorbis-dec.wasm'));const d=(await WebAssembly.instantiate(mD,{env:Math})).exports,A=2<<20,b=d.base()+15&~15,fim=b+ogg.length+A+1024;const falta=Math.ceil((fim-d.memory.buffer.byteLength)/65536);if(falta>0)d.memory.grow(falta);new Uint8Array(d.memory.buffer,b).set(ogg);const ch=d.abre(b,ogg.length,b+ogg.length+15&~15,A);if(ch<1)throw new Error('Uma faixa chegou incompleta. Tente baixar de novo.');if(d.taxa()!=SR)throw new Error('Taxa de amostragem diferente da esperada.');
  let u=0,ult=0;while(u<n){const k=d.quadro();if(k<=0)break;const m=Math.min(k,n-u),E=new Float32Array(d.memory.buffer,d.canal(0),m),D=ch>1?new Float32Array(d.memory.buffer,d.canal(1),m):E;await recebe(E,D,m);u+=m;if(u-ult>88200){ult=u;prog(u/n)}}return u}
export const embalar=(ogg,n)=>fazWebm(pacotesDeOgg(ogg),n/SR),desembalar=ab=>oggDe(lerWebm(ab));
