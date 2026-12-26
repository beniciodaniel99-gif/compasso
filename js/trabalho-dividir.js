// Compasso — trabalhador que divide uma faixa: voz principal e coral, ou partes pela posição e pela sustentação.
import{Blocos,Leitor,novoNucleo,BL}from'./nucleo-util.js';import{dividirVoz,aprender,aplicar,juntar}from'./dividir.js';
let bl=null,n=null,ap=null;const tr=f=>f.flat().map(x=>x.buffer);
const M={
  // onde as vozes ficam mais abertas, e quanto: diz se dá para dividir e que trecho vale a pena ouvir
  async abertura(m,p){const lt=new Leitor(bl,m.chave,m.faixa,m.tam),v=[];let S=0,C=0;for(let i=0;(i+1)*BL<=m.tam;i++){const x=await lt.trecho(i*BL,BL);let s=0,c=0;for(let k=0;k<x.length;k+=8){const a=x[k]-x[k+1],b=x[k]+x[k+1];s+=a*a;c+=b*b}v.push([s,c]);S+=s;C+=c;p((i+1)*BL/m.tam)}let b=0;v.forEach(([s,c],i)=>{if(s*Math.min(1,c/(C/v.length||1))>v[b][0]*Math.min(1,v[b][1]/(C/v.length||1)))b=i});return{r:{lado:C?S/C:0,bloco:b}}},
  // 5,5 s de amostra da voz já dividida
  async ouvirVoz(m,p){const a=Math.max(0,m.a),z=Math.min(m.tam,a+245760),f=await dividirVoz(bl,n,m.modelo,{chave:m.chave,faixa:m.faixa,tam:m.tam,a,z,novas:['a','b'],solta:1},p);return{r:f,tr:tr(f)}},
  async voz(m,p){return{r:await dividirVoz(bl,n,m.modelo,m,p)}},
  async aprender(m,p){ap=await aprender(bl,n,m,p);return{r:{peso:ap.peso,dif:ap.dif,nit:ap.nit,K:ap.K,pos:ap.pos}}},
  async ouvir(m,p){const o=[];await aplicar(bl,n,m,ap,p,(j,[e,d])=>{(o[j]??=[]).push([e,d])});const f=o.map(l=>[0,1].map(c=>{const x=new Float32Array(l.reduce((s,q)=>s+q[c].length,0));let u=0;for(const q of l){x.set(q[c],u);u+=q[c].length}return x}));return{r:f,tr:tr(f)}},
  async aplicar(m,p){return{r:await aplicar(bl,n,m,ap,p)}},
  async juntar(m,p){return{r:await juntar(bl,m,p)}}
};
let vez=Promise.resolve();
onmessage=({data:m})=>{vez=vez.then(async()=>{try{bl??=await Blocos.criar();n??=await novoNucleo();let u=0;const r=await M[m.t](m,p=>{const q=performance.now();if(q-u>90||p>=1){u=q;postMessage({t:'progresso',id:m.id,p})}});postMessage({t:'ok',id:m.id,r:r.r},r.tr||[])}catch(e){postMessage({t:'erro',id:m.id,erro:/quota|space/i.test(e.name+e.message)?'espaco':/memory|grow|alloc/i.test(e.message)?'Faltou memória para separar a faixa. Feche outras abas e programas e tente de novo.':e.message||'Não consegui separar esta faixa.'})}})};
