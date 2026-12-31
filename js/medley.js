// Compasso — medley: onde começa cada música de dentro de uma gravação, e em que tom ela está.
import{medidas,barraDe,umPerto,medleyDe,trechos,dividirSecao,id}from'./musica.js';import{notasDe}from'./alinhar.js';
const m12=x=>((x%12)+12)%12,MAIOR=[0,2,4,5,7,9,11];
// cada acorde vira [batida em que entra, em que sai, notas, fundamental, menor?], contadas do compasso 1
function falas(m){const A=m.acordes||[],fim=trechos(m).at(-1),z=fim?fim.bf-m.comp*5:0;return A.map((a,i)=>{const w=notasDe(a.nome),r=/^([A-G])([#b])?/.exec(a.nome);return w&&r?{a:a.b,z:Math.min(A[i+1]?.b??z,a.b+m.comp*4),w,r:m12({C:0,D:2,E:4,F:5,G:7,A:9,B:11}[r[1]]+(r[2]=='#'?1:r[2]=='b'?-1:0)),m:/^[A-G][#b]?m(?!aj)/.test(a.nome)}:null}).filter(x=>x&&x.z>x.a)}
// quanto o acorde cabe na escala maior de k (ou na menor relativa): perto de 1 se todas as notas são dela, negativo se a terça é de fora. A primeira e a relativa contam um pouco mais
const cabe=(x,k)=>{let s=0,t=0;for(let p=0;p<12;p++)if(x.w[p]){t+=x.w[p];s+=x.w[p]*(MAIOR.includes(m12(p-k))?1:-2)}return s/t+(x.r==k&&!x.m||x.r==m12(k+9)&&x.m?.15:0)};
// tom do trecho entre as batidas a e z, pelos acordes: primeiro as notas, depois se o centro é o maior ou o relativo menor. null: sem acordes ali
export function tomEntre(m,a,z,F=falas(m)){const L=F.map(x=>({...x,d:Math.min(x.z,z)-Math.max(x.a,a)})).filter(x=>x.d>0);if(!L.length)return null;let k=0,mx=-1e9;for(let q=0;q<12;q++){const s=L.reduce((t,x)=>t+cabe(x,q)*x.d,0);if(s>mx){mx=s;k=q}}return modo(L,k)}
function modo(L,k){const r=m12(k+9);let M=0,m=0;L.forEach((x,i)=>{const p=x.d*(1+(i==0?.6:0))+(i==L.length-1?x.d*.8:0);if(x.r==k&&!x.m)M+=p;if(x.r==r&&x.m)m+=p;/* a dominante do tom menor: E em Am */if(x.r==m12(k+4)&&!x.m)m+=p*.8;if(x.r==m12(k+7)&&!x.m)M+=p*.25});return m>M?{r,m:1}:{r:k,m:0}}
// Lugares em que o tom da gravação muda e fica mudado por um bom tempo. Um acorde emprestado não conta: a troca só vale quando os acordes dali em diante cabem mesmo em outro tom.
// Devolve [{b: batida, sid: seção que começa ali, ou null, de, para}]
export function mudancas(m){const F=falas(m);if(F.length<8)return[];const C=m.comp,n=Math.ceil(F.at(-1).z/C),E=Array.from({length:n},()=>new Float64Array(12));
  for(const x of F)for(let k=0;k<12;k++){const v=cabe(x,k);for(let c=Math.floor(x.a/C);c<=Math.floor((x.z-.01)/C)&&c<n;c++)if(c>=0)E[c][k]+=v*(Math.min(x.z,(c+1)*C)-Math.max(x.a,c*C))/C}
  // compassos em segundos: numa música rápida, o mesmo tempo tem mais compassos
  const seg=60/m.bpm*C,TROCA=Math.max(4,14/seg);let S=Float64Array.from(E[0]);const de=[];for(let c=1;c<n;c++){let b=0;for(let k=1;k<12;k++)if(S[k]>S[b])b=k;const N=new Float64Array(12),v=new Uint8Array(12);for(let k=0;k<12;k++){const t=S[b]-TROCA;if(k!=b&&t>S[k]){N[k]=t;v[k]=b}else{N[k]=S[k];v[k]=k}N[k]+=E[c][k]}de.push(v);S=N}
  let k=0;for(let q=1;q<12;q++)if(S[q]>S[k])k=q;const K=new Uint8Array(n);for(let c=n-1;c>=0;c--){K[c]=k;if(c)k=de[c-1][k]}
  const T=trechos(m),o=[];for(let c=1;c<n;c++)if(K[c]!=K[c-1]){let s=null;for(const t of T){const d=(t.vi-C*5)/C-c;if(t.compasso>0&&Math.abs(d)<=2.01&&(!s||Math.abs(d)<Math.abs(s.d)))s={d,t}}o.push({c:s?null:c,b:s?s.t.vi-C*5:c*C,sid:s?.t.id??null})}
  const P=[0,...o.map(x=>x.b),n*C];return o.map((x,i)=>({...x,de:tomEntre(m,P[i],P[i+1],F),para:tomEntre(m,P[i+1],P[i+2],F)})).filter(x=>x.de&&x.para&&(x.de.r!=x.para.r||x.de.m!=x.para.m))}
// marca que outra música começa na seção s. tom: o dela, se já se sabe. Devolve a marca
export function marcar(m,s,nome,tom){const F=falas(m),L=medleyDe(m),b=(trechos(m).find(t=>t.id==s.id)?.vi??m.comp*5)-m.comp*5,z=L?.find(x=>x.b>b+1e-6)?.b??1e9,a=L?.filter(x=>x.b<b-1e-6).at(-1)?.b??-1e9,t=tom||tomEntre(m,b,z,F)||m.tom||{r:0,m:0},ant=L?.filter(x=>x.k&&x.b<b-1e-6).at(-1);
  /* a música de antes ficou mais curta: o tom dela é ouvido de novo, a não ser que a pessoa tenha dito qual é */if(ant){const u=m.secoes.find(x=>x.id==ant.sid)?.mus,q=u&&!u.mao&&tomEntre(m,ant.b,b,F);if(q){u.r=q.r;u.m=q.m?1:0}}
  /* a primeira marca: o tom do medley passa a ser o da primeira música. Antes, era o que mais se ouvia na gravação inteira. O escrito na cifra e o escolhido à mão continuam */if(!L&&!m.tomDe){const q=tomEntre(m,Math.max(0,a),b,F);if(q)m.tom=q}
  s.mus={k:id(),r:t.r,m:t.m?1:0,...(nome?{nome}:{})};return s.mus}
// a mudança x vira uma música do medley: na seção que já começa ali ou numa parte nova
export function separar(m,x){let s=x.sid&&m.secoes.find(s=>s.id==x.sid);if(!s){const M=medidas(m);s=dividirSecao(m,M.length>1?Math.round(barraDe(M,umPerto(M,x.b))):x.c)?.nova}return s?marcar(m,s,null,x.para):null}
