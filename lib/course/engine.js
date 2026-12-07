/* LX — движок интерактивных курсов: шаги с проверкой ответа, 3D-чертёж, график, тригонометрическая окружность, физическая сцена */
(function(G){
'use strict';
/* ---------- векторы ---------- */
const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,k)=>a.map(x=>x*k);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],len=a=>Math.hypot(...a),unit=a=>mul(a,1/len(a));
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const lerp=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
/* точка пересечения плоскости (a,b,c) с прямой pq */
const planeLine=(a,b,c,p,q)=>{const n=cross(sub(b,a),sub(c,a));return lerp(p,q,dot(n,sub(a,p))/dot(n,sub(q,p)))};
/* точка пересечения прямых p1p2 и p3p4, лежащих в одной плоскости */
const lineLine=(p1,p2,p3,p4)=>{const d1=sub(p2,p1),d2=sub(p4,p3),n=cross(d1,d2);return lerp(p1,p2,dot(cross(sub(p3,p1),d2),n)/dot(n,n))};
const g={add,sub,mul,dot,len,unit,cross,lerp,planeLine,lineLine};

/* ---------- содержание курса ---------- */
/* ---------- настройки курса: задаются в course.js через Course.setup({...}) ---------- */
const TOPICS={},LESSONS=[],CFG={key:'lx-course',crumb:'',grade:'10 класс, I полугодие',chip:'10 класс · I полугодие',foot:'подготовка к итогам I полугодия, 10 класс'};
const load=()=>{try{return JSON.parse(localStorage.getItem(CFG.key)||'{}')||{}}catch(e){return{}}};
const store=o=>{try{localStorage.setItem(CFG.key,JSON.stringify(o))}catch(e){}};

/* ---------- разбор введённого ответа ---------- */
function num(s){
 s=String(s).trim().toLowerCase().replace(/\s+/g,'').replace(/,/g,'.').replace(/[−–—]/g,'-').replace(/[°%]|π|pi/g,'').replace(/(\d)[a-zа-яёμ·*^²³].*$/,'$1');
 const mx=String(arguments[0]).trim().replace(/[−–—]/g,'-').match(/^(-?)(\d+)\s+(\d+)\s*\/\s*(\d+)$/);
 if(mx)return (mx[1]?-1:1)*(+mx[2]+ +mx[3]/+mx[4]);
 const m=s.match(/^(-?\d*\.?\d+)[:\/](-?\d*\.?\d+)$/);
 if(m)return +m[1]/+m[2];
 return /^-?\d*\.?\d+$/.test(s)?+s:NaN}
const same=(v,ans,tol)=>{const a=num(ans),b=num(v);return isFinite(a)&&isFinite(b)&&Math.abs(a-b)<=(tol||1e-3)*Math.max(1,Math.abs(a))+1e-9};

const Course={g,TOPICS,LESSONS,CFG,get KEY(){return CFG.key},load,num,same,THEORY:{},_lessons:[],
 setup(o){Object.assign(TOPICS,o.topics||{});LESSONS.push(...(o.lessons||[]));for(const k in o)if(k!=='topics'&&k!=='lessons')CFG[k]=o[k]},
 lesson(L){Course._lessons.push(L);if(typeof document!=='undefined'&&!Course.collect)boot(L)}};
G.Course=Course;
if(typeof document==='undefined')return;

/* ---------- общие правила видимости элементов чертежа ---------- */
const vis=(e,x)=>e.s===undefined?true:x.all?!e.only:e.only?(e.s===x.cur&&(e.q||x.solved)):(e.s<x.cur||(e.s===x.cur&&(e.q||x.solved)));
const now=(e,x)=>!x.all&&e.s!==undefined&&e.s===x.cur;
const col=c=>({edge:'currentColor',aux:'var(--mute)',acc:'var(--acc)',sec:'var(--sec)',grn:'var(--grn)',brn:'var(--brn)',hi:'var(--hi)'}[c||'edge']);
const f1=x=>x.toFixed(1);
const W=640,H=440,IH=300;

/* ---------- 3D-тело ---------- */
/* общий рисовальщик элементов: pr — проекция точки, hid — скрыта ли точка, A — доля прорисовки (анимация) */
function drawItems(V,I,x,pr,hid,pc,unitLen){
 const A=e=>now(e,x)&&x.anim!==undefined&&x.anim<1?x.anim:1;let h='';
 const seg=(e,n)=>{const a=V[e.a],b=lerp(V[e.a],V[e.b],A(e)),N=60,runs=[];let r=null;
  for(let i=0;i<N;i++){const k=hid(lerp(a,b,(i+.5)/N));if(!r||r.h!==k){r={h:k,t0:i/N,t1:(i+1)/N};runs.push(r)}else r.t1=(i+1)/N}
  const hl=n&&!e.only,w=(e.w||(e.c==='aux'?1.2:1.6))+(hl?1.4:0),cl=hl?'var(--hi)':col(e.c);let s='';
  for(const r of runs){const p=pr(lerp(a,b,r.t0)),q=pr(lerp(a,b,r.t1));
   s+=`<line x1="${f1(p[0])}" y1="${f1(p[1])}" x2="${f1(q[0])}" y2="${f1(q[1])}" stroke="${cl}" stroke-width="${w}" stroke-dasharray="${r.h?(e.c==='aux'?'2 4':'6 5'):'none'}" stroke-linecap="round" opacity="${r.h?.8:1}"/>`}
  return s};
 for(const e of I.filter(e=>e.t==='poly'))h+=`<polygon points="${e.pts.map(k=>pr(V[k]).map(f1).join(',')).join(' ')}" fill="${now(e,x)?'var(--hi)':col(e.c||'sec')}" opacity="${(now(e,x)?.26:.14)*A(e)}"/>`;
 for(const e of I.filter(e=>e.t==='l'))h+=seg(e,now(e,x));
 /* значки: прямой угол, равные отрезки, параллельность, длина */
 for(const e of I.filter(e=>e.t==='ra')){const o=V[e.at],u=mul(unit(sub(V[e.a],o)),unitLen),w=mul(unit(sub(V[e.b],o)),unitLen),p=[add(o,u),add(add(o,u),w),add(o,w)].map(pr);
  h+=`<polyline points="${p.map(q=>q.map(f1).join(',')).join(' ')}" fill="none" stroke="${now(e,x)?'var(--hi)':col(e.c||'edge')}" stroke-width="1.4" opacity="${A(e)}"/>`}
 for(const e of I.filter(e=>e.t==='tick'||e.t==='par'||e.t==='len')){
  const a=pr(V[e.a]),b=pr(V[e.b]),L=Math.hypot(b[0]-a[0],b[1]-a[1])||1,d=[(b[0]-a[0])/L,(b[1]-a[1])/L],nn=[-d[1],d[0]],t=e.pos===undefined?.5:e.pos,m=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t],cl=now(e,x)?'var(--hi)':col(e.c||'edge'),n=e.n||1;
  if(e.t==='tick')for(let i=0;i<n;i++){const o=(i-(n-1)/2)*5,cx=m[0]+d[0]*o,cy=m[1]+d[1]*o;h+=`<line x1="${f1(cx-nn[0]*6)}" y1="${f1(cy-nn[1]*6)}" x2="${f1(cx+nn[0]*6)}" y2="${f1(cy+nn[1]*6)}" stroke="${cl}" stroke-width="1.6" opacity="${A(e)}"/>`}
  else if(e.t==='par')for(let i=0;i<n;i++){const o=(i-(n-1)/2)*7,cx=m[0]+d[0]*(o+4),cy=m[1]+d[1]*(o+4);h+=`<polyline points="${f1(cx-d[0]*8+nn[0]*5)},${f1(cy-d[1]*8+nn[1]*5)} ${f1(cx)},${f1(cy)} ${f1(cx-d[0]*8-nn[0]*5)},${f1(cy-d[1]*8-nn[1]*5)}" fill="none" stroke="${cl}" stroke-width="1.6" opacity="${A(e)}"/>`}
  else{let s=nn[1]>0?-1:1;if(e.side)s*=e.side;h+=`<text x="${f1(m[0]+nn[0]*13*s)}" y="${f1(m[1]+nn[1]*13*s+4)}" text-anchor="middle" font-family="JetBrains Mono,monospace" font-size="13" font-weight="500" fill="${cl}" paint-order="stroke" stroke="var(--panel)" stroke-width="4" opacity="${A(e)}">${e.txt}</text>`}}
 for(const e of I.filter(e=>e.t==='p')){
  const n=now(e,x),p=pr(V[e.k]),hd=hid(V[e.k]),k=A(e);let dx=p[0]-pc[0],dy=p[1]-pc[1],L=Math.hypot(dx,dy);
  if(e.d){dx=e.d[0];dy=e.d[1];L=Math.hypot(dx,dy)}else if(L<26){dx=1;dy=.9;L=Math.hypot(dx,dy)}
  h+=`<g data-k="${e.k}" opacity="${k}"><circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="15" fill="transparent"/><circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="${(n?5:3.4)*(.4+.6*k)}" fill="${n?'var(--hi)':hd?'var(--panel)':'currentColor'}" stroke="${n?'var(--hi)':'currentColor'}" stroke-width="1.4"/><text x="${f1(p[0]+dx/L*17)}" y="${f1(p[1]+dy/L*17+6)}" text-anchor="middle" font-family="Spectral,Georgia,serif" font-style="italic" font-size="${n?22:19}" font-weight="${n?700:500}" fill="${n?'var(--hi)':'currentColor'}" paint-order="stroke" stroke="var(--panel)" stroke-width="4">${e.label||e.k}</text></g>`}
 return h}
function Solid(c){
 const V=c.V,body=c.body||[...new Set(c.faces.flat())];
 const cen=body.reduce((s,k)=>add(s,mul(V[k],1/body.length)),[0,0,0]);
 const F=c.faces.map(f=>{const [a,b,d]=f.map(k=>V[k]);let n=unit(cross(sub(b,a),sub(d,a))),dd=dot(n,a);if(dot(n,cen)>dd){n=mul(n,-1);dd=-dd}return{n,d:dd}});
 const pts=Object.values(V);
 const mid=typeof c.center==='string'?V[c.center]:c.center||[0,1,2].map(i=>(Math.min(...pts.map(p=>p[i]))+Math.max(...pts.map(p=>p[i])))/2);
 const SC=(c.zoom||1)*192/Math.max(...pts.map(p=>len(sub(p,mid))));
 const UL=.09*Math.max(...body.map(k=>len(sub(V[k],cen))));
 const v0=c.view||{yaw:-.28,pitch:.48};let yaw=v0.yaw,pitch=v0.pitch,drag=null,spin=false;
 const hidden=(p,v)=>{let lo=1e-7,hi=1e9;for(const f of F){const nv=dot(f.n,v),np=dot(f.n,p)-f.d+1e-4;
  if(Math.abs(nv)<1e-12){if(np>0)return false;continue}const t=-np/nv;if(nv>0)hi=Math.min(hi,t);else lo=Math.max(lo,t);if(lo>=hi)return false}return true};
 const proj=p=>{const q=sub(p,mid),cy=Math.cos(yaw),sy=Math.sin(yaw),x1=q[0]*cy-q[1]*sy,y1=q[0]*sy+q[1]*cy;return[W/2+x1*SC,H/2-(y1*Math.sin(pitch)+q[2]*Math.cos(pitch))*SC]};
 const viewer=()=>[-Math.cos(pitch)*Math.sin(yaw),-Math.cos(pitch)*Math.cos(yaw),Math.sin(pitch)];
 /* выносной чертёж: плоскость в натуральную величину */
 const flats=(c.insets||[]).map(n=>{const o=V[n.plane[0]],e1=unit(sub(V[n.plane[1]],o)),nr=cross(e1,sub(V[n.plane[2]],o)),e2=unit(cross(nr,e1));
  const keys=[...new Set(n.items.flatMap(e=>[e.a,e.b,e.k,e.at,...(e.pts||[])].filter(Boolean)))],xy=k=>[dot(sub(V[k],o),e1)*(n.flip?-1:1),dot(sub(V[k],o),e2)];
  const P=keys.map(xy),x0=Math.min(...P.map(p=>p[0])),x1=Math.max(...P.map(p=>p[0])),y0=Math.min(...P.map(p=>p[1])),y1=Math.max(...P.map(p=>p[1]));
  const k=Math.min((W-110)/((x1-x0)||1),(IH-90)/((y1-y0)||1));
  const pr=p=>{const q=[dot(sub(p,o),e1)*(n.flip?-1:1),dot(sub(p,o),e2)];return[W/2+(q[0]-(x0+x1)/2)*k,IH/2-(q[1]-(y0+y1)/2)*k]};
  const cc=keys.reduce((s,q)=>add(s,mul(V[q],1/keys.length)),[0,0,0]);
  return{n,pr,pc:pr(cc),ul:22/k}});
 return{type:'solid',
  draw(x){const v=viewer();return drawItems(V,c.items.filter(e=>vis(e,x)),x,proj,p=>hidden(p,v),proj(cen),UL)},
  inset(x){if(x.all)return null;const f=flats.find(f=>x.cur>=f.n.from&&x.cur<=(f.n.to===undefined?f.n.from:f.n.to));if(!f)return null;
   return{title:f.n.title,svg:drawItems(V,f.n.items.filter(e=>vis(e,x)),x,f.pr,()=>false,f.pc,f.ul)}},
  hud:()=>`θ ${Math.round(yaw*180/Math.PI)}°  φ ${Math.round(pitch*180/Math.PI)}°`,
  legend:'<span><i></i>видимая</span><span><i class="d"></i>невидимая</span><span><i class="s"></i>сечение</span><span><i class="h"></i>текущий шаг</span><span>перетащи чертёж — он повернётся</span>',
  down(pt){drag={x:pt.cx,y:pt.cy,yaw,pitch};spin=false},
  move(pt,w){if(!drag)return false;const k=Math.PI/w*1.6;yaw=drag.yaw-(pt.cx-drag.x)*k;pitch=Math.max(-1.45,Math.min(1.45,drag.pitch+(pt.cy-drag.y)*k));return true},
  up(){drag=null},
  reset(redraw){spin=false;const y0=yaw,p0=pitch,t0=performance.now();
   const tw=t=>{const k=Math.min(1,(t-t0)/450),e=1-Math.pow(1-k,3);yaw=y0+(v0.yaw-y0)*e;pitch=p0+(v0.pitch-p0)*e;redraw();if(k<1)requestAnimationFrame(tw)};requestAnimationFrame(tw)},
  spin(on,redraw){spin=on;if(on){let last=performance.now();const f=t=>{if(!spin)return;yaw+=(t-last)*.0005;last=t;redraw();requestAnimationFrame(f)};requestAnimationFrame(f)}},
  spinning:()=>spin,
  /* проверка ракурса: вдоль прямой или вдоль плоскости */
  checkRot(r){const v=viewer();
   if(r.line){const d=unit(sub(V[r.line[1]],V[r.line[0]]));return Math.abs(dot(v,d))>Math.cos((r.tol||9)*Math.PI/180)}
   if(r.plane){const [a,b,d]=r.plane.map(k=>V[k]),n=unit(cross(sub(b,a),sub(d,a)));return Math.abs(dot(v,n))<Math.sin((r.tol||6)*Math.PI/180)}
   return false}
 }}

/* ---------- ползунок параметра (общий для графика и сцены): значение, метки, кнопка «пуск» ---------- */
const pdec=P=>Math.min(3,(String(P.step||1).split('.')[1]||'').length);
const pfmt=(v,P,fix)=>(fix?(+v).toFixed(pdec(P)):String(+(+v).toFixed(2))).replace('.',',').replace('-','−')+(P.unit?(P.unit==='°'?'':' ')+P.unit:'');
const pwid=P=>Math.max(pfmt(P.min,P,1).length,pfmt(P.max,P,1).length);
function sliderHtml(P,pv,x){if(!P||!(x.all||x.cur>=(P.s||0)))return'';
 return`<label class="slider">${P.play?'<button id="play" type="button" aria-label="Пуск">▶</button>':''}<span class="mono">${P.name} = <b id="pv" style="display:inline-block;min-width:${pwid(P)}ch;white-space:nowrap;font-variant-numeric:tabular-nums">${pfmt(pv,P,1)}</b></span><input id="prm" type="range" min="${P.min}" max="${P.max}" step="${P.step}" value="${pv}" aria-label="Параметр ${P.name}"></label>`+(P.marks?`<div class="marks">${P.marks.map(m=>`<button data-v="${m}">${P.name} = ${pfmt(m,P)}</button>`).join('')}</div>`:'')}
function sliderBind(P,root,set){const i=root.querySelector('#prm');if(!i)return;const put=v=>{i.value=v;root.querySelector('#pv').textContent=pfmt(+i.value,P,1);set(+i.value)};
 i.oninput=()=>put(i.value);root.querySelectorAll('.marks button').forEach(b=>b.onclick=()=>put(b.dataset.v));
 const pl=root.querySelector('#play');if(pl){let run=0;pl.onclick=()=>{if(run){run=0;pl.textContent='▶';return}const id=run=Date.now(),t0=performance.now(),dur=(P.dur||4)*1000;pl.textContent='■';
  const f=t=>{if(run!==id||!document.body.contains(pl))return;const k=Math.min(1,(t-t0)/dur);put(P.min+(P.max-P.min)*k);if(k<1)requestAnimationFrame(f);else{run=0;pl.textContent='▶'}};requestAnimationFrame(f)}}}

/* ---------- сцена: плоский физический чертёж (тела, векторы сил и скоростей, траектории) ---------- */
function Scene(c){
 const [x0,x1]=c.x,[y0,y1]=c.y,k=Math.min((W-50)/(x1-x0),(H-50)/(y1-y0)),X=x=>W/2+(x-(x0+x1)/2)*k,Y=y=>H/2-(y-(y0+y1)/2)*k;
 let pv=c.param?c.param.val:0;const eff=x=>c.param&&!(x.all||x.cur>=(c.param.s||0))?c.param.val:pv;
 const ev=(v,p)=>typeof v==='function'?v(p):v,P2=q=>[X(q[0]),Y(q[1])];
 const font='font-family="Spectral,Georgia,serif" font-style="italic"',halo='paint-order="stroke" stroke="var(--panel)" stroke-width="4"';
 return{type:'scene',
  draw(x){const p=eff(x);let h='';
   for(const e of c.items.filter(e=>vis(e,x))){
    const n=now(e,x),A=n&&x.anim!==undefined&&x.anim<1?x.anim:1,cl=n&&!e.c?'var(--hi)':col(e.c||'edge'),w=(e.w||1.8)+(n&&!e.only&&e.t!=='poly'?.8:0),dash=e.dash?'stroke-dasharray="6 5"':'';let s='';
    if(e.show&&!e.show(p))continue;
    if(e.t==='seg'||e.t==='vec'){const a=ev(e.a,p),b0=e.d?[a[0]+ev(e.d,p)[0],a[1]+ev(e.d,p)[1]]:ev(e.b,p);if(!a||!b0||![...a,...b0].every(isFinite))continue;
     const b=[a[0]+(b0[0]-a[0])*A,a[1]+(b0[1]-a[1])*A],pa=P2(a),pb=P2(b),L=Math.hypot(pb[0]-pa[0],pb[1]-pa[1]);
     s=(e.k?`<line x1="${f1(pa[0])}" y1="${f1(pa[1])}" x2="${f1(pb[0])}" y2="${f1(pb[1])}" stroke="transparent" stroke-width="26" stroke-linecap="round"/>`:'')+`<line x1="${f1(pa[0])}" y1="${f1(pa[1])}" x2="${f1(pb[0])}" y2="${f1(pb[1])}" stroke="${cl}" stroke-width="${e.t==='vec'?w+.6:w}" ${dash} stroke-linecap="round"/>`;
     if(e.t==='vec'&&L>6){const d=[(pb[0]-pa[0])/L,(pb[1]-pa[1])/L],q=[-d[1],d[0]],hl=Math.min(13,L*.6);
      s+=`<polygon points="${f1(pb[0]+d[0]*3)},${f1(pb[1]+d[1]*3)} ${f1(pb[0]-d[0]*hl+q[0]*5)},${f1(pb[1]-d[1]*hl+q[1]*5)} ${f1(pb[0]-d[0]*hl-q[0]*5)},${f1(pb[1]-d[1]*hl-q[1]*5)}" fill="${cl}"/>`;
      if(e.label){const o=e.off||[d[0]*16+q[0]*4,d[1]*16+q[1]*4];s+=`<text x="${f1(pb[0]+o[0])}" y="${f1(pb[1]+o[1]+5)}" text-anchor="middle" ${font} font-size="18" font-weight="500" fill="${cl}" ${halo}>${ev(e.label,p)}</text>`}}
     else if(e.t==='seg'&&e.label){const o=e.off||[0,-10];s+=`<text x="${f1((pa[0]+pb[0])/2+o[0])}" y="${f1((pa[1]+pb[1])/2+o[1])}" text-anchor="middle" font-family="JetBrains Mono,monospace" font-size="13" fill="${cl}" ${halo}>${ev(e.label,p)}</text>`}}
    else if(e.t==='poly'){const pts=ev(e.pts,p).map(P2);s=`<polygon points="${pts.map(q=>q.map(f1).join(',')).join(' ')}" fill="${e.fill===false?'none':cl}" fill-opacity="${(e.op===undefined?.14:e.op)*A}" stroke="${e.stroke===false?'none':cl}" stroke-width="${e.w||1.6}" stroke-linejoin="round"/>`}
    else if(e.t==='circ'){const a=P2(ev(e.at,p));s=`<circle cx="${f1(a[0])}" cy="${f1(a[1])}" r="${f1(ev(e.r,p)*k)}" fill="${e.fill?cl:'none'}" fill-opacity="${e.op===undefined?.18:e.op}" stroke="${cl}" stroke-width="${e.w||1.6}" ${dash} opacity="${A}"/>`}
    else if(e.t==='pt'){const a=ev(e.at,p);if(!a||!a.every(isFinite))continue;const q=P2(a),o=e.off||[10,-10];s=`<circle cx="${f1(q[0])}" cy="${f1(q[1])}" r="${e.r||5}" fill="${e.hollow?'var(--panel)':cl}" stroke="${cl}" stroke-width="2" opacity="${A}"/>`+(e.label?`<text x="${f1(q[0]+o[0])}" y="${f1(q[1]+o[1]+5)}" ${font} font-size="18" fill="${cl}" ${halo}>${ev(e.label,p)}</text>`:'')}
    else if(e.t==='txt'){const q=P2(ev(e.at,p));s=`<text x="${f1(q[0])}" y="${f1(q[1])}" text-anchor="${e.anchor||'middle'}" font-family="${e.serif?'Spectral,Georgia,serif':'JetBrains Mono,monospace'}" ${e.serif?'font-style="italic"':''} font-size="${e.size||13}" fill="${cl}" ${halo} opacity="${A}">${ev(e.txt,p)}</text>`}
    else if(e.t==='arc'){const o=ev(e.at,p),q=P2(o),r=ev(e.r,p)*k,f=ev(e.from,p),t=f+(ev(e.to,p)-f)*A,pa=[q[0]+r*Math.cos(f*Math.PI/180),q[1]-r*Math.sin(f*Math.PI/180)],pb=[q[0]+r*Math.cos(t*Math.PI/180),q[1]-r*Math.sin(t*Math.PI/180)],md=(f+t)/2*Math.PI/180;
     s=`<path d="M${f1(pa[0])} ${f1(pa[1])}A${f1(r)} ${f1(r)} 0 ${Math.abs(t-f)>180?1:0} ${t>f?0:1} ${f1(pb[0])} ${f1(pb[1])}" fill="none" stroke="${cl}" stroke-width="${e.w||1.5}"/>`+(e.label?`<text x="${f1(q[0]+(r+14)*Math.cos(md))}" y="${f1(q[1]-(r+14)*Math.sin(md)+5)}" text-anchor="middle" ${font} font-size="17" fill="${cl}" ${halo}>${ev(e.label,p)}</text>`:'')}
    else if(e.t==='path'){const [u0,u1]=ev(e.u,p),N=e.n||160,um=u0+(u1-u0)*A;let d='',pen=false;for(let i=0;i<=N;i++){const q=e.f(u0+(um-u0)*i/N,p);if(!q||!isFinite(q[0])||!isFinite(q[1])){pen=false;continue}d+=(pen?'L':'M')+f1(X(q[0]))+' '+f1(Y(q[1]));pen=true}
     s=`<path d="${d}" fill="none" stroke="${cl}" stroke-width="${w}" ${dash} stroke-linejoin="round" stroke-linecap="round"/>`}
    h+=e.k?`<g data-k="${e.k}">${s}</g>`:s}
   return h},
  hud:x=>c.param&&x&&(x.all||x.cur>=(c.param.s||0))?`${c.param.name} = ${pfmt(pv,c.param)}`+(c.readout?'<br>'+c.readout(pv):''):(c.readout&&!c.param?c.readout(0):''),
  legend:c.legend||'<span>стрелки — векторы; двигай ползунок, если он есть</span>',
  controls:x=>sliderHtml(c.param,pv,x),
  bind(root,redraw){sliderBind(c.param,root,v=>{pv=v;redraw()})},
  param:()=>pv,
  down(){},move(){return false},up(){}
 }}

/* ---------- график ---------- */
function Plot(c){
 const [x0,x1]=c.x,[y0,y1]=c.y,X=x=>46+(x-x0)/(x1-x0)*(W-70),Y=y=>H-34-(y-y0)/(y1-y0)*(H-58);
 let pv=c.param?c.param.val:0;const eff=x=>c.param&&!(x.all||x.cur>=(c.param.s||0))?c.param.val:pv;
 return{type:'plot',
  draw(x){const p=eff(x);let h='';
   for(let i=Math.ceil(x0);i<=x1;i++)h+=`<line x1="${f1(X(i))}" y1="${Y(y0)}" x2="${f1(X(i))}" y2="${Y(y1)}" stroke="var(--grid)" stroke-width="1"/>`+(i&&i%(c.tick||1)===0?`<text x="${f1(X(i))}" y="${f1(Y(0)+16)}" text-anchor="middle" font-family="JetBrains Mono,monospace" font-size="11" fill="var(--mute)">${i}</text>`:'');
   for(let i=Math.ceil(y0);i<=y1;i++)h+=`<line x1="${X(x0)}" y1="${f1(Y(i))}" x2="${X(x1)}" y2="${f1(Y(i))}" stroke="var(--grid)" stroke-width="1"/>`+(i&&i%(c.tick||1)===0?`<text x="${f1(X(0)-8)}" y="${f1(Y(i)+4)}" text-anchor="end" font-family="JetBrains Mono,monospace" font-size="11" fill="var(--mute)">${i}</text>`:'');
   h+=`<line x1="${X(x0)}" y1="${Y(0)}" x2="${X(x1)}" y2="${Y(0)}" stroke="currentColor" stroke-width="1.3"/><line x1="${X(0)}" y1="${Y(y0)}" x2="${X(0)}" y2="${Y(y1)}" stroke="currentColor" stroke-width="1.3"/>`+
    `<text x="${X(x1)-4}" y="${Y(0)-8}" text-anchor="end" font-family="Spectral,serif" font-style="italic" font-size="${c.axes?15:18}" fill="currentColor">${c.axes?c.axes[0]:'x'}</text><text x="${X(0)+10}" y="${Y(y1)+(X(0)<180?34:14)}" font-family="Spectral,serif" font-style="italic" font-size="${c.axes?15:18}" fill="currentColor">${c.axes?c.axes[1]:'y'}</text>`;
   h+=`<clipPath id="pc"><rect x="${X(x0)}" y="${Y(y1)}" width="${X(x1)-X(x0)}" height="${Y(y0)-Y(y1)}"/></clipPath><g clip-path="url(#pc)">`;
   for(const e of c.items.filter(e=>vis(e,x)&&e.f&&e.area)){const [u0,u1]=typeof e.area==='function'?e.area(p):e.area;if(!(u1>u0))continue;let d=`M${f1(X(u0))} ${f1(Y(0))}`;for(let i=0;i<=120;i++){const xx=u0+(u1-u0)*i/120,yy=e.f(xx,p);if(isFinite(yy))d+=`L${f1(X(xx))} ${f1(Y(yy))}`}
    h+=`<path d="${d}L${f1(X(u1))} ${f1(Y(0))}Z" fill="${col(e.c||'acc')}" fill-opacity=".16" stroke="none"/>`}
   for(const e of c.items.filter(e=>vis(e,x)&&e.seg)){const q=e.seg(p);if(!q||![...q[0],...q[1]].every(isFinite))continue;h+=`<line x1="${f1(X(q[0][0]))}" y1="${f1(Y(q[0][1]))}" x2="${f1(X(q[1][0]))}" y2="${f1(Y(q[1][1]))}" stroke="${now(e,x)&&!e.c?'var(--hi)':col(e.c||'hi')}" stroke-width="${e.w||2.4}" stroke-dasharray="${e.dash?'6 5':'none'}" stroke-linecap="round"/>`}
   for(const e of c.items.filter(e=>vis(e,x)&&e.f)){const n=now(e,x);let d='',pen=false;const N=480;
    for(let i=0;i<=N;i++){const xx=x0+(x1-x0)*i/N,yy=e.f(xx,p);if(!isFinite(yy)){pen=false;continue}d+=(pen?'L':'M')+f1(X(xx))+' '+f1(Y(Math.max(y0-5,Math.min(y1+5,yy))));pen=true}
    h+=`<path d="${d}" fill="none" stroke="${n&&!e.c?'var(--hi)':col(e.c||'acc')}" stroke-width="${(e.w||2.2)+(n?.8:0)}" stroke-dasharray="${e.dash?'6 5':'none'}" stroke-linejoin="round"/>`}
   h+='</g>';
   for(const e of c.items.filter(e=>vis(e,x)&&e.f&&e.label)){const [lx,tx]=typeof e.label==='function'?e.label(p):e.label;const ly=e.f(lx,p);if(isFinite(ly)&&ly<y1&&ly>y0)h+=`<text x="${f1(X(lx))}" y="${f1(Y(ly)-15)}" font-family="Spectral,serif" font-style="italic" font-size="17" fill="${col(e.c||'acc')}" paint-order="stroke" stroke="var(--panel)" stroke-width="4">${tx}</text>`}
   for(const e of c.items.filter(e=>vis(e,x)&&e.at)){const q=e.at(p);if(!q||!isFinite(q[0])||!isFinite(q[1]))continue;const n=now(e,x);
    h+=`<circle cx="${f1(X(q[0]))}" cy="${f1(Y(q[1]))}" r="${e.hollow?5:4.5}" fill="${e.hollow?'var(--panel)':n?'var(--hi)':col(e.c||'edge')}" stroke="${n?'var(--hi)':col(e.c||'edge')}" stroke-width="2"/>`+(e.label?`<text x="${f1(X(q[0])+9)}" y="${f1(Y(q[1])+18)}" font-family="JetBrains Mono,monospace" font-size="12" fill="currentColor" paint-order="stroke" stroke="var(--panel)" stroke-width="4">${typeof e.label==='function'?e.label(p):e.label}</text>`:'')}
   return h},
  hud:x=>c.param&&x&&(x.all||x.cur>=(c.param.s||0))?`${c.param.name} = ${pfmt(pv,c.param)}`:'',
  legend:c.legend||'<span>двигай ползунок и смотри, как меняется картинка</span>',
  controls:x=>sliderHtml(c.param,pv,x),
  bind(root,redraw){sliderBind(c.param,root,v=>{pv=v;redraw()})},
  param:()=>pv,
  down(){},move(){return false},up(){}
 }}

/* ---------- тригонометрическая окружность ---------- */
function piFrac(deg){const n=Math.round(deg/15);if(Math.abs(deg-n*15)>.01)return'';if(n===0)return' = 0';
 const gcd=(a,b)=>b?gcd(b,a%b):a,k=gcd(Math.abs(n),12),a=n/k,b=12/k;return' = '+(a===1?'':a===-1?'−':String(a).replace('-','−'))+'π'+(b===1?'':'/'+b)}
function Circle(c){
 const cx=W/2,cy=H/2,R=168;let th=c.start===undefined?40:c.start,drag=false;
 const P=a=>[cx+R*Math.cos(a*Math.PI/180),cy-R*Math.sin(a*Math.PI/180)];
 const fmt=v=>(Math.abs(v)<.005?0:v).toFixed(2).replace('.',',').replace('-','−');
 const set=pt=>{let a=Math.atan2(cy-pt.y,pt.x-cx)*180/Math.PI;if(a<0)a+=360;const s=Math.round(a/15)*15;if(Math.abs(a-s)<3.5)a=s%360;th=a};
 return{type:'circle',
  draw(x){const I=c.items.filter(e=>vis(e,x));let h='';
   h+=`<line x1="${cx-R-40}" y1="${cy}" x2="${cx+R+40}" y2="${cy}" stroke="currentColor" stroke-width="1.2"/><line x1="${cx}" y1="${cy+R+34}" x2="${cx}" y2="${cy-R-34}" stroke="currentColor" stroke-width="1.2"/>`+
    `<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="currentColor" stroke-width="1.6"/>`+
    `<text x="${cx+R+34}" y="${cy-8}" font-family="Spectral,serif" font-style="italic" font-size="17" fill="currentColor">cos</text><text x="${cx+8}" y="${cy-R-22}" font-family="Spectral,serif" font-style="italic" font-size="17" fill="currentColor">sin</text>`;
   [['I',45],['II',135],['III',225],['IV',315]].forEach(([t,a])=>{const q=P(a);h+=`<text x="${f1(cx+(q[0]-cx)*1.24)}" y="${f1(cy+(q[1]-cy)*1.24+4)}" text-anchor="middle" font-family="JetBrains Mono,monospace" font-size="11" fill="var(--mute)">${t}</text>`});
   [[1,0,'1'],[-1,0,'−1'],[0,1,'1'],[0,-1,'−1']].forEach(([a,b,t])=>h+=`<text x="${cx+a*R+(a?a*-14:-12)}" y="${cy-b*R+(b?b*18:16)}" text-anchor="middle" font-family="JetBrains Mono,monospace" font-size="11" fill="var(--mute)">${t}</text>`);
   for(const e of I.filter(e=>e.t==='vline')){const X=cx+e.v*R,n=now(e,x);h+=`<line x1="${f1(X)}" y1="${cy-R-18}" x2="${f1(X)}" y2="${cy+R+18}" stroke="${n?'var(--hi)':col(e.c||'acc')}" stroke-width="1.8" stroke-dasharray="6 5"/><text x="${f1(X-6)}" y="${cy+R+30}" text-anchor="end" font-family="JetBrains Mono,monospace" font-size="12" fill="${col(e.c||'acc')}">${e.label||''}</text>`}
   for(const e of I.filter(e=>e.t==='hline')){const Yv=cy-e.v*R,n=now(e,x);h+=`<line x1="${cx-R-18}" y1="${f1(Yv)}" x2="${cx+R+18}" y2="${f1(Yv)}" stroke="${n?'var(--hi)':col(e.c||'acc')}" stroke-width="1.8" stroke-dasharray="6 5"/><text x="${cx-R-22}" y="${f1(Yv-6)}" text-anchor="end" font-family="JetBrains Mono,monospace" font-size="12" fill="${col(e.c||'acc')}">${e.label||''}</text>`}
   for(const e of I.filter(e=>e.t==='arc')){const a=P(e.from),b=P(e.to),big=(e.to-e.from)>180?1:0,n=now(e,x);h+=`<path d="M${f1(a[0])} ${f1(a[1])}A${R} ${R} 0 ${big} 0 ${f1(b[0])} ${f1(b[1])}" fill="none" stroke="${n?'var(--hi)':col(e.c||'sec')}" stroke-width="6" stroke-linecap="round" opacity=".75"/>`}
   /* подвижная точка */
   const q=P(th),co=Math.cos(th*Math.PI/180),si=Math.sin(th*Math.PI/180);
   h+=`<line x1="${cx}" y1="${cy}" x2="${f1(q[0])}" y2="${f1(q[1])}" stroke="currentColor" stroke-width="1.6"/>`+
    `<line x1="${f1(q[0])}" y1="${f1(q[1])}" x2="${f1(q[0])}" y2="${cy}" stroke="var(--mute)" stroke-width="1.2" stroke-dasharray="3 4"/><line x1="${f1(q[0])}" y1="${f1(q[1])}" x2="${cx}" y2="${f1(q[1])}" stroke="var(--mute)" stroke-width="1.2" stroke-dasharray="3 4"/>`+
    `<line x1="${cx}" y1="${cy}" x2="${f1(q[0])}" y2="${cy}" stroke="var(--acc)" stroke-width="4" stroke-linecap="round"/><line x1="${cx}" y1="${cy}" x2="${cx}" y2="${f1(q[1])}" stroke="var(--grn)" stroke-width="4" stroke-linecap="round"/>`;
   if(th>1){const a=P(0),b=[cx+34*Math.cos(th*Math.PI/180),cy-34*Math.sin(th*Math.PI/180)];h+=`<path d="M${cx+34} ${cy}A34 34 0 ${th>180?1:0} 0 ${f1(b[0])} ${f1(b[1])}" fill="none" stroke="var(--hi)" stroke-width="2"/>`}
   for(const e of I.filter(e=>e.t==='mark')){const m=P(e.ang),n=now(e,x),k=1.15;h+=`<circle cx="${f1(m[0])}" cy="${f1(m[1])}" r="${n?6:5}" fill="${n?'var(--hi)':col(e.c||'sec')}"/><text x="${f1(cx+(m[0]-cx)*k+(Math.cos(e.ang*Math.PI/180)<-.3?-14:Math.cos(e.ang*Math.PI/180)>.3?14:0))}" y="${f1(cy+(m[1]-cy)*k+5)}" text-anchor="middle" font-family="Spectral,serif" font-size="17" fill="${n?'var(--hi)':col(e.c||'sec')}" paint-order="stroke" stroke="var(--panel)" stroke-width="4">${e.label||''}</text>`}
   h+=`<circle cx="${f1(q[0])}" cy="${f1(q[1])}" r="18" fill="transparent"/><circle cx="${f1(q[0])}" cy="${f1(q[1])}" r="8" fill="var(--hi)" stroke="var(--panel)" stroke-width="2"/>`;
   return h},
  hud:()=>{const d=Math.round(th*10)/10;return`α = ${String(d).replace('.',',')}°${piFrac(th)}<br>cos α = ${fmt(Math.cos(th*Math.PI/180))}<br>sin α = ${fmt(Math.sin(th*Math.PI/180))}`},
  legend:'<span><i class="acc"></i>cos α — абсцисса</span><span><i class="grn"></i>sin α — ордината</span><span>тяни оранжевую точку по окружности</span>',
  down(pt){drag=true;set(pt);return true},move(pt){if(!drag)return false;set(pt);return true},up(){drag=false},
  angle:()=>th
 }}

const mk=c=>c.type==='solid'?Solid(c):c.type==='plot'?Plot(c):c.type==='scene'?Scene(c):Circle(c);

/* ---------- общие помощники страниц ---------- */
const $=id=>document.getElementById(id);
const opt=o=>Array.isArray(o)?o:[o,''];
const pad=i=>String(i).padStart(2,'0');
const DAY=864e5,INT=[1,3,7];
/* баллы за шаг: 3 максимум, −1 за каждую подсказку и каждую неверную попытку, не меньше 1; 0 — если решение открыто */
const pts=S=>!S||!S.d?0:S.g?0:Math.max(1,3-(S.h||0)-(S.t||0));
const clean=S=>!!(S&&S.d&&!S.g&&!S.h&&!S.t);
const theoryHtml=tags=>(tags||[]).filter(t=>Course.THEORY[t]).map(t=>`<div class="th"><b>${TOPICS[t][0]}</b>${Course.THEORY[t]}</div>`).join('');
/* мини-вопрос (разминка, похожая задача, повторение, тест): рисует и проверяет choice/input */
function miniHtml(q,st,name){
 const done=st&&st.d;
 if(q.type==='choice'||(!q.type&&q.opts))return`<div class="opts sm">${q.opts.map((o,k)=>`<button data-${name}="${k}" class="${done&&k===q.ans?'ok':st&&st.w&&st.w.includes(k)?'bad':''}" ${done||(st&&st.w&&st.w.includes(k))?'disabled':''}>${opt(o)[0]}</button>`).join('')}</div>`;
 if(q.type==='input')return done?'':`<div class="inp"><input data-${name}i autocomplete="off" inputmode="text" placeholder="${q.ph||'твой ответ'}" aria-label="Ответ">${q.unit?`<span>${q.unit}</span>`:''}<button class="reveal" data-${name}c>Проверить</button></div>`;
 return''}

/* ---------- страница разбора ---------- */
function boot(L){
 const N=L.steps.length,idx=LESSONS.findIndex(l=>l.id===L.id),meta=LESSONS[idx];
 let all=load();const my=all[L.id]&&all[L.id].v===L.v?all[L.id]:{v:L.v,st:[],warm:[]};all[L.id]=my;if(!my.warm)my.warm=[];
 const st=i=>my.st[i]||(my.st[i]={t:0,w:[]});
 const save=()=>{const tp={};let d=0,f=0,p=0;L.steps.forEach((s,i)=>{const S=st(i);if(S.d)d++;if(clean(S))f++;p+=pts(S);(s.tags||[]).forEach(t=>{const o=tp[t]||(tp[t]={n:0,d:0,f:0});o.n++;if(S.d)o.d++;if(clean(S))o.f++})});
  my.n=N;my.done=d;my.first=f;my.pts=p;my.max=3*N;my.topics=tp;const cur=load();cur[L.id]=my;all=cur;store(cur)};
 /* блоки: соседние шаги, у которых чертёж один и тот же и не меняется, показываются вместе */
 const own=i=>{const t=L.steps[i],f=L.figs[t.fig||0];return['pick','rotate','angle','param'].includes(t.type)||f.items.some(e=>e.s===i)||(f.insets||[]).some(n=>n.from===i||n.to===i-1||n.items.some(e=>e.s===i))||!!(f.param&&i>0&&(f.param.s||0)===i)};
 const blocks=[];L.steps.forEach((t,i)=>{if(i&&(t.fig||0)===(L.steps[i-1].fig||0)&&!own(i))blocks[blocks.length-1].push(i);else blocks.push([i])});
 const blockOf=i=>blocks.findIndex(b=>b.includes(i));
 let cb=blockOf(Math.max(0,Math.min(N-1,(parseInt(location.hash.slice(1))||1)-1))),allMode=false,animT=1;const sel={},msg={},thOpen={},simMsg={};
 const B=()=>blocks[cb],first=()=>B()[0];
 document.title=`${L.title} · ${CFG.grade}`;
 const prevL=LESSONS[idx-1],nextL=LESSONS[idx+1];let sec=0;const sn=()=>pad(++sec);
 document.body.insertAdjacentHTML('afterbegin',`
<div class="band">
 <div class="crumbs"><a href="../../../">LX</a> / <a href="../">${CFG.crumb}</a> / ${L.id}</div>
 <h1>${L.title}</h1>
 <div class="chips"><span class="chip">${meta.kind}</span><span class="chip">${CFG.chip}</span><span class="chip">Задача ${L.id} из ${LESSONS.length}</span><span class="chip">${N} шагов · до ${3*N} баллов</span></div>
 <div class="text">
 <h2><span class="n">${sn()}</span>Задача</h2>
 <div class="task">${L.task}</div>
 <div class="ask"><b>Как работать.</b> Сначала попробуй решить задачу на бумаге. Потом иди по шагам: выбери вариант, введи число или сделай что-то на чертеже. За шаг даётся до 3 баллов: каждая подсказка и каждая неверная попытка снимают по одному. Забыла правило — нажми «Теория», это бесплатно. После ответа откроются решение, наблюдение, ловушка, популярный ход и похожая задача.</div>
 ${L.warm&&L.warm.length?`<h2><span class="n">${sn()}</span>Разминка</h2><p class="note">Короткие вопросы на то, что понадобится в задаче. Без баллов.</p><div id="warm"></div>`:''}
 </div>
 <h2><span class="n">${sn()}</span>Разбор по шагам</h2>
 <div class="work">
  <div class="left">
   <div class="stage"><svg id="fig" viewBox="0 0 ${W} ${H}" role="img" aria-label="Чертёж к задаче"></svg><div class="hud tl" id="hudL"></div><div class="hud tr" id="hudR"></div>
    <div class="tools" id="tools"><button id="spin" aria-pressed="false">↻ вращать</button><button id="reset">⌖ вид</button></div></div>
   <div class="figctl" id="ctl"></div>
   <div class="legend" id="legend"></div>
   <div class="inset" id="inset" hidden><div class="it" id="insT"></div><svg id="fig2" viewBox="0 0 ${W} ${IH}" role="img" aria-label="Плоский выносной чертёж"></svg></div>
  </div>
  <div class="right">
   <div class="bar"><span id="bar"></span></div>
   <div class="note mono" id="prog"></div>
   <div class="dots" id="dots"></div>
   <div id="txt" aria-live="polite"></div>
   <div class="nav"><button id="prev">← Назад</button><button id="next" class="pri">Далее →</button><button id="all">Весь чертёж</button></div>
   <p class="note"><kbd>←</kbd> <kbd>→</kbd> листают чертежи. Если к одному чертежу несколько вопросов, они идут подряд друг под другом. Прогресс сохраняется в этом браузере.</p>
  </div>
 </div>
 <div class="text">
 <h2><span class="n">${sn()}</span>Итог</h2>
 <div id="res"></div>
 ${L.outro?`<h2><span class="n">${sn()}</span>Что запомнить</h2>${L.outro}`:''}
 <div class="pager">${prevL?`<a href="../${prevL.id}/">← ${prevL.id}. ${prevL.title}</a>`:'<a href="../">← К оглавлению курса</a>'}<a href="../">Оглавление</a>${nextL?`<a href="../${nextL.id}/">${nextL.id}. ${nextL.title} →</a>`:'<a href="../test/">Итоговый тест →</a>'}</div>
 </div>
 <footer><span>LX · ${CFG.crumb} / ${L.id}</span><span>${CFG.foot}</span></footer>
</div>
<div id="sheet"></div>`);
 const svg=$('fig'),txt=$('txt');
 const figs=L.figs.map(mk);let fig=null,raf=0;
 const ctx=()=>({cur:first(),solved:!!st(first()).d,all:allMode,anim:animT});
 function drawFig(){
  const f=figs[L.steps[first()].fig||0],x=ctx(),b=B();
  if(f!==fig){fig=f;$('tools').style.display=f.type==='solid'?'':'none';$('legend').innerHTML=f.legend||'';svg.style.cursor=f.type==='plot'||f.type==='scene'?'default':'grab'}
  svg.innerHTML=f.draw(x);$('hudR').innerHTML=f.hud(x);$('hudL').innerHTML=allMode?'<b>весь чертёж</b>':`шаг <b>${pad(b[0]+1)}${b.length>1?'–'+pad(b[b.length-1]+1):''}</b>/${N}`;
  const ins=f.inset?f.inset(x):null;$('inset').hidden=!ins;if(ins){$('insT').innerHTML=ins.title;$('fig2').innerHTML=ins.svg}}
 const redraw=()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(drawFig)};
 /* анимация: новые линии прорисовываются от начала к концу */
 const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;let animId=0;
 function animate(){if(calm)return;const id=++animId,t0=performance.now();animT=0;
  const tick=t=>{if(id!==animId)return;animT=Math.min(1,(t-t0)/650);drawFig();if(animT<1)requestAnimationFrame(tick)};requestAnimationFrame(tick)}
 function drawCtl(){const c=$('ctl');c.innerHTML=fig.controls?fig.controls(ctx()):'';if(fig.bind)fig.bind(c,redraw)}

 const err=S=>{if(!S.e)S.e=Date.now()};
 function right(i){const S=st(i);S.d=1;S.f=clean(S)?1:0;msg[i]='';save();render();if(i===first())animate()}
 function wrong(i,why){const S=st(i);S.t++;err(S);msg[i]=why||L.steps[i].hint||'Подумай ещё и попробуй снова.';save();render(i)}
 function giveUp(i){const S=st(i);S.g=1;S.d=1;S.f=0;err(S);save();render();if(i===first())animate()}
 function answerText(s){
  if(s.type==='choice')return opt(s.opts[s.ans])[0];
  if(s.type==='multi')return s.ans.map(i=>opt(s.opts[i])[0]).join('; ');
  return s.ansText||(s.type==='input'?String(s.ans).replace('.',',')+(s.unit?' '+s.unit:''):'')}
 function stepHtml(i){
  const s=L.steps[i],S=st(i),done=!!S.d,se=sel[i]||(sel[i]=new Set()),m=msg[i]||'',H3=s.hints||[],hs=Math.min(S.h||0,H3.length);
  let h=`<div class="step" data-step="${i}"><h3><span>${pad(i+1)}/${N}</span>${s.t}<i class="pt ${done?(pts(S)===3?'g':pts(S)?'y':'r'):''}">${done?pts(S)+' из 3':'до '+Math.max(1,3-hs-(S.t||0))+' б.'}</i></h3><div class="tags">${(s.tags||[]).map(t=>`<span>${TOPICS[t][0]}</span>`).join('')}</div><div class="q"><b>Вопрос</b>${s.q}</div>`;
  if(s.type==='choice')h+=`<div class="opts">${s.opts.map((o,k)=>`<button data-o="${k}" class="${done&&k===s.ans?'ok':S.w.includes(k)?'bad':''}" ${done||S.w.includes(k)?'disabled':''}>${opt(o)[0]}</button>`).join('')}</div>`;
  else if(s.type==='multi')h+=`<div class="opts multi">${s.opts.map((o,k)=>`<button data-m="${k}" aria-pressed="${done?s.ans.includes(k):se.has(k)}" class="${done&&s.ans.includes(k)?'ok':''}" ${done?'disabled':''}>${opt(o)[0]}</button>`).join('')}</div>${done?'':'<p class="note sm">Можно выбрать несколько вариантов.</p><button class="reveal chk">Проверить</button>'}`;
  else if(s.type==='input'&&!done)h+=`<div class="inp"><input class="ans" autocomplete="off" inputmode="text" placeholder="${s.ph||'твой ответ'}" aria-label="Ответ">${s.unit?`<span>${s.unit}</span>`:''}<button class="reveal chk">Проверить</button></div>`;
  else if((s.type==='rotate'||s.type==='angle'||s.type==='param')&&!done)h+=`<p class="note sm">${s.type==='rotate'?'Поверни чертёж мышкой или пальцем и нажми кнопку.':s.type==='param'?'Подбери значение ползунком под чертежом и нажми кнопку.':'Перетащи оранжевую точку на окружности и нажми кнопку.'}</p><button class="reveal chk">Проверить</button>`;
  else if(s.type==='pick'&&!done)h+=`<p class="note sm">Нажми на нужную точку прямо на чертеже.</p>`;
  if(!done&&m)h+=`<div class="fb bad"><b>Не так.</b> ${m}</div>`;
  if(hs)h+=`<ol class="hints">${H3.slice(0,hs).map(t=>`<li>${t}</li>`).join('')}</ol>`;
  if(!done){h+='<div class="help">';
   if(hs<H3.length)h+=`<button class="hintb">Подсказка ${hs+1} из ${H3.length} <i>−1 балл</i></button>`;
   if(theoryHtml(s.tags))h+=`<button class="thb" aria-expanded="${!!thOpen[i]}">Теория</button>`;
   if(S.t>0||hs>=H3.length)h+=`<button class="give">Показать решение <i>0 баллов</i></button>`;
   h+='</div>'}
  if(!done&&thOpen[i])h+=`<div class="theory">${theoryHtml(s.tags)}</div>`;
  if(done){const at=answerText(s),p=pts(S);
   h+=`<div class="fb ${p===3?'good':'soso'}">${S.g?'<b>Решение открыто.</b> За шаг 0 баллов':p===3?'<b>Верно, без подсказок и ошибок.</b> +3 балла':`<b>Верно.</b> +${p} балл${p===1?'':'а'}: были ${S.h?'подсказки':''}${S.h&&S.t?' и ':''}${S.t?'неверные попытки':''}`}</div>`+
    `<div class="a"><b class="lbl">Решение${at?` · ответ: ${at}`:''}</b>${s.a}</div><div class="xs">`+
    (s.obs?`<div class="x obs"><b>Наблюдение</b>${s.obs}</div>`:'')+(s.trap?`<div class="x trap"><b>Ловушка</b>${s.trap}</div>`:'')+(s.move?`<div class="x move"><b>Популярный ход</b>${s.move}</div>`:'');
   if(s.sim){const q=s.sim,T={d:S.sd,w:S.sw||[]};
    h+=`<div class="x sim"><b>Похожая задача${S.sd?(S.sf?' · решена верно':' · разобрана'):q.type?' · реши и проверь':''}</b>${q.q}`+
     (q.type?miniHtml(q,T,'s')+(!S.sd&&simMsg[i]?`<div class="fb bad">${simMsg[i]}</div>`:'')+(S.sd?`<p class="sa">${q.a}</p>`:`<button class="link simg">Показать ответ</button>`)
      :`<details><summary>Проверить себя</summary><p>${q.a}</p></details>`)+'</div>'}
   h+='</div>'}
  return h+'</div>'}
 function bind(i){
  const s=L.steps[i],S=st(i),se=sel[i],root=txt.querySelector(`[data-step="${i}"]`),Q=q=>root.querySelector(q);
  root.querySelectorAll('[data-o]').forEach(b=>b.onclick=()=>{const k=+b.dataset.o;if(k===s.ans)right(i);else{S.w.push(k);wrong(i,opt(s.opts[k])[1])}});
  root.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{const k=+b.dataset.m;se.has(k)?se.delete(k):se.add(k);b.setAttribute('aria-pressed',se.has(k))});
  const chk=Q('.chk'),inp=Q('input.ans'),give=Q('.give'),hb=Q('.hintb'),tb=Q('.thb');
  if(give)give.onclick=()=>giveUp(i);
  if(hb)hb.onclick=()=>{S.h=(S.h||0)+1;err(S);save();render()};
  if(tb)tb.onclick=()=>{thOpen[i]=!thOpen[i];render()};
  if(chk)chk.onclick=()=>{
   if(s.type==='multi'){const a=[...se].sort().join(),b=[...s.ans].sort().join();a===b?right(i):wrong(i,se.size?'':'Выбери хотя бы один вариант.')}
   else if(s.type==='input'){const v=inp.value;if(!v.trim())return;if(isNaN(num(v))){msg[i]='Не могу прочитать ответ. Введи число, дробь (3/4) или отношение (2:1).';render(i);return}same(v,s.ans,s.tol)?right(i):wrong(i)}
   else if(s.type==='rotate')fig.checkRot(s.rot)?right(i):wrong(i,s.hint||'Пока не тот ракурс. Крути дальше.');
   else if(s.type==='param'){const a=fig.param();Math.abs(a-s.ans)<=(s.tol||0)+1e-9?right(i):wrong(i)}
   else if(s.type==='angle'){const a=fig.angle(),ok=s.ans.some(t=>{const d=Math.abs(((a-t)%360+540)%360-180);return d<=(s.tol||4)});ok?right(i):wrong(i)}};
  if(inp)inp.onkeydown=e=>{if(e.key==='Enter')chk.click()};
  /* похожая задача с проверкой */
  const q=s.sim;if(q&&q.type&&S.d&&!S.sd){
   const fin=ok=>{S.sd=1;if(S.sf===undefined)S.sf=ok?1:0;simMsg[i]='';save();render()},miss=k=>{S.sf=0;if(k!==undefined)(S.sw=S.sw||[]).push(k);simMsg[i]='Не так. Попробуй ещё раз или открой ответ.';save();render()};
   root.querySelectorAll('[data-s]').forEach(b=>b.onclick=()=>{const k=+b.dataset.s;k===q.ans?fin(true):miss(k)});
   const sc=Q('[data-sc]'),si=Q('[data-si]');if(sc){sc.onclick=()=>{if(!si.value.trim())return;same(si.value,q.ans,q.tol)?fin(true):miss()};si.onkeydown=e=>{if(e.key==='Enter')sc.click()}}
   const sg=Q('.simg');if(sg)sg.onclick=()=>fin(false)}}
 function renderWarm(){
  const el=$('warm');if(!el)return;
  el.innerHTML=L.warm.map((q,i)=>{const T=my.warm[i]||{};return`<div class="step wq" data-w="${i}"><div class="q"><b>Разминка ${i+1} из ${L.warm.length}</b>${q.q}</div><div class="opts sm">${q.opts.map((o,k)=>`<button data-wo="${k}" class="${T.d&&k===q.ans?'ok':T.d&&T.c===k?'bad':''}" ${T.d?'disabled':''}>${opt(o)[0]}</button>`).join('')}</div>${T.d?`<div class="fb ${T.c===q.ans?'good':'soso'}">${T.c===q.ans?'<b>Верно.</b> ':'<b>Не так.</b> '}${q.a}</div>`:''}</div>`}).join('');
  el.querySelectorAll('[data-wo]').forEach(b=>b.onclick=()=>{const i=+b.closest('[data-w]').dataset.w;my.warm[i]={d:1,c:+b.dataset.wo};save();renderWarm()})}
 function render(focus){
  drawFig();drawCtl();
  const b=B();
  $('dots').innerHTML=L.steps.map((t,i)=>{const T=st(i);return`<button aria-label="Шаг ${i+1}: ${t.t}" class="${!allMode&&b.includes(i)?'on':''} ${T.d?(clean(T)?'done':'half'):''}" data-i="${i}">${pad(i+1)}</button>`}).join('');
  $('bar').style.width=(my.done||0)/N*100+'%';
  $('prog').textContent=`пройдено шагов: ${my.done||0} из ${N} · баллы: ${my.pts||0} из ${3*N}`;
  if(allMode)txt.innerHTML=`<div class="step"><h3>Весь чертёж</h3><p>${L.allText||'Все построения разбора на одном чертеже.'}</p></div>`;
  else{txt.innerHTML=(b.length>1?`<p class="blk">К этому чертежу ${b.length} вопрос${b.length<5?'а':'ов'} подряд: шаги ${pad(b[0]+1)}–${pad(b[b.length-1]+1)}. Чертёж сменится на следующем блоке.</p>`:'')+b.map(stepHtml).join('');b.forEach(bind);
   if(focus!==undefined){const el=txt.querySelector(`[data-step="${focus}"] input`);if(el)el.focus()}}
  $('prev').disabled=!allMode&&cb===0;$('next').disabled=!allMode&&cb===blocks.length-1;
  $('prev').textContent=cb>0&&!allMode?`← Шаг ${pad(blocks[cb-1][0]+1)}`:'← Назад';
  $('next').textContent=cb<blocks.length-1&&!allMode?`Шаг ${pad(blocks[cb+1][0]+1)} →`:'Далее →';
  result()}
 function result(){
  const d=my.done||0,p=my.pts||0,weak=[],errs=L.steps.map((s,i)=>i).filter(i=>st(i).e);
  for(const t in my.topics||{}){const o=my.topics[t];if(o.d&&o.f<o.d)weak.push(t)}
  let h=`<div class="score"><div><b>${p}</b><span>из ${3*N} · баллов</span></div><div><b>${d}</b><span>из ${N} · шагов пройдено</span></div><div><b>${my.first||0}</b><span>шагов без подсказок и ошибок</span></div></div>`;
  if(d<N)h+=`<p>Пройди все шаги — здесь появится разбор по темам: что усвоено, а что стоит повторить.</p>`;
  else{const r=p/(3*N);h+=`<p><b>${r>=.85?'Отлично: тема усвоена.':r>=.6?'Хорошо, но есть что повторить.':'Тему стоит разобрать ещё раз.'}</b> ${weak.length?'Подсказки или ошибки были в шагах по темам:':'Ни в одной теме не понадобились подсказки.'}</p>`+
   (weak.length?`<ul>${weak.map(t=>`<li>${TOPICS[t][0]}</li>`).join('')}</ul>`:'')}
  if(errs.length)h+=`<p>Шаги с ошибками попали в <a href="../review/">работу над ошибками</a>: через день, три и семь дней курс предложит решить по ним похожие задачи.</p>`;
  (CFG.bonus||[]).filter(b=>b.after===L.id).forEach(b=>{h+=`<p class="bn"><b>${d>=N?'Разбор пройден — открыта олимпиадная задача.':'Олимпиадная задача по этой теме.'}</b> <a href="../${b.id}/">${b.title}</a> — без шагов и подсказок, на самостоятельное решение.</p>`});
  h+=`<div class="nav"><button id="print">Конспект для печати</button><button id="again">Пройти заново</button></div>`;
  $('res').innerHTML=h;
  $('again').onclick=()=>{if(confirm('Сбросить ответы и баллы этого разбора?')){my.st=[];my.warm=[];save();renderWarm();go(0);scrollTo({top:0})}};
  $('print').onclick=sheet}
 /* конспект: одна страница для печати */
 function sheet(){
  const mine=L.steps.map((s,i)=>({s,i,S:st(i)})).filter(o=>o.S.e);
  $('sheet').innerHTML=`<h1>${L.title}</h1><p class="sm">Конспект · задача ${L.id} · ${CFG.grade} · баллы: ${my.pts||0} из ${3*N}</p>
   <h2>Условие</h2>${L.task}
   ${L.outro?`<h2>Ключевые идеи</h2>${L.outro}`:''}
   <h2>Ход решения</h2><table><tr><th>№</th><th>Шаг</th><th>Ответ</th><th>Приём</th></tr>${L.steps.map((s,i)=>`<tr><td>${i+1}</td><td>${s.t}</td><td>${answerText(s)}</td><td>${s.move||''}</td></tr>`).join('')}</table>
   <h2>Мои ошибки и подсказки</h2>${mine.length?`<ul>${mine.map(o=>`<li><b>Шаг ${o.i+1}. ${o.s.t}.</b> ${o.s.trap||''}</li>`).join('')}</ul>`:'<p>Ошибок не было либо разбор ещё не пройден.</p>'}
   <h2>Ловушки</h2><ul>${L.steps.filter(s=>s.trap).map(s=>`<li>${s.trap}</li>`).join('')}</ul>`;
  document.body.classList.add('sheet-on');const off=()=>{document.body.classList.remove('sheet-on');removeEventListener('afterprint',off)};addEventListener('afterprint',off);print()}
 const go=(i,scroll)=>{allMode=false;i=Math.max(0,Math.min(N-1,i));const was=cb;cb=blockOf(i);history.replaceState(null,'','#'+(i+1));render();if(cb!==was)animate();
  if(scroll&&i!==first()){const el=txt.querySelector(`[data-step="${i}"]`);if(el)el.scrollIntoView({block:'nearest'})}};
 $('prev').onclick=()=>go(allMode?N-1:blocks[cb-1][0]);$('next').onclick=()=>go(allMode?0:blocks[cb+1][0]);
 $('all').onclick=()=>{allMode=true;render()};
 $('dots').onclick=e=>{const b=e.target.closest('button');if(b)go(+b.dataset.i,true)};
 document.addEventListener('keydown',e=>{if(e.target.closest('input,textarea,summary'))return;if(e.key==='ArrowRight'&&cb<blocks.length-1)go(blocks[cb+1][0]);else if(e.key==='ArrowLeft'&&cb>0)go(blocks[cb-1][0])});
 addEventListener('hashchange',()=>{const n=parseInt(location.hash.slice(1));if(n&&!B().includes(n-1))go(n-1,true)});
 /* указатель: вращение, перетаскивание, выбор точки */
 let dn=null;
 const pt=e=>{const r=svg.getBoundingClientRect();return{x:(e.clientX-r.left)/r.width*W,y:(e.clientY-r.top)/r.height*H,cx:e.clientX,cy:e.clientY}};
 svg.addEventListener('pointerdown',e=>{dn={x:e.clientX,y:e.clientY};try{svg.setPointerCapture(e.pointerId)}catch(_){}svg.classList.add('drag');$('spin').setAttribute('aria-pressed',false);animId++;animT=1;if(fig.down(pt(e)))redraw()});
 svg.addEventListener('pointermove',e=>{if(dn&&fig.move(pt(e),svg.clientWidth))redraw()});
 const end=e=>{if(!dn)return;svg.classList.remove('drag');fig.up();
  const moved=Math.hypot(e.clientX-dn.x,e.clientY-dn.y)>6;dn=null;
  const cur=first(),s=L.steps[cur];if(!moved&&!allMode&&s.type==='pick'&&!st(cur).d){const el=document.elementFromPoint(e.clientX,e.clientY),gk=el&&el.closest('[data-k]');
   if(gk){const k=gk.dataset.k;k===s.ans?right(cur):wrong(cur,(s.why&&s.why[k])||'')}}};
 svg.addEventListener('pointerup',end);svg.addEventListener('pointercancel',end);
 $('reset').onclick=()=>{$('spin').setAttribute('aria-pressed',false);fig.reset&&fig.reset(drawFig)};
 $('spin').onclick=()=>{const on=!fig.spinning();$('spin').setAttribute('aria-pressed',on);fig.spin(on,drawFig)};
 save();renderWarm();render();
}

/* ---------- работа над ошибками: похожие задачи через 1, 3 и 7 дней ---------- */
Course.review=function(){
 const root=$('rv');let now=Date.now();
 const collect=()=>{const all=load(),rv=all.rv||(all.rv={}),out=[];
  for(const L of Course._lessons){const my=all[L.id];if(!my||my.v!==L.v)continue;
   L.steps.forEach((s,i)=>{const S=my.st[i];if(!S||!S.e||!s.sim)return;const k=L.id+':'+i,r=rv[k]||(rv[k]={lvl:0,due:S.e+DAY});out.push({k,L,i,s,r})})}
  store(all);return out};
 const ses={};/* состояние карточек в этой сессии */
 const when=t=>{const d=Math.ceil((t-now)/DAY);return d<=0?'сегодня':d===1?'завтра':'через '+d+' дн.'};
 function card(o,early){const q=o.s.sim,T=ses[o.k]||{};
  return`<div class="step" data-k="${o.k}"><h3><span>${o.L.id}.${pad(o.i+1)}</span>${o.s.t}<i class="pt">повтор ${o.r.lvl+1} из 3</i></h3><div class="tags">${(o.s.tags||[]).map(t=>`<span>${TOPICS[t][0]}</span>`).join('')}</div>
   <div class="q"><b>Задача</b>${q.q}</div>${T.res===undefined?(q.type?miniHtml(q,{w:T.w||[]},'r')+(T.msg?`<div class="fb bad">${T.msg}</div>`:'')+`<button class="link rgive">Не знаю, показать ответ</button>`:`<button class="reveal rshow">Показать ответ</button>`):''}
   ${T.shown&&T.res===undefined?`<div class="a"><b class="lbl">Ответ</b>${q.a}</div><div class="nav"><button class="pri rok">Решила верно</button><button class="rno">Ошиблась</button></div>`:''}
   ${T.res!==undefined?`<div class="fb ${T.res?'good':'soso'}">${T.res?`<b>Верно.</b> Следующее повторение ${o.r.lvl>=3?'не нужно: тема закреплена':when(o.r.due)}.`:'<b>Пока не получилось.</b> Вернёмся к этому завтра.'}</div><div class="a"><b class="lbl">Решение</b>${q.a}</div><p class="note sm"><a href="../${o.L.id}/#${o.i+1}">Открыть этот шаг в разборе</a></p>`:''}</div>`}
 function draw(){
  now=Date.now();const it=collect(),act=it.filter(o=>o.r.lvl<3||ses[o.k]),due=act.filter(o=>o.r.due<=now||ses[o.k]),later=act.filter(o=>o.r.due>now&&!ses[o.k]),fixed=it.filter(o=>o.r.lvl>=3&&!ses[o.k]).length;
  root.innerHTML=`<div class="score"><div><b>${due.filter(o=>!ses[o.k]||ses[o.k].res===undefined).length}</b><span>задач пора повторить</span></div><div><b>${later.length}</b><span>ждут своего дня</span></div><div><b>${fixed}</b><span>закреплено</span></div></div>`+
   (!it.length?'<p>Здесь пока пусто. Сюда попадают шаги разборов, в которых была ошибка или подсказка. По каждому такому шагу курс предложит похожую задачу через день, потом через три дня и через неделю.</p>':'')+
   (due.length?`<h2><span class="n">01</span>Пора повторить</h2>${due.map(o=>card(o)).join('')}`:it.length?'<p><b>На сегодня всё повторено.</b> Загляни завтра.</p>':'')+
   (later.length?`<h2><span class="n">02</span>Ещё рано</h2><p class="note">Эти задачи появятся в свой день. Но можно решить и сейчас.</p><div class="tw"><table class="tm">${later.map(o=>`<tr><td>${o.L.id}.${pad(o.i+1)} ${o.s.t}</td><td>${when(o.r.due)}</td><td><button class="link early" data-k="${o.k}">повторить сейчас</button></td></tr>`).join('')}</table></div>`:'');
  const fin=(o,ok)=>{const all=load(),r=all.rv[o.k];if(ok){r.lvl++;r.due=Date.now()+INT[Math.min(r.lvl,2)]*DAY}else{r.lvl=0;r.due=Date.now()+DAY}store(all);(ses[o.k]=ses[o.k]||{}).res=ok;draw()};
  root.querySelectorAll('.early').forEach(b=>b.onclick=()=>{ses[b.dataset.k]={};draw()});
  root.querySelectorAll('.step[data-k]').forEach(el=>{const o=it.find(o=>o.k===el.dataset.k),q=o.s.sim,T=ses[o.k]=ses[o.k]||{};
   el.querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>{const k=+b.dataset.r;if(k===q.ans)fin(o,!T.miss);else{T.miss=1;(T.w=T.w||[]).push(k);T.msg='Не так. Попробуй ещё раз.';draw()}});
   const c=el.querySelector('[data-rc]'),i=el.querySelector('[data-ri]');if(c){c.onclick=()=>{if(!i.value.trim())return;if(same(i.value,q.ans,q.tol))fin(o,!T.miss);else{T.miss=1;T.msg='Не так. Попробуй ещё раз.';draw()}};i.onkeydown=e=>{if(e.key==='Enter')c.click()}}
   const g=el.querySelector('.rgive');if(g)g.onclick=()=>fin(o,false);
   const sh=el.querySelector('.rshow');if(sh)sh.onclick=()=>{T.shown=1;draw()};
   const ok=el.querySelector('.rok'),no=el.querySelector('.rno');if(ok)ok.onclick=()=>fin(o,true);if(no)no.onclick=()=>fin(o,false)})}
 draw()};
/* сколько задач ждут повторения сегодня (для оглавления) */
Course.dueCount=function(){const all=load(),rv=all.rv||{};let n=0,e=0;
 for(const id in all){const my=all[id];if(!my||!my.st)continue;my.st.forEach((S,i)=>{if(!S||!S.e)return;e++;const r=rv[id+':'+i];if(!r?S.e+DAY<=Date.now():(r.lvl<3&&r.due<=Date.now()))n++})}return{due:n,all:e}};

/* ---------- итоговый тест ---------- */
Course.test=function(T){
 const root=$('tt'),N=T.qs.length;let ans={},left=0,timer=0,graded=false;
 const fmt=s=>pad(Math.floor(s/60))+':'+pad(s%60);
 function intro(){const prev=(load().test||{});
  root.innerHTML=`<div class="ask"><b>Правила.</b> Коротких вопросов по всем темам полугодия: ${N}. Время: ${T.minutes} минут. Подсказок и теории нет, ответы можно менять до конца. Проверка — после кнопки «Завершить» или когда выйдет время.</div>`+
   (prev.n&&prev.v===T.v?`<p>Прошлый результат: <b>${prev.score} из ${prev.n}</b>.</p>`:'')+`<div class="nav"><button class="pri" id="go">Начать тест</button></div>`;
  $('go').onclick=start}
 function start(){ans={};graded=false;left=T.minutes*60;clearInterval(timer);timer=setInterval(()=>{left--;const c=$('clock');if(c)c.textContent=fmt(Math.max(0,left));if(left<=0)grade()},1000);draw();scrollTo({top:0})}
 function draw(){
  root.innerHTML=`<div class="clock ${graded?'off':''}"><span class="mono" id="clock">${graded?'проверено':fmt(left)}</span><span class="mono" id="cnt"></span>${graded?'':'<button class="pri" id="fin">Завершить и проверить</button>'}</div><div id="rs"></div>`+
   T.qs.map((q,i)=>{const a=ans[i],ok=graded&&(q.type==='input'?(a!==undefined&&same(a,q.ans,q.tol)):a===q.ans);
    return`<div class="step" data-t="${i}"><h3><span>${pad(i+1)}/${N}</span>${TOPICS[q.tags[0]][0]}${graded?`<i class="pt ${ok?'g':'r'}">${ok?'верно':'неверно'}</i>`:''}</h3><div class="q">${q.q}</div>`+
    (q.type==='input'?`<div class="inp"><input data-ti value="${a===undefined?'':String(a).replace(/"/g,'')}" ${graded?'disabled':''} autocomplete="off" placeholder="${q.ph||'твой ответ'}" aria-label="Ответ">${q.unit?`<span>${q.unit}</span>`:''}</div>`
     :`<div class="opts sm">${q.opts.map((o,k)=>`<button data-to="${k}" aria-pressed="${a===k}" class="${graded&&k===q.ans?'ok':graded&&a===k?'bad':''}" ${graded?'disabled':''}>${opt(o)[0]}</button>`).join('')}</div>`)+
    (graded?`<div class="a"><b class="lbl">Ответ: ${q.type==='input'?String(q.ansText||q.ans).replace('.',','):opt(q.opts[q.ans])[0]}</b>${q.a}</div>`:'')+'</div>'}).join('')+
   (graded?'<div class="nav"><button id="re">Пройти ещё раз</button><a class="btn" href="../">К оглавлению</a></div>':'');
  const cnt=()=>{const c=$('cnt');if(c&&!graded)c.textContent=`отвечено ${Object.keys(ans).filter(k=>ans[k]!==''&&ans[k]!==undefined).length} из ${N}`};cnt();
  root.querySelectorAll('[data-to]').forEach(b=>b.onclick=()=>{const el=b.closest('[data-t]'),i=+el.dataset.t;ans[i]=+b.dataset.to;el.querySelectorAll('[data-to]').forEach(x=>x.setAttribute('aria-pressed',x===b));cnt()});
  root.querySelectorAll('[data-ti]').forEach(inp=>inp.oninput=()=>{ans[+inp.closest('[data-t]').dataset.t]=inp.value;cnt()});
  const fin=$('fin');if(fin)fin.onclick=()=>{const un=N-Object.keys(ans).filter(k=>ans[k]!==''&&ans[k]!==undefined).length;if(!un||confirm(`Без ответа осталось вопросов: ${un}. Завершить?`))grade()};
  const re=$('re');if(re)re.onclick=intro}
 function grade(){
  clearInterval(timer);graded=true;let score=0;const tp={};
  T.qs.forEach((q,i)=>{const a=ans[i],ok=q.type==='input'?(a!==undefined&&a!==''&&same(a,q.ans,q.tol)):a===q.ans;if(ok)score++;q.tags.forEach(t=>{const o=tp[t]||(tp[t]={n:0,ok:0});o.n++;if(ok)o.ok++})});
  const weak=Object.keys(tp).filter(t=>tp[t].ok<tp[t].n),all=load();all.test={v:T.v,score,n:N,ts:Date.now(),weak};store(all);
  draw();const r=score/N;
  $('rs').innerHTML=`<div class="score"><div><b>${score}</b><span>из ${N} · верных ответов</span></div><div><b>${Math.round(r*100)}%</b><span>${r>=.85?'отлично: к контрольной готова':r>=.65?'хорошо, но есть пробелы':'нужно повторить темы ниже'}</span></div></div>`+
   (weak.length?`<p>Темы с ошибками:</p><ul>${weak.map(t=>`<li>${TOPICS[t][0]}</li>`).join('')}</ul>`:'<p><b>Ни одной ошибки.</b></p>');
  scrollTo({top:0})}
 intro()};
/* ---------- олимпиадный бонус: одна задача, решается самостоятельно; подсказки только по просьбе ---------- */
/* разбор ответа: число, k√n в разных записях, отношение a:b. Возвращает 'ok' | 'no' | 'bad' (запись не распознана) */
function bonusCheck(p,str){
 const s=String(str).trim().toLowerCase().replace(/\s+/g,'').replace(/,/g,'.').replace(/[−–—]/g,'-').replace(/\.$/,'');
 if(!s)return'bad';const near=(a,b,t)=>Math.abs(a-b)<=(t||1e-6)*Math.max(1,Math.abs(b));
 if(p.kind==='ratio'){if(p.ans===1&&/^(поровну|равны|одинаковы|пополам)/.test(s))return'ok';
  const m=s.match(/^(\d+\.?\d*)(?::|\/|к|:)(\d+\.?\d*)$/);if(m)return +m[2]&&(near(+m[1]/+m[2],p.ans)||near(+m[2]/+m[1],p.ans))?'ok':'no';
  const v=num(s);return isFinite(v)?(near(v,p.ans)?'ok':'no'):'bad'}
 if(p.kind==='root'){const full=p.ans*Math.sqrt(p.root),R='(?:√|sqrt\\(?|кореньиз|корняиз|корнейиз|корень)';
  let m=s.match(new RegExp('^(\\d*\\.?\\d*)[*·x×]?'+R+'\\(?(\\d+)\\)?$'));if(m)return near((m[1]===''?1:+m[1])*Math.sqrt(+m[2]),full)?'ok':'no';
  m=s.match(new RegExp('^'+R+'\\(?(\\d+)\\)?[*·x×]?(\\d+\\.?\\d*)$'));if(m)return near(+m[2]*Math.sqrt(+m[1]),full)?'ok':'no';
  const v=num(s);return isFinite(v)?(near(v,full,.006)?'ok':'no'):'bad'}
 const v=num(s);return isFinite(v)?(near(v,p.ans,p.tol)?'ok':'no'):'bad'}
Course.bonusCheck=bonusCheck;
Course.bonusState=function(id,v){const b=(load().bonus||{})[id];return b&&b.v===v?b:null};
Course.bonus=function(B){
 const get=()=>{const all=load(),bb=all.bonus||(all.bonus={});if(!bb[B.id]||bb[B.id].v!==B.v)bb[B.id]={v:B.v,ok:{},tries:0,h:0,g:0,t:0};return{all,my:bb[B.id]}};
 let my=get().my;const save=()=>{const o=get();o.all.bonus[B.id]=my;store(o.all)};
 const msg={},val={},NH=B.hints.length;
 const done=()=>B.parts.every(p=>my.ok[p.k]),open=()=>my.g||done();
 const date=t=>new Date(t).toLocaleDateString('ru-RU',{day:'numeric',month:'long',year:'numeric'});
 document.title=`${B.title} · ${CFG.grade}`;
 document.body.insertAdjacentHTML('afterbegin',`
<div class="band">
 <div class="crumbs"><a href="../../../">LX</a> / <a href="../">${CFG.crumb}</a> / ${B.id}</div>
 <h1>${B.title}</h1>
 <div class="chips"><span class="chip">Олимпиадная задача</span><span class="chip">${B.kind||''}</span><span class="chip">Решается самостоятельно</span><span class="chip">Подсказки — только если попросишь</span></div>
 <div class="text">
 <div id="medal"></div>
 <h2><span class="n">01</span>Задача</h2>
 <div class="task">${B.task}</div>
 <div class="ask"><b>Правила.</b> ${B.rules||`Это задача на вырост: в ней нет шагов и нет вариантов ответа. Возьми бумагу, реши и впиши ответы. Проверка отвечает только «верно» или «пока нет», пробовать можно сколько угодно — попытки ничего не отнимают. Можно закрыть страницу и вернуться завтра: всё сохранится. Подсказки и решение закрыты, пока ты сама их не откроешь. Если обойдёшься без них, задача получит отметку <b>«решена самостоятельно»</b>.`}</div>
 </div>
 <h2><span class="n">02</span>Чертёж и ответы</h2>
 <div class="work">
  <div class="left">
   <div class="stage"><svg id="fig" viewBox="0 0 ${W} ${H}" role="img" aria-label="Чертёж к задаче"></svg><div class="hud tl" id="hudL"></div><div class="hud tr" id="hudR"></div>
    <div class="tools"><button id="spin" aria-pressed="false">↻ вращать</button><button id="reset">⌖ вид</button></div></div>
   <div class="legend" id="legend"></div>
   <div class="inset" id="inset" hidden><div class="it" id="insT"></div><svg id="fig2" viewBox="0 0 ${W} ${IH}" role="img" aria-label="Плоский выносной чертёж"></svg></div>
  </div>
  <div class="right"><div id="parts" aria-live="polite"></div><div id="help"></div></div>
 </div>
 <div class="text"><div id="after"></div>
 <div class="pager"><a href="../${B.lesson}/">← Задача ${B.lesson}: разбор</a><a href="../">Оглавление</a></div></div>
 <footer><span>LX · ${CFG.crumb} / ${B.id}</span><span>${CFG.foot}</span></footer>
</div>`);
 const svg=$('fig'),fig=Solid(B.fig);let raf=0;
 const ctx=()=>({cur:open()?10:my.h,solved:true,all:false,anim:1});
 function drawFig(){const x=ctx();svg.innerHTML=fig.draw(x);$('hudR').innerHTML=fig.hud(x);$('hudL').innerHTML=open()?'<b>сечение</b>':my.h>=(B.hintFig||99)?'<b>подсказка</b>':'условие';
  $('legend').innerHTML=open()?fig.legend:'<span><i></i>видимая</span><span><i class="d"></i>невидимая</span><span>перетащи чертёж — он повернётся</span>';
  const ins=fig.inset(x);$('inset').hidden=!ins;if(ins){$('insT').innerHTML=ins.title;$('fig2').innerHTML=ins.svg}}
 const redraw=()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(drawFig)};
 function medal(){
  const d=done(),self=d&&!my.h&&!my.g;
  $('medal').innerHTML=!d&&!my.g?'':self?`<div class="medal gold"><div class="star">★</div><div><b>Решена самостоятельно</b><span>${date(my.t)} · без подсказок и без решения</span><p>${B.praise}</p></div></div>`
   :d&&!my.g?`<div class="medal"><div class="star">✓</div><div><b>Решена</b><span>${date(my.t)} · открыто подсказок: ${my.h} из ${NH}</span><p>Все ответы верные, и до каждого ты дошла сама — подсказки только показали направление. Следующую олимпиадную попробуй взять без них.</p></div></div>`
   :`<div class="medal"><div class="star">◇</div><div><b>Разобрана с решением</b><span>решение открыто</span><p>Так тоже учатся: разбери решение, закрой страницу и через пару дней попробуй повторить его на бумаге по памяти.</p></div></div>`}
 function render(){
  const lock=open();
  $('parts').innerHTML=B.parts.map((p,i)=>{const ok=my.ok[p.k],m=msg[p.k];
   return`<div class="step prt ${ok?'ok':''}"><h3><span>${p.k})</span>${p.t}${ok?'<i class="pt g">верно</i>':''}</h3>`+
    (ok||my.g?`<div class="inp"><b class="got">${ok&&ok!==1?ok:p.show}</b></div>`
     :`<div class="inp">${p.pre?`<span>${p.pre}</span>`:''}<input data-k="${p.k}" value="${(val[p.k]||'').replace(/"/g,'&quot;')}" autocomplete="off" inputmode="text" placeholder="${p.ph||'твой ответ'}" aria-label="Ответ на пункт ${p.k}">${p.post?`<span>${p.post}</span>`:''}${p.kind==='root'?`<button class="rt" data-rt="${p.k}" type="button" aria-label="Вставить знак корня">√</button>`:''}<button class="reveal" data-c="${p.k}">Проверить</button></div>`+
      (m?`<div class="fb ${m[0]}">${m[1]}</div>`:''))+'</div>'}).join('')+
   (lock?'':`<p class="note sm">Проверено пунктов: ${B.parts.filter(p=>my.ok[p.k]).length} из ${B.parts.length}. Если в ответе есть корень, вводи его кнопкой √ или словами: <span class="mono">5√7</span>, <span class="mono">5 корней из 7</span>. Подойдёт и десятичная дробь с двумя знаками.</p>`);
  let h='';
  if(!lock){h+=`<h3 class="hh">Подсказки</h3>`+(my.h?'':`<p class="note">Закрыты. Пока ты их не открывала, идёшь на отметку «решена самостоятельно».</p>`)+
    B.hints.slice(0,my.h).map((t,i)=>`<div class="hint"><b>Подсказка ${i+1} из ${NH}</b>${t}</div>`).join('')+
    (my.h<NH?`<button class="link" id="hint">Открыть подсказку ${my.h+1} из ${NH}</button>`:`<button class="link" id="give">Сдаюсь, показать решение</button>`)}
  $('help').innerHTML=h;
  $('after').innerHTML=lock?`<h2><span class="n">03</span>${my.g&&!done()?'Решение':'Сравни со своим решением'}</h2>${B.solution}`+
    (B.checklist?`<div class="ask"><b>Проверь оформление.</b> На олимпиаде баллы дают за обоснование, а не только за ответ. В твоём решении это есть?<ul class="chk">${B.checklist.map((c,i)=>`<li><label><input type="checkbox" data-ch="${i}" ${my.ch&&my.ch[i]?'checked':''}> ${c}</label></li>`).join('')}</ul></div>`:'')+
    (B.more?`<h2><span class="n">04</span>Хочешь ещё сложнее?</h2>${B.more}`:''):'';
  medal();drawFig();
  $('parts').querySelectorAll('input[data-k]').forEach(i=>{i.oninput=()=>{val[i.dataset.k]=i.value};i.onkeydown=e=>{if(e.key==='Enter')$('parts').querySelector(`[data-c="${i.dataset.k}"]`).click()}});
  $('parts').querySelectorAll('[data-rt]').forEach(b=>b.onclick=()=>{const i=$('parts').querySelector(`input[data-k="${b.dataset.rt}"]`);i.value+='√';val[b.dataset.rt]=i.value;i.focus()});
  $('parts').querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>{const p=B.parts.find(p=>p.k===b.dataset.c),v=(val[p.k]||'').trim();if(!v)return;const r=bonusCheck(p,v);
   if(r==='bad')msg[p.k]=['soso','Не поняла запись. Введи число'+(p.kind==='root'?' или выражение вида <span class="mono">5√7</span>':p.kind==='ratio'?' или отношение вида <span class="mono">2:3</span>':'')+'. Попыткой это не считается.'];
   else{my.tries++;if(r==='ok'){my.ok[p.k]=v.replace(/[<>&"]/g,'')+(p.post&&!/[√a-zа-я]/i.test(v)&&near2(p,v)?' '+p.post:'');delete msg[p.k];if(done()&&!my.t)my.t=Date.now()}
    else msg[p.k]=['bad','<b>Пока нет.</b> Проверь рассуждение и попробуй ещё раз — попытки не ограничены.'];save()}
   render();if(done())$('medal').scrollIntoView({behavior:'smooth',block:'start'})});
  const hb=$('hint');if(hb)hb.onclick=()=>{if(my.h||confirm('Открыть подсказку?\n\nПосле этого отметка «решена самостоятельно» уже не появится. Может, подумать ещё немного или вернуться к задаче завтра?')){my.h++;save();render()}};
  const gb=$('give');if(gb)gb.onclick=()=>{if(confirm('Показать полное решение? Задача будет отмечена как «разобрана с решением».')){my.g=1;save();render()}};
  $('after').querySelectorAll('[data-ch]').forEach(c=>c.onchange=()=>{(my.ch=my.ch||[])[+c.dataset.ch]=c.checked?1:0;save()})}
 /* к верному ответу-коэффициенту дописываем корень, к полной записи — нет */
 const near2=(p,v)=>p.kind==='root'&&Math.abs(num(v)-p.ans)<1e-6;
 let dn=null;const pt=e=>({cx:e.clientX,cy:e.clientY});
 svg.addEventListener('pointerdown',e=>{dn=1;try{svg.setPointerCapture(e.pointerId)}catch(_){}svg.classList.add('drag');$('spin').setAttribute('aria-pressed',false);fig.down(pt(e))});
 svg.addEventListener('pointermove',e=>{if(dn&&fig.move(pt(e),svg.clientWidth))redraw()});
 const end=()=>{if(!dn)return;dn=null;svg.classList.remove('drag');fig.up()};svg.addEventListener('pointerup',end);svg.addEventListener('pointercancel',end);
 $('reset').onclick=()=>{$('spin').setAttribute('aria-pressed',false);fig.reset(drawFig)};
 $('spin').onclick=()=>{const on=!fig.spinning();$('spin').setAttribute('aria-pressed',on);fig.spin(on,drawFig)};
 save();render()};
})(typeof globalThis!=='undefined'?globalThis:window);

