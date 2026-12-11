/* Страны и столицы: игра. Данные — data.js, map.js, img.js, facts/*.js */
(function(){'use strict';
const G=window.GEO,KEY='lx-geo-1',app=document.getElementById('app');
const C={},LV={},CONT={};
G.list.forEach(e=>C[e.id]=e);
G.conts.forEach(c=>{CONT[c.id]=c;c.lv.forEach(l=>{l.cont=c.id;l.ids=G.list.filter(e=>e.lv===l.id).map(e=>e.id);LV[l.id]=l});c.ids=c.lv.flatMap(l=>l.ids)});
const ALL=G.list.map(e=>e.id);
/* рамки карт: [долгота от, до, широта от, до] */
const VIEW={eu:[-25,50,34,72],eu1:[-25,32,53,72],eu2:[-6,18,42,56],eu3:[-11,29,34,48],eu4:[12,30,38.5,49],eu5:[12,50,43,62],
 as:[25,150,-12,56],as1:[25,51,28,44],as2:[34,64,11,41],as3:[45,90,28,56],as4:[59,98,-1,38],as5:[72,148,17,54],as6:[91,142,-12,29],
 af:[-27,60,-36,38],af1:[-18,40,2,38],af2:[-19,-1,3,18],af3:[-18,17,3,28],af4:[5,33,-19,14],af5:[27,52,-13,19],af6:[10,42,-36,-7],af7:[-27,60,-27,18],
 na:[-170,-50,5,75],na1:[-125,-58,5,52],na2:[-86,-58,9,28],sa:[-83,-33,-56,14],sa1:[-83,-33,-56,14],oc:[110,215,-48,22],oc1:[110,215,-48,22],world:[-170,190,-56,78]};
const F=id=>G.F[id]||{cap:[],brands:[]};
const flag=id=>String.fromCodePoint(...[...id].map(ch=>0x1F1E6+ch.charCodeAt(0)-65));
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const pick=a=>a[Math.floor(Math.random()*a.length)];
const plural=(n,a,b,c)=>{const m=n%100,k=n%10;return m>10&&m<20?c:k===1?a:k>=2&&k<=4?b:c};

/* ---------- хранение ---------- */
const today=()=>Math.floor((Date.now()-new Date().getTimezoneOffset()*6e4)/864e5);
let S;
const load=()=>{try{S=JSON.parse(localStorage.getItem(KEY)||'{}')||{}}catch(e){S={}}S.c=S.c||{};S.lv=S.lv||{};S.ex=S.ex||{};S.xp=S.xp||0;S.seen=S.seen||{};if(S.snd===undefined)S.snd=1};
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
const INT=[0,1,2,4,8,16];
function mark(id,ok){const r=S.c[id]||(S.c[id]={b:0,ok:0,no:0});if(ok){r.b=Math.min(5,r.b+1);r.ok++}else{r.b=0;r.no++}r.d=today()+INT[r.b]}
const box=id=>(S.c[id]||{}).b||0,known=id=>box(id)>=3;
const due=()=>ALL.filter(id=>{const r=S.c[id];return r&&r.b<5&&r.d<=today()});
function touchStreak(){const t=today();if(S.day===t)return;S.streak=S.day===t-1?(S.streak||0)+1:1;S.day=t}

/* ---------- звук ---------- */
let AC=null;
function beep(ok){if(!S.snd)return;try{AC=AC||new (window.AudioContext||window.webkitAudioContext)();const t=AC.currentTime;(ok?[660,880]:[220,165]).forEach((f,i)=>{const o=AC.createOscillator(),g=AC.createGain();o.type=ok?'sine':'triangle';o.frequency.value=f;g.gain.setValueAtTime(.0001,t+i*.09);g.gain.exponentialRampToValueAtTime(.12,t+i*.09+.02);g.gain.exponentialRampToValueAtTime(.0001,t+i*.09+.16);o.connect(g);g.connect(AC.destination);o.start(t+i*.09);o.stop(t+i*.09+.18)})}catch(e){}
 if(!ok&&navigator.vibrate)try{navigator.vibrate(60)}catch(e){}}

/* ---------- карта ---------- */
let WORLD='';
function world(){if(WORLD)return WORLD;let h='';for(const [n,d] of G.terr)h+=`<path class="t" d="${d}"><title>${esc(n)}</title></path>`;for(const id in G.map)h+=`<path data-id="${id}" d="${G.map[id]}"/>`;return WORLD=h}
/* Карта: view — рамка, opt.marks — страны, которым нужна точка-кнопка, opt.zoom — жесты */
function GeoMap(host,view,opt){
 opt=opt||{};const [a,b,c,d]=view,k=Math.cos((c+d)/2*Math.PI/180);
 const base=[a*100*k,-d*100,(b-a)*100*k,(d-c)*100];let vb=base.slice();
 host.innerHTML=`<svg class="map" viewBox="${vb.join(' ')}" preserveAspectRatio="xMidYMid meet"><g transform="scale(${k},1)"><g>${world()}</g>${b>180?`<g transform="translate(36000,0)">${world()}</g>`:''}</g><g class="mk"></g></svg>`+(opt.zoom?'<div class="zoom"><button data-z="1.6" aria-label="Приблизить">+</button><button data-z="0.625" aria-label="Отдалить">−</button><button data-z="0" aria-label="Вся карта">⤢</button></div>':'');
 const svg=host.querySelector('svg'),mk=svg.querySelector('.mk');let marks=[],ring=null;
 const lon=id=>{let x=C[id].ll[0];if(x<a-5&&b>180)x+=360;return x},xy=id=>[lon(id)*100*k,-C[id].ll[1]*100];
 const unit=()=>{const r=svg.getBoundingClientRect();return r.width?Math.max(vb[2]/r.width,vb[3]/r.height):vb[2]/340};
 /* мала ли страна на экране */
 const tiny=id=>{const bb=G.bb[id];if(!bb)return true;const u=unit();return Math.max((bb[2]-bb[0])*100*k,(bb[3]-bb[1])*100)/u<26};
 function drawMarks(){const u=unit();let h='';
  const all=ring&&!marks.includes(ring)?[...marks,ring]:marks,P=all.map(xy);
  all.forEach((id,i)=>{let near=1e9;P.forEach((q,j)=>{if(j!==i)near=Math.min(near,Math.hypot(q[0]-P[i][0],q[1]-P[i][1]))});
   const r=Math.max(4,Math.min(11,near/u*.46));h+=`<circle class="dot" data-id="${id}" cx="${P[i][0]}" cy="${P[i][1]}" r="${r*u}"/>`});
  if(ring){const [x,y]=xy(ring);h+=`<circle class="ring" cx="${x}" cy="${y}" r="${19*u}"/>`}
  mk.innerHTML=h;for(const id in cls)setCls(id,cls[id])}
 const cls={};
 function setCls(id,name){cls[id]=name;svg.querySelectorAll(`[data-id="${id}"]`).forEach(e=>{e.classList.remove('hl','ok','bad','in');if(name)name.split(' ').forEach(n=>e.classList.add(n))})}
 function setView(v){vb=v;svg.setAttribute('viewBox',vb.join(' '));drawMarks()}
 function zoom(f,cx,cy){if(!f)return setView(base.slice());const w=Math.max(base[2]/14,Math.min(base[2]*1.2,vb[2]/f)),r=w/vb[2];cx=cx===undefined?vb[0]+vb[2]/2:cx;cy=cy===undefined?vb[1]+vb[3]/2:cy;setView([cx-(cx-vb[0])*r,cy-(cy-vb[1])*r,w,vb[3]*r])}
 if(opt.zoom){
  host.querySelectorAll('[data-z]').forEach(bn=>bn.onclick=e=>{e.stopPropagation();zoom(+bn.dataset.z)});
  const P=new Map();let moved=0,start=null;
  const loc=e=>{const r=svg.getBoundingClientRect(),u=Math.max(vb[2]/r.width,vb[3]/r.height),ox=(r.width*u-vb[2])/2,oy=(r.height*u-vb[3])/2;return[vb[0]-ox+(e.clientX-r.left)*u,vb[1]-oy+(e.clientY-r.top)*u,u]};
  svg.addEventListener('pointerdown',e=>{P.set(e.pointerId,{x:e.clientX,y:e.clientY});if(P.size===1){moved=0;start={x:e.clientX,y:e.clientY,t:e.target}}try{svg.setPointerCapture(e.pointerId)}catch(_){}});
  svg.addEventListener('pointermove',e=>{const p=P.get(e.pointerId);if(!p)return;const dx=e.clientX-p.x,dy=e.clientY-p.y;
   if(P.size===1){moved+=Math.abs(dx)+Math.abs(dy);if(moved>8){const u=unit();setView([vb[0]-dx*u,vb[1]-dy*u,vb[2],vb[3]])}}
   else if(P.size===2){const o=[...P.entries()].find(x=>x[0]!==e.pointerId)[1],d0=Math.hypot(p.x-o.x,p.y-o.y),d1=Math.hypot(e.clientX-o.x,e.clientY-o.y);moved+=9;if(d0>0){const m=loc({clientX:(e.clientX+o.x)/2,clientY:(e.clientY+o.y)/2});zoom(d1/d0,m[0],m[1])}}
   p.x=e.clientX;p.y=e.clientY});
  const up=e=>{const was=P.size;P.delete(e.pointerId);if(was===1&&moved<=8&&start&&opt.onTap&&e.type==='pointerup'){const el=document.elementFromPoint(e.clientX,e.clientY),t=el&&el.closest&&el.closest('[data-id]');if(t)opt.onTap(t.dataset.id)}};
  svg.addEventListener('pointerup',up);svg.addEventListener('pointercancel',up);
  svg.addEventListener('wheel',e=>{e.preventDefault();const m=loc(e);zoom(e.deltaY<0?1.25:.8,m[0],m[1])},{passive:false});
 }
 return{setCls,clear(){for(const id in cls)setCls(id,'')},
  setMarks(ids){marks=ids.filter(id=>C[id].ll&&tiny(id));drawMarks()},
  setRing(id){ring=id&&tiny(id)?id:null;drawMarks()},reset(){setView(base.slice())},
  focus(id){const bb=G.bb[id];if(!bb)return;const w=(bb[2]-bb[0])*100*k,h=(bb[3]-bb[1])*100;if(w>base[2]*.9||h>base[3]*.9)return;}}}

/* ---------- глобус ---------- */
let RINGS=null;
function rings(){if(RINGS)return RINGS;const D=Math.PI/180;
 const parse=d=>d.split('M').slice(1).map(seg=>{const n=seg.match(/-?\d+/g).map(Number);let x=n[0],y=n[1];const pts=[[x/100,-y/100]];for(let i=2;i+1<n.length;i+=2){x+=n[i];y+=n[i+1];pts.push([x/100,-y/100])}
  const L=new Float32Array(pts.length),S=new Float32Array(pts.length),K=new Float32Array(pts.length);pts.forEach((q,i)=>{L[i]=q[0]*D;S[i]=Math.sin(q[1]*D);K[i]=Math.cos(q[1]*D)});return{pts,L,S,K}});
 const c={};for(const id in G.map){const r=parse(G.map[id]);let b=[999,999,-999,-999];r.forEach(g=>g.pts.forEach(q=>{b=[Math.min(b[0],q[0]),Math.min(b[1],q[1]),Math.max(b[2],q[0]),Math.max(b[3],q[1])]}));c[id]={r,b}}
 return RINGS={c,t:G.terr.map(x=>parse(x[1]))}}
function globe(id0){
 const D=Math.PI/180,R0=rings();let sel=C[id0]?id0:null;
 show(top('🌍 Глобус','back')+`<div id="gb" class="mapbox globe"><canvas></canvas><div class="zoom"><button data-z="1.5" aria-label="Приблизить">+</button><button data-z="0.667" aria-label="Отдалить">−</button></div></div><div id="fi" class="finfo">Крути глобус пальцем, приближай двумя. Нажми на страну.</div>`,'globe');
 const box=document.getElementById('gb'),cv=box.querySelector('canvas'),ctx=cv.getContext('2d'),fi=document.getElementById('fi');
 const col=v=>{const i=document.createElement('i');i.style.color=`var(${v})`;app.appendChild(i);const c=getComputedStyle(i).color;i.remove();return c};
 const K={sea:col('--sea'),land:col('--land'),hi:col('--hi'),line:col('--line'),ink:col('--ink'),bg:col('--bg')};
 let l0=20*D,p0=25*D,zm=1,W=0,H=0,R=0,raf=0,dead=false;
 const size=()=>{const r=box.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,2.5);W=r.width;H=r.height;cv.width=W*d;cv.height=H*d;ctx.setTransform(d,0,0,d,0,0);ask()};
 const ask=()=>{if(!raf&&!dead)raf=requestAnimationFrame(()=>{raf=0;draw()})};
 const proj=(lon,lat)=>{const dl=lon*D-l0,cp=Math.cos(lat*D),sp=Math.sin(lat*D),s0=Math.sin(p0),c0=Math.cos(p0),cd=Math.cos(dl);return[W/2+R*cp*Math.sin(dl),H/2-R*(c0*sp-s0*cp*cd),s0*sp+c0*cp*cd]};
 function trace(g,s0,c0){const n=g.L.length;let vis=false,st=true;
  for(let i=0;i<n;i++){const dl=g.L[i]-l0,cd=Math.cos(dl),z=s0*g.S[i]+c0*g.K[i]*cd;let x=g.K[i]*Math.sin(dl),y=c0*g.S[i]-s0*g.K[i]*cd;
   if(z<0){const m=Math.hypot(x,y)||1;x/=m;y/=m}else vis=true;
   if(st){ctx.moveTo(W/2+R*x,H/2-R*y);st=false}else ctx.lineTo(W/2+R*x,H/2-R*y)}
  ctx.closePath();return vis}
 function shape(r,fill,s0,c0){ctx.beginPath();let v=false;for(const g of r)if(trace(g,s0,c0))v=true;if(v){ctx.fillStyle=fill;ctx.fill('evenodd');ctx.stroke()}}
 function draw(){R=Math.min(W,H)/2*.94*zm;const s0=Math.sin(p0),c0=Math.cos(p0);ctx.clearRect(0,0,W,H);
  const gr=ctx.createRadialGradient(W/2-R*.3,H/2-R*.35,R*.1,W/2,H/2,R);gr.addColorStop(0,K.sea);gr.addColorStop(1,K.line);
  ctx.save();ctx.beginPath();ctx.arc(W/2,H/2,R,0,7);ctx.fillStyle=gr;ctx.fill();ctx.clip();
  ctx.lineWidth=.6;ctx.strokeStyle=K.sea;ctx.lineJoin='round';
  for(const r of R0.t)shape(r,K.line,s0,c0);
  for(const id in R0.c)if(id!==sel)shape(R0.c[id].r,K.land,s0,c0);
  if(sel&&R0.c[sel])shape(R0.c[sel].r,K.hi,s0,c0);
  ctx.restore();
  if(sel&&C[sel].ll){const q=proj(C[sel].ll[0],C[sel].ll[1]),b=R0.c[sel]&&R0.c[sel].b,sm=!b||Math.max(b[2]-b[0],b[3]-b[1])*D*R<22;
   if(q[2]>0&&sm){ctx.beginPath();ctx.arc(q[0],q[1],5,0,7);ctx.fillStyle=K.hi;ctx.fill();ctx.beginPath();ctx.arc(q[0],q[1],13,0,7);ctx.lineWidth=3;ctx.strokeStyle=K.hi;ctx.stroke()}}}
 const inRing=(pts,x,y)=>{let c=false;for(let i=0,j=pts.length-1;i<pts.length;j=i++){const a=pts[i],b=pts[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])c=!c}return c};
 function pick(px,py){const x=(px-W/2)/R,y=-(py-H/2)/R,q=x*x+y*y;if(q>1)return null;const z=Math.sqrt(1-q),s0=Math.sin(p0),c0=Math.cos(p0);
  const lat=Math.asin(z*s0+y*c0)/D;let lon=(l0+Math.atan2(x,z*c0-y*s0))/D;lon=((lon+540)%360)-180;
  let best=null,bd=18;for(const id of G.small){if(!C[id].ll)continue;const p=proj(C[id].ll[0],C[id].ll[1]);if(p[2]<=0)continue;const d=Math.hypot(p[0]-px,p[1]-py);if(d<bd){bd=d;best=id}}
  if(best)return best;
  for(const id in R0.c){const o=R0.c[id];for(const L of [lon,lon+360]){if(L<o.b[0]||L>o.b[2]||lat<o.b[1]||lat>o.b[3])continue;let c=false;for(const g of o.r)if(inRing(g.pts,L,lat))c=!c;if(c)return id}}
  return null}
 function info(){if(!sel)return;const e=C[sel];fi.innerHTML=`<a href="#card/${sel}"><span class="f">${flag(sel)}</span><span class="n"><b>${esc(e.n)}</b>столица — ${esc(e.c)}</span><span class="go">›</span></a>`}
 let anim=0;function fly(id,fast){const e=C[id];if(!e.ll)return;const b=R0.c[id]&&R0.c[id].b,span=b?Math.max((b[2]-b[0])*Math.cos(e.ll[1]*D),b[3]-b[1]):1;
  const cl=b&&span>25?(b[0]+b[2])/2:e.ll[0],cp=b&&span>25?(b[1]+b[3])/2:e.ll[1];
  const A=[l0,p0,zm],T=[cl*D,Math.max(-70,Math.min(70,cp))*D,fast?zm:Math.max(1,Math.min(1.12,38/Math.max(span,4)))];
  let dl=T[0]-A[0];dl=((dl+3*Math.PI)%(2*Math.PI))-Math.PI;const t0=performance.now(),dur=fast?450:1100,me=++anim;
  const step=t=>{if(dead||me!==anim)return;const k=Math.min(1,(t-t0)/dur),e2=1-Math.pow(1-k,3);l0=A[0]+dl*e2;p0=A[1]+(T[1]-A[1])*e2;zm=A[2]+(T[2]-A[2])*e2;draw();if(k<1)requestAnimationFrame(step)};requestAnimationFrame(step)}
 const P=new Map();let moved=0;
 cv.addEventListener('pointerdown',e=>{anim++;P.set(e.pointerId,{x:e.clientX,y:e.clientY});if(P.size===1)moved=0;try{cv.setPointerCapture(e.pointerId)}catch(_){}});
 cv.addEventListener('pointermove',e=>{const p=P.get(e.pointerId);if(!p)return;const dx=e.clientX-p.x,dy=e.clientY-p.y;
  if(P.size===1){moved+=Math.abs(dx)+Math.abs(dy);if(moved>8){l0-=dx/R;p0=Math.max(-85*D,Math.min(85*D,p0+dy/R));ask()}}
  else if(P.size===2){const o=[...P.entries()].find(x=>x[0]!==e.pointerId)[1],d0=Math.hypot(p.x-o.x,p.y-o.y),d1=Math.hypot(e.clientX-o.x,e.clientY-o.y);moved+=9;if(d0>0){zm=Math.max(1,Math.min(8,zm*d1/d0));ask()}}
  p.x=e.clientX;p.y=e.clientY});
 const up=e=>{const was=P.size;P.delete(e.pointerId);if(was===1&&moved<=8&&e.type==='pointerup'){const r=cv.getBoundingClientRect(),id=pick(e.clientX-r.left,e.clientY-r.top);if(id&&C[id]){sel=id;info();fly(id,true)}}};
 cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
 cv.addEventListener('wheel',e=>{e.preventDefault();zm=Math.max(1,Math.min(8,zm*(e.deltaY<0?1.2:.83)));ask()},{passive:false});
 box.querySelectorAll('[data-z]').forEach(b=>b.onclick=()=>{anim++;zm=Math.max(1,Math.min(8,zm*+b.dataset.z));ask()});
 addEventListener('resize',size);cleanup=()=>{dead=true;removeEventListener('resize',size);cancelAnimationFrame(raf)};
 size();if(sel){l0=(C[sel].ll[0]-70)*D;p0=15*D;info();fly(sel)}}

/* ---------- фото ---------- */
function photo(id,cls){const im=G.img&&G.img[id],f=F(id);const fb=`<div class="ph-fb">${f.sym||flag(id)}</div>`;
 if(!im)return`<div class="ph ${cls||''}">${fb}</div>`;
 return`<div class="ph ${cls||''}">${fb}<img src="${esc(im[0])}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()"></div>`}
const credit=id=>{const im=G.img&&G.img[id];return im?`<a class="cr" href="${esc(im[3])}" target="_blank" rel="noopener noreferrer">Фото: ${esc(im[1]||'Викисклад')}${im[2]?' · '+esc(im[2]):''}</a>`:''};

/* ---------- экраны ---------- */
let cleanup=null;
function show(html,cls){if(cleanup){cleanup();cleanup=null}app.className=cls||'';app.innerHTML=html;scrollTo(0,0)}
const go=h=>{if(location.hash===h)route();else location.hash=h};
const bar=(n,m)=>`<div class="pbar"><i style="width:${m?Math.round(n/m*100):0}%"></i></div>`;
const stars=n=>'<span class="stars">'+[1,2,3].map(i=>`<b class="${i<=n?'on':''}">★</b>`).join('')+'</span>';
const top=(title,back)=>`<header class="top">${back==='back'?'<button class="back snd" data-act="hback" aria-label="Назад">‹</button>':`<a class="back" href="${back}" aria-label="Назад">‹</a>`}<h1>${title}</h1><button class="snd" data-act="snd" aria-label="Звук">${S.snd?'🔊':'🔇'}</button></header>`;

function home(){
 const kn=ALL.filter(known).length,d=due().length,st=Object.values(S.lv).reduce((a,l)=>a+(l.s||0),0),nl=Object.keys(LV).length;
 show(`<header class="hero"><a class="lx" href="../../">LX</a><button class="snd" data-act="snd" aria-label="Звук">${S.snd?'🔊':'🔇'}</button>
  <div class="globe">🌍</div><h1>Страны и столицы</h1><p>195 стран, шесть частей света. Учи карточки, играй, находи страны на карте.</p></header>
 <section class="stats"><div><b>${kn}</b><span>${plural(kn,'страна','страны','стран')} из 195 в памяти</span></div><div><b>${st}</b><span>звёзд из ${nl*3}</span></div><div><b>${S.streak||0}</b><span>${plural(S.streak||0,'день','дня','дней')} подряд</span></div></section>
 ${d?`<a class="cta" href="#review"><b>Повторение</b><span>${d} ${plural(d,'страна ждёт','страны ждут','стран ждут')} повторения сегодня</span></a>`:''}
 <h2>Части света</h2>
 <div class="conts">${G.conts.map(c=>{const k=c.ids.filter(known).length;return`<a class="cont" href="#c/${c.id}"><span class="em">${c.e}</span><b>${c.n}</b><span class="sub">${k} из ${c.ids.length}</span>${bar(k,c.ids.length)}</a>`}).join('')}</div>
 <h2>Ещё</h2>
 <div class="more"><a href="#atlas"><span class="em">📖</span><b>Атлас</b><span>Все страны по алфавиту, поиск</span></a>
 <a href="#exam/world"><span class="em">🏆</span><b>Экзамен: весь мир</b><span>${S.ex.world?`лучший результат ${S.ex.world}%`:'40 вопросов без подсказок'}</span></a>
 <a href="#mapfree"><span class="em">🗺️</span><b>Карта мира</b><span>Нажми на страну — откроется карточка</span></a>
 <a href="#globe"><span class="em">🌍</span><b>Глобус</b><span>Крути и находи страны на шаре</span></a></div>
 <details class="about"><summary>О материале</summary>
 <p>В списке 193 государства — члена ООН, а также Ватикан и Палестина. Названия даны как в российских школьных атласах (Белоруссия, Молдавия, Киргизия, Туркмения). У стран, где со столицей не всё однозначно, в карточке есть пояснение.</p>
 <p>Границы на карте — по открытому набору Natural Earth; спорные территории показаны серым и в игре не участвуют. Список стран, столицы и координаты сверены с Викиданными. Фото столиц загружаются с Викисклада; <a href="#credits">авторы и лицензии фото</a> собраны в одном списке.</p>
 <p>Прогресс хранится только в этом браузере. <button class="lnk" data-act="wipe">Сбросить прогресс игры</button></p></details>`,'home')}

function contScreen(cid){const c=CONT[cid];if(!c)return go('#');
 show(top(`${c.e} ${c.n}`,'#')+`<div id="cmap" class="mapbox small"></div>
 <div class="lvls">${c.lv.map((l,i)=>{const r=S.lv[l.id]||{},k=l.ids.filter(known).length;
  return`<div class="lvl"><div class="lh"><span class="num">${i+1}</span><div><b>${l.n}</b><span class="sub">${l.ids.length} ${plural(l.ids.length,'страна','страны','стран')} · в памяти ${k}</span></div>${stars(r.s||0)}</div>
  <div class="fl">${l.ids.map(id=>`<span class="${known(id)?'k':''}">${flag(id)}</span>`).join('')}</div>
  <div class="acts"><a class="btn" href="#cards/${l.id}">Карточки</a><a class="btn pri" href="#play/${l.id}">Играть</a><a class="btn" href="#map/${l.id}">Карта</a></div></div>`}).join('')}
 <a class="cta gold" href="#exam/${cid}"><b>Экзамен: ${c.n}</b><span>${S.ex[cid]?`лучший результат ${S.ex[cid]}%`:'все страны части света вперемешку, без подсказок'}</span></a></div>`,'cont');
 const m=GeoMap(document.getElementById('cmap'),VIEW[cid]);c.ids.forEach(id=>m.setCls(id,known(id)?'ok':'in'))}

/* ----- карточка страны ----- */
function cardHtml(id){const e=C[id],f=F(id);
 return`<article class="card">${photo(id)}<div class="cflag">${flag(id)}</div>
 <div class="cbody"><div class="ccont">${CONT[LV[e.lv].cont].n} · ${LV[e.lv].n}</div><h2>${esc(e.n)}</h2>
 <div class="ccap"><span>столица</span><b>${esc(e.c)}</b></div>
 ${e.note?`<div class="note">${esc(e.note)}</div>`:''}
 <a class="mapbox mini" data-mini="${id}" href="#globe/${id}" aria-label="Показать на глобусе"></a>
 ${f.sym?`<div class="sym">${f.sym}</div>`:''}
 ${f.mn?`<div class="mn"><b>Как запомнить</b>${esc(f.mn)}</div>`:''}
 ${f.cap&&f.cap.length?`<h3>О столице</h3><ul>${f.cap.map(t=>`<li>${esc(t)}</li>`).join('')}</ul>`:''}
 ${f.land?`<h3>О стране</h3><p>${esc(f.land)}</p>`:''}
 ${f.brands&&f.brands.length?`<h3>Бренды отсюда</h3><div class="brands">${f.brands.map(b=>`<span><b>${esc(b[0])}</b>${esc(b[1])}</span>`).join('')}</div>`:''}
 </div></article>`}
function mini(root){root.querySelectorAll('[data-mini]').forEach(h=>{const id=h.dataset.mini,m=GeoMap(h,VIEW[C[id].lv]);m.setCls(id,'hl');m.setRing(id);h.insertAdjacentHTML('beforeend','<span class="gbadge">🌍 На глобусе</span>')})}
function cardsScreen(ids,i,back,title,hashBase){
 i=Math.max(0,Math.min(ids.length-1,i||0));const id=ids[i];S.seen[id]=1;save();
 show(top(title,back)+`<div class="deck">${cardHtml(id)}</div>
 <nav class="cnav"><button data-act="prev" ${i?'':'disabled'} aria-label="Предыдущая">‹</button><span>${i+1} / ${ids.length}</span>${i<ids.length-1?'<button data-act="next" class="pri" aria-label="Следующая">›</button>':hashBase.startsWith('#cards/')?`<a class="btn pri" href="#play/${hashBase.slice(7)}">Играть</a>`:'<button disabled>›</button>'}</nav>`,'cards');
 mini(app);
 const mv=k=>{const n=i+k;if(n>=0&&n<ids.length)history.replaceState(null,'',hashBase+'/'+n),cardsScreen(ids,n,back,title,hashBase)};
 app.querySelector('[data-act=prev]').onclick=()=>mv(-1);const nx=app.querySelector('[data-act=next]');if(nx)nx.onclick=()=>mv(1);
 let x0=null,y0=0;const deck=app.querySelector('.deck');
 deck.addEventListener('touchstart',e=>{if(e.target.closest('.mapbox'))return;x0=e.touches[0].clientX;y0=e.touches[0].clientY},{passive:true});
 deck.addEventListener('touchend',e=>{if(x0===null)return;const dx=e.changedTouches[0].clientX-x0,dy=e.changedTouches[0].clientY-y0;x0=null;if(Math.abs(dx)>60&&Math.abs(dx)>Math.abs(dy)*1.5)mv(dx<0?1:-1)},{passive:true});
 const key=e=>{if(e.key==='ArrowRight')mv(1);else if(e.key==='ArrowLeft')mv(-1)};document.addEventListener('keydown',key);cleanup=()=>document.removeEventListener('keydown',key)}

/* ----- атлас ----- */
function atlas(){
 show(top('📖 Атлас','#')+`<div class="search"><input id="q" type="search" placeholder="Страна или столица" autocomplete="off"></div><div id="al"></div>`,'atlas');
 const norm=s=>s.toLowerCase().replace(/ё/g,'е');
 const draw=()=>{const q=norm(document.getElementById('q').value.trim());
  document.getElementById('al').innerHTML=G.conts.map(c=>{const rows=c.ids.map(id=>C[id]).filter(e=>!q||norm(e.n).includes(q)||norm(e.c).includes(q)||(e.alt||[]).some(a=>norm(a).includes(q))).sort((x,y)=>x.n.localeCompare(y.n,'ru'));
   return rows.length?`<h2>${c.e} ${c.n}</h2><div class="rows">${rows.map(e=>`<a href="#card/${e.id}"><span class="f">${flag(e.id)}</span><span class="n"><b>${esc(e.n)}</b>${esc(e.c)}</span><span class="bx b${box(e.id)}"></span></a>`).join('')}</div>`:''}).join('')||'<p class="empty">Ничего не нашлось.</p>'};
 document.getElementById('q').oninput=draw;draw()}

/* ----- свободная карта ----- */
function mapFree(){
 show(top('🗺️ Карта мира','#')+`<div id="fm" class="mapbox full"></div><div id="fi" class="finfo">Двигай и приближай карту двумя пальцами. Нажми на страну.</div>`,'mapfree');
 let last=null;const m=GeoMap(document.getElementById('fm'),VIEW.world,{zoom:1,onTap(id){if(!C[id])return;if(last)m.setCls(last,'');last=id;m.setCls(id,'hl');
  document.getElementById('fi').innerHTML=`<a href="#card/${id}"><span class="f">${flag(id)}</span><span class="n"><b>${esc(C[id].n)}</b>столица — ${esc(C[id].c)}</span><span class="go">›</span></a>`}});
 m.setMarks(G.small)}

/* ---------- игра ---------- */
const norm=s=>s.toLowerCase().replace(/ё/g,'е').replace(/[^a-zа-я0-9]/g,'');
function lev(a,b){const m=a.length,n=b.length;if(Math.abs(m-n)>2)return 9;let p=Array.from({length:n+1},(_,i)=>i);for(let i=1;i<=m;i++){const c=[i];for(let j=1;j<=n;j++)c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));p=c}return p[n]}
const typedOk=(v,e)=>{v=norm(v);if(!v)return false;return[e.c,...(e.alt||[])].some(c=>{c=norm(c);return v===c||lev(v,c)<=(c.length>9?2:c.length>5?1:0)})};
const capSet=e=>[e.c,...(e.alt||[])];
/* отвлекающие варианты: сначала из того же уровня, потом из части света */
function others(id,n,ok){const e=C[id],lv=LV[e.lv];const pool=[...shuffle(lv.ids),...shuffle(CONT[lv.cont].ids),...shuffle(ALL)];const out=[];for(const x of pool){if(x===id||out.includes(x)||(ok&&!ok(x)))continue;out.push(x);if(out.length===n)break}return out}
function makeQ(id,mode){const e=C[id],f=F(id),T=[];
 const add=(t,w)=>{for(let i=0;i<w*2;i++)T.push(t)};
 if(norm(e.c)!==norm(e.n)){add('cap',3);add('cty',3)}add('flag',1.5);
 if(G.map[id]||e.ll){add('map',2);add('tap',2)}
 if(f.q)add('q',1.5);
 if(mode!=='exam'){if(f.brands&&f.brands.length)add('brand',1);if(G.img&&G.img[id])add('photo',.5)}
 if((box(id)>=2||mode==='exam')&&norm(e.c)!==norm(e.n))add('type',mode==='exam'?1.5:2.5);
 if(mode==='map'){T.length=0;add('tap',2);add('map',1)}
 const t=pick(T),q={id,t};
 if(t==='cap'||t==='photo'){const caps=capSet(e).map(norm);q.opts=shuffle([id,...others(id,3,x=>!caps.includes(norm(C[x].c))&&!(C[x].alt||[]).some(a=>caps.includes(norm(a))))])}
 else if(t!=='tap'&&t!=='type')q.opts=shuffle([id,...others(id,3)]);
 if(t==='brand')q.brand=pick(f.brands);
 return q}
function session(ids,mode,n){const pool=shuffle(ids);let list=pool.slice(0,n);while(list.length<n)list=list.concat(shuffle(ids).slice(0,n-list.length));return list.map(id=>makeQ(id,mode))}

function play(o){
 /* o: {ids, mode:'level'|'map'|'review'|'exam', n, title, back, lv, exKey} */
 touchStreak();save();
 const Q=session(o.ids,o.mode,o.n),res=[];let i=0,combo=0,best=0,gmap=null,requeued={};
 const lvIds=o.lv?LV[o.lv].ids:null,view=o.lv?VIEW[o.lv]:null;
 show(`<header class="top game"><a class="back" href="${o.back}" aria-label="Выйти">✕</a><div class="pbar"><i id="gp"></i></div><span id="combo"></span></header><div id="qa"></div>`,'play');
 const qa=document.getElementById('qa');
 function ask(){
  const q=Q[i],e=C[q.id],f=F(q.id);document.getElementById('gp').style.width=Math.round(i/Q.length*100)+'%';
  document.getElementById('combo').textContent=combo>=3?'🔥 '+combo:'';
  const cont=CONT[LV[e.lv].cont];let head='',vis='',body='';
  const optBtn=(x,label)=>`<button class="opt" data-o="${x}">${label}</button>`;
  if(q.t==='cap'){head='Какая столица у страны?';vis=`<div class="big"><span class="bf">${flag(q.id)}</span>${esc(e.n)}</div>`;body=q.opts.map(x=>optBtn(x,esc(C[x].c))).join('')}
  else if(q.t==='cty'){head='Столица какой страны?';vis=`<div class="big">${esc(e.c)}</div>`;body=q.opts.map(x=>optBtn(x,`<span class="of">${flag(x)}</span>${esc(C[x].n)}`)).join('')}
  else if(q.t==='flag'){head='Чей это флаг?';vis=`<div class="bigflag">${flag(q.id)}</div>`;body=q.opts.map(x=>optBtn(x,esc(C[x].n))).join('')}
  else if(q.t==='q'){head='Угадай страну по подсказке';vis=`<div class="riddle">${esc(f.q)}</div>`;body=q.opts.map(x=>optBtn(x,`<span class="of">${flag(x)}</span>${esc(C[x].n)}`)).join('')}
  else if(q.t==='brand'){head='Из какой страны этот бренд?';vis=`<div class="big">${esc(q.brand[0])}<small>${esc(q.brand[1])}</small></div>`;body=q.opts.map(x=>optBtn(x,`<span class="of">${flag(x)}</span>${esc(C[x].n)}`)).join('')}
  else if(q.t==='photo'){head='Какая это столица?';vis=photo(q.id,'qph');body=q.opts.map(x=>optBtn(x,esc(C[x].c))).join('')}
  else if(q.t==='map'){head='Какая страна выделена на карте?';vis='<div id="gm" class="mapbox q"></div>';body=q.opts.map(x=>optBtn(x,esc(C[x].n))).join('')}
  else if(q.t==='tap'){head='Покажи на карте';vis=`<div class="big sm"><span class="bf">${flag(q.id)}</span>${esc(e.n)}</div><div id="gm" class="mapbox q tap"></div>`;body='<p class="hintline">Нажми на страну. Карту можно двигать и приближать.</p>'}
  else if(q.t==='type'){head='Напиши столицу';vis=`<div class="big"><span class="bf">${flag(q.id)}</span>${esc(e.n)}</div>`;body=`<form id="tf" class="type"><input id="ti" autocomplete="off" autocapitalize="words" autocorrect="off" spellcheck="false" placeholder="Столица" enterkeyhint="done"><button class="btn pri">Ответить</button></form><button class="lnk" data-o="">Не помню</button>`}
  qa.innerHTML=`<div class="qhead"><span>${cont.e} ${i+1} из ${Q.length}</span><h2>${head}</h2></div><div class="qvis">${vis}</div><div class="opts ${q.t==='tap'||q.t==='type'?'free':''}">${body}</div><div id="fb"></div>`;
  gmap=null;const gm=document.getElementById('gm');
  if(gm){const v=view||VIEW[LV[e.lv].id],tap=q.t==='tap';
   gmap=GeoMap(gm,v,{zoom:1,onTap:tap?id=>{if(res[i]===undefined&&C[id])answer(id)}:null});
   const reg=lvIds||LV[e.lv].ids;if(tap){reg.forEach(x=>gmap.setCls(x,'in'));gmap.setMarks(o.mode==='exam'||o.mode==='review'?CONT[LV[e.lv].cont].ids:reg)}else{gmap.setCls(q.id,'hl');gmap.setRing(q.id)}}
  qa.querySelectorAll('[data-o]').forEach(b=>b.onclick=()=>answer(b.dataset.o));
  const tf=document.getElementById('tf');if(tf){tf.onsubmit=ev=>{ev.preventDefault();const v=document.getElementById('ti').value;if(v.trim())answer(typedOk(v,e)?q.id:'',v)};setTimeout(()=>{const t=document.getElementById('ti');if(t)t.focus()},50)}
  scrollTo(0,0)}
 function answer(x,typed){
  if(res[i]!==undefined)return;const q=Q[i],e=C[q.id],f=F(q.id),ok=x===q.id;res[i]=ok;
  combo=ok?combo+1:0;best=Math.max(best,combo);beep(ok);
  if(o.mode!=='exam'||true)mark(q.id,ok);if(ok)S.xp+=10+(combo>=3?5:0);save();
  qa.querySelectorAll('[data-o]').forEach(b=>{b.disabled=true;if(b.dataset.o===q.id)b.classList.add('ok');else if(b.dataset.o===x&&!ok)b.classList.add('bad')});
  const ti=document.getElementById('ti');if(ti)ti.disabled=true;
  if(gmap){if(q.t==='tap'&&!ok&&C[x])gmap.setCls(x,'bad');gmap.setCls(q.id,'ok');gmap.setRing(q.id)}
  if(!ok&&!requeued[q.id]&&o.mode!=='exam'&&Q.length<o.n+5){requeued[q.id]=1;Q.push(makeQ(q.id,o.mode))}
  const facts=[...(f.cap||[]),f.land].filter(Boolean),wrongName=!ok&&q.t==='tap'&&C[x]?`Это ${esc(C[x].n)}. `:!ok&&typed?`Ты написала «${esc(typed)}». `:'';
  const extra=e.note?`<p class="note">${esc(e.note)}</p>`:!ok&&f.mn?`<p class="mn"><b>Как запомнить</b>${esc(f.mn)}</p>`:facts.length&&o.mode!=='exam'?`<p class="fact">${esc(pick(facts))}</p>`:'';
  document.getElementById('fb').innerHTML=`<div class="fb ${ok?'good':'bad'}"><div class="fbh">${ok?pick(['Верно!','Точно!','Да!','Отлично!']):'Не совсем'}</div>
   <div class="fba">${wrongName}<span class="f">${flag(q.id)}</span><b>${esc(e.n)}</b> — ${esc(e.c)}</div>${extra}
   <button class="btn pri wide" id="nx">${i<Q.length-1?'Дальше':'Результат'}</button></div>`;
  document.getElementById('gp').style.width=Math.round((i+1)/Q.length*100)+'%';
  document.getElementById('combo').textContent=combo>=3?'🔥 '+combo:'';
  const nx=document.getElementById('nx');nx.onclick=()=>{i++;i<Q.length?ask():finish()};nx.scrollIntoView({block:'nearest',behavior:'smooth'})}
 function finish(){
  const first={};Q.forEach((q,k)=>{if(first[q.id]===undefined)first[q.id]=res[k];else if(!res[k])first[q.id]=false});
  const okN=res.filter(Boolean).length,pct=Math.round(okN/Q.length*100),st=pct>=90?3:pct>=75?2:pct>=50?1:0,miss=Object.keys(first).filter(id=>!first[id]);
  if(o.lv&&o.mode==='level'){const r=S.lv[o.lv]||(S.lv[o.lv]={});r.s=Math.max(r.s||0,st);r.best=Math.max(r.best||0,pct)}
  if(o.lv&&o.mode==='map'){const r=S.lv[o.lv]||(S.lv[o.lv]={});r.m=Math.max(r.m||0,pct)}
  if(o.exKey)S.ex[o.exKey]=Math.max(S.ex[o.exKey]||0,pct);save();
  show(`<div class="result"><div class="rtitle">${o.title}</div>${(o.mode==='level'||o.mode==='exam')&&st?`<div class="rstars">${stars(st)}</div>`:''}
  <div class="rpct">${pct}%</div><p>${okN} из ${Q.length} верно${best>=3?` · серия 🔥 ${best}`:''}</p>
  <p class="rmsg">${pct===100?'Без единой ошибки. Блестяще!':pct>=90?'Отличный результат!':pct>=75?'Хорошо! Ещё чуть-чуть до трёх звёзд.':pct>=50?'Неплохо. Посмотри карточки ошибок и сыграй ещё раз.':'Начни с карточек — потом будет легче.'}</p>
  ${miss.length?`<h3>Стоит повторить</h3><div class="rows">${miss.map(id=>`<a href="#card/${id}"><span class="f">${flag(id)}</span><span class="n"><b>${esc(C[id].n)}</b>${esc(C[id].c)}</span><span class="go">›</span></a>`).join('')}</div>`:''}
  <div class="acts col"><button class="btn pri wide" data-act="again">Сыграть ещё раз</button><a class="btn wide" href="${o.back}">Готово</a></div></div>${pct>=90?'<div class="confetti">'+Array.from({length:24},(_,k)=>`<i style="left:${Math.random()*100}%;animation-delay:${Math.random()*.8}s">${pick(['🎉','⭐','🌍','✨','🎈'])}</i>`).join('')+'</div>':''}`,'res');
  app.querySelector('[data-act=again]').onclick=()=>play(o)}
 ask()}

/* ---------- маршруты ---------- */
function route(){
 load();const h=location.hash.replace(/^#\/?/,''),p=h.split('/');
 if(!h)return home();
 if(p[0]==='c')return contScreen(p[1]);
 if(p[0]==='cards'&&LV[p[1]])return cardsScreen(LV[p[1]].ids,+p[2]||0,'#c/'+LV[p[1]].cont,LV[p[1]].n,'#cards/'+p[1]);
 if(p[0]==='card'&&C[p[1]]){return cardsScreen([p[1]],0,'back',C[p[1]].n,'#card/'+p[1])}
 if(p[0]==='play'&&LV[p[1]]){const l=LV[p[1]];return play({ids:l.ids,mode:'level',n:Math.max(10,Math.min(14,l.ids.length+2)),title:l.n,back:'#c/'+l.cont,lv:l.id})}
 if(p[0]==='map'&&LV[p[1]]){const l=LV[p[1]];return play({ids:l.ids,mode:'map',n:Math.max(8,Math.min(14,l.ids.length)),title:l.n+' · карта',back:'#c/'+l.cont,lv:l.id})}
 if(p[0]==='review'){const d=shuffle(due()).slice(0,15);if(!d.length)return go('#');return play({ids:d,mode:'review',n:d.length,title:'Повторение',back:'#'})}
 if(p[0]==='exam'){const ids=p[1]==='world'?ALL:CONT[p[1]]?CONT[p[1]].ids:null;if(!ids)return go('#');return play({ids,mode:'exam',n:p[1]==='world'?40:Math.min(20,ids.length),title:'Экзамен: '+(p[1]==='world'?'весь мир':CONT[p[1]].n),back:p[1]==='world'?'#':'#c/'+p[1],exKey:p[1]})}
 if(p[0]==='atlas')return atlas();
 if(p[0]==='mapfree')return mapFree();
 if(p[0]==='globe')return globe(p[1]);
 if(p[0]==='credits')return show(top('Авторы фото','back')+`<p class="empty">Фото столиц — с Викисклада.</p><div class="crl">${G.list.map(e=>`<div><b>${esc(e.c)}</b> ${credit(e.id)}</div>`).join('')}</div>`,'credits');
 home()}
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(!b)return;const a=b.dataset.act;
 if(a==='snd'){S.snd=S.snd?0:1;save();document.querySelectorAll('.snd').forEach(x=>x.textContent=S.snd?'🔊':'🔇');if(S.snd)beep(true)}
 if(a==='hback'){if(history.length>1)history.back();else go('#atlas')}
 if(a==='wipe'&&confirm('Удалить весь прогресс игры «Страны и столицы» в этом браузере?')){try{localStorage.removeItem(KEY)}catch(_){}route()}});
addEventListener('hashchange',route);route();
})();
