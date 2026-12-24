// Compasso — redes de separação montadas sobre o núcleo em WebAssembly.
// SCNet (Tong et al., 2024; pesos MIT de starrytong) e HTDemucs 6 fontes (Meta; pesos de uso não comercial/científico).
export class Nucleo{
  static async criar(bin){const m=await WebAssembly.instantiate(bin,{});const n=new Nucleo();n.f=(m.instance||m).exports;n.mem=n.f.memory;n.p=(n.f.heap_base()+63)&~63;n.f.fft_init();n.pico=0;return n}
  // memória: ponteiro que só avança; 'marca' e 'volta' devolvem o que era provisório
  aloc(nf){const p=this.p;this.p=(p+nf*4+79)&~15;if(this.p>this.pico)this.pico=this.p;const falta=this.p-this.mem.buffer.byteLength;if(falta>0)this.mem.grow(Math.ceil(falta/65536)+16);return p}
  marca(){return this.p} volta(m){this.p=m}
  f32(p,n){return new Float32Array(this.mem.buffer,p,n)}
}
const ceil8=n=>(n+7)&~7;
export class Rede{
  constructor(n,fonte){this.n=n;this.f=n.f;this.fonte=fonte}
  // tensor cru em fp32, provisório
  cru(nome){const t=this.fonte(nome),n=this.n,p=n.aloc(t.length);if(t instanceof Uint16Array){const q=n.aloc(Math.ceil(t.length/2));new Uint16Array(n.mem.buffer,q,t.length).set(t);this.f.f16to32(p,q,t.length)}else n.f32(p,t.length).set(t);return p}
  vet(nome,tam){const n=this.n,t=this.fonte(nome),p=n.aloc(ceil8(tam||t.length)),m=n.marca();n.f32(p,ceil8(tam||t.length)).fill(0);const r=this.cru(nome);n.f32(p,t.length).set(n.f32(r,t.length));n.volta(m);return p}
  emp(N,K,mats,faz){const n=this.n,p=n.aloc(ceil8(N)*K*mats),m=n.marca();faz(p,ceil8(N)*K*4);n.volta(m);return p}
  lin(nome,N,K,extra=0){return this.emp(N,K,1,p=>{const r=this.cru(nome)+extra*4;this.f.pack3(p,r,N,K,1,0,1,0,K,1)})}
  c33(nome,N,Ci,dobra){return this.emp(N,3*Ci,3,(p,tam)=>{const C=dobra?2*Ci:Ci,r=this.cru(nome);if(dobra){const w=this.n.f32(r,N*C*9);for(let o=0;o<N;o++){const b=o*C*9;for(let i=0;i<Ci*9;i++)w[b+i]+=w[b+Ci*9+i]}}
    for(let d=0;d<3;d++)this.f.pack3(p+d*tam,r+d*12,N,C*9,1,0,3,1,Ci,9)})}
  c13(nome,N,Ci){return this.emp(N,Ci,3,(p,tam)=>{const r=this.cru(nome);for(let j=0;j<3;j++)this.f.pack3(p+j*tam,r+j*4,N,Ci*3,1,0,1,0,Ci,3)})}
  cf(nome,N,Ci,k){return this.emp(N,k*Ci,1,p=>{const r=this.cru(nome);this.f.pack3(p,r,N,Ci*k,1,0,k,1,Ci,k)})}
  ctf(nome,Co,Ci,k){return this.emp(k*Co,Ci,1,p=>{const r=this.cru(nome),q=this.n.aloc(k*Co*Ci),a=this.n.f32(r,k*Co*Ci),b=this.n.f32(q,k*Co*Ci);
    for(let c=0;c<Ci;c++)for(let o=0;o<Co;o++)for(let j=0;j<k;j++)b[(j*Co+o)*Ci+c]=a[(c*Co+o)*k+j];this.f.pack3(p,q,k*Co,Ci,1,0,1,0,Ci,1)})}
  matriz(l,c,fn){const p=this.n.aloc(l*c),a=this.n.f32(p,l*c);for(let i=0;i<l;i++)for(let j=0;j<c;j++)a[i*c+j]=fn(i,j);return p}
}

export class SCNet extends Rede{
  // segmento de 11 s (485100 amostras), 476 quadros
  static SEG=485100; fontes=['drums','bass','other','vocals'];
  constructor(n,fonte,dims=[4,32,64,128]){super(n,fonte);const T=this.T=476,D=this.D=dims,SR=[.175,.392],ks=[3,4,16],st=[1,4,16],dep=[3,2,1];
    let F=2049;this.enc=[];
    for(let i=0;i<3;i++){const e={Ci:D[i],Co:D[i+1],F,b:[]};const a=Math.ceil(F*SR[0]),b=Math.ceil(F*(SR[0]+SR[1])),lim=[[0,a],[a,b],[b,F]];let Fo=0;
      lim.forEach(([ini,fim],j)=>{const l=fim-ini,tp=st[j]==1?ks[j]-1:(st[j]-l%st[j])%st[j],fo=(l+tp-ks[j])/st[j]+1;
        const P=`encoder.${i}.SDlayer.convs.${j}.`,bd={ini,l,pl:tp>>1,fo,oo:Fo,k:ks[j],s:st[j],P:this.cf(P+'weight',e.Co,e.Ci,ks[j]),b:this.vet(P+'bias'),m:[]};Fo+=fo;
        const h=e.Co/4;for(let d=0;d<dep[j];d++){const q=`encoder.${i}.conv_modules.${j}.layers.${d}.`;
          const w=this.fonte(q+'3.weight');const dw=this.n.aloc(3*ceil8(h)),mk=n.marca(),r=this.cru(q+'3.weight');const A=n.f32(r,h*3),B=n.f32(dw,3*h);for(let c=0;c<h;c++)for(let x=0;x<3;x++)B[x*h+c]=A[c*3+x];n.volta(mk);
          bd.m.push({g0:this.vet(q+'0.weight'),b0:this.vet(q+'0.bias'),P1:this.c13(q+'1.weight',2*h,e.Co),b1:this.vet(q+'1.bias'),dw,bd:this.vet(q+'3.bias'),g4:this.vet(q+'4.weight'),b4:this.vet(q+'4.bias'),P6:this.lin(q+'6.weight',e.Co,h),b6:this.vet(q+'6.bias')})}
        e.b.push(bd)});
      e.Fo=Fo;e.G=this.c33(`encoder.${i}.globalconv.weight`,e.Co,e.Co);e.Gb=this.vet(`encoder.${i}.globalconv.bias`);this.enc.push(e);F=Fo}
    this.F3=F;
    this.dec=[];for(let i=0;i<3;i++){const e=this.enc[2-i],C=e.Co,Cs=i==2?16:D[2-i],d={C,Cs,P:this.c33(`decoder.${i}.0.conv.weight`,2*C,C,true),b:this.vet(`decoder.${i}.0.conv.bias`),t:[]};
      e.b.forEach((bd,j)=>{const cur=(bd.fo-1)*bd.s+bd.k;d.t.push({P:this.ctf(`decoder.${i}.1.convtrs.${j}.weight`,Cs,C,bd.k),b:this.vet(`decoder.${i}.1.convtrs.${j}.bias`),tr:Math.abs(bd.l-cur)>>1})});this.dec.push(d)}
    this.dp=[];for(let i=0;i<6;i++){const C=D[3]*(i%2?2:1),q=`separation_net.dp_modules.${i}.`,o={C,l:[]};for(let j=0;j<2;j++){const r={g:this.vet(q+`norm_layers.${j}.weight`),b:this.vet(q+`norm_layers.${j}.bias`),P:this.lin(q+`linear_layers.${j}.weight`,C,2*C),pb:this.vet(q+`linear_layers.${j}.bias`),d:[]};
        for(const s of['','_reverse']){const L=q+`lstm_layers.${j}.`,b=this.vet(L+'bias_ih_l0'+s),mk=n.marca(),b2=this.cru(L+'bias_hh_l0'+s);this.f.add(b,b2,4*C);n.volta(mk);r.d.push({Pi:this.lin(L+'weight_ih_l0'+s,4*C,C),Ph:this.lin(L+'weight_hh_l0'+s,4*C,C),b})}o.l.push(r)}this.dp.push(o)}
    const K=T/2+1,q=1/Math.sqrt(T),w=2*Math.PI/T;this.K=K;
    this.Dc=this.matriz(K,T,(k,t)=>Math.cos(w*(k*t%T))*q);this.Ds=this.matriz(K,T,(k,t)=>-Math.sin(w*(k*t%T))*q);
    this.Ec=this.matriz(T,K,(t,k)=>(k&&k<K-1?2:1)*Math.cos(w*(k*t%T))*q);this.Es=this.matriz(T,K,(t,k)=>-(k&&k<K-1?2:1)*Math.sin(w*(k*t%T))*q);
    this.base=n.marca()}
  // E, D: Float32Array de até SEG amostras. Devolve {fonte:[E,D]}
  separar(E,Dr,prog){const n=this.n,f=this.f,T=this.T,SEG=SCNet.SEG,N=T*1024-1024;n.volta(this.base);
    const M0=n.marca();
    // espectro [2049][T][4]
    let x=n.aloc(2049*T*4);{const m=n.marca(),pad=n.aloc(N+4096);[E,Dr].forEach((c,ch)=>{const a=n.f32(pad,N+4096);a.fill(0);a.set(c.length>SEG?c.subarray(0,SEG):c,2048);for(let i=1;i<=2048;i++){a[2048-i]=a[2048+i];a[2047+N+i]=a[2047+N-i]}
      for(let t=0;t<T;t++)f.rfft(pad+t*4096,0,x+(t*4+ch*2)*4,T*4,2049,1/64)});n.volta(m)}
    const skips=[];
    this.enc.forEach((e,i)=>{const R=T*e.Co,y=n.aloc(e.Fo*R),m=n.marca();
      for(const b of e.b){const yb=y+b.oo*R*4,m2=n.marca(),buf=n.aloc(T*b.k*e.Ci);f.convf(x+b.ini*T*e.Ci*4,b.l,T,e.Ci,b.k,b.s,b.pl,b.P,b.b,e.Co,b.fo,yb,buf);n.volta(m2);
        const h=e.Co/4,t1=n.aloc(R),t2=n.aloc(T*2*h),t3=n.aloc(T*h),bf=n.aloc((T+2)*e.Co);
        for(const l of b.m)for(let r=0;r<b.fo;r++){const xr=yb+r*R*4;f.copy(t1,xr,R);f.gnorm(t1,T,e.Co,1,l.g0,l.b0);f.conv13(t1,1,T,e.Co,l.P1,l.b1,2*h,1,t2,bf);f.glu(t2,T,h,t2);f.dw3(t2,1,T,h,l.dw,l.bd,t3);f.gnorm(t3,T,h,1,l.g4,l.b4);f.swish(t3,T*h);f.gemm(T,t3,h,h,l.P6,e.Co,l.b6,t1,e.Co,0);f.add(xr,t1,R)}
        n.volta(m2)}
      f.gelu(y,e.Fo*R);skips.push(y);
      const z=n.aloc(e.Fo*R),m3=n.marca(),bf=n.aloc((T+2)*e.Co);f.conv33(y,e.Fo,T,e.Co,e.G,e.Gb,e.Co,z,bf);n.volta(m3);x=z;prog&&prog((i+1)*.04)});
    // caminho duplo
    const F=this.F3;let TT=T,C=128;const A=n.aloc(F*T*256),B=n.aloc(F*T*256);f.copy(A,x,F*T*128);let cur=A,alt=B;
    this.dp.forEach((d,i)=>{C=d.C;TT=i%2?this.K:T;const tot=F*TT;
      d.l.forEach((l,j)=>{const m=n.marca(),u=n.aloc(tot*C),v=n.aloc(tot*2*C);f.copy(u,cur,tot*C);f.gnorm(u,tot,C,1,l.g,l.b);let ent=u,L=F,Nb=TT;
        if(j==1){f.transp(u,F,TT,C,alt);ent=alt;L=TT;Nb=F}
        const m2=n.marca(),bf=n.aloc(Nb*6*C);l.d.forEach((g,r)=>f.lstm(ent,L,Nb,C,C,g.Pi,g.Ph,g.b,v,r,bf));n.volta(m2);
        f.gemm(tot,v,2*C,2*C,l.P,C,l.pb,u,C,0);
        if(j==1){f.transp(u,TT,F,C,v);f.add(cur,v,tot*C)}else f.add(cur,u,tot*C);n.volta(m);prog&&prog(.12+.76*(i*2+j+1)/12)});
      const m=n.marca();
      if(i%2==0){const P=n.aloc(TT*C);for(let r=0;r<F;r++){f.pack3(P,cur+r*TT*C*4,C,1,1,0,1,0,TT,C);const o=alt+r*this.K*2*C*4;f.gemm(this.K,this.Dc,TT,TT,P,C,0,o,2*C,0);f.gemm(this.K,this.Ds,TT,TT,P,C,0,o+C*4,2*C,0)}}
      else{const H=C/2,P=n.aloc(TT*H);for(let r=0;r<F;r++){const e=cur+r*TT*C*4,o=alt+r*T*H*4;f.pack3(P,e,H,1,1,0,1,0,TT,C);f.gemm(T,this.Ec,TT,TT,P,H,0,o,H,0);f.pack3(P,e+H*4,H,1,1,0,1,0,TT,C);f.gemm(T,this.Es,TT,TT,P,H,0,o,H,1)}}
      n.volta(m);[cur,alt]=[alt,cur]});
    // decodificador: as saídas alternam dentro da área já reservada
    x=cur;this.dec.forEach((d,i)=>{const e=this.enc[2-i],Fi=e.Fo,s=skips[2-i];f.add(s,x,Fi*T*d.C);/* reaproveita o atalho como entrada */
      const y=n.aloc(e.F*T*d.Cs),m=n.marca(),u=n.aloc(3*T*2*d.C);
      // convolução 3x3 + GLU por faixa de linhas: resultado volta para uma área compacta
      const g=n.aloc(Fi*T*d.C),bf=n.aloc((T+2)*d.C),lin=n.aloc(T*2*d.C),R=T*d.C,tam=ceil8(2*d.C)*3*d.C*4;
      for(let r=0;r<Fi;r++){let pr=1;for(let k=0;k<3;k++){const q=r+k-1;if(q<0||q>=Fi)continue;f.zero(bf,d.C);f.copy(bf+d.C*4,s+q*R*4,R);f.zero(bf+d.C*4+R*4,d.C);f.gemm(T,bf,d.C,3*d.C,d.P+k*tam,2*d.C,d.b,lin,2*d.C,pr?0:1);pr=0}f.glu(lin,T,d.C,g+r*R*4)}
      e.b.forEach((b,j)=>{const m2=n.marca(),bb=n.aloc(T*b.k*d.Cs);f.convtrf(g+b.oo*R*4,b.fo,T,d.C,b.k,b.s,d.t[j].tr,d.t[j].P,d.t[j].b,d.Cs,b.l,y+b.ini*T*d.Cs*4,bb);n.volta(m2)});
      n.volta(m);x=y;prog&&prog(.88+(i+1)*.03)});
    // volta ao tempo
    const out={},tam=Math.min(E.length,SEG);const m=n.marca(),o=n.aloc(N+4096);if(!this.env){this.env=new Float32Array(N+4096);for(let t=0;t<T;t++)for(let i=0;i<4096;i++)this.env[t*1024+i]++}
    this.fontes.forEach((nm,s)=>{out[nm]=[0,1].map(ch=>{f.zero(o,N+4096);for(let t=0;t<T;t++)f.irfft_ola(x+(t*16+s*4+ch*2)*4,T*16,2049,0,1/64,o+t*4096);const a=n.f32(o,N+4096),r=new Float32Array(tam);for(let i=0;i<tam;i++)r[i]=a[i+2048]/this.env[i+2048];return r})});
    n.volta(M0);prog&&prog(1);return out}
}

export class HTDemucs6 extends Rede{
  // segmento de 7,8 s (343980 amostras), 336 quadros
  static SEG=343980; fontes=['drums','bass','other','vocals','guitar','piano'];
  constructor(n,fonte){super(n,fonte);const C=[48,96,192,384],v=(k,t)=>this.vet(k,t);this.T=336;
    const dconv=(q,c)=>[0,1].map(d=>{const p=`${q}.dconv.layers.${d}.`,h=c/8;return{h,d:d+1,P0:this.c13(p+'0.weight',h,c),b0:v(p+'0.bias'),g1:v(p+'1.weight'),n1:v(p+'1.bias'),P3:this.lin(p+'3.weight',2*c,h),b3:v(p+'3.bias'),g4:v(p+'4.weight'),n4:v(p+'4.bias'),ls:v(p+'6.scale')}});
    this.e=[];this.te=[];this.d=[];this.td=[];
    for(let i=0;i<4;i++){const ci=i?C[i-1]:4,co=C[i],q=`encoder.${i}`,t=`tencoder.${i}`,ct=i?C[i-1]:2;
      this.e.push({ci,co,P:this.cf(q+'.conv.weight',co,ci,8),b:v(q+'.conv.bias'),dc:dconv(q,co),R:this.lin(q+'.rewrite.weight',2*co,co),rb:v(q+'.rewrite.bias')});
      this.te.push({ci:ct,co,P:this.cf(t+'.conv.weight',co,ct,8),b:v(t+'.conv.bias'),dc:dconv(t,co),R:this.lin(t+'.rewrite.weight',2*co,co),rb:v(t+'.rewrite.bias')})}
    for(let i=0;i<4;i++){const c=C[3-i],co=i<3?C[2-i]:24,ct=i<3?C[2-i]:12,q=`decoder.${i}`,t=`tdecoder.${i}`;
      this.d.push({c,co,R:this.c33(q+'.rewrite.weight',2*c,c),rb:v(q+'.rewrite.bias'),dc:dconv(q,c),P:this.ctf(q+'.conv_tr.weight',co,c,8),b:v(q+'.conv_tr.bias')});
      this.td.push({c,co:ct,R:this.c13(t+'.rewrite.weight',2*c,c),rb:v(t+'.rewrite.bias'),dc:dconv(t,c),P:this.ctf(t+'.conv_tr.weight',ct,c,8),b:v(t+'.conv_tr.bias')})}
    this.emb=v('freq_emb.embedding.weight');
    const D=384,tr='crosstransformer.',camada=(q,cruz)=>{const a=q+(cruz?'cross_attn.':'self_attn.');return{cruz,g1:v(q+'norm1.weight'),n1:v(q+'norm1.bias'),g2:v(q+'norm2.weight'),n2:v(q+'norm2.bias'),...(cruz?{g3:v(q+'norm3.weight'),n3:v(q+'norm3.bias')}:{}),
        Q:this.lin(a+'in_proj_weight',D,D),K:this.lin(a+'in_proj_weight',D,D,D*D),V:this.lin(a+'in_proj_weight',D,D,2*D*D),ib:v(a+'in_proj_bias'),O:this.lin(a+'out_proj.weight',D,D),ob:v(a+'out_proj.bias'),
        L1:this.lin(q+'linear1.weight',4*D,D),l1:v(q+'linear1.bias'),L2:this.lin(q+'linear2.weight',D,4*D),l2:v(q+'linear2.bias'),s1:v(q+'gamma_1.scale'),s2:v(q+'gamma_2.scale'),go:v(q+'norm_out.weight'),no:v(q+'norm_out.bias')}};
    this.tf=[];this.tt=[];for(let i=0;i<5;i++){this.tf.push(camada(tr+`layers.${i}.`,i%2==1));this.tt.push(camada(tr+`layers_t.${i}.`,i%2==1))}
    this.ni=[v(tr+'norm_in.weight'),v(tr+'norm_in.bias')];this.nt=[v(tr+'norm_in_t.weight'),v(tr+'norm_in_t.bias')];
    const T=336,F=8,H=192;this.pf=this.matriz(F*T,D,(i,c)=>{const f=i/T|0,t=i%T,p=c<H?t:f,k=c%H,w=Math.exp((k&~1)*-(Math.log(1e4)/H));return k&1?Math.cos(p*w):Math.sin(p*w)});
    this.pt=this.matriz(1344,D,(i,c)=>{const p=i/Math.pow(1e4,(c%H)/(H-1));return c<H?Math.cos(p):Math.sin(p)});
    this.win=this.matriz(1,4096,(a,i)=>.5-.5*Math.cos(2*Math.PI*i/4096));this.base=n.marca();
    this.env=new Float32Array(340*1024+4096);const w=n.f32(this.win,4096);for(let t=0;t<340;t++)for(let i=0;i<4096;i++)this.env[t*1024+i]+=w[i]*w[i]}
  dconv(x,n,T,C,dc){const f=this.f,N=this.n;for(const l of dc){const m=N.marca(),u=N.aloc(T*l.h+8),w=N.aloc(T*2*C),b=N.aloc((T+2*l.d)*C);
      for(let r=0;r<n;r++){const xr=x+r*T*C*4;f.conv13(xr,1,T,C,l.P0,l.b0,l.h,l.d,u,b);f.gnorm(u,T,l.h,1,l.g1,l.n1);f.gelu(u,T*l.h);f.gemm(T,u,l.h,l.h,l.P3,2*C,l.b3,w,2*C,0);f.gnorm(w,T,2*C,1,l.g4,l.n4);f.glu(w,T,C,w);f.addscale(xr,w,l.ls,T,C)}N.volta(m)}}
  bloco(x,n,k,nk,l){const f=this.f,N=this.n,D=384,m=N.marca(),a=N.aloc(n*D),q=N.aloc(n*D);let kv=a,nk2=n;f.lnorm(x,n,D,l.g1,l.n1,a);
    if(l.cruz){kv=N.aloc(nk*D);nk2=nk;f.lnorm(k,nk,D,l.g2,l.n2,kv)}
    const K=N.aloc(nk2*D),V=N.aloc(nk2*D),y=N.aloc(n*D);f.gemm(n,a,D,D,l.Q,D,l.ib,q,D,0);f.gemm(nk2,kv,D,D,l.K,D,l.ib+D*4,K,D,0);f.gemm(nk2,kv,D,D,l.V,D,l.ib+2*D*4,V,D,0);
    const m2=N.marca(),b=N.aloc((nk2+8)*96+48*(nk2+8));f.attn(q,n,K,V,nk2,D,8,y,b);N.volta(m2);f.gemm(n,y,D,D,l.O,D,l.ob,a,D,0);f.addscale(x,a,l.s1,n,D);
    f.lnorm(x,n,D,l.cruz?l.g3:l.g2,l.cruz?l.n3:l.n2,a);const h=N.aloc(256*4*D);for(let i=0;i<n;i+=256){const z=Math.min(256,n-i),o=i*D*4;f.gemm(z,a+o,D,D,l.L1,4*D,l.l1,h,4*D,0);f.gelu(h,z*4*D);f.gemm(z,h,4*D,4*D,l.L2,D,l.l2,q+o,D,0)}
    f.addscale(x,q,l.s2,n,D);f.gnorm(x,n,D,1,l.go,l.no);N.volta(m)}
  separar(E,Dr,prog){const n=this.n,f=this.f,T=this.T,L=HTDemucs6.SEG;n.volta(this.base);const P=(v)=>prog&&prog(v),tam=Math.min(E.length,L);
    let x=n.aloc(2048*T*4),xt=n.aloc(L*2);{const m=n.marca(),N=T*1024+3072,pad=n.aloc(N);[E,Dr].forEach((c,ch)=>{const a=n.f32(pad,N),z=n.f32(xt,L*2);a.fill(0);a.set(c.length>L?c.subarray(0,L):c,1536);for(let i=0;i<L;i++)z[i*2+ch]=a[1536+i];
        for(let i=1;i<=1536;i++)a[1536-i]=a[1536+i];for(let i=1;i<=1620;i++)a[1535+L+i]=a[1535+L-i];for(let t=0;t<T;t++)f.rfft(pad+t*4096,this.win,x+(t*4+ch*2)*4,T*4,2048,1/64)});n.volta(m)}
    const st=(p,q)=>{const r=new Float64Array(n.mem.buffer,f.stats(p,q,1),2),o=[r[0],r[1]];f.affine(p,q,1/(1e-5+o[1]),-o[0]/(1e-5+o[1]));return o},[mu,sd]=st(x,2048*T*4),[mt,sdt]=st(xt,L*2);
    const sk=[],skt=[],Ls=[L];let F=2048,Lt=L;
    for(let i=0;i<4;i++){const e=this.e[i],Fo=F/4,y=n.aloc(Fo*T*e.co),m=n.marca();{const b=n.aloc(T*8*e.ci);f.convf(x,F,T,e.ci,8,4,2,e.P,e.b,e.co,Fo,y,b)}n.volta(m);f.gelu(y,Fo*T*e.co);this.dconv(y,Fo,T,e.co,e.dc);
        {const w=n.aloc(T*2*e.co),R=T*e.co*4;for(let r=0;r<Fo;r++){f.gemm(T,y+r*R,e.co,e.co,e.R,2*e.co,e.rb,w,2*e.co,0);f.glu(w,T,e.co,y+r*R)}n.volta(m)}
        if(i==0)for(let r=0;r<Fo;r++)f.addrow(y+r*T*48*4,this.emb+r*48*4,T,48,2);
        sk.push(y);x=y;F=Fo;
      const t=this.te[i],Lo=Math.ceil(Lt/4),z=n.aloc(Lo*t.co),m2=n.marca();{const b=n.aloc((Lt+20)*t.ci);f.conv1s(xt,Lt,t.ci,8,4,2,t.P,t.b,t.co,Lo,z,b)}n.volta(m2);f.gelu(z,Lo*t.co);this.dconv(z,1,Lo,t.co,t.dc);
        {const w=n.aloc(1024*2*t.co);for(let r=0;r<Lo;r+=1024){const q=Math.min(1024,Lo-r),o=z+r*t.co*4;f.gemm(q,o,t.co,t.co,t.R,2*t.co,t.rb,w,2*t.co,0);f.glu(w,q,t.co,o)}n.volta(m2)}
        skt.push(z);xt=z;Lt=Lo;Ls.push(Lo);P(.05*(i+1))}
    // transformador cruzado (cópias: os atalhos precisam ficar intactos)
    const NF=8*T,D=384,u=n.aloc(NF*D),w=n.aloc(Lt*D);f.lnorm(x,NF,D,...this.ni,u);f.add(u,this.pf,NF*D);f.lnorm(xt,Lt,D,...this.nt,w);f.add(w,this.pt,Lt*D);
    for(let i=0;i<5;i++){const a=this.tf[i],b=this.tt[i];if(!a.cruz){this.bloco(u,NF,0,0,a);this.bloco(w,Lt,0,0,b)}else{const m=n.marca(),ant=n.aloc(NF*D);f.copy(ant,u,NF*D);this.bloco(u,NF,w,Lt,a);this.bloco(w,Lt,ant,NF,b);n.volta(m)}P(.2+.1*(i+1))}
    x=u;xt=w;
    for(let i=0;i<4;i++){const d=this.d[i],s=sk[3-i],Fo=F*4,y=n.aloc(Fo*T*d.co),m=n.marca(),R=T*d.c;f.add(s,x,F*R);
        {const g=n.aloc(F*R),bf=n.aloc((T+2)*d.c),ln=n.aloc(T*2*d.c),tm=ceil8(2*d.c)*3*d.c*4;
          for(let r=0;r<F;r++){let pr=1;for(let k=0;k<3;k++){const q=r+k-1;if(q<0||q>=F)continue;f.zero(bf,d.c);f.copy(bf+d.c*4,s+q*R*4,R);f.zero(bf+d.c*4+R*4,d.c);f.gemm(T,bf,d.c,3*d.c,d.R+k*tm,2*d.c,d.rb,ln,2*d.c,pr?0:1);pr=0}f.glu(ln,T,d.c,g+r*R*4)}
          this.dconv(g,F,T,d.c,d.dc);const b=n.aloc(T*8*d.co);f.convtrf(g,F,T,d.c,8,4,2,d.P,d.b,d.co,Fo,y,b)}
        n.volta(m);if(i<3)f.gelu(y,Fo*T*d.co);x=y;F=Fo;
      const t=this.td[i],z=skt[3-i],Lo=Ls[3-i],yt=n.aloc(Lo*t.co+8),m2=n.marca();f.add(z,xt,Lt*t.c);
        {const g=n.aloc(Lt*2*t.c),b=n.aloc((Lt+2)*t.c);f.conv13(z,1,Lt,t.c,t.R,t.rb,2*t.c,1,g,b);f.glu(g,Lt,t.c,g);this.dconv(g,1,Lt,t.c,t.dc);const q=n.aloc(2048*8*t.co);f.convtr1(g,Lt,t.c,8,4,2,t.P,t.b,t.co,Lo,yt,q)}
        n.volta(m2);if(i<3)f.gelu(yt,Lo*t.co);xt=yt;Lt=Lo;P(.7+.06*(i+1))}
    f.affine(x,2048*T*24,sd,mu);f.affine(xt,L*12,sdt,mt);
    const out={},N=340*1024+4096,o=n.aloc(N);this.fontes.forEach((nm,s)=>{out[nm]=[0,1].map(ch=>{f.zero(o,N);for(let t=0;t<T;t++)f.irfft_ola(x+(t*24+s*4+ch*2)*4,T*24,2048,this.win,1/64,o+(t+2)*4096);
      const a=n.f32(o,N),b=n.f32(xt,L*12),r=new Float32Array(tam),e=this.env;for(let i=0;i<tam;i++)r[i]=a[i+3584]/e[i+3584]+b[i*12+s*2+ch];return r})});
    n.volta(this.base);P(1);return out}
}
// Voz principal e vozes de apoio: recebe a voz já separada e devolve só a principal; o resto é o coral.
// UVR MDX-NET Karaoke, dos autores do Ultimate Vocal Remover (licença MIT), sobre a KUIELab-MDX-Net (Kim et al., 2021).
export class VozPrincipal extends Rede{
  // pedaço de 5,9 s (261120 amostras), 256 quadros; as beiradas de meia janela são descartadas
  static SEG=261120;static NFFT=6144;static BORDA=3072;static GANHO=1.035;
  constructor(n,fonte){super(n,fonte);const N=VozPrincipal.NFFT,f=this.f,v=(k,t)=>this.vet(k,t);f.fftg_init(N);this.win=this.matriz(1,N,(_,i)=>.5-.5*Math.cos(2*Math.PI*i/N));
    const env=this.env=new Float32Array(N+255*1024),w=n.f32(this.win,N);for(let t=0;t<256;t++)for(let i=0;i<N;i++)env[t*1024+i]+=w[i]*w[i];
    const w3=(nome,C)=>{const P=n.aloc(36*C*C),m=n.marca(),r=this.cru(nome+'.w'),t=n.aloc(C*C);f.wino_pesos(r,C,C,P,t);n.volta(m);return{P,b:v(nome+'.b')}},dob=(q,B)=>{const F=B/8;return{F,W1:this.emp(F,B,1,p=>{const r=this.cru(q+'.t1');f.pack3(p,r,F,1,1,0,1,0,B,F)}),W2:this.emp(B,F,1,p=>{const r=this.cru(q+'.t2');f.pack3(p,r,B,1,1,0,1,0,F,B)}),g1:v(q+'.g1'),b1:v(q+'.b1'),g2:v(q+'.g2'),b2:v(q+'.b2')}};
    const bloco=(q,C,B)=>({C,B,c:[0,1,2].map(i=>w3(`${q}.c${i}`,C)),d:dob(q,B)}),D=[32,64,96,128,160,192];this.D=D;
    this.ent={P:this.lin('ent.w',32,4),b:v('ent.b')};this.sai={P:this.lin('sai.w',4,32),b:v('sai.b')};
    this.enc=D.slice(0,5).map((C,i)=>bloco('e'+i,C,2048>>i));this.meio=bloco('m',192,64);this.dec=[0,1,2,3,4].map(i=>bloco('d'+i,D[4-i],128<<i));
    // núcleo 2x2: os pesos vêm [saída][entrada][tempo][frequência]
    this.desc=[0,1,2,3,4].map(i=>{const Ci=D[i],Co=D[i+1];return{Ci,Co,P:this.emp(Co,4*Ci,1,p=>{const r=this.cru(`p${i}.w`);f.pack3(p,r,Co,Ci*4,4,1,1,0,Ci,4)}),b:v(`p${i}.b`)}});
    this.sob=[0,1,2,3,4].map(i=>{const Ci=D[5-i],Co=D[4-i];return{Ci,Co,P:this.emp(4*Co,Ci,1,p=>{const r=this.cru(`s${i}.w`),q=n.aloc(4*Co*Ci),a=n.f32(r,4*Co*Ci),b=n.f32(q,4*Co*Ci);for(let c=0;c<Ci;c++)for(let o=0;o<Co;o++)for(let k=0;k<4;k++)b[(k*Co+o)*Ci+c]=a[(c*Co+o)*4+k];f.pack3(p,q,4*Co,Ci,1,0,1,0,Ci,1)}),g:v(`s${i}.g`),b:v(`s${i}.b`)}});
    this.base=n.marca()}
  // E, D: até SEG amostras de voz. Devolve [E, D] da voz principal
  separar(E,Dr,prog){const n=this.n,f=this.f,{SEG,NFFT:N,BORDA:H}=VozPrincipal,T=256,F=2048;n.volta(this.base);const P=v=>prog&&prog(v);
    // dois espaços por nível: as convoluções vão e voltam entre eles
    const NV=[...this.enc,this.meio].map(({C,B},i)=>{const t=(T>>i)*B*C;return[n.aloc(t),n.aloc(t)]}),maxC=192,buf=n.aloc(Math.max(36*32*2*maxC,4*32*(2*2048+256)*1,...[...this.enc].map(e=>4*e.C*(2*e.B+e.d.F)),2048*4*64));
    const tz=n.aloc(T*F*4);{const m=n.marca(),pad=n.aloc(SEG+N);[E,Dr].forEach((c,ch)=>{const a=n.f32(pad,SEG+N);a.fill(0);a.set(c.length>SEG?c.subarray(0,SEG):c,H);for(let i=1;i<=H;i++){a[H-i]=a[H+i];a[H+SEG-1+i]=a[H+SEG-1-i]}for(let t=0;t<T;t++)f.rfftg(pad+t*4096,this.win,tz+(t*F*4+ch*2)*4,4,F,1)});n.volta(m)}
    f.gemm(T*F,tz,4,4,this.ent.P,32,this.ent.b,NV[0][0],32,0);f.relu(NV[0][0],T*F*32);
    const roda=(b,i,[x,y])=>{const t=T>>i;f.wino(x,t,b.B,b.C,b.c[0].P,b.c[0].b,b.C,1,y,buf);f.wino(y,t,b.B,b.C,b.c[1].P,b.c[1].b,b.C,1,x,buf);f.wino(x,t,b.B,b.C,b.c[2].P,b.c[2].b,b.C,1,y,buf);const d=b.d;f.tdf(y,t,b.B,b.C,d.F,d.W1,d.g1,d.b1,d.W2,d.g2,d.b2,buf)};
    let g=.02;const anda=q=>P(g+=q);
    this.enc.forEach((b,i)=>{roda(b,i,NV[i]);const d=this.desc[i];f.desce2(NV[i][1],T>>i,b.B,d.Ci,d.P,d.b,d.Co,NV[i+1][0],buf);anda([.2,.12,.07,.05,.02][i])});roda(this.meio,5,NV[5]);
    this.dec.forEach((b,k)=>{const i=4-k,s=this.sob[k],x=NV[i][0];f.sobe2(NV[i+1][1],T>>(i+1),b.B/2,s.Ci,s.P,s.g,s.b,s.Co,x,buf);f.mult(x,NV[i][1],(T>>i)*b.B*b.C);roda(b,i,NV[i]);anda([.02,.05,.07,.12,.2][k])});
    f.gemm(T*F,NV[0][1],32,32,this.sai.P,4,this.sai.b,tz,4,0);
    const m=n.marca(),o=n.aloc(SEG+N),tam=Math.min(E.length,SEG),r=[0,1].map(ch=>{f.zero(o,SEG+N);for(let t=0;t<T;t++)f.irfftg(tz+(t*F*4+ch*2)*4,4,F,this.win,1/N,o+t*4096);const a=n.f32(o,SEG+N),y=new Float32Array(tam);for(let i=0;i<tam;i++)y[i]=a[i+H]/this.env[i+H]*VozPrincipal.GANHO;return y});n.volta(m);P(1);return r}
}
// lê os pesos direto do arquivo oficial da Meta (.th é um zip sem compressão)
export function fonteTH(ab,mapa){const d=new DataView(ab),N=ab.byteLength;let e=N-22;while(d.getUint32(e,true)!=0x06054b50)e--;
  let c=d.getUint32(e+16,true),q=d.getUint16(e+10,true);const pos={},td=new TextDecoder();
  while(q--){const nl=d.getUint16(c+28,true),xl=d.getUint16(c+30,true),cl=d.getUint16(c+32,true),lo=d.getUint32(c+42,true),nome=td.decode(new Uint8Array(ab,c+46,nl));pos[nome.split('/').pop()]=lo+30+d.getUint16(lo+26,true)+d.getUint16(lo+28,true);c+=46+nl+xl+cl}
  return k=>{const[arq,off,tam]=mapa[k];const p=pos[arq]+off*2;return p%2?new Uint16Array(ab.slice(p,p+tam*2)):new Uint16Array(ab,p,tam)}}
// pacote do app: números em 16 bits ou, quando o índice traz a escala, em 8 bits [início, tamanho, início da escala, quantas, passo]
export function fontePacote(ab){const hl=new DataView(ab).getUint32(4,true),idx=JSON.parse(new TextDecoder().decode(new Uint8Array(ab,8,hl))),o=8+hl;return k=>{const[a,n,e,q,p]=idx[k];if(e==null)return new Uint16Array(ab,o+a,n);const v=new Int8Array(ab,o+a,n),s=new Float32Array(ab.slice(o+e,o+e+q*4)),r=new Float32Array(n);if(p==1)for(let i=0;i<n;i++)r[i]=v[i]*s[i%q];else for(let i=0,j=0;i<n;j++){const c=s[j%q],z=Math.min(n,i+p);for(;i<z;i++)r[i]=v[i]*c}return r}}
