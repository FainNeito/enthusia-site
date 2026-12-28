import {makeAvatar} from "./wrapped-avatar.js";
import {makeForest} from "./wrapped-forest.js";
import {makeWrapping} from "./wrapped-paper.js";
import {makeIntroScenes} from "./wrapped-scenes-intro.js";
import {makeTravelScenes} from "./wrapped-scenes-travel.js";
import {makeProgressScenes} from "./wrapped-scenes-progress.js";
import {makeOctoberScenes} from "./wrapped-scenes-october.js";
import {makeWinterScenes} from "./wrapped-scenes-winter.js";
import {makeFinaleScenes} from "./wrapped-scenes-finale.js";
import {makeEffects} from './wrapped-effects.js';
import {authoredTemplate, replaceMarkup, prependMarkup, randomUnit} from './wrapped-dom.js';
import * as ART from './wrapped-art.js';
import {label, lines, plural, scenesFor, selectScene, TYPES} from './wrapped-model.js';

function metricsFor(ME){
const HOURS=Math.round(ME.hours),DAYS=Math.ceil(HOURS/24),CLOCKS=Math.max(1,Math.min(116,HOURS<24?HOURS:DAYS)),GMAX=Math.max(20,Math.ceil(HOURS*2.2/10)*10),GUESS=GMAX>500?Math.round(GMAX*0.23/10)*10:Math.round(GMAX*0.23);
return {HOURS,DAYS,CLOCKS,GMAX,GUESS};
}
function profileFor(ME,f,HOURS){
const HITS=Math.min(13,ME.kills),TYPE=TYPES[ME.type],TAUNT=[`${plural(ME.jumps,'jump')}!`,ME.minedTotal?`${plural(ME.minedTotal,'block')} mined!`:'Watching you!',ME.type==='newcomer'?'Fresh spawn!':'Semi-anarchy!',ME.beds<10?'Sleep is optional!':'Well rested!'];
const CARD=[['clock1','Hours online',f(HOURS)],ME.flown>=1?['elytra','Km flown',f(ME.flown)]:['elytra','Km travelled',f(ME.sprinted+ME.walked+ME.swum)],['netherite_sword','Kills to deaths',`${f(ME.kills)}-${f(ME.deaths)}`],['rabbit_foot','Jumps',f(ME.jumps)],['netherite_pickaxe','Blocks mined',f(ME.minedTotal)]];
return {HITS,TYPE,TAUNT,CARD};
}

function artFor(FACE,EXTRA){
const A=Object.assign(Object.create(null), ART.A, EXTRA, {me:FACE});const HD=Object.assign(Object.create(null),ART.HD),H3=Object.assign(Object.create(null),ART.H3);
const im=(n,c='',alt='')=>authoredTemplate(["<img class=\"i ","\" src=\"","\" alt=\"","\" draggable=\"false\">"], c, HD[n]||A[n], alt),pic=Object.create(null);for(const n in A){pic[n]=new Image();pic[n].src=A[n]}
return {A,HD,H3,im,pic};
}

function firstChapter(ME,f){
return [['May 2','grass','Full release','A 100,000 block Overworld, a Raw Gold economy, guilds, bounties and proximity voice chat.','season',ME.firstDay&&'You logged in on day one.'],
['May 9','egg','The End Fight','The End opens and 96 players are online at once, a record. woulves1 leaves with the Dragon Egg.','end',ME.egg&&'That was you.'],
['May 16','i_iron_sword','Death Duels','One against one, to the death, with a loot vault for the winner. 78% voted for it.','arena',ME.duels.fought&&`You have fought ${f(ME.duels.fought)} and won ${f(ME.duels.won)}.`],
['Jun 21','totem_of_undying','First PvP Tournament','OinkerMC wins it. Currut comes second and Nicusormeow third.','arena'],
['Jun 28','war','First guild to level 100','Vibe gets there first, with BelovedOnes close behind at 88.','hall',ME.guild&&ME.guild.level>=100&&`Your guild, ${ME.guild.name}, has reached 100 too.`],
['Jul 1','i_spyglass','Media Event','StepSoy makes the winning video. KILLTEAM and Jacco1OO earn the Media rank too.','castle'],
['Jul 9','gold','The Market opens','It relaunches with a stall auction, and the website shows every stall and its stock.','grove'],
['Aug 2','i_short_grass','Go Touch Grass Day','The server shuts for a day. A photo of the outdoors earns the Grass Toucher tag.','sky'],
['Aug 4','experience_bottle','The August update','Daily rewards and 100 achievements arrive, along with a new tab list.','season'],
['Aug 28','netherite_sword','Guilds at war','Guilds band together as the GDTO against WOT, and Vibe raids across the server.','throne']];
}
function halloweenSummary(ME){
  const {pumpkins,sightings}=ME;
  if(!pumpkins&&!sightings)return 0;
  return [pumpkins&&`You found ${plural(pumpkins,'pumpkin')}`,sightings&&(pumpkins?'and he found you':'He found you')].filter(Boolean).join(', ')+'.';
}
function secondChapter(ME){
return [['Oct 2','i_map','Chapter 2 begins','Minecraft 26.2, a bigger border, guild Prestige, Seasonal ELO and EnthusiaExpress mail.','hween',ME.letters&&`You have sent ${plural(ME.letters,'letter')}.`],
['Oct 10','jack','Halloween','31 pumpkins are hidden, and The Watcher starts following people.','grove',halloweenSummary(ME)],
['Nov 23','i_tnt','Frontier','A separate raiding server for the week: claims, vaults and a Rage Hour twice a day.','tunnel'],
['Nov 25','ender_eye','Frontier opens its End','A 512 block border, no elytra, no totems and no crystals.','end'],
['Dec 4','i_packed_ice','Phase 2: winter','A new snowy spawn, Minecraft 26.3, a rebuilt Warzone and six tiers of guild Prestige.','winter'],
['Dec 5','gold','The new Market','50 new stalls you can use wall to wall. Ten go to auction on the first day.','winter'],
['Dec 12','i_golden_helmet','King of the Hill','WinterFell opens in the Warzone, more than a year after 91% voted for KOTH.','winter',ME.hills&&`You have captured ${plural(ME.hills,'hill')}.`],
['Dec 18','i_wind_charge','Weekend Blitz','Four short KOTH rounds back to back, every Friday to Sunday.','winter']];
}

const BOARD_HASH_X=Number.parseInt('466f45d',16);
const BOARD_HASH_Y=Number.parseInt('127409f',16);
const MAT=n=>/grass|moss|leaves|azalea/.test(n)?'grass':/dirt|gravel|sand|clay|mud|snow|soul/.test(n)?'gravel':/log|wood|plank|torch|banner|stem|chest|sign|fence|door/.test(n)?'wood':'stone';

// The interactive story. `ME` is a normalised record from wrapped-model.js, FACE a head picture,
// SKIN the skin to wear and EXTRA any icons this player needs on top of the bundled ones.
export function start(ME, {SKIN, FACE, EXTRA}) {
const $=(s,r=document)=>r.querySelector(s),box=$('#scene'),calm=matchMedia('(prefers-reduced-motion:reduce)').matches,f=n=>Math.round(n).toLocaleString('en-US');
const {HOURS,DAYS,CLOCKS,GMAX,GUESS}=metricsFor(ME);
const {HITS,TYPE,TAUNT,CARD}=profileFor(ME,f,HOURS);
const {A,HD,H3,im,pic}=artFor(FACE,EXTRA);
// Minecraft's own sound effects; nothing plays before the first click
const snd=(()=>{let ac=null,out=null,on=true,live=[];const buf={},btn=$('#snd');try{on=localStorage.getItem('ew-sound')!=='off'}catch{/* optional */}
const show=()=>{$('span',btn).textContent=on?'Sound on':'Sound off';btn.setAttribute('aria-pressed',on)};show();
const wake=()=>{if(!on||!window.MCS)return;if(ac){if(ac.state!=='running')ac.resume();return}try{ac=new AudioContext();out=ac.createGain();out.gain.value=0.7;out.connect(ac.destination);ac.resume();for(const k in window.MCS)window.MCS[k].forEach((b,i)=>{const r=atob(b),u=new Uint8Array(r.length);for(let j=0;j<r.length;j++)u[j]=r.charCodeAt(j);ac.decodeAudioData(u.buffer).then(x=>{(buf[k]=buf[k]||[])[i]=x}).catch(e=>console.error('sound',k,e.message))})}catch{ac=null}};
addEventListener('pointerdown',wake,true);addEventListener('keydown',wake,true);
const play=(k,v=1,p=1,d=0,loop=false)=>{if(!on||!ac||!window.MCS)return null;const go=()=>{const L=(buf[k]||[]).filter(Boolean);if(!L.length)return null;const n=ac.createBufferSource(),g=ac.createGain();n.buffer=L[randomUnit()*L.length|0];n.playbackRate.value=p;n.loop=loop;g.gain.value=v;n.connect(g).connect(out);n.start(ac.currentTime+d);live.push(n);n.onended=()=>{live=live.filter(x=>x!==n)};return g};return go()};
btn.onclick=()=>{on=!on;try{localStorage.setItem('ew-sound',on?'on':'off')}catch{/* optional */}show();if(on){wake();play('click',0.5)}else hush()};
const hush=()=>{live.forEach(n=>{try{n.stop()}catch{/* optional */}});live=[]};document.addEventListener('visibilitychange',()=>{if(ac)document.hidden?ac.suspend():on&&ac.resume()});
return{play,hush,fade(g,v){if(g&&ac)g.gain.setTargetAtTime(v,ac.currentTime,0.15)}}})();const sfx=snd.play,rp=(a=0.9,b=1.1)=>a+randomUnit()*(b-a);
let at=0,gen=0,timers=[];
const later=(fn,ms)=>{const g=gen;timers.push(setTimeout(()=>g===gen&&fn(),calm?0:ms))};
const effects=makeEffects({$,calm,pic,later,sfx,rp});
const {cv,put,mid,burst,portal,works,onLite}=effects;
// animated player: joints ease toward the pose of whatever the scene is doing
const av=makeAvatar({H3, ME, SKIN, calm, effects, im, onLite, pic});
// scene plumbing
const count=(el,to,ms,end)=>{const g=gen,t0=performance.now();let tk=0;if(calm){el.textContent=f(to);end&&end();return}const step=t=>{if(g!==gen)return;const p=Math.min(1,Math.max(0,(t-t0)/ms)),v=to*(1-(1-p)**3);el.textContent=f(v);if(t-tk>95&&p<0.97){tk=t;sfx('orb',0.13,0.6+p*0.9)}p<1?requestAnimationFrame(step):end&&end()};requestAnimationFrame(step)};
const cardPic=async c=>{const W=1600,H=840,L=560,o=document.createElement('canvas');o.width=W;o.height=H;const g=o.getContext('2d'),T=(t,x,y,z,f,b,al='left')=>{g.font=(b?'700 ':'400 ')+z+'px MC';g.fillStyle=f;g.textAlign=al;g.fillText(t,x,y)},load=u=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=u});
const rows=[...c.querySelectorAll('.r p')],nm=c.querySelector('.nm b').textContent,ty=c.querySelector('.nm span').textContent,me=av.shot(620),[bg,cr,pp,...ic]=await Promise.all([c.querySelector('.b').src,'/assets/wrapped/img/crest-xmas.webp',wrap.own(),...rows.map(p=>p.querySelector('img').src)].map(load));await Promise.all([document.fonts.load('400 40px MC'),document.fonts.load('700 40px MC')]);
const k=Math.max((W-L)/bg.width,H/bg.height);g.drawImage(bg,L+(W-L-bg.width*k)/2,(H-bg.height*k)/2,bg.width*k,bg.height*k);g.fillStyle='rgba(50,7,5,.76)';g.fillRect(L,0,W-L,H);
g.imageSmoothingEnabled=false;g.save();g.beginPath();g.rect(0,0,L,H);g.clip();for(let y=0;y<H;y+=pp.height*7)for(let x=0;x<L;x+=pp.width*7)g.drawImage(pp,x,y,pp.width*7,pp.height*7);g.restore();
g.fillStyle='rgba(50,4,2,.35)';g.fillRect(L+28,0,14,H);[['#8a4a00',8],['#fff3a0',8],['#ffcf1f',24],['#e08f00',8],['#8a4a00',8]].reduce((x,[f,w])=>{g.fillStyle=f;g.fillRect(x,0,w,H);return x+w},L-28);
if(me)g.drawImage(me,(L-28)/2-310,8);
g.save();g.translate((L-28)/2,690);g.rotate(-0.035);let z=60;g.font='700 '+z+'px MC';while(g.measureText(nm).width>400&&z>24)g.font='700 '+(z-=2)+'px MC';let z2=40;g.font='400 '+z2+'px MC';while(g.measureText(ty).width>400&&z2>20)g.font='400 '+(z2-=2)+'px MC';g.font='700 '+z+'px MC';const a=g.measureText(nm).width;g.font='400 '+z2+'px MC';const w=Math.max(a,g.measureText(ty).width)+76,h=166;
g.fillStyle='rgba(30,4,3,.45)';g.fillRect(-w/2+10,-h/2+10,w,h);g.fillStyle='#4a0b08';g.fillRect(-w/2,-h/2,w,h);g.fillStyle='#fff1cf';g.fillRect(-w/2+8,-h/2+8,w-16,h-16);g.strokeStyle='#e0b04a';g.lineWidth=4;g.strokeRect(-w/2+16,-h/2+16,w-32,h-32);T(nm,0,-8,z,'#a81f18',1,'center');g.fillStyle='#e0b04a';g.fillRect(-w/2+36,10,w-72,4);T(ty,0,54,z2,'#3a0d0a',0,'center');g.restore();
T('ENTHUSIA',L+130,118,64,'#fff1cf',1);const e=g.measureText('ENTHUSIA ').width;T('WRAPPED',L+130+e,118,64,'#ffcf1f',1);
rows.forEach((p,i)=>{const y=232+i*112,m=ic[i],f=72/Math.max(m.width,m.height);g.imageSmoothingEnabled=m.width>72;g.drawImage(m,L+130,y-52,m.width*f,m.height*f);T(p.querySelector('span').textContent,L+232,y,40,'#fff6e0');T(p.querySelector('b').textContent,W-70,y+4,56,'#ffdb2e',0,'right')});
T('enthusia.info',W-70,H-44,32,'#fff1cf',0,'right');g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.drawImage(cr,L-105,H/2-105,210,210);
g.strokeStyle='#4a0b08';g.lineWidth=20;g.strokeRect(0,0,W,H);g.strokeStyle='#ffcf1f';g.lineWidth=6;g.strokeRect(13,13,W-26,H-26);return new Promise((ok,no)=>o.toBlob(b=>b?ok(b):no(new Error('empty')),'image/png'))};
const page=h=>{replaceMarkup(box, authoredTemplate(["<div class=\"in\">","</div>"],h));box.scrollTop=0;return box.firstChild},add=(r,h)=>{const d=document.createElement('div');replaceMarkup(d, h);const e=d.firstElementChild;e.classList.add('pop');r.append(e);return e},say=(r,t)=>{const e=add(r,authoredTemplate(["<p class=\"say\" role=\"status\"></p>"]));e.textContent=t;e.scrollIntoView({block:'nearest',behavior:calm?'auto':'smooth'});return e};
const ready=()=>{$('#next').classList.add('go')};
const bgs=['castle','camp','season','end','sky','tunnel','arena','cabin','hween','grove','grove','winter','xmas','hall','end','globe','castle'],setBg=n=>B.forEach(b=>b.classList.toggle('on',b.dataset.n===n));
replaceMarkup($('#bgs'), [...new Set([...bgs,'throne'])].map(n=>authoredTemplate(["<img class=\"bg\" data-n=\"","\" src=\"/assets/wrapped/img/",".webp\" alt=\"\">"], n, n)));

// a walk through dated milestones: drag the world, or step from stop to stop
// a chapter is one advancements window: a column per month, gold frames for what this player did
const chap=(title,cl,cols,L)=>{const M=[];L.forEach((x,i)=>{const m=x[0].split(' ')[0];(M.find(q=>q[0]===m)||(M.push([m,[]]),M[M.length-1]))[1].push(i)});const mine=L.filter(x=>x[5]).length,r=page(authoredTemplate(["<h2 tabindex=\"-1\">","</h2><div class=\"adv ","\" style=\"--cols:","\"><div class=\"hd\"><span>Advancements</span><span>"," of "," yours</span></div><div class=\"pn\">","</div></div><div class=\"advd\"><div class=\"av\" id=\"a\"></div><div class=\"adt\" id=\"ct\" aria-live=\"polite\"></div></div>"], title, cl, cols, mine, L.length, M.map(q=>authoredTemplate(["<div class=\"mo\"><b>","</b><div class=\"nd","\">","</div></div>"], q[0], q[1].length>3?' two':'', q[1].map(i=>authoredTemplate(["<button class=\"ad","\" data-i=\"","\" aria-pressed=\"false\" aria-label=\"",", ","","\">","</button>"], L[i][5]?' me':'', i, L[i][0], L[i][2], L[i][5]?', yours':'', im(L[i][1]))))))),N=[...r.querySelectorAll('.ad')];av.in($('#a'),'idle');let cur=-1;
const show=(i,tap)=>{if(i===cur)return;cur=i;const x=L[i];N.forEach(n=>n.setAttribute('aria-pressed',+n.dataset.i===i));$('#ct').className='adt'+(x[5]?' me':'');replaceMarkup($('#ct'), authoredTemplate(["<b><span>","</span><span>","</span></b><p>","</p>",""], x[2], x[0], x[3], x[5]?authoredTemplate(["<p>","</p>"], x[5]):''));setBg(x[4]);if(tap){sfx(x[5]?'orb':'click',0.4);if(x[5]){burst(N.find(n=>+n.dataset.i===i),x[1],7,5);av.do('win');later(()=>av.do('idle'),1500)}else av.do('talk')}};
$('.pn',r).onclick=e=>{const b=e.target.closest('.ad');if(b)show(+b.dataset.i,true)};N.forEach(n=>{n.onpointerenter=e=>{if(e.pointerType==='mouse')show(+n.dataset.i)};if(!calm){n.classList.add('in0');n.style.animationDelay=+n.dataset.i*70+'ms';if(L[+n.dataset.i][5])sfx('orb',0.35,0.8+n.dataset.i*0.06,+n.dataset.i*0.07)}});
show(L.findIndex(x=>x[5])<0?0:L.findIndex(x=>x[5]));sfx('toast',0.4);ready()};
const CH1=firstChapter(ME,f),CH2=secondChapter(ME);
const BT=Object.fromEntries(Object.entries(ART.BT).map(([k,v])=>{const i=new Image();i.src=v;return[k,i]}));
const loot=()=>{const L=ME.pickedUp.map(([n,c])=>[n,label(n),c]),r=page(authoredTemplate(["<h2 tabindex=\"-1\">What did you pick up most?</h2><div class=\"duo\"><div class=\"av\" id=\"a\"></div><button class=\"chest\" id=\"c\" aria-label=\"Open the chest\">","</button></div><p>Tap the chest</p>"], im('chest')));av.in($('#a'),'peek');$('#c').onclick=()=>{const c=$('#c');sfx('chest',0.8,rp(0.9,1));sfx('fall',0.35,1,0.5);av.do('amazed');av.jump();$('#a').classList.add('s');c.onclick=null;c.style.animation='none';burst(c,L.map(x=>x[0]),45,11);c.style.width='84px';r.children[2].remove();$('h2',r).textContent=(L.length>1?'Your top '+['two','three','four','five'][L.length-2]:'Your top pick');const l=add(r,authoredTemplate(["<div class=\"loot\"></div>"]));L.slice().reverse().forEach((x,i)=>later(()=>{av.do('talk');av.hold(x[0]);sfx('pop',0.45,0.8+i*0.18);prependMarkup(l, authoredTemplate(["<div><u style=\"width:","%\"></u>","<span>","</span><b>","</b></div>"], x[2]/L[0][2]*100, im(x[0]), x[1], f(x[2])));if(i===L.length-1){av.do('cheer');sfx('level',0.5,1,0.15);say(r,lines.loot(ME));ready()}},500+i*550))}};

// a small block forest, traced per pixel; each block face takes one light level, falling by one per block from the torch
const forest=makeForest();
// every scene is a layer of wrapping paper: base, light text?, printed icons, ribbon marker, crimson ribbon?
const {PP,wrap}=makeWrapping({$, ME, box, calm, cv, effects, later, pic, sfx});
const S=Object.freeze([
...makeIntroScenes({$, CH1, CLOCKS, DAYS, GMAX, GUESS, HOURS, ME, TAUNT, av, burst, calm, chap, count, f, go:(...args)=>go(...args), later, page, ready, rp, say, sfx, wrap}),
...makeTravelScenes({$, ME, add, av, burst, f, generation:()=>gen, im, later, mid, page, portal, put, ready, rp, say, sfx, snd, works}),
...makeProgressScenes({$, A, CH2, HITS, HOURS, MAT, ME, add, av, box, burst, calm, chap, count, f, im, later, loot, page, ready, rp, say, setBg, sfx}),
...makeOctoberScenes({$, A, ME, av, burst, calm, f, forest, generation:()=>gen, im, later, page, ready, rp, say, sfx}),
...makeWinterScenes({$, A, HD, ME, TYPE, add, av, burst, calm, f, generation:()=>gen, im, later, page, ready, rp, say, sfx, works}),
...makeFinaleScenes({$, BOARD_HASH_X, BOARD_HASH_Y, BT, CARD, ME, TYPE, add, av, burst, calm, cardPic, go:(...args)=>go(...args), im, later, page, ready, rp, say, sfx, works, wrap})
 ]);
let ORD=[],dots=[];const B=[...document.querySelectorAll('.bg')],order=()=>{ORD=scenesFor(ME);replaceMarkup($('#dots'), Array.from({length:ORD.length},()=>authoredTemplate(["<i></i>"])));dots=[...$('#dots').children]};order();
const mark=n=>dots.forEach((d,i)=>{replaceMarkup(d, i===n&&n?im(PP[ORD[n]][3]):'')}),go=(n,first)=>{const selected=selectScene(ORD,S,n);if(!selected)return;const {index:k,run}=selected;at=n;gen++;snd.hush();timers.forEach(clearTimeout);timers=[];$('#next').classList.remove('go');setBg(bgs[k]);$('main').classList.remove('dark');effects.setScene(k);dots.forEach((d,i)=>d.classList.toggle('on',i<=n));mark(n);$('#prev').disabled=!n;$('#next').disabled=n===ORD.length-1;run();wrap.to(k);if(!first){const h=$('h1,h2',box);h&&h.focus({preventScroll:true})}};
$('#prev').onclick=()=>{go(at-1);sfx('click',0.5)};$('#next').onclick=()=>{go(at+1);sfx('click',0.5)};
addEventListener('keydown',e=>{if(e.target.type==='range')return;if(e.key==='ArrowRight')go(at+1);if(e.key==='ArrowLeft')go(at-1)});
{const t=$('#ttl'),up=()=>{const h=$('h2',box);t.textContent=h?h.textContent:''};new MutationObserver(up).observe(box,{childList:true,subtree:true,characterData:true});up()}
go(0,true);return{go,scenes:()=>ORD.length};
}
