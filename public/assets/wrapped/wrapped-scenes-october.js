import {PUMPKINS, plural} from "./wrapped-model.js";
import {authoredTemplate, randomUnit} from "./wrapped-dom.js";

export function makeOctoberScenes(ctx){
const {$, A, ME, av, burst, calm, f, forest, generation, im, later, page, ready, rp, say, sfx}=ctx;

return [
()=>{const HAVE=ME.pumpkins,ALL=PUMPKINS,cells=innerWidth<=600?36:32,r=page(authoredTemplate(["<p class=\"tag\">October 2026</p><h2 tabindex=\"-1\">Light the pumpkins you found</h2><div class=\"patch\" id=\"pt\" role=\"img\" aria-label=\"A dark pumpkin patch\">","</div><div class=\"duo\" id=\"du\"><div class=\"av s\" id=\"a\"></div><div class=\"num\"><span id=\"n\">0</span><span class=\"of\"> of ","</span></div></div><button class=\"btn\" id=\"al\">Light them for me</button>"], Array.from({length:cells},(_,i)=>i*7%cells<ALL?authoredTemplate(["<i data-p style=\"--dx:","%;--dy:","%\">","</i>"], (i*37%17)-8, (i*53%19)-9, im('pumpkin')):authoredTemplate(["<i></i>"])), ALL)),pt=$('#pt'),L=[...pt.querySelectorAll('[data-p]')];let k=0;av.in($('#a'),'peek',{item:'jack'});
const lit=e=>{if(!e||k>=HAVE||e.classList.contains('on'))return;e.classList.add('on');$('.i',e).src=A.jack;$('#n').textContent=++k;sfx('carve',0.4,rp());sfx('ignite',0.22,rp(0.9,1.2),0.05);burst(e,'flame',3,3);if(k===15){sfx('toast',0.6);const t=$('.tag',r);t.textContent='15 found: Pumpkin Hunter tag!';t.classList.remove('pop');void t.offsetWidth;t.classList.add('pop')}
if(k===HAVE){$('#al').remove();pt.style.cursor='default';later(()=>{L.forEach(x=>x.classList.contains('on')||x.classList.add('lost'));sfx('fizz',0.35,0.8);av.do('cheer');later(()=>av.do('talk'),2600);sfx('level',0.45,1,0.4);say(r,HAVE===ALL?'Every single pumpkin. None stayed hidden.':`Pumpkins found in October. The other ${ALL-HAVE} stayed hidden.`);ready()},500)}};
const at=e=>{const t=document.elementFromPoint(e.clientX,e.clientY);lit(t&&t.closest('[data-p]'))};pt.onpointermove=at;pt.onpointerdown=e=>{at(e);if(pt.hasPointerCapture(e.pointerId))pt.releasePointerCapture(e.pointerId)};
$('#al').onclick=()=>{const q=L.filter(x=>!x.classList.contains('on'));for(let i=0;k+i<HAVE&&i<q.length;i++)later(()=>lit(q[i*11%q.length])||0,i*75);later(()=>L.forEach(lit),2100)}},
()=>{page(authoredTemplate(["<h2 tabindex=\"-1\">Something followed you in October</h2><div class=\"av\" id=\"a\"></div><p class=\"say\">You agreed to let The Watcher in. Take a torch, turn off the lights and find him. It gets dark, but nothing jumps out.</p><button class=\"btn\" id=\"wk\">Turn off the lights</button>"]));av.in($('#a'),'scared');sfx('cave',0.4);
const end=()=>{$('main').classList.remove('dark');const r=page(authoredTemplate(["<h2 tabindex=\"-1\">He found you</h2><div class=\"duo\"><div class=\"av\" id=\"a\"></div><i class=\"wt\" id=\"w2\"><b></b><b></b><b></b></i></div><div class=\"num\"><span>","</span></div><p>","</p>"], f(ME.sightings), ME.sightings===1?'Watcher sighting':'Watcher sightings'));av.in($('#a'),'scared');$('h2',r).focus({preventScroll:true});const w=$('#w2');[[2900,3],[2970,4],[3040,5],[3110,4]].forEach(q=>later(()=>{w.style.setProperty('--f',q[1]);w.classList.add('gl')},q[0]));later(()=>{w.classList.add('off');sfx('vanish',0.35,0.6);av.do('amazed');later(()=>av.do('idle'),2200);say(r,`You saw him ${ME.sightings===1?'once':plural(ME.sightings,'time')}. He saw you every time.`);ready()},3200)};
$('#wk').onclick=()=>{$('main').classList.add('dark');const g=generation(),r=page(authoredTemplate(["<h2 tabindex=\"-1\">Find him</h2><div class=\"wst fpv\" id=\"w\" tabindex=\"0\" role=\"application\" aria-label=\"First person view of a dark forest. Arrow keys or W A S D to move.\"><canvas></canvas><i class=\"ch\"></i><div class=\"hand\">","</div><div class=\"hb\">","</div></div><p id=\"hn\" role=\"status\" style=\"min-height:24px\">Hold to walk. Move to look around.</p><button class=\"btn sm\" id=\"pl\">Find him for me</button>"], im('torch3'), im('ptorch'))),w=$('#w'),hand=$('.hand',w);$('h2',r).focus({preventScroll:true});sfx('cave',0.6);
const V=['v_here','v_remember','v_glory'],F=forest($('canvas',w));if(!F){$('#hn').textContent='This browser cannot draw the forest, so he found you first.';later(end,2500);return}
let k=0,x=16.5,y=16.5,yaw=0,pit=0,tp=0,turn=0,walk=false,auto=false,lock=false,held=0,beat=0,st=0,bob=0,fl=0,fk=0,fr=1,gl=0,sh=1,l=performance.now(),last=null,he=[16.5,8.5],idle=0,hint='',ht=0,slow=0;const K={},PI=Math.PI,wrap=a=>((a+PI)%(2*PI)+2*PI)%(2*PI)-PI,free=(a,b)=>[-0.3,0.3].every(i=>[-0.3,0.3].every(j=>!F.solid(a+i,b+j))),
sees=(a,b,c,d)=>{const n=Math.ceil(Math.hypot(c-a,d-b)*6);for(let i=1;i<n;i++)if(!free(a+(c-a)*i/n,b+(d-b)*i/n))return false;return true},bear=()=>wrap(Math.atan2(he[0]-x,-(he[1]-y))-yaw);
// he picks an open spot in sight of you: far off to one side first, then behind, then close
const place=()=>{const W=[[11,1.9],[6.5,2.7],[4,1.7]][k];let best=1000000000;for(let i=2;i<30;i++)for(let j=2;j<30;j++){const a=i+0.5,b=j+0.5,d=Math.hypot(a-x,b-y);if(d<3||!free(a,b))continue;const q=Math.abs(wrap(Math.atan2(a-x,-(b-y))-yaw)),c=Math.abs(d-W[0])+Math.abs(q-W[1])*3;if(c<best&&sees(x,y,a,b)){best=c;he=[a,b]}}sh=1;gl=0;idle=0;ht=0};place();
w.onpointerdown=e=>{w.focus({preventScroll:true});try{w.setPointerCapture(e.pointerId)}catch{/* optional */}walk=true;auto=false;last=[e.clientX,e.clientY]};
w.onpointermove=e=>{const b=w.getBoundingClientRect();if(e.pointerType==='mouse'){const u=((e.clientX-b.x)/b.width-0.5)*2;turn=Math.abs(u)<0.12?0:Math.sign(u)*(Math.min(1,Math.abs(u))-0.12)*2.5;tp=-((e.clientY-b.y)/b.height-0.5)*0.9;if(turn)auto=false}else if(last){yaw+=(e.clientX-last[0])*-0.0075;tp=Math.max(-0.6,Math.min(0.6,tp+(e.clientY-last[1])*0.005));last=[e.clientX,e.clientY]}};
w.onpointerup=w.onpointercancel=()=>{walk=false;last=null};w.onpointerleave=()=>{turn=0};
const key=(e,v)=>{const c={ArrowUp:'f',w:'f',ArrowDown:'b',s:'b',ArrowLeft:'l',a:'l',ArrowRight:'r',d:'r'}[e.key.length===1?e.key.toLowerCase():e.key];if(c){K[c]=v;if(v)auto=false;e.preventDefault();e.stopPropagation()}};w.onkeydown=e=>key(e,true);w.onkeyup=e=>key(e,false);w.onblur=()=>{for(const c in K)K[c]=false};
$('#pl').onclick=()=>{auto=true;turn=0;tp=0};
const found=()=>{lock=true;held=0;auto=false;hint='';$('#hn').textContent='';sfx('vanish',0.4,0.55);sfx(V[k],0.85,1,0.15);if(!calm)[3,4,1,5,4,3].forEach((n,i)=>later(()=>{fr=n;gl=i%3<2?1:0},i*75));later(()=>{sh=0;k++;if(k<3)later(()=>{fr=1;place();lock=false;$('h2',r).textContent=k===1?'He moved':'Closer';if(k===1)sfx('cave',0.45)},1100);else later(end,1500)},470)};
const frameTime=t=>{
  const raw=t-l,dt=Math.min(50,raw)/1000;l=t;
  slow=raw>38?slow+1:Math.max(0,slow-1);
  if(slow>25){slow=0;F.lower()}
  return {raw,dt};
};
const distanceToWatcher=()=>Math.hypot(he[0]-x,he[1]-y);
const steer=(dt,input)=>{
  if(!auto||lock)return input;
  if(!sees(x,y,...he))place();
  const q=bear(),d=input.d;
  if(calm){
    yaw+=q;
    const m=Math.max(0,d-3);
    if(d>0){x+=(he[0]-x)/d*m;y+=(he[1]-y)/d*m}
    return {...input,q};
  }
  yaw+=Math.max(-2*dt,Math.min(2*dt,q));
  return {q,d,go:Math.abs(q)<0.5&&d>3.2?1:0};
};
const move=(dt,go)=>{
  if(!go)return;
  const v=2.7*dt*go,a=x+Math.sin(yaw)*v,b=y-Math.cos(yaw)*v;
  if(free(a,y))x=a;
  if(free(x,b))y=b;
  bob+=dt*8.5;
  if((st-=dt)<0){st=0.4;sfx('grassH',0.35,rp(0.8,1))}
};
const walkInput=()=>({go:(walk||K.f?1:0)-(K.b?1:0),q:bear(),d:distanceToWatcher()});
const blockedMovement=result=>lock||(result.d<2.2&&result.go>0&&Math.abs(result.q)<1);
const movePlayer=dt=>{
  const input=walkInput();
  const result=steer(dt,input);
  if(!auto)yaw+=(turn+(K.r?1.9:0)-(K.l?1.9:0))*dt;
  pit+=(tp-pit)*Math.min(1,dt*8);
  const blocked=blockedMovement(result);
  move(dt,blocked?0:result.go);
};
const torchMotion=dt=>{
  if(!calm&&(fk-=dt)<0){fk=0.11;fl=randomUnit()*0.16-0.08}
  const bx=calm?0:Math.sin(bob),by=calm?0:Math.abs(Math.cos(bob));
  hand.style.transform=`translate(${bx*3}%,${by*3+pit*8}%)`;
  return {bx,by};
};
const heartbeat=(dt,d)=>{
  if((beat-=dt)<0){const c=Math.max(0,1-d/12);sfx('heart',0.2+0.6*c,1);beat=1.25-0.7*c}
};
const centeredHint=d=>d>5?k?'Two eyes, straight ahead. Walk closer.':'Something is out there, straight ahead.':'Keep looking at him.';
const needInitialHint=(see,d,angle)=>!k&&idle<15&&!(see&&d<5.2&&angle<0.35);
const watcherHint=(see,d,q)=>{
  const angle=Math.abs(q);
  if(needInitialHint(see,d,angle))return 'Hold to walk. Move to look around.';
  if(angle<0.35)return centeredHint(d);
  if(angle>2.3)return 'His heartbeat is behind you.';
  return 'His heartbeat is to your '+(q>0?'right.':'left.');
};
const updateWatcher=(raw,dt)=>{
  if(lock)return;
  const q=bear(),d=distanceToWatcher(),see=sees(x,y,...he);
  held=see&&d<5.2&&Math.abs(q)<0.3?held+dt:0;
  idle+=Math.min(500,raw)/1000;heartbeat(dt,d);
  if((ht-=dt)<0){ht=0.6;const n=watcherHint(see,d,q);if(n!==hint)$('#hn').textContent=hint=n}
  if(held>0.9)found();
};
const loop=t=>{
  if(g!==generation()||!w.isConnected){F.free();return}
  const {raw,dt}=frameTime(t);
  movePlayer(dt);
  const {bx,by}=torchMotion(dt);
  updateWatcher(raw,dt);
  F.draw({x,y,yaw,pit,by:by*0.05,bx:bx*0.03,he,fr,gl,sh,fl,t:t/1000});
  requestAnimationFrame(loop)
};
requestAnimationFrame(loop)}}
];
}
