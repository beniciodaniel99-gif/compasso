// Compasso — leitor de cifra: recebe um texto colado ou as palavras de um PDF e devolve partes, letra e acordes.
// Nada aqui fala com a internet: o arquivo é lido no próprio aparelho.
import{ehAcorde,arrumaAcorde}from'./musica.js';
const semAcento=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
// ---------- peças de uma linha ----------
// tira os parênteses que cercam o acorde, sem estragar os que fazem parte dele: "(C4)" vira C4, "C7(9)" fica
const conta=(s,c)=>s.split(c).length-1;
function acordeDe(t){let v=t.replace(/[\u2019\u2032]/g,"'").replace(/\u266f/g,'#').replace(/\u266d/g,'b').replace(/^[|:*]+|[|:*,.;]+$/g,'');for(let k=0;k<3;k++){if(v[0]=='('&&(conta(v,'(')>conta(v,')')||v[v.length-1]==')'))v=conta(v,'(')>conta(v,')')?v.slice(1):v.slice(1,-1);else if(v[v.length-1]==')'&&conta(v,')')>conta(v,'('))v=v.slice(0,-1)}
  if(/^n\.?c\.?$/i.test(v))return'N.C.';return/^[A-G]/.test(v)&&ehAcorde(v)?arrumaAcorde(v):null}
// sinais que aparecem no meio dos acordes e não são letra: barras, repetições, traços
const NEUTRO=/^([|()\[\]\/\\%\-–—:.,*~…+•↓↑<>]+|\(?\s*(x\s*\d+|\d+\s*x)\s*\)?|\(?bis\)?|\(?repete\)?|\(?\d+\s*vez(es)?\)?)$/i;
const TAB=/^(?:[A-Ga-g][#b]?|\d)?\s*[|:]?[-–\dhpbrtsxX~\/\\()*.|=\s<>^v]{7,}$/;
const ehTab=t=>t.length<400&&conta(t,'-')+conta(t,'–')>=4&&/[|\d]/.test(t)&&TAB.test(t);
// ---------- nomes das partes ----------
const PARTES=[[/pre[\s-]*(refrao|coro|chorus)/,'prerefrao'],[/pos[\s-]*(refrao|coro|chorus)/,'posrefrao'],[/refrao|\bcoro\b|chorus|estribilho/,'refrao'],[/ponte|bridge/,'ponte'],[/^\W*(intro|abertura)/,'introducao'],[/interlud|passagem|entre[\s-]*partes/,'interludio'],[/solo/,'solo'],[/instrumental|riff|base\b/,'instrumental'],[/\btag\b/,'tag'],[/vamp/,'vamp'],[/ministra/,'ministracao'],[/espontan/,'espontaneo'],[/final|outro|ending|\bfim\b|encerra/,'final'],[/verso|estrofe|parte|verse/,'verso']];
const ORD=[[/primeir|\b1/,1],[/segund|\b2/,2],[/terceir|\b3/,3],[/quart|\b4/,4]];
export function tipoParte(nome){const s=semAcento(nome);for(const[r,t]of PARTES)if(r.test(s)){const k=ORD.find(([q])=>q.test(s))?.[1];if(t=='verso')return k?'verso'+k:'verso';if((t=='refrao'||t=='ponte')&&k<3&&/\b[12]\b/.test(s))return t+k;return t}return null}
const SOLTA=/^(intro\w*|abertura|verso|estrofe|(primeir|segund|terceir|quart)a\s+(parte|estrofe)|parte|pre[\s-]*refrao|pos[\s-]*refrao|refrao|coro|ponte|solo|interludio|instrumental|passagem|final|tag|vamp|ministracao|chorus|verse|bridge|pre[\s-]*chorus|outro)(\s+(final|\d+|[ab]|i{1,3}))?\s*[:.]?$/;
// título com nome próprio, seguido dos acordes dele: "Solo de guitarra: Em C G D"
const COMECO=/^(solo|riff|base|dedilhado|intro\w*|final|interludio|passagem|ponte|refrao|verso|pre[\s-]*refrao)\b/;
// recado para quem toca, que ninguém canta: "Repete o refrão 2x", "Volta ao início", "(Homens)", "Todos:"
const RECADO=[/^(repete|repetir|repeticao|volta|voltar|volte|vai|segue)\s+((a|o|ao|do|da|para|pra|pro|p\/)\s+){0,2}((todo|toda)\s+(o|a)\s+)?((primeir|segund|terceir)[ao]\s+|\d[ªa]?\s+)?(refrao|pre[\s-]*refrao|coro|verso|ponte|intro\w*|solo|estrofe|parte)(\s+(\d|[ab]|final))?(\s*\(?\d+\s*(x|vez(es)?)\)?)?$/,/^(repete|repetir)\s+(tudo|desde o (inicio|comeco)|do (inicio|comeco)|a musica( toda| inteira)?)(\s*\(?\d+\s*(x|vez(es)?)\)?)?$/,/^(todos|todas|homens|mulheres|igreja|dirigente|dueto|coral|vozes|voz (\d|masculina|feminina))$/];
// "(Refrão)", "*Refrão*", "- Refrão -": o enfeite em volta não faz parte do nome
const semEnfeite=t=>{const v=t.trim().replace(/^[*_"“•–—\-\s]+|[*_"”•–—\-\s:.]+$/g,'');return/^\([^()]*\)$/.test(v)?v.slice(1,-1).trim():v};
// ---------- linhas ----------
// cada linha chega como palavras {s, x, w}: no texto colado, x é a coluna; no PDF, a posição no papel
export const linhasTexto=txt=>semIntercaladas(txt.replace(/\r\n?/g,'\n').replace(/\t/g,'    ').replace(/\u00a0/g,' ').split('\n').map(l=>{l=l.slice(0,600);return{p:[...l.matchAll(/\S+/g)].map(m=>({s:m[0],x:m.index,w:m[0].length})),t:l}}));
// colado do Word ou do WhatsApp, o texto pode vir com uma linha vazia depois de cada linha: essa não separa estrofes
function semIntercaladas(L){const n=L.filter(l=>l.p.length).length;let u=0;for(let i=0;i+1<L.length;i++)if(L[i].p.length&&L[i+1].p.length)u++;if(n<4||u>n*.12)return L;const o=[];let v=0;for(const l of L){v=l.p.length?0:v+1;if(!v||v==2)o.push(l)}return o}
function classe(l,semNome){const t=l.t.trim();if(!l.p.length)return{k:'vazia'};if(ehTab(t)||/^parte\s+\d+\s*(de|\/)\s*\d+$/i.test(t))return{k:'tab'};if(/^(afina\w*|tom|capo\w*|compos\w*|tuning|key)\b\s*[:=]|^capo(traste)?\s+(na\s+)?\d/.test(semAcento(t)))return{k:'dado',meta:1};
  // [Refrão] sozinho, ou seguido dos acordes daquela parte
  let m=/^\[([^\]]{2,60})\]\s*(.*)$/.exec(t),nome=null,resto=l.p,duvida=false;if(m&&!acordeDe(m[1])){nome=m[1].trim();const q=l.p.findIndex(p=>p.s.includes(']'));resto=l.p.slice(q+1)}
  else if(!semNome){const d=t.indexOf(':'),bruto=semEnfeite(d>0?t.slice(0,d):t),a=semAcento(bruto),certo=a.length<26&&SOLTA.test(a.replace(/\s*\(?(\d+\s*x|x\s*\d+)\)?$/,''));if(certo||d>0&&a.length<32&&COMECO.test(a)){const q=l.p.findIndex(p=>p.s.includes(':'));resto=d>0?l.p.slice(q+1):[];nome=bruto;duvida=!certo}else if(RECADO.some(r=>r.test(semAcento(semEnfeite(t)))))return{k:'dado'}}
  // "(2 x)" e "(2 vezes)" são uma coisa só
  const R=[];for(let i=0;i<resto.length;i++){const p=resto[i],q=resto[i+1];if(q&&/^\(?\d+$/.test(p.s)&&/^(x|vez(es)?)\)?$/i.test(q.s)){R.push({s:p.s+q.s,x:p.x,w:q.x+q.w-p.x});i++}else R.push(p)}
  const ac=[];let fora=0,par=0;for(const p of R){const a=acordeDe(p.s);if(a){const i=p.s.indexOf(a[0]);ac.push({n:a,x:p.x+Math.max(0,i)*p.w/p.s.length})}else if(!NEUTRO.test(p.s)){
      // acordes colados por barra ou traço: C|G|Am
      const v=p.s.split(/[|\-–]+/).filter(Boolean),w=v.map(acordeDe);if(v.length>1&&w.every(Boolean)){let o=0;v.forEach((q,i)=>{const j=p.s.indexOf(q,o);ac.push({n:w[i],x:p.x+j*p.w/p.s.length});o=j+q.length})}else if(/^\(.*\)$/.test(p.s))par++;else fora++}}
  if(duvida&&(fora||par||!ac.length))return classe(l,true);if(!ac.length)fora+=par;
  if(nome!=null)return fora&&ac.length<2*fora?{k:'sec',nome,ac:[],resto}:{k:'sec',nome,ac};
  // "E", "A" e "Em" também são palavras: só vale como linha de acordes se quase tudo for acorde
  if(ac.length&&(!fora||ac.length>=3&&ac.length>=3*fora))return{k:'ac',ac};return{k:/\p{L}/u.test(t)?ac.length||fora?'letra':'dado':'vazia'}}
// junta as palavras da letra numa linha limpa e acha a letra em que cada acorde cai
function casa(P,ac){const cw=P.reduce((a,p)=>a+p.w,0)/Math.max(1,P.reduce((a,p)=>a+p.s.length,0))||1,x0=P[0]?.x??0,rec=ac.length&&x0-ac[0].x>cw*1.6?Math.min(40,Math.round((x0-ac[0].x)/cw)):0;/* acorde antes da primeira palavra: a linha guarda o recuo */
  let s=' '.repeat(rec);const of=[];for(const p of P){const limpo=p.s.replace(/_+/g,'');if(!limpo){of.push([p,s.length,0]);continue}if(of.some(o=>o[2]))s+=' ';of.push([p,s.length,limpo.length]);s+=limpo}
  const onde=x=>{if(rec&&x<x0-cw*.55)return Math.max(0,Math.min(rec-1,rec-Math.round((x0-x)/cw)));for(let i=P.length-1;i>=0;i--){const[p,o,n]=of[i];if(x>=p.x-cw*.55){const k=Math.round((x-p.x)*p.s.length/p.w);if(k<p.s.length){/* letras esticadas com _ não contam */return o+Math.min(n,p.s.slice(0,Math.max(0,k)).replace(/_+/g,'').length)}
        if(i==P.length-1)return s.length+1+Math.max(0,Math.round((x-p.x-p.w)/cw)-1);return Math.min(o+n,of[i+1][1])}}return 0};
  const a=[];let ult=-1;for(const c of ac){let k=onde(c.x);if(k<=ult)k=ult+1;ult=k;a.push([k,c.n])}return{l:s,a}}
// ---------- cifra inteira ----------
const TOM=/^([A-G])([#b])?(m)?$/,NOTA={C:0,D:2,E:4,F:5,G:7,A:9,B:11};
export const tomDe=t=>{const m=TOM.exec((t||'').trim());return m?{r:((NOTA[m[1]]+(m[2]=='#'?1:m[2]=='b'?-1:0))%12+12)%12,m:m[3]?1:0}:null};
// ---------- em que tom a cifra está ----------
const triade=n=>{const m=/^([A-G])([#b])?(.*)$/.exec(n||'');return m?{r:tomDe(m[1]+(m[2]||'')).r,m:/^(m(?!aj)|min|-(?!\d))/.test(m[3])?1:/^(dim|[°ºø])/.test(m[3])||/^m?7?\(?b5/.test(m[3])?2:0}:null};
// parte dos acordes que é do tom t: graus do campo harmônico valem 1; a dominante da dominante, o sétimo grau abaixado e o quarto menor, comuns no louvor, valem um pouco menos
const GRAU=[{0:[1,.2,0],2:[.6,1,.4],4:[.6,1,.3],5:[1,.6,0],7:[1,.5,0],9:[.6,1,.2],10:[.7,0,0],11:[0,.3,1]},{0:[.4,1,0],2:[.2,.3,1],3:[1,0,0],5:[.6,1,0],7:[1,.9,0],8:[1,0,0],10:[1,.4,0]}];
const caber=(A,t)=>{let s=0,n=0;for(const[a,q]of A){s+=q*(GRAU[t.m?1:0][((a.r-t.r)%12+12)%12]?.[a.m]||0);n+=q}return n?s/n:0};
export const cabeNoTom=(l,t)=>caber(l.map(n=>[triade(n),1]).filter(x=>x[0]),t);
const anda=(t,s)=>({r:((t.r+s)%12+12)%12,m:t.m}),dist=(a,b)=>((!a.m==!b.m?a.r-b.r:a.m?a.r+3-b.r:a.r-b.r-3)%12+12)%12;
// soa: o tom em que a versão desta cifra soa; d: quantos semitons os acordes escritos sobem até ele (com capotraste, a casa).
// Sem "Tom:" escrito, o tom sai dos próprios acordes. null: a cifra não diz tom nenhum
export function tonalidade(c){const N=new Map(),seq=[];for(const l of c.linhas)for(const[,n]of l.a||[]){const a=triade(n);if(!a)continue;seq.push(a);const k=a.r*3+a.m,v=N.get(k);if(v)v[1]++;else N.set(k,[a,1])}const A=[...N.values()],t=tomDe(c.tom),f=tomDe(c.forma),k=c.capo||0;if(!A.length)return t&&{soa:t,d:0};
  if(t&&f)return{soa:t,d:dist(t,f)};if(f)return{soa:anda(f,k),d:k};
  if(t){/* o tom diz como soa; os acordes podem estar escritos na forma do capotraste, com ou sem a casa anotada */const v=Math.max(caber(A,t),caber(seq.slice(0,14).map(a=>[a,1]),t));let b={d:0,v};for(const s of k?[k]:v<.55?[1,2,3,4,5,6,7,8,9,10,11]:[]){const q=caber(A,anda(t,-s));if(q>b.v+(k?.05:.25))b={d:s,v:q}}return{soa:t,d:b.d}}
  let b=null;for(let r=0;r<12;r++)for(const m of[0,1]){const x={r,m},p=seq[0],u=seq[seq.length-1],e=(a,z)=>a&&a.r==r&&a.m==m?z:0,v=caber(A,x)+e(p,.08)+e(u,.12)+(N.get(r*3+m)?.[1]||0)/seq.length*.4;if(!b||v>b.v)b={...x,v}}return{soa:anda({r:b.r,m:b.m},k),d:k,acho:1}}
const LIXO=/^(p[áa]gina\s*)?\d+\s*(\/|de)\s*\d+$|https?:\/\/|www\.|^\d{1,2}\/\d{1,2}\/\d{2,4},?\s+\d{1,2}:\d{2}/i;
// o que o site escreve depois da cifra
const RODAPE=/^(contribui|colabora|composi(ç|c)|compositor|enviad[ao] por|revisad[ao] por|aprenda a tocar|cifras? (de|do|da) |cifra ?club|mais acessad|mais tocad|es[ts]a (informa|cifra|m[uú]sica)|imprimir|baixar|denunci|coment[aá]rios|v[ií]deo ?aula|todos os direitos|©|copyright|op(ç|c)[oõ]es de|legenda|dicion[aá]rio de|acordes (da m|usad|utiliz)|termos de uso|pol[ií]tica de)/i;
// botões e menus que vêm junto quando a pessoa copia a página inteira
const MENU=/^(buscar|pesquisar|p[aá]gina inicial|simplificar( cifra)?|(auto )?rolagem( autom[aá]tica)?|½ tom|restaurar|afina[cç][aã]o|aprenda a tocar|favoritar cifra|m[uú]sica \S+\/\S+|cifra ?club( pro)?|entrar|sair|assine|menu|in[ií]cio|home|listas?|academy|mais|blog|aulas?|principal|letra|tabs?( pro)?|v[ií]deos?|video ?aulas?|dividir em colunas|diagramas|viol[aã]o( e guitarra)?|guitarra|tom|capotraste|sem capotraste|teclado|ukulele|cavaco|baixo|bateria|partitura|gaita|flauta|vers[aã]o simplificada|simplificad[ao]|m[ií]dia|favoritar|imprimir|baixar( cifra)?|compartilhar|corrigir|entrar ou criar conta|artistas|m[uú]sicas|estilos|g[eê]neros|destaques|novidades|voltar|fechar|[\d.,]+( mil| mi)?( exibi\S*)?)$/i;
// tudo: o texto veio do editor do app, e nenhuma linha dele é menu ou rodapé
export function interpretar(L,ini={}){const c={titulo:ini.titulo||'',artista:ini.artista||'',tom:null,forma:null,capo:0,linhas:[]};let tabs=0;
  for(const l of L){const m=/(?:https?:\/\/)?(?:www\.)?(cifraclub\.com(?:\.br)?\/[\w-]+\/[\w-]+)/i.exec(l.t);if(m){c.link='https://www.'+m[1].toLowerCase()+'/';break}}
  L=L.filter(l=>!LIXO.test(l.t.trim())).map(l=>{const m=/\sp[áa]gina\s\d+\s?(\/|de)\s?\d+\s*$/i.exec(l.t);if(!m)return l;const k=l.p.findLastIndex(p=>/^p[áa]gina$/i.test(p.s));return k<0?l:{...l,p:l.p.slice(0,k),t:l.t.slice(0,m.index)}});
  for(const[i,l]of L.entries()){let t=l.t.trim();if(/^tom\s*:?$/i.test(t)){const p=L.slice(i+1,i+4).find(x=>x.t.trim());if(p&&/^[A-G][#b]?m?$/.test(p.t.trim()))t='Tom: '+p.t.trim()}let m=/\btom:\s*([A-G][#b]?m?)(?![a-z])/i.exec(t);if(m&&!c.tom)c.tom=m[1][0].toUpperCase()+m[1].slice(1);m=/(?:forma dos acordes|formato)\D*tom de\s*([A-G][#b]?m?)(?![a-z])/i.exec(t);if(m)c.forma=m[1];m=/capo(?:traste)?\D{0,20}(\d{1,2})\s*[ªaº]?/i.exec(t);if(m&&+m[1]<12)c.capo=+m[1]}
  const K=L.map(l=>classe(l));
  // começa na primeira parte ou na primeira linha de acordes; termina na última, com a letra dela
  let a=K.findIndex((k,i)=>k.k=='ac'||k.k=='sec'&&(k.ac.length||tipoParte(k.nome)||L[i].t.trim()[0]=='['));let z=-1;K.forEach((k,i)=>{if(k.k=='ac'||k.k=='sec'&&k.ac.length)z=i});if(a<0||z<0)return null;const a0=a;
  // depois dos últimos acordes ainda pode haver estrofes só com letra, na mesma harmonia
  for(let i=z+1;i<L.length&&(ini.tudo||!RODAPE.test(L[i].t.trim()));i++)if(K[i].k!='vazia'&&K[i].k!='tab')z=i;if(ini.tudo)a=K.findIndex(k=>k.k!='vazia');
  // título e artista: as duas primeiras linhas de texto antes da cifra, se não vierem de outro lugar
  if(!c.titulo&&!ini.tudo){let l=L.slice(0,a).filter((l,i)=>K[i].k=='letra'&&!/:|cifra ?club/i.test(l.t)&&l.t.trim().length<70);const mx=Math.max(...l.map(x=>x.h||0)),grande=mx>(L[a].h||0)*1.15;
    // página copiada inteira: o título e o artista são as duas últimas linhas antes de "Tom:", fora os menus
    if(!grande&&l.length>3){l=l.filter(x=>!MENU.test(x.t.trim()));const f=L.findIndex(x=>/^\s*(tom|cifra|tab[^:]{0,20})\s*:/i.test(x.t)),q=f<0?l:l.filter(x=>L.indexOf(x)<f);if(f>=0&&q.length>1)l=q.slice(-2);/* cabeçalho confuso: melhor sem título que com um errado */else if(l.length>4)l=[]}
    let g=l;if(grande){/* no PDF, o título é a letra maior da folha; o artista vem logo depois, menor que ele e maior que o texto */const T=l.filter(x=>x.h>mx*.8),d=l.slice(l.indexOf(T[T.length-1])+1).find(x=>x.h>(L[a].h||0)*1.15);g=d?[{t:T.map(x=>x.t.trim()).join(' ')},d]:T}/* o que está longe, na mesma altura, é propaganda ou menu ao lado */const nome=x=>x.t.trim().split(/\s{6,}/)[0].replace(/\s+/g,' ');if(g[0])c.titulo=nome(g[0]);if(g[1])c.artista=nome(g[1])}
  // letra na mesma linha do título: "Refrão: ..." ou "[Ponte] ...". Em parte tocada, ou entre parênteses, é recado para quem toca
  const abre=(k,ac=[])=>{c.linhas.push({s:k.nome.replace(/\s+/g,' '),k:tipoParte(k.nome)});if(k.ac.length)c.linhas.push({l:'',a:k.ac.map((x,j)=>[j,x.n])});else if(k.resto?.length){const q=casa(k.resto,ac),t=q.l.trim();if(t)c.linhas.push({l:q.l,a:q.a,...(!ac.length&&(/^\(.*\)$/.test(t)||/^(solo|instrumental|introducao|interludio)$/.test(tipoParte(k.nome)))?{n:1}:{})})}else if(ac.length)c.linhas.push({l:'',a:ac.map((x,j)=>[j,x.n])})};
  let nova=1,dob=0;const poe=x=>{if(dob){c.dob=[...(c.dob||[]),x];dob=0}c.linhas.push(x)};for(let i=a;i<=z;i++){const k=K[i],l=L[i];if(l.dobra)dob=1;if(k.k=='vazia'){nova=1;continue}if(k.k=='tab'){tabs++;continue}
    if(k.k=='sec'){if(/^tab\b/i.test(semAcento(k.nome))&&!k.ac.length){continue}abre(k);nova=0;continue}
    if(k.k=='ac'){const t=K[i+1];/* os acordes estão em cima de um título que já traz a letra */if(t?.k=='sec'&&t.resto?.length&&i+1<=z&&!L[i+1].salto){abre(t,k.ac);nova=0;i++;continue}const pr=K[i+1]?.k=='letra'&&i+1<=z&&!L[i+1].salto;if(pr){poe({...casa(L[i+1].p,k.ac),...(nova?{p:1}:{})});i++}else poe({l:'',a:k.ac.map((x,j)=>[j,x.n]),...(nova?{p:1}:{})});nova=0;continue}
    if(k.k=='dado'&&i<a0&&(!ini.tudo||k.meta))continue;/* n: recado, que aparece na cifra e ninguém canta */const{l:s}=casa(l.p,[]);if(s)poe({l:s,a:[],...(k.k=='dado'?{n:1}:{}),...(nova?{p:1}:{})});nova=0}
  // na dobra entre duas folhas, a estrofe é nova se a mesma linha, noutro ponto da cifra, começa uma estrofe
  for(const x of c.dob||[]){const i=c.linhas.indexOf(x),tx=x.l&&semAcento(x.l).replace(/[^a-z]/g,'');if(tx&&!x.p&&i&&c.linhas[i-1].s==null&&c.linhas.some((y,j)=>y!==x&&y.l&&(y.p||c.linhas[j-1]?.s!=null)&&semAcento(y.l).replace(/[^a-z]/g,'')==tx))x.p=1}delete c.dob;
  if(!ini.tudo)tiraDiagramas(c);herdar(c.linhas);c.tabs=tabs;const n=c.linhas.reduce((s,l)=>s+(l.a?.length||0),0);return n?c:null}
// os desenhos dos acordes vêm antes ou depois da cifra: uma lista sem letra, em ordem alfabética, sem repetir nenhum e com quase todos os acordes usados.
// Uma linha só, com poucos acordes, pode ser a introdução ou o final ("A D E"): só é lista quando vem um acorde por linha, ou seis ou mais
function tiraDiagramas(c){const L=c.linhas,sola=(a,b)=>b-a==1&&L[a].a.length<6,ac=(a,b)=>L.slice(a,b).flatMap(l=>l.a?.map(x=>x[1])||[]),lista=(v,resto)=>{const u=new Set(resto),q=new Set(v);if(v.length<3||q.size!=v.length||!v.every(x=>u.has(x))||q.size<u.size*.8)return false;let f=0;for(let i=1;i<v.length;i++)if(v[i]<v[i-1]&&v[i].localeCompare(v[i-1],'en')<0)f++;return f<=v.length*.15};
  let z=L.length;while(z>0&&!L[z-1].s&&!L[z-1].l&&L[z-1].a.length)z--;if(z<L.length&&z>0&&!L[z-1].s&&!sola(z,L.length)&&lista(ac(z),ac(0,z)))L.length=z;
  let a=0;while(a<L.length&&!L[a].s&&!L[a].l&&L[a].a.length)a++;if(a>0&&a<L.length&&!sola(0,a)&&lista(ac(0,a),ac(a)))L.splice(0,a)}
// Refrão que volta escrito só com a letra: quem toca repete os acordes da outra vez. Vale quando várias linhas seguidas estão sem acorde e a mesma letra aparece com acordes noutro ponto.
// Uma linha solta sem acorde fica como está: ali é o acorde anterior que continua soando
export function herdar(L){const so=l=>{let t='';const of=[];for(let i=0;i<l.length;i++)for(const x of semAcento(l[i]).toLowerCase())if(x>='a'&&x<='z'){t+=x;of.push(i)}return{t,of}},S=L.filter(l=>l.s==null&&!l.n&&l.l&&l.l.trim()),T=S.map(l=>so(l.l)),tem=S.map(l=>!!l.a?.length);let q=0;
  for(let i=0;i<S.length;i++){if(tem[i])continue;let z=i;while(z<S.length&&!tem[z])z++;const g=[];for(let k=i;k<z;k++){let b=-1;if(T[k].t.length>5)for(let j=0;j<S.length;j++)if(tem[j]&&T[j].t==T[k].t&&(b<0||Math.abs(j-k)<Math.abs(b-k)))b=j;g.push(b)}
    /* trechos iguais dentro do pedaço sem acorde: de duas linhas para cima */for(let a=0,e;a<g.length;a=e+1){for(e=a;e<g.length&&g[e]>=0;)e++;if(e-a<2)continue;for(let k=a;k<e;k++){const d=S[i+k],o=S[g[k]],fo=T[g[k]].of,fd=T[i+k].of,u=fo.length-1;d.a=o.a.map(([p,nm])=>{const c=fo.findIndex(x=>x>=p);return[c<0?fd[u]+p-fo[u]:c==0&&p<fo[0]?Math.max(0,fd[0]-fo[0]+p):fd[c],nm]});q++}}i=z-1}
  return q}
export const interpretarTexto=(t,tudo)=>interpretar(linhasTexto(t),{tudo});
// ---------- PDF ----------
// palavras de cada página: {s, x, y, w, h}, com y crescendo para baixo. Devolve as linhas na ordem de leitura, uma coluna por vez
export function linhasPDF(pags){const out=[],cols=[],Q=pags.map(p=>({larg:p.larg,I:p.itens.filter(i=>i.s.trim()).map(i=>({...i,s:i.s.trim()}))}));semDesenhos(Q);const C=Q.map(q=>duasColunas(q.I,q.larg)),cx=C.find(Boolean)?.x;
  for(const[k,{I}]of Q.entries()){if(!I.length)continue;
    /* a última folha pode ter só um restinho na segunda coluna: vale a divisão das outras */const corte=C[k]||(cx&&I.some(i=>Math.abs(i.x-cx-1.6)<1.6)&&I.filter(i=>i.x<cx&&i.x+i.w>cx).length<2?{x:cx,y:-1}:null),lados=corte?[I.filter(i=>i.x<corte.x||i.y<corte.y),I.filter(i=>i.x>=corte.x&&i.y>=corte.y)]:[I];
    lados.forEach((l,k)=>{const x0=k?corte.x+1.6:Math.min(...l.map(i=>i.x));cols.push(fileiras(l.map(i=>({...i,x:i.x-x0}))))})}
  // tamanho da letra e distância entre linhas valem para o arquivo inteiro: uma folha com três linhas não engana
  const T={};for(const R of cols)for(const r of R)for(const p of r.p)if(acordeDe(p.s))T[Math.round(p.h*2)]=(T[Math.round(p.h*2)]||0)+1;const base=+(Object.entries(T).sort((a,b)=>b[1]-a[1])[0]?.[0]||0)/2,D=[];for(const R of cols)for(let i=1;i<R.length;i++)if(R[i].p.some(p=>acordeDe(p.s))||R[i-1].p.some(p=>acordeDe(p.s))){const d=R[i].y-R[i-1].y;if(d>2)D.push(d)}
  D.sort((a,b)=>a-b);const passo=D[Math.floor(D.length*.3)]||12;/* dobra: primeira linha de uma folha ou coluna. O papel não diz se uma estrofe acabou ali */let ja=false;for(const R of cols){/* data, endereço e número da folha, que o navegador imprime no alto e no pé: não contam como linha entre um acorde e a letra dele */const lixo=[],resto=[];for(const r of R){r.p.sort((a,b)=>a.x-b.x);(LIXO.test(texto(junta(r.p.map(q=>({...q})))).trim())?lixo:resto).push(r)}const e=emLinhas(resto,base,passo);if(ja&&e.length)e[0].dobra=1;if(e.length)ja=true;out.push(...emLinhas(lixo,0,1e9),...e)}return out}
// fileiras de nomes de acordes em cima dos desenhos de violão: espaçadas por igual, sem repetir, na ordem alfabética
function semDesenhos(Q){const linhas=q=>{const R=new Map();for(const i of q.I){const k=[...R.keys()].find(y=>Math.abs(y-i.y)<2)??i.y;R.has(k)||R.set(k,[]);R.get(k).push(i)}return[...R].sort((a,b)=>a[0]-b[0]).map(([,r])=>r.sort((a,b)=>a.x-b.x))};
  // acordes usados na cifra: só das fileiras em que a maior parte é acorde ("E" e "A" também são palavras)
  const LS=Q.map(linhas),so=r=>r.filter(i=>acordeDe(i.s)),usa=LS.flat().filter(r=>so(r).length>=r.length*.6&&!/:$/.test(r[0].s));
  const tem=r=>r.some(i=>/\p{L}/u.test(i.s))&&!/^p[áa]gina$/i.test(r[0].s);
  Q.forEach((q,k)=>{const G=[];let g=null;for(const r of LS[k]){if(!r.every(i=>acordeDe(i.s))){if(r.some(i=>/\p{L}/u.test(i.s)))g=null;continue}const c=r.map(i=>i.x+i.w/2),d=c.slice(1).map((v,i)=>v-c[i]),cw=r[0].w/r[0].s.length,md=d.reduce((a,b)=>a+b,0)/d.length;
      if(g&&c.every(v=>g.c.some(u=>Math.abs(u-v)<3)))g.r.push(...r);else if(d.length>1&&md>7*cw&&Math.max(...d)-Math.min(...d)<md*.12)G.push(g={c,r:[...r]});else g=null}
    for(const{r}of G){const fora=new Set(r),L=LS.flat(),a=L.findIndex(x=>fora.has(x[0])),z=L.findLastIndex(x=>fora.has(x[0]));/* só no fim, sem mais nada escrito depois, ou no começo, antes de qualquer acorde */if(L.slice(z+1).some(tem)&&L.slice(0,a).some(x=>usa.includes(x)))continue;const v=r.map(i=>acordeDe(i.s)),u=new Set(usa.flatMap(x=>so(x).filter(i=>!fora.has(i)).map(i=>acordeDe(i.s)))),t=new Set(v);let f=0;for(let i=1;i<v.length;i++)if(v[i]<v[i-1])f++;if(t.size==v.length&&f<=v.length*.15&&[...u].filter(x=>t.has(x)).length>=u.size*.6)q.I=q.I.filter(i=>!fora.has(i))}})}
// palavras na mesma altura do papel formam uma linha
function fileiras(I){const R=[];I.sort((a,b)=>a.y-b.y||a.x-b.x);for(const i of I){let r=null;for(let k=R.length-1;k>=0&&!r;k--)if(Math.abs(R[k].y-i.y)<Math.max(2,R[k].h*.32))r=R[k];if(r){r.p.push(i);r.h=Math.max(r.h,i.h)}else R.push({y:i.y,h:i.h,p:[i]})}return R.sort((a,b)=>a.y-b.y)}
// o corpo da cifra tem um tamanho de letra só: anúncio, rodapé e número de casa ficam de fora
function emLinhas(R,base,passo){const o=[];let ant=null;for(const r of R){if(base&&(r.h<base*.62||r.h>base*2.6))continue;r.p.sort((a,b)=>a.x-b.x);const p=junta(r.p),l={p,t:texto(p),y:r.y,h:r.h};if(ant!=null&&(r.y-ant)/passo>1.45)o.push({p:[],t:''});o.push(l);ant=r.y}return o}
// pedaços de uma mesma palavra que o PDF escreveu separados: "(" "C4" ")"
function junta(P){const o=[];for(const p of P){const u=o[o.length-1],cw=u?u.w/u.s.length:0;if(u&&p.x-(u.x+u.w)<Math.max(.8,cw*.18)&&p.x>u.x){u.s+=p.s;u.w=p.x+p.w-u.x}else o.push({s:p.s,x:p.x,w:p.w||1})}return o}
function texto(P){if(!P.length)return'';const cw=P.reduce((a,p)=>a+p.w,0)/P.reduce((a,p)=>a+p.s.length,0);let s='';for(const p of P){const k=s?Math.max(1,Math.round((p.x-P[0].x)/cw)-s.length):0;s+=' '.repeat(Math.min(k,80))+p.s}return s}
// duas colunas: muitas linhas recomeçam exatamente no mesmo ponto, perto do meio da folha, e quase nada passa por cima dele
function duasColunas(I,larg){const N={};for(const i of I)if(i.x>larg*.36&&i.x<larg*.64)N[Math.round(i.x)]=(N[Math.round(i.x)]||0)+1;let mx=0,cx=0;for(const k in N){const v=(N[+k-1]||0)+N[k]+(N[+k+1]||0);if(v>mx){mx=v;cx=+k}}if(mx<6)return null;
  const dir=I.filter(i=>Math.abs(i.x-cx)<1.6),y0=Math.min(...dir.map(i=>i.y))-3,pas=I.filter(i=>i.y>=y0&&i.x<cx-1.6&&i.x+i.w>cx-3).length,esq=I.filter(i=>i.y>=y0&&i.x+i.w<=cx-3).length,L=new Set(I.filter(i=>i.y>=y0&&i.x>=cx-1.6).map(i=>Math.round(i.y)));
  if(pas>1||esq<4||dir.length<L.size*.34)return null;return{x:cx-1.6,y:y0-18}}
// lê o arquivo com a biblioteca PDF.js (Mozilla, licença Apache 2.0), que só é carregada nesta hora
let lib=null;export async function lerPDF(ab){lib??=import('../pdf/pdf.js').catch(e=>{lib=null;throw new Error('O leitor de PDF não carregou. Verifique a internet e tente de novo, ou cole o texto da cifra.')});const P=await lib;P.GlobalWorkerOptions.workerSrc=new URL('../pdf/pdf.worker.js',import.meta.url).href;let d;
  try{d=await P.getDocument({data:new Uint8Array(ab),isEvalSupported:false,disableFontFace:true,useSystemFonts:false,stopAtErrors:false,verbosity:0}).promise}catch(e){throw new Error(e?.name=='PasswordException'?'Este PDF tem senha. Salve uma cópia sem senha e tente de novo.':'Não consegui abrir este PDF. Salve de novo pelo navegador ou cole o texto da cifra.')}
  const pags=[];let n=0;try{for(let i=1;i<=Math.min(30,d.numPages);i++){const p=await d.getPage(i),v=p.getViewport({scale:1}),t=await p.getTextContent(),it=[];for(const x of t.items){if(!x.str||!x.str.trim())continue;const[a,b,c2,e2,ex,ey]=x.transform,[px,py]=v.convertToViewportPoint(ex,ey),h=Math.hypot(c2,e2)||Math.hypot(a,b);/* texto virado de lado não é cifra */if(Math.abs(b)>Math.abs(a)*.3)continue;let o=0;const cw=x.width/x.str.length;for(const m of x.str.matchAll(/\S+/g))it.push({s:m[0],x:px+m.index*cw,y:py,w:m[0].length*cw,h});n+=x.str.trim().length}pags.push({larg:v.width,itens:it})}}finally{d.destroy?.().catch?.(()=>{})}
  if(n<20)throw new Error('Este PDF é uma imagem, sem texto dentro. Salve a cifra direto do site (Imprimir, Salvar como PDF) ou cole o texto dela.');return pags}
export const interpretarPDF=async ab=>interpretar(linhasPDF(await lerPDF(ab)));
