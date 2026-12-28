import * as ART from "./wrapped-art.js";
import {randomUnit, replaceMarkup} from "./wrapped-dom.js";

export function makeAvatar(ctx){
const {H3, ME, SKIN, calm, effects, im, onLite, pic}=ctx;
const av=(()=>{const cvs=document.createElement('canvas');cvs.className='avc';cvs.setAttribute('aria-hidden','true');let alt=0,V=null,act='idle',t0=0,T=0,sw=9,jp=9,face=0,look=[0,0],held=null,want=null,ready=false,slot=null;const cur={},items={};
try{V=new window.skinview3d.SkinViewer({canvas:cvs,width:200,height:200,zoom:0.42,fov:35});V.controls.enabled=false;V.pixelRatio=Math.min(2,devicePixelRatio||1);onLite.push(()=>{V.pixelRatio=effects.lite>1?1:1.4})}catch{V=null}
const p=V&&V.playerObject;if(p)p.rotation.order='YXZ';
// Our own rig on the vanilla skeleton: a hip-anchored torso carries head and arms, every channel is a spring,
// and legs splay to absorb dips so feet stay planted. Joint positions are the game's own.
// torso tx ty tz | hips px py pz | head hx hy hz | arms ra* la* | legs rl* ll* | root y x ry bx bz | crouch cr | wings wx wz
const SP={h:[15,0.72],t:[11,0.68],p:[12,0.7],a:[10.5,0.5],l:[13,0.72],r:[12,0.8],w:[9,0.45],c:[24,0.85]},KIND=n=>/^h/.test(n)?'h':/^t/.test(n)?'t':/^p/.test(n)?'p':/^[rl]a/.test(n)?'a':/^[rl]l/.test(n)?'l':/^w/.test(n)?'w':n==='cr'?'c':'r';
const vel={},rnd=(a,b)=>a+randomUnit()*(b-a),life={gx:0,gy:0,gt:1.2,eye:0,side:1,st:3,blink:2,shut:0};
const glance=()=>{
  const back=randomUnit()<0.45;life.gx=back?0:rnd(-0.5,0.5);life.gy=back?0:rnd(-0.1,0.16);
  life.eye=life.gx>0.16?1:life.gx<-0.16?-1:0;life.gt=rnd(0.9,2.8);
};
const blink=dt=>{if((life.blink-=dt)<0){life.shut=0.13;life.blink=randomUnit()<0.2?0.28:rnd(1.6,4.6)}life.shut-=dt};
const lively=dt=>{
  if((life.gt-=dt)<0)glance();
  if((life.st-=dt)<0){life.side*=-1;life.st=rnd(3.2,5.5)}
  blink(dt);
};

const pose=(a,t)=>{const s=Math.sin,q=Math.cos,ab=Math.abs,br=s(T*1.9),it=want?-0.3:0,L=life,sd=L.side,b={tx:0.015+br*0.014,ty:sd*0.05,tz:-sd*0.045,px:sd*0.75,py:-0.12,pz:0,hx:L.gy-br*0.012,hy:L.gx,hz:sd*0.05-L.gx*0.08,rax:it+br*0.03-sd*0.05,raz:-0.09-br*0.018,lax:-br*0.03+sd*0.05,laz:0.09+br*0.018,rlx:sd>0?-0.1:0.04,rlz:-0.03,llx:sd>0?0.04:-0.1,llz:0.03,y:0,x:0,ry:0.38,bx:0,bz:0,cr:0,wx:0.262,wz:0.262+br*0.02};
const pulse=(u,c,w)=>Math.max(0,1-((u-c)/w)**2),air=(f,h)=>{const u=f%1,g=u<0.2?0:(u-0.2)/0.8,v=1-2*g;return u<0.2?{y:0,py:-1.7*s(u/0.2*Math.PI),tx:0.2,rax:0.35+it,lax:0.35,raz:-0.12,laz:0.12,hx:-0.12}:{y:4*h*g*(1-g),py:0.2,tx:-0.05+0.1*g,rax:it-0.55*v-0.15,lax:-0.55*v-0.15,raz:-0.2-0.18*g,laz:0.2+0.18*g,rlx:-0.32+0.2*g,llx:0.28-0.15*g,hx:-0.08+0.18*g}};
const A={idle:()=>({}),
scared:()=>{const j=s(t*36)*0.018,l=t%2.6<1.2;return{cr:0.28,tx:0.06+j,ty:l?-0.14:0.14,hy:l?-0.62:0.6,hx:-0.02+j,hz:l?-0.06:0.06,rax:-0.5+j,lax:-0.55-j,raz:-0.05,laz:0.05,py:-0.35,px:0,ry:0.22}},
greet:()=>{const u=t%4,d=pulse(u,0.55,0.16)+pulse(u,0.95,0.16);return{cr:Math.min(1,d*1.4),hz:u<1.9?0.2:b.hz,hy:u<2.2?0:b.hy,hx:u<2.2?-0.02:b.hx,tx:0.03,ry:0.25}},
torch:()=>({rax:-1.42+br*0.04,raz:-0.02,lax:-0.1,ry:1.3,tx:0.04,hx:0.02,hy:L.gx*0.6,px:0}),torchrun:()=>{const f=t*9,c=s(f);return{rlx:c*0.75,llx:-c*0.75,rax:-1.42+c*0.05,lax:c*0.6,raz:-0.05,laz:0.1,ty:c*0.08,tx:0.1,y:ab(q(f))*0.9,py:0,px:0,hx:0,hy:0,ry:1.3}},torchscared:()=>{const j=s(t*36)*0.018;return{cr:0.3,tx:0.02+j,ry:1.25,rax:-1.5+j,raz:-0.05,lax:-0.55-j,laz:0.05,hx:-0.04+j,hy:j,py:-0.35,px:0}},
clock:()=>{const u=t%3.4,peek=u>2.2&&u<3;return{rax:peek?-0.72:-1.0,raz:-0.06,ty:-0.13,tx:peek?0:0.09,tz:0.03,hx:peek?-0.04:0.42,hy:peek?0.1:-0.3,hz:peek?0.14:-0.05,rlx:-0.16-Math.max(0,s(t*9))*0.14,ry:0.45}},
run:()=>{const f=t*12.5,c=s(f);return{rlx:c*1.02,llx:-c*1.02,rax:-c*0.95-0.1,lax:c*0.95-0.1,raz:-0.13,laz:0.13,ty:c*0.17,tx:0.2,tz:q(f)*0.03,px:q(f)*0.25,y:ab(q(f))*1.5,py:0,hx:-0.12,hy:-c*0.05,hz:0,ry:0.95}},
amazed:()=>{const k=Math.exp(-t*1.1);return{tx:-0.2*k-0.02,pz:-0.6*k,hx:-0.3*k+0.02,hy:t<0.35?0:s(t*8.5)*0.42*Math.max(0.25,k),hz:s(t*4.2)*0.06,rax:0.3*k+it,lax:0.3*k,raz:-0.24*k-0.09,laz:0.24*k+0.09,rlx:-0.26*k,llx:0.2*k,ry:0.2}},
cheer:()=>{const n=Math.floor(t*1.45);return{...air(t*1.45,6),tz:n%2?0.07:-0.07,hz:n%2?-0.12:0.12,ty:n%2?0.12:-0.12,hy:0,ry:0.32}},
glide:()=>{const w=s(t*1.15);return{ry:1.15+w*0.1,bx:1.12+s(t*1.6)*0.08,bz:w*0.16,ty:w*0.1,tx:-0.08,hx:-0.72,hy:-w*0.3,hz:-w*0.12,rax:0.16+s(t*2.3)*0.05,lax:0.16+s(t*2.3+0.6)*0.05,raz:-0.2-w*0.07,laz:0.2-w*0.07,rlx:0.14+s(t*2.6)*0.13,llx:0.14+s(t*2.6+1.5)*0.13,rlz:-0.06,llz:0.06,y:s(t*1.6)*2,wx:0.35,wz:1.35+s(t*1.6-0.6)*0.13,px:0,py:0}},
boost:()=>{const k=Math.exp(-t*2.5),j=s(t*31)*0.012;return{ry:1.15,bx:1.44+j-0.3*k,bz:s(t*2.4)*0.07,hx:-0.8,hy:s(t*1.7)*0.1,rax:-0.3-0.45*k,lax:0.32,raz:-0.07,laz:0.11,rlx:0.06+s(t*13)*0.05,llx:0.06-s(t*13)*0.05,tx:-0.1,y:s(t*3)*0.8+1.5,x:1.5-3*k,wx:0.35,wz:0.98+s(t*15)*0.035,px:0,py:0}},
pick:()=>({ry:face,tx:0.09,ty:-0.1,rax:-0.52+br*0.04,lax:-0.12,rlx:0.17,llx:-0.19,py:-0.25,px:0,hx:-0.14,hy:L.gx*0.35,hz:0}),
fight:()=>{const f=t*6.2,c=s(f);return{ry:1.02,tx:0.13,ty:-0.17+c*0.03,tz:c*0.025,rax:-0.62+c*0.05,raz:-0.1,lax:-0.5-c*0.05,laz:0.15,rlx:0.3,llx:-0.32,px:c*0.45,py:-0.55-ab(q(f))*0.4,y:Math.max(0,s(f*2))*0.35,hx:-0.04,hy:-0.12,hz:c*0.03}},
win:()=>{const u=t%2.6,d=pulse(u,0.25,0.15)+pulse(u,0.6,0.15)+pulse(u,0.95,0.15),lk=u>1.25;return{cr:Math.min(1,d*1.4),ry:lk?0.6:0.95,hy:lk?-0.45:-0.1,hz:lk?0.17:0,hx:lk?0:0.2,rax:-0.42,ty:lk?0.1:0,px:lk?0.7:0}},
sleepy:()=>{const u=t%4.4,d=Math.min(1,u/3.2)**1.7,w=u>3.2&&u<4;return w?{hx:-0.14,hy:s(u*24)*0.17,tx:-0.07,rax:0.12,lax:0.12,raz:-0.16,laz:0.16,ry:0.4}:{hx:0.05+0.66*d,hy:0.1*d,hz:0.2*d+s(t*1.3)*0.04,tx:0.03+0.2*d,tz:s(t*0.95)*0.055,px:s(t*0.95)*0.6,rax:-0.02-0.2*d,lax:-0.02-0.2*d,ry:0.4}},
peek:()=>({cr:0.95,ry:1,ty:s(t*1.1)*0.13,hx:0.22+s(t*2.1)*0.08,hy:s(t*1.1)*0.36,hz:s(t*1.1+0.5)*0.2,rax:-0.72-Math.max(0,s(t*1.7))*0.32,lax:-0.12,px:s(t*1.1)*0.4}),
talk:()=>{const at=t%2.8<1.1;return{rax:(at?-1.0:-0.82)+s(t*5.2)*0.05,raz:-0.05,ty:at?-0.13:0.1,tz:s(t*2.6)*0.035,hx:at?0.3:-0.02+s(t*5.2)*0.05,hy:at?-0.3:0.12,hz:at?-0.06:0.16,lax:-0.18+s(t*2.6)*0.1,px:s(t*2.6)*0.55,py:-0.12-ab(s(t*5.2))*0.22}},
spin:()=>({ry:(cur.ry||0)+0.34,raz:-0.5,laz:0.5,rax:it,lax:0,rlz:-0.17,llz:0.17,rlx:0,llx:0,y:2+s(t*7),hz:0.1,hx:-0.12,tx:-0.05,px:0,ty:0}),
hover:()=>{const f=t*2.7,d=s(f);return{y:1.8+s(f-1.1)*1.9,tx:0.05-d*0.035,rax:-0.92+s(f-0.7)*0.05,raz:-0.05,ty:-0.08,lax:-0.1+s(f-1.4)*0.09,laz:0.26+s(f-0.8)*0.09,rlx:0.16+s(f-1.7)*0.13,llx:-0.07+s(f-2.3)*0.13,rlz:-0.05,llz:0.05,hx:0.16+s(t*0.9)*0.05,hy:s(t*0.8)*0.4,hz:s(t*0.8)*-0.09,ry:0.15+s(t*0.6)*0.08,wz:1.18+d*0.32,wx:0.4,px:0,py:0}},
card:()=>({hy:look[0]*0.75,hx:look[1]*0.5,hz:-look[0]*0.12,ty:look[0]*0.2,tx:0.02+look[1]*0.06,ry:0.25+look[0]*0.28})};return Object.assign(b,(A[act]||A.idle)())};
let vy=0,ly=0,lry=0,shutWas=null;
const eyeDirection=()=>{
  if(life.shut>0||(act==='sleepy'&&cur.hx>0.42))return 9;
  if(!/idle|greet|card|win|pick/.test(act))return 0;
  if(act==='card')return look[0]>0.25?1:look[0]<-0.25?-1:0;
  return life.eye;
};
const eyes=()=>{
  const e=eyeDirection();
  if(!ME.eyes||e===shutWas||!ready)return;
  shutWas=e;
  const k=V.skinCanvas.getContext('2d'),W='#bbbbbb',I='#751528',lid='#de9f78';
  const colors={9:[lid,lid,lid,lid],1:[W,I,W,I],'-1':[I,W,I,W],0:[W,I,I,W]};
  [9,10,13,14].forEach((x,i)=>{k.fillStyle=colors[e][i];k.fillRect(x,13,1,1)});
  p.skin.map.needsUpdate=true;
};
const addJump=g=>{
  if(jp>=0.62)return;
  const u=jp/0.62,s=Math.sin,P=Math.PI;
  if(u<0.18){const h=s(u/0.18*P/2);g.py-=1.7*h;g.tx+=0.16*h;g.rax+=0.35*h;g.lax+=0.35*h}
  else if(u<0.8){const h=(u-0.18)/0.62,v=1-2*h;g.y+=4*7*h*(1-h);g.rax-=0.5*v+0.1;g.lax-=0.5*v+0.1;g.raz-=0.2;g.laz+=0.2;g.rlx-=0.3;g.llx+=0.26;g.hx-=0.1*v}
  else{const h=s((u-0.8)/0.2*P);g.py-=1.5*h;g.tx+=0.14*h}
};
const swingStrength=hit=>hit<0.2?0:hit<0.45?(hit-0.2)/0.25:Math.max(0,1-(hit-0.45)/0.55);
const addSwing=g=>{
  const hit=sw<0.42?sw/0.42:-1;
  if(hit<0)return 1;
  const wind=hit<0.2?hit/0.2:Math.max(0,1-(hit-0.2)/0.18),str=swingStrength(hit),fl=alt?1:-0.35;
  g.rax+=-1.15*wind-0.75*str+(hit>0.4&&hit<0.7?0.3:0);g.ty+=(-0.26*wind+0.36*str)*fl;g.tx+=-0.09*wind+0.2*str;g.lax+=0.3*str;g.hx+=0.06*str;g.py-=0.45*str;
  if(act==='fight')g.x+=3*str;
  return 2.3;
};
const spring=(c,g,n,h,fast)=>{
  const S=SP[KIND(c)],vertical=c==='y'||c==='py',swift=c==='rax'||c==='ty'||c==='tx';
  const air=vertical?1.9:1,w=S[0]*air*(swift?fast:1),z=vertical?0.95:S[1];
  for(let i=0;i<n;i++){vel[c]+=(w*w*(g[c]-cur[c])-2*z*w*vel[c])*h;cur[c]+=vel[c]*h}
};
const integrate=(g,dt,snap,fast)=>{
  const n=snap?1:Math.max(1,Math.ceil(dt/0.009)),h=dt/n;
  for(const c in g){
    if(cur[c]===undefined||snap||(act==='spin'&&c==='ry')){cur[c]=g[c];vel[c]=0;continue}
    spring(c,g,n,h,fast);
  }
};
const inertialPose=(dt,snap)=>{
  const c={...cur};
  if(!snap&&dt>0){const v=(c.y-ly)/dt;vy+=(v-vy)*0.25;const yr=Math.max(-3,Math.min(3,(c.ry-lry)/dt));if(act!=='spin'){const lift=Math.max(0,Math.min(0.22,-vy*0.0035));c.raz-=lift;c.laz+=lift;c.hy-=yr*0.05}}
  ly=c.y;lry=c.ry;return c;
};
const lim=(v,a,b)=>Math.max(a,Math.min(b,v));
const clampPose=c=>{
  c.raz=lim(c.raz,-0.6,0);c.laz=lim(c.laz,0,0.6);c.rax=lim(c.rax,-1.95,1.1);c.lax=lim(c.lax,-1.95,1.1);c.tx=lim(c.tx,-0.3,0.45);c.ty=lim(c.ty,-0.45,0.45);c.tz=lim(c.tz,-0.15,0.15);c.hx=lim(c.hx,-0.95,0.8);c.hz=lim(c.hz,-0.3,0.3);
};
const applyPose=c=>{
  const s=Math.sin,q=p.skin,r=lim(c.cr,0,1.08),out=a=>Math.max(0,Math.cos(a)+2*s(Math.abs(a))-1),E=(o,x,y,z)=>o.rotation.set(x,y,z,'ZYX');
  E(q.body,c.tx+0.5*r,c.ty,c.tz);const Q=q.body.quaternion,hip=[c.px,-12+c.py-1.73*r,c.pz-5.75*r],at=(o,x,y,z)=>{o.position.set(x,y,z).applyQuaternion(Q);o.position.x+=hip[0];o.position.y+=hip[1];o.position.z+=hip[2]};
  const breath=s(T*1.9)*0.1;at(q.body,0,6,0);at(q.head,0,12+breath-0.15*r,0);at(q.rightArm,-5-out(c.raz),10+breath,0);at(q.leftArm,5+out(c.laz),10+breath,0);
  E(q.rightArm,c.rax-0.1*r,0,c.raz);q.rightArm.quaternion.premultiply(Q);if(held&&held.lvl){const a=-(c.rax-0.1*r)*0.92+0.12,y=held.lvl,k=0.44,sa=s(a),ca=s(a+1.5708),sy=s(y),cy=s(y+1.5708);held.matrix.set(cy*k,0,sy*k,-1,sa*sy*k,ca*k,-sa*cy*k,-10.5,-ca*sy*k,sa*k,ca*cy*k,4.6,0,0,0,1);held.matrixWorldNeedsUpdate=true}E(q.leftArm,c.lax-0.1*r,0,c.laz);q.leftArm.quaternion.premultiply(Q);
  E(q.head,c.hx+c.tx*0.3,c.hy+c.ty*0.35,c.hz+c.tz*0.3);
  const grounded=lim(1-c.y/1.5,0,1),sp=Math.acos(1-lim(-c.py*grounded,0,2)/12)*0.8,lz=-Math.atan2(c.px,12)*grounded;E(q.rightLeg,c.rlx-sp,0,c.rlz+lz);E(q.leftLeg,c.llx+sp,0,c.llz+lz);q.rightLeg.position.set(-1.9+c.px,-12+c.py*0.9,-0.1-4*r+c.pz);q.leftLeg.position.set(1.9+c.px,-12+c.py*0.9,-0.1-4*r+c.pz);
  p.rotation.set(c.bx,c.ry,c.bz);p.position.set(c.x,c.y-2*r,0);
  const e=p.elytra;e.quaternion.copy(Q);e.position.set(0,12,-2).applyQuaternion(Q);e.position.x+=hip[0];e.position.y+=hip[1]+8;e.position.z+=hip[2];e.leftWing.rotation.x=c.wx;e.leftWing.rotation.z=c.wz;e.updateRightWing();
};
const upd=(dt,snap)=>{
  if(!p)return;
  dt=Math.min(dt,0.05);T+=dt;sw+=dt;jp+=dt;lively(dt);
  const g=pose(act,T-t0);
  addJump(g);const fast=addSwing(g);integrate(g,dt,snap,fast);
  const c=inertialPose(dt,snap);clampPose(c);applyPose(c);eyes();
};

// extrude a 16px icon into a 3D held item, the way the game does
const T3={};for(const n in H3){T3[n]=new Image();T3[n].src=H3[n].t}
const block=n=>{const B=H3[n],I=T3[n],k=document.createElement('canvas');k.width=I.width;k.height=I.height;k.getContext('2d').drawImage(I,0,0);const M=p.skin.head.innerLayer||p.skin.head.children[0],Geo=Object.getPrototypeOf(M.geometry.constructor),Att=Object.getPrototypeOf(M.geometry.attributes.position.constructor),pos=[],nor=[],uv=[],ix=[];for(const q of B.q){const a=q.slice(0,3),b=q.slice(3,6),c=q.slice(6,9),d=b.map((v,i)=>v+c[i]-a[i]),e=b.map((v,i)=>v-a[i]),f=c.map((v,i)=>v-a[i]),n=[f[1]*e[2]-f[2]*e[1],f[2]*e[0]-f[0]*e[2],f[0]*e[1]-f[1]*e[0]],l=Math.hypot(...n)||1,i=pos.length/3,[u0,v0,u1,v1]=q.slice(9);pos.push(...a,...b,...d,...c);for(let j=0;j<4;j++)nor.push(n[0]/l,n[1]/l,n[2]/l);uv.push(u0,v0,u1,v0,u1,v1,u0,v1);ix.push(i,i+3,i+2,i,i+2,i+1)}return mesh({k,M,Geo,Att,pos,nor,uv,ix,mat:B.m})};
const mesh=({k,M,Geo,Att,pos,nor,uv,ix,mat})=>{const G=new Geo();G.setAttribute('position',new Att(new Float32Array(pos),3));G.setAttribute('normal',new Att(new Float32Array(nor),3));G.setAttribute('uv',new Att(new Float32Array(uv),2));G.setIndex(ix);const m=M.material.clone(),tx=M.material.map.clone();tx.source=new tx.source.constructor(k);tx.needsUpdate=true;m.map=tx;m.side=2;m.transparent=false;m.alphaTest=0.5;m.needsUpdate=true;const o=new M.constructor(G,m);o.matrixAutoUpdate=false;o.matrix.set(...mat);return o};
const make=n=>{if(H3[n]){const o=block(n);o.lvl=n==='jack'?3.45:0.6;return o}const I=pic[n],w=I.width,h=I.height,k=document.createElement('canvas');k.width=w;k.height=h;const g=k.getContext('2d',{willReadFrequently:true});g.drawImage(I,0,0);const d=g.getImageData(0,0,w,h).data,M=p.skin.head.innerLayer||p.skin.head.children[0],box=M.geometry,Geo=Object.getPrototypeOf(box.constructor),Att=Object.getPrototypeOf(box.attributes.position.constructor),pos=[],nor=[],uv=[],ix=[],
F=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]],solid=(x,y)=>x>=0&&y>=0&&x<w&&y<h&&d[(y*w+x)*4+3]>99,tool=/sword|pickaxe|war/.test(n),sc=16/w,ox=w/2,oy=h/2;
for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(solid(x,y))F.forEach(f=>{if(f[2]===0&&solid(x+f[0],y-f[1]))return;const i=pos.length/3,a=f[0]?[0,1,0]:[1,0,0],b=f[2]?[0,1,0]:[0,0,1];[[-1,-1],[1,-1],[1,1],[-1,1]].forEach(e=>{for(let j=0;j<3;j++)pos.push(([x+0.5-ox,oy-y-0.5,0][j]+(f[j]+a[j]*e[0]+b[j]*e[1])*0.5)*sc);nor.push(...f);uv.push((x+0.5)/w,1-(y+0.5)/h)});ix.push(i,i+1,i+2,i,i+2,i+3)});
return mesh({k,M,Geo,Att,pos,nor,uv,ix,mat:tool?[2.9853e-17,-4.2635e-17,0.85,-1,0.48754,-0.69628,-5.2047e-17,-9.5,0.69628,0.48754,-3.187e-33,6,0,0,0,1]:[-0.55,0,6.7356e-17,-1,6.7356e-17,-3.3678e-17,0.55,-9,4.1243e-33,0.55,3.3678e-17,5,0,0,0,1]})};
const hold=n=>{want=n;if(!ready)return;if(held){held.visible=false;held=null}if(n&&p){try{if(!items[n]){items[n]=make(n);p.skin.rightArm.add(items[n])}held=items[n];held.visible=true}catch(e){console.error('item',n,e.message)}}still()};
const still=()=>{if(calm&&V&&ready){upd(0.016,true);V.render()}},fitA=()=>{if(V&&slot&&slot.clientWidth){V.setSize(slot.clientWidth*2,slot.clientHeight*2);still()}},ob=new ResizeObserver(fitA);
const initialiseSkin=()=>{V.animation=new window.skinview3d.FunctionAnimation((a,b,c)=>upd(typeof c==='number'?c:0.016));if(calm)V.renderPaused=true;Promise.all([V.loadSkin(SKIN,{model:ME.slim?'slim':'default'}),V.loadCape(ART.wings,{backEquipment:'elytra'}),...Object.values(pic).concat(Object.values(T3)).map(i=>i.decode().catch(()=>{}))]).then(()=>{p.backEquipment=slot&&slot.dataset.w?'elytra':null;ready=true;cvs.classList.add('in3');hold(want);still()}).catch(e=>console.error('avatar',e.message))};
if(V)initialiseSkin();
return{shot(n){if(!V||!ready)return null;const q=V.pixelRatio,o=document.createElement('canvas');o.width=o.height=n;try{V.pixelRatio=1;V.setSize(n*2,n*2);V.render();o.getContext('2d').drawImage(cvs,n/2,n/2,n,n,0,0,n,n)}catch{return null}finally{V.pixelRatio=q;fitA();V.render()}return o},in(el,a,o={}){want=o.item||null;if(slot)ob.unobserve(slot);slot=el;if(!V){replaceMarkup(el, im('me'));return}const wings=Boolean(o.wings);el.dataset.w=wings?'1':'';el.append(cvs);ob.observe(el);act=a;t0=T;sw=jp=9;face=0.85;if(p)p.backEquipment=wings?'elytra':null;fitA();hold(want)},do(a){if(a!==act){if(act==='spin'){cur.ry%=6.283;vel.ry=5}act=a;t0=T}still()},hold,swing(){sw=0;alt^=1},jump(){jp=0},face(v){face=v},look(x,y){look=[x,y]},wear(v){if(p&&ready)p.backEquipment=v?'elytra':null;if(slot)slot.dataset.w=v?'1':'';still()}}})();
return av;
}
