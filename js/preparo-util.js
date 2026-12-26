// Compasso — o que o motor, o leitor de áudio e o preparo de tom precisam saber de uma versão que ainda está pela metade.
export const BL=65536;
// emenda de dois trechos feitos em separado: 40 ms que acabam 5 ms antes da divisa, que cai num tempo 1. O ataque da batida é inteiro do trecho novo
export const EMENDA=1764,GUARDA=220;
// primeiro bloco gravado pelo trecho que começa na amostra a: ele começa antes da emenda
export const primeiro=a=>a>0?Math.floor((a-GUARDA-EMENDA)/BL):0;
// p: {nb: quantos blocos a versão tem, R: [[primeiro bloco pronto, até qual], ...]}; sem p, a versão está inteira
export const temBloco=(p,b)=>!p||b>=p.nb||p.R.some(r=>b>=r[0]&&b<r[1]);
