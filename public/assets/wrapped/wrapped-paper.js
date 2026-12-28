import {randomUnit} from "./wrapped-dom.js";

export function makeWrapping(ctx){
const {$, ME, box, calm, cv, effects, later, pic, sfx}=ctx;
const OWN=ME.pickedUp.length?ME.pickedUp.map(q=>q[0]):['filled_map','torch'],PP=[['#a81f18',1,OWN,'logo'],['#f0b31c',0,['clock1'],'clock1',1],['#f3dfae',0,['grass_block','i_iron_sword','i_spyglass','totem_of_undying'],'i_iron_sword',1],['#3d1838',1,['egg','ender_eye'],'egg'],['#d8501c',1,['elytra','firework_rocket'],'elytra'],['#6b120d',1,['netherite_pickaxe','raw_gold'],'netherite_pickaxe'],['#a81f18',1,['netherite_sword','skeleton_skull'],'netherite_sword'],['#f3dfae',0,['red_bed','rabbit_foot'],'red_bed',1],['#d8501c',1,['i_map','i_packed_ice','i_tnt','i_golden_helmet'],'i_map'],['#e0761a',0,['jack','pumpkin'],'jack',1],['#17101c',1,['ender_eye','torch3'],'torch3'],['#6b120d',1,['i_golden_helmet','i_wind_charge'],'i_golden_helmet'],['#1f4a2c',1,['mint','red_bundle'],'mint'],['#f3dfae',0,['letter','war','name_tag'],'letter',1],['#3d1838',1,['ender_eye','netherite_pickaxe','letter','netherite_sword'],'ender_eye'],['#2a0a10',1,['firework_rocket','gold'],'firework_rocket'],['#a81f18',1,OWN,'logo']];
const wrap=(()=>{const c=$('#pap'),g=c.getContext('2d'),M=$('main'),rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),mx=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t|0),R=n=>{const v=Math.sin(n*78.233)*43758.5453;return v-Math.floor(v)};let k=0,W=0,H=0,Z=4,D=null,O=null,prog=1,cutv=0,raf=0,nx=[],ny=[],cy=[];
const sheet=(k,W,H)=>{const o=document.createElement('canvas');o.width=W;o.height=H;const x=o.getContext('2d',{willReadFrequently:true}),b=rgb(PP[k][0]),dk=b[0]+b[1]+b[2]<160,sh=[mx(b,[0,0,0],dk?0.45:0.3),mx(b,[0,0,0],dk?0.2:0.13),mx(b,[255,236,200],dk?0.13:0.2)],st=v=>`rgb(${v})`;x.fillStyle=PP[k][0];x.fillRect(0,0,W,H);
const luminance=(p,i)=>p[i]*0.3+p[i+1]*0.59+p[i+2]*0.11;
const contrastRange=p=>{
  let lo=255,hi=0;
  for(let i=0;i<1024;i+=4)if(p[i+3]>90){const l=luminance(p,i);lo=Math.min(lo,l);hi=Math.max(hi,l)}
  return [lo,hi];
};
const recolor=p=>{
  const [lo,hi]=contrastRange(p);
  for(let i=0;i<1024;i+=4){const l=(luminance(p,i)-lo)/(hi-lo||1),s=sh[l<0.3?0:l<0.62?1:2];p[i]=s[0];p[i+1]=s[1];p[i+2]=s[2];p[i+3]=p[i+3]>90?255:0}
};
const motif=n=>{
  const I=pic[n],t=document.createElement('canvas');t.width=t.height=16;const q=t.getContext('2d',{willReadFrequently:true});
  if(!I.width)return t;
  const f=16/Math.max(I.width,I.height);q.imageSmoothingEnabled=I.width>16;q.imageSmoothingQuality='high';q.drawImage(I,(16-I.width*f)/2,(16-I.height*f)/2,I.width*f,I.height*f);
  const d=q.getImageData(0,0,16,16);recolor(d.data);q.putImageData(d,0,0);return t;
};
const T=PP[k][2].map(motif);

for(let j=0,y=-6;y<H;y+=21,j++)for(let i=0,X=j%2?-19:-4;X<W;X+=30,i++){x.drawImage(T[(i+j*2)%T.length],X,y);x.fillStyle=st(sh[2]);const a=X+22,e=y+7;x.fillRect(a,e-1,1,3);x.fillRect(a-1,e,3,1)}
for(const v of[0.31,0.72]){x.fillStyle='rgba(0,0,0,.13)';x.fillRect(W*v|0,0,1,H);x.fillStyle='rgba(255,240,210,.13)';x.fillRect((W*v|0)+1,0,1,H)}return o};
const size=()=>{const w=innerWidth,h=innerHeight;Z=w<=600?3:4;W=Math.ceil(w/Z);H=Math.ceil(h/Z);c.width=W;c.height=H;c.style.width=W*Z+'px';c.style.height=H*Z+'px';let a=0,b=0,e=0;for(let i=0;i<Math.max(W,H);i++){a=Math.max(0,Math.min(5,a+(R(i)-0.5)*4));b=Math.max(0,Math.min(5,b+(R(i+999)-0.5)*4));e=Math.max(-9,Math.min(9,e+(R(i+77)-0.5)*5));nx[i]=a|0;ny[i]=b|0;cy[i]=e|0}ink()};
const ink=()=>{const o=sheet(k,W,H);D=o.getContext('2d').getImageData(0,0,W,H);O=g.createImageData(W,H);draw()};
const ribbon=()=>{const q=$('.seal',box);if(!q)return;if(!cutv)q.style.translate='none';const b=q.getBoundingClientRect(),X=Math.round((b.x+b.width/2)/Z),Y=Math.round((b.y+b.height/2)/Z),C=['#8a4a00','#fff3a0','#ffcf1f','#ffcf1f','#ffcf1f','#ffcf1f','#f0b010','#f0b010','#e08f00','#e08f00','#ffcf1f','#8a4a00'],u=cutv*Math.max(W,H)|0;if(!cutv)q.style.translate=(X*Z-b.x-b.width/2)+'px '+(Y*Z-b.y-b.height/2)+'px';g.fillStyle='rgba(50,4,2,.35)';if(!u){g.fillRect(X-6,0,14,H);g.fillRect(0,Y-6,W,14)}
C.forEach((f,i)=>{g.fillStyle=f;g.fillRect(X-6+i,-u,1,Y);g.fillRect(X-6+i,Y+u,1,H)});C.forEach((f,i)=>{g.fillStyle=f;g.fillRect(-u,Y-6+i,X,1);g.fillRect(X+u,Y-6+i,W,1)})};
const cutBounds=(top,bot)=>{
  const mid=(top+bot)/2|0,T=new Int16Array(W),B=new Int16Array(W);
  for(let x=0;x<W;x++){let a=prog>=1?1:Math.max(0,Math.min(1,(prog*1.7-x/W)*1.9));a=a*a*(3-2*a);const c=mid+(1-a)*cy[x];T[x]=a?Math.round(c+(top+nx[x]-c)*a):9999;B[x]=a?Math.round(c+(bot-ny[x]-c)*a):-1}
  return [T,B];
};
const nearCut=(inn,x,y,h)=>inn(x,y+h)||inn(x,y-h)||inn(x+h,y)||inn(x-h,y);
const drawCut=(top,bot)=>{
  const sd=W>200?9:2,s=D.data,d=O.data,[T,B]=cutBounds(top,bot);
  const inn=(x,y)=>x>=0&&x<W&&y>=T[x]&&y<B[x]&&x>=sd+nx[y]-2&&x<W-sd-ny[y]+2;
  const edgeColor=(x,y,i)=>{const e=nearCut(inn,x,y,1);d[i]=255;d[i+1]=e?246:228;d[i+2]=e?224:184;d[i+3]=255};
  const pixel=(x,y,i)=>{
    if(inn(x,y)){const v=!inn(x-1,y-3)?1:0;d[i]=30;d[i+1]=4;d[i+2]=2;d[i+3]=v?105:0;return}
    const h=2+((x*7+y*3)%5===0);
    if(y>top-6&&y<bot+6&&nearCut(inn,x,y,h)){edgeColor(x,y,i);return}
    d[i]=s[i];d[i+1]=s[i+1];d[i+2]=s[i+2];d[i+3]=255;
  };
  for(let y=0,i=0;y<H;y++)for(let x=0;x<W;x++,i+=4)pixel(x,y,i);
};
const draw=()=>{
  if(!D)return;
  if(k===0){g.putImageData(D,0,0);ribbon();return}
  const m=M.getBoundingClientRect(),top=Math.round(m.y/Z)+1,bot=Math.round(m.bottom/Z)-1;
  drawCut(top,bot);
  g.putImageData(O,0,0);
};

const run=(ms,set)=>{cancelAnimationFrame(raf);const t0=performance.now();let l=0;const f=t=>{const p=Math.min(1,(t-t0)/ms);if(p===1||t-l>30){l=t;set(p);draw()}if(p<1)raf=requestAnimationFrame(f)};raf=requestAnimationFrame(f)};
const chips=()=>{if(calm)return;const q=[PP[k][0],'#fff1cf'];for(let i=0;i<34;i++)later(()=>effects.snow({x:cv.width*i/34,y:cv.height*(0.42+randomUnit()*0.16),vx:1-randomUnit()*2,vy:-2-randomUnit()*4,g:0.28,l:50,L:50,k:'snow',c:q[i%2],s:6+(i%3)*3}),i*11)};
new ResizeObserver(()=>size()).observe(M);box.addEventListener('scroll',()=>k===0&&draw());
Promise.all(Object.values(pic).map(i=>i.decode().catch(()=>{}))).then(size);
return{to(n){k=n;cutv=0;const p=PP[n],e=document.documentElement.style,q=p[4]?['#5c0d09','#c0261d','#d63a2e','#ff8a6e']:['#8a4a00','#f0b010','#ffcf1f','#fff3a0'];e.setProperty('--pb',p[0]);e.setProperty('--pi',p[1]?'#fff1cf':'#4a0b08');q.forEach((v,i)=>e.setProperty('--r'+i,v));document.body.classList.toggle('g0on',!n);cancelAnimationFrame(raf);prog=calm||!n?1:0;if(W)ink();if(n&&!calm){run(620,v=>prog=v);chips();sfx('page',0.6,0.75)}},cut(){if(!calm)run(420,v=>cutv=v*v)},own:()=>sheet(0,70,120).toDataURL()}})();
return {PP,wrap};
}
