// Compasso — nome da música e do artista, sem o que sobra do nome do arquivo. Só texto: sem tela e sem banco de dados.
const semAc=s=>(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,''),chave=s=>semAc(s).toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
// rótulos que os vídeos e os arquivos trazem, e que não são nome de nada
const ROT='ao vivo|live|clipe|videoclipe|v[ií]deo|[áa]udio|lyrics?|letras?|legendad[oa]|oficial|official|visualizer|hd|hq|4k|full album|dvd|cifras?|remaster(?:ed|izad[oa])?|cifra ?club|tutorial|webclipe',
  ENTRE=new RegExp(`\\s*[(\\[{][^)\\]}]*\\b(?:${ROT})\\b[^)\\]}]*[)\\]}]`,'gi'),SO=new RegExp(`^(?:(?:${ROT}|com|em|a|o|e|de|do|da|music|completo|completa|\\d{4})\\s*)+$`,'i'),
  // no fim de um pedaço: "Tempo de Festa Ao Vivo em Brasília", "Nada Mais Clipe Oficial"
  FIM=/\s+(?:ao vivo(?:\s+(?:em|no|na|de)\s.+)?|(?:v[ií]deo ?|web ?)?clipe(?: oficial)?|(?:v[ií]deo|[áa]udio|lyric|lyrics|official|oficial)(?:\s+(?:oficial|official|video|v[ií]deo|audio|music|com|letra|clipe|lyric))*|com letra|legendad[oa]|playback com letra|live|hd|hq|4k)\s*$/i,
  // "part. Fulano", "feat. Beltrano"
  PART=/\s*[([{]?\s*\b(?:part(?:\.|icipa[cç][aã]o(?: especial)?(?: de)?:?)|feat\.?|ft\.|com participa[cç][aã]o de)\s.*$/i,
  CANAL=/(?:\b(?:music|musica|records|gravadora|gospel|produ[cç][oõ]es|oficial|official|tv|channel|canal|vevo|topic|distribuidora|entertainment)\b)\s*$/i,TITULO=/^(?:medley|pot[- ]?pourri|hino|sele[cç][aã]o)\b/i,SEP=/\s+[-–—|•·~]+\s+|\s*\/\/\s*/;
const fim=s=>{let a;do{a=s;s=s.replace(FIM,'')}while(s!=a);return s},poda=s=>fim(s.replace(ENTRE,' ').replace(/\s+/g,' ').trim()).replace(/^[\s\-–—_.,]+|[\s\-–—_,]+$/g,'').trim();
// tudo em maiúsculas vira nome comum
const MIUDAS=new Set('de da do das dos e em o a os as no na nos nas ao aos à às um uma com por para que'.split(' ')),calma=s=>/[A-ZÀ-Ú]{3}/.test(s)&&s==s.toUpperCase()?s.toLowerCase().replace(/[^\s([{'"-]+/g,(w,i)=>i&&MIUDAS.has(w)?w:w[0].toUpperCase()+w.slice(1)):s;
// três nomes ou mais, separados por vírgula. “Santo, Santo, Santo” é título, não lista
const lista=p=>{const l=p.split(',').map(chave).filter(Boolean);return l.length>2&&new Set(l).size>1};
// quem canta: o primeiro da lista, sem o que vem entre parênteses
const quem=s=>calma(s.replace(PART,'').replace(/\s*[([{].*$/,'').split(/\s*[,;]\s*|\s+&\s+(?=.*,)/)[0].trim()),oque=s=>calma(poda(s.replace(PART,'')));
// arq: o nome do arquivo. artistas: os que já estão na Biblioteca. Devolve {titulo, artista}
export function nomes(arq,artistas=[]){const base=arq.replace(/\.(?:mp3|wav|m4a|aac|flac|ogg|opus|mp4|webm|zip|pdf|wma|aiff?)$/i,'').replace(/\s_\s/g,' | ').replace(/_/g,' ').replace(/^\s*(?:www\.)?[\w-]+\.(?:com|net|org|cc|io|to)(?:\.br)?\s*[-–]?\s*/i,'').replace(/[\s([]*\b\d{2,3}\s?kbps\b[)\]]*/gi,'').replace(/\s*\(\d\)\s*$/,'').replace(/^\s*(?:\d{1,3}(?:\s*[-)]\s*|\.\s+)|0\d\s+)(?=\S)/,'').replace(/\s+/g,' ').trim();
  const cru=base.replace(ENTRE,m=>/part\.|feat|ft\./i.test(m)?m:' ').replace(/\s+/g,' ').split(SEP).map(s=>s.trim()).filter(s=>s&&!SO.test(s)),P=cru.map(poda),n=P.length;if(!n)return{titulo:calma(base)||'Sem nome',artista:''};if(n==1)return{titulo:oque(P[0])||P[0],artista:''};
  const K=P.map(chave),sabe=new Set(artistas.map(chave).filter(x=>x.length>2));let a=-1;
  // quem já está na Biblioteca; depois, o pedaço que se repete ("Título - Fulano, Beltrano - Fulano"); depois, uma lista de nomes
  a=K.findIndex(k=>sabe.has(k));if(a<0)a=P.findIndex(p=>sabe.has(chave(quem(p))));
  if(a<0)for(let i=0;i<n&&a<0;i++)for(let j=0;j<n;j++)if(i!=j&&K[i].length>2&&(K[j]==K[i]||K[j].startsWith(K[i]+' '))){a=i;break}
  if(a<0){const l=P.findIndex(lista);if(l>=0)a=l}
  // o pedaço que traz "Ao Vivo" ou "Clipe Oficial", ou que começa com "Medley", é o título; o outro, quem canta
  if(a<0){const t=P.findIndex(p=>TITULO.test(p)),u=t>=0?t:cru.findIndex(p=>FIM.test(p));if(u==0)a=1}
  if(a<0)a=0;const artista=quem(P[a]),ka=chave(artista);let I=P.map((_,i)=>i).filter(i=>i!=a&&K[i]!=ka&&!K[i].startsWith(ka+' '));if(!I.length)I=P.map((_,i)=>i).filter(i=>i!=a);/* o nome do canal ou da gravadora no fim, ou a lista de quem participa */if(I.length>1)I=I.filter((q,i)=>!i||!CANAL.test(P[q])&&!CANAL.test(cru[q])&&!lista(P[q]));const T=I.map(i=>P[i]);
  return{titulo:oque(T.join(' - '))||T[0],artista}}
// o nome guardado ainda traz sobras do arquivo?
const sujo=(t,a)=>{const j=[a,t].filter(Boolean).join(' - ');return j.split(SEP).length>2||poda(t)!=t.trim()||poda(a)!=a.trim()&&!!a||PART.test(t)||(a.match(/,/g)||[]).length>1||a.length>46||/_/.test(j)};
// música que já estava aqui: devolve {titulo, artista} mais limpos, ou null. A cifra, quando há, diz os dois com certeza
export function arrumar(m,artistas=[]){if(m.nm||m.demo||m.soClick)return null;const t=m.titulo||'',a=m.artista||'',c=m.cifra,j=' '+chave(a+' '+t)+' ';let r=null;
  if(c?.titulo&&c.artista&&j.includes(' '+chave(c.titulo)+' ')&&(!a||j.includes(' '+chave(c.artista)+' '))&&(sujo(t,a)||chave(a)==chave(c.titulo)||!a))r={titulo:calma(c.titulo),artista:calma(c.artista)};else if(sujo(t,a))r=nomes([a,t].filter(Boolean).join(' - '),artistas);
  return r&&r.titulo&&(r.titulo!=t||r.artista!=a)?r:null}
