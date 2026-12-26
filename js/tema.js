// Compasso — claro ou escuro. Segue o aparelho, a não ser que a pessoa escolha em Ajustes. O Palco fica escuro, como a sala.
const raiz=document.documentElement,mq=matchMedia('(prefers-color-scheme:dark)'),ouv=new Set();let cfg=null,lidas=null;
export const aoTema=f=>{ouv.add(f);return()=>ouv.delete(f)};
export function tema(c){if(c)cfg=c;const a=cfg?.aparencia||'auto',fora=raiz.dataset.theme;let e=a=='escura'||a=='auto'&&(fora?fora=='dark':mq.matches);/* guardado também fora do banco, para a tela já abrir na cor certa */try{localStorage.setItem('compasso-aparencia',a)}catch{}
  if(document.body.dataset.tela=='palco'&&cfg?.palcoEscuro!==false)e=true;const t=e?'e':'c';lidas=null;if(raiz.dataset.tema==t)return;raiz.dataset.tema=t;document.querySelector('meta[name=theme-color]')?.setAttribute('content',e?'#1a1a1c':'#ffffff');for(const f of ouv)f()}
// cores de agora para o que é desenhado em canvas
export const cores=()=>{if(lidas)return lidas;const s=getComputedStyle(document.body),o={escuro:raiz.dataset.tema=='e'};for(const k of['f0','f1','f2','f3','f4','t','t2','t3','cmd','cmdt','sol','al'])o[k]=s.getPropertyValue('--'+k).trim();return lidas=o};
mq.addEventListener?.('change',()=>tema());new MutationObserver(()=>tema()).observe(raiz,{attributes:true,attributeFilter:['data-theme']});
// mistura de duas cores #rrggbb: p de 0 (a) a 1 (b)
export const mistura=(a,b,p)=>'#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-p)+parseInt(b.slice(i,i+2),16)*p).toString(16).padStart(2,'0')).join('');
