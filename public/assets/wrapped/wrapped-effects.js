import * as ART from './wrapped-art.js';
import {randomUnit} from './wrapped-dom.js';

export function makeEffects({$,calm,pic,later,sfx,rp}){
// particles use the game's own textures: crit, spark, flame, and chips cut from block textures
const TC=['#ffdb2e','#ff7a1a','#fff1cf','#ff5a45'],tint=I=>TC.map(c=>{const k=document.createElement('canvas');k.width=I.width;k.height=I.height;const g=k.getContext('2d');g.drawImage(I,0,0);g.globalCompositeOperation='source-in';g.fillStyle=c;g.fillRect(0,0,k.width,k.height);return k});let TS=null;pic.spark.decode().then(()=>TS=tint(pic.spark)).catch(()=>{});
const cv=$('#fx'),cx=cv.getContext('2d');let P=[],amb=null;const fit=()=>{cv.width=cv.clientWidth;cv.height=cv.clientHeight};const ro=new ResizeObserver(fit);ro.observe(cv);
const mid=el=>{const a=el.getBoundingClientRect(),b=cv.getBoundingClientRect();return[a.x+a.width/2-b.x,a.y+a.height/2-b.y]};
const particleSize=(k,chip)=>chip?16:k==='crit'||k==='spark'?24:36;
const chipOffset=(chip,length)=>chip?randomUnit()*Math.max(0,length-4)|0:0;
const newParticle=(x,y,k,pow)=>{
  const t=randomUnit()*6.28,v=pow*(0.3+randomUnit()),chip=k.startsWith('t_'),I=pic[k],l=45+randomUnit()*30;
  return {x,y,q:randomUnit()*4|0,vx:Math.cos(t)*v,vy:Math.sin(t)*v-(k==='spark'?0:3),g:k==='spark'?0.06:0.32,l,L:l,k,s:particleSize(k,chip),u:chipOffset(chip,I.width),w:chipOffset(chip,I.height)};
};
const put=(x,y,n,k,pow)=>{for(let i=0;i<n&&P.length<420;i++)P.push(newParticle(x,y,k,pow))};
const burst=(el,k,n=26,pow=7)=>{if(!calm){const[x,y]=mid(el);[].concat(k).forEach((q,_,a)=>put(x,y,Math.ceil(n/a.length),q,pow))}};
const portal=(el,n=34)=>{if(calm)return;const[x,y]=mid(el);for(let i=0;i<n;i++){const t=randomUnit()*6.28,v=1+randomUnit()*4;P.push({x:x+Math.cos(t)*24,y:y+Math.sin(t)*24,vx:Math.cos(t)*v,vy:Math.sin(t)*v,g:0,l:30+randomUnit()*25,L:50,k:'snow',c:['#c24cff','#7a1fd1','#e79bff'][i%3],s:8})}};
const works=(q=1)=>{if(!calm)for(let i=0;i<6;i++)later(()=>{sfx(i%3?'blast':'large',0.3*q,rp());if(i%2)sfx('twinkle',0.25*q,rp(),0.3);put(cv.width*(i%2?0.06+randomUnit()*0.16:0.78+randomUnit()*0.16),cv.height*(0.12+randomUnit()*0.4),26,'spark',9)},i*300)};
// one kind of ambient particle per scene, drawn from the game's particle textures
// t strip, n how many, z size per texel, v rise or fall and w wind in px a second, sw how far it wanders, a play frames over its life, c tints, l seconds alive, o strongest opacity, wrap = keeps falling
const AM=ART.AM,AI={};for(const k in AM){AI[k]=new Image();AI[k].src=AM[k]}
const FLK=[[20,[[1,1]]],[11,[[1,0],[0,1],[2,1],[1,2]]],[7,[[1,0],[0,1],[1,1],[2,1],[1,2]]],[6,[[0,0],[2,0],[1,1],[0,2],[2,2]]]].flatMap(([n,f])=>Array(n).fill(f));
const MOOD=[{t:'glit',n:11,z:2,v:-5,sw:10,a:1,c:['#ffcf1f','#fff3a0','#ffb01f'],l:5,o:0.6},{t:'orb',n:9,z:1.6,v:-15,sw:16,sp:0.22,c:['#b6ff3a','#e8ff4a','#7dff5a'],l:9,o:0.6},{t:'leaf',n:13,z:3.4,v:21,w:-9,sw:26,o:0.7,wrap:1},{t:'gen',n:18,z:2,v:-8,sw:16,a:1,c:['#c24cff','#8a2be2','#e79bff'],l:6,o:0.6},{t:'gen',n:11,z:2.6,v:3,w:-46,sw:8,a:1,l:6,o:0.4},{t:'dust',n:13,z:1.5,v:17,sw:5,o:0.5,wrap:1},{t:'lava',n:9,z:1.8,v:-20,sw:14,l:7,o:0.6},{t:'glow',n:11,z:2.2,v:-3,sw:9,c:['#8dffcf','#9fd8ff','#ffffff'],l:7,o:0.5},{t:'pale',n:11,z:2.6,v:18,w:8,sw:24,o:0.55,wrap:1},{t:'flame',n:7,z:1.7,v:-16,sw:9,l:7,o:0.6},{t:'soul',n:8,z:2,v:-13,sw:14,a:1,l:8,o:0.5},{t:'flk',n:34,z:2.7,v:27,sw:13,o:0.65,wrap:1},{t:'flk',n:34,z:2.7,v:27,sw:13,o:0.65,wrap:1},{t:'heart',n:6,z:2.2,v:-13,sw:14,l:9,o:0.6},{t:'sga',n:12,z:2,v:-8,sw:12,c:['#e2c7ff','#ffffff','#b98cff'],l:8,o:0.5},{t:'spark',n:11,z:2.2,v:9,sw:8,a:1,c:['#ffcf1f','#ff5a45','#7fe0ff','#8dff7a','#ff9df0'],l:5,o:0.55},{t:'glit',n:12,z:2,v:9,sw:12,a:1,c:['#c9ff3a','#5be04a','#ffe84a'],l:6,o:0.55}];
let lite=0;const onLite=[];{let n=0,t0=0;const f=t=>{if(document.hidden||t-t0>4000){n=0;t0=t}else n++;if(t-t0>=1500){if(n/(t-t0)*1000<42&&lite<2){lite++;onLite.forEach(x=>x())}n=0;t0=t}if(lite<2)requestAnimationFrame(f)};if(!calm)setTimeout(()=>requestAnimationFrame(t=>{t0=t;f(t)}),1500)}
(()=>{const c=$('#amb'),g=c.getContext('2d'),R=(a,b)=>a+randomUnit()*(b-a),AT={};let W=0,H=0,D=2,Q=[],m0=null,T=0,in0=0,max=0;
const size=()=>{D=lite?1:Math.min(2,Math.max(1,devicePixelRatio||1));W=c.clientWidth;H=c.clientHeight;c.width=W*D;c.height=H*D};new ResizeObserver(size).observe(c);onLite.push(()=>{size();Q.length=Math.min(Q.length,max=Math.ceil(max*0.6))});
{const o=document.createElement('canvas');o.width=132;o.height=3;const x=o.getContext('2d');x.fillStyle='#fff';FLK.forEach((f,i)=>f.forEach(([a,b])=>x.fillRect(i*3+a,b,1,1)));AI.flk=o}
// sprites are enlarged with hard pixels once, then drawn at fractional positions so slow movement stays smooth
const spr=(t,col)=>{const k=t+(col||'');if(AT[k])return AT[k];const I=AI[t];if(!I.height||I.complete===false)return null;const z=I.height>8?4:8,o=document.createElement('canvas');o.width=I.width*z;o.height=I.height*z;const x=o.getContext('2d');x.imageSmoothingEnabled=false;x.drawImage(I,0,0,o.width,o.height);if(col){x.globalCompositeOperation='multiply';x.fillStyle=col;x.fillRect(0,0,o.width,o.height);x.globalCompositeOperation='destination-in';x.drawImage(I,0,0,o.width,o.height)}return AT[k]={o,h:I.height,z,n:I.width/I.height}};
const born=(m,first)=>{const k=R(0.55,1.35),L=m.wrap?(10 ** 9):m.l*R(0.6,1.7);return{x:R(-0.05,1.05)*W,y:first||!m.wrap?R(-0.05,1.05)*H:-40,k,vx:(m.w||0)*R(0.4,1.5)+R(-3,3),vy:m.v*k*R(0.6,1.4),t:first&&!m.wrap?R(0,L):0,L,a:[R(0.18,0.5),R(0.5,1.1),R(0.13,0.4)],p:[R(0,6.3),R(0,6.3),R(0,6.3)],q:m.sw*R(0.4,1.5),fr:randomUnit()*132|0,c:m.c&&m.c[randomUnit()*m.c.length|0],o:Math.min(0.85,m.o*R(0.7,1.35))}};
const fade=v=>v<=0?0:v>=1?1:v*v*(3-2*v);
const resetMood=m=>{
  m0=m;in0=0;Q=[];
  max=m?Math.ceil(m.n*1.6*Math.min(1.6,0.7+W/1900)):0;
  for(let i=0;i<max*0.8;i++)Q.push(born(m,1));
};
const aliveParticle=(p,m)=>m.wrap?p.y<=H+40:p.t<p.L;
const drawAmbient=(p,m,all)=>{
  const S=spr(m.t,p.c);if(!S)return true;
  const e=p.t,z=m.z*p.k,d=S.h*z,X=p.x+Math.sin(e*p.a[0]*2+p.p[0])*p.q+Math.sin(e*p.a[1]*2+p.p[1])*p.q*0.35,Y=p.y+Math.sin(e*p.a[2]*2+p.p[2])*p.q*0.4;
  if(!aliveParticle(p,m))return false;
  const u=e/p.L,al=all*p.o*(m.wrap?1:fade(u*3.2)*fade((1-u)*3.2)),px=S.h*S.z;
  const one=(f,w)=>{if(w>0.01){g.globalAlpha=al*w;g.drawImage(S.o,f*px,0,px,px,X-d/2,Y-d/2,d,d)}};
  if(m.a||m.sp){const v=m.a?u*(S.n-1):p.fr+e/m.sp,f=Math.floor(v),b=fade((v-f-0.5)*2);one(f%S.n,1-b);one((f+1)%S.n,b)}
  else one(p.fr%S.n,1);
  return true;
};
const paintMood=(m,dt)=>{
  if(Q.length<max&&randomUnit()<dt*2.6)Q.push(born(m));
  g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';const all=fade((in0-0.4)/1.3);
  Q=Q.filter(p=>{p.t+=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;return drawAmbient(p,m,all)});
  g.globalAlpha=1;
};
const run=now=>{
  const dt=Math.min(0.05,(now-T)/1000||0);T=now;const m=amb;
  if(m!==m0)resetMood(m);
  in0+=dt;g.setTransform(D,0,0,D,0,0);g.clearRect(0,0,W,H);
  if(m&&W)paintMood(m,dt);
  requestAnimationFrame(run);
};
if(!calm)requestAnimationFrame(run)})();

const drawParticle=p=>{
  const I=pic[p.k];
  if(!I.complete||!I.width)return;
  cx.globalAlpha=Math.min(1,p.l/20);
  if(p.k==='spark'){cx.drawImage(TS?TS[p.q||0]:I,Math.min(7,(1-p.l/p.L)*8|0)*8,0,8,8,p.x-12,p.y-12,24,24);return}
  if(p.k.startsWith('t_')){cx.drawImage(I,p.u,p.w,Math.min(4,I.width),Math.min(4,I.height),p.x-8,p.y-8,16,16);return}
  const w=I.width,h=I.height,q=p.s/Math.max(w,h);
  cx.imageSmoothingEnabled=w>16;cx.imageSmoothingQuality='high';cx.drawImage(I,p.x-w*q/2,p.y-h*q/2,w*q,h*q);cx.imageSmoothingEnabled=false;
};
const advanceParticle=p=>{
  p.x+=p.vx;p.y+=p.vy;p.vy+=p.g;
  if(p.k==='spark'){p.vx*=0.96;p.vy*=0.96}p.l--;
  if(p.k==='snow'){cx.globalAlpha=0.85;cx.fillStyle=p.c||'#fff';cx.fillRect(p.x|0,p.y|0,p.s,p.s);return p.l>0&&p.y<cv.height+10}
  drawParticle(p);
  return p.l>0&&p.y<cv.height+30&&p.y>-30;
};
const tick=()=>{cx.clearRect(0,0,cv.width,cv.height);cx.imageSmoothingEnabled=false;P=P.filter(advanceParticle);cx.globalAlpha=1;requestAnimationFrame(tick)};
if(!calm)tick();

return {cv,put,mid,burst,portal,works,onLite,get lite(){return lite},snow:p=>P.push(p),setScene:k=>{amb=MOOD[k];P=[]}};
}
