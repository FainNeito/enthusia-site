import {appendMarkup, authoredTemplate, replaceMarkup} from "./wrapped-dom.js";
import {plural, together} from "./wrapped-model.js";

export function makeWinterScenes(ctx){
const {$, A, HD, ME, TYPE, add, av, burst, calm, f, generation, im, later, page, ready, rp, say, sfx, works}=ctx;

return [
()=>{const r=page(authoredTemplate(["<h2 tabindex=\"-1\">Hold WinterFell</h2><div class=\"hill\" id=\"hl\"><i class=\"t\"></i><i class=\"t\"></i><i class=\"t\"></i><div class=\"boss\"><span id=\"bt\">Capture the hill</span><div><i></i></div></div><div class=\"av\" id=\"a\"></div></div><p id=\"hp\">Tap rivals to knock them off. Your timer pauses while they are on the hill.</p><div class=\"row\" id=\"kr\"><button class=\"btn\" id=\"ks\">Start</button></div>"])),h=$('#hl'),bar=$('.boss div i',h),a=$('#a'),F=['steve','alex','zuri','kai','noor','sunny','efe'],g=generation();av.in(a,'fight',{item:'netherite_sword'});let R=[],p=0,nx=300,n=0,auto=false,on=false,was=false,l=0;
const out=q=>{if(q.o)return;q.o=true;a.classList.toggle('fl',q.d>0);av.swing();sfx('sweep',0.5,rp());sfx('hurt',0.4,rp(),0.06);burst(q.e,'crit',8,6);q.e.style.setProperty('--k',-q.d);q.e.classList.add('out');setTimeout(()=>q.e.remove(),600);R=R.filter(x=>x!==q)};
const spawn=()=>{const d=n%2?-1:1,e=document.createElement('button');e.className='rv';e.setAttribute('aria-label','Rival, knock off');replaceMarkup(e, im('r_'+F[n++%F.length]));const q={e,d,x:d>0?3:97,t:0};e.onpointerdown=()=>out(q);e.onclick=()=>out(q);h.appendChild(e);R.push(q)};
const done=()=>{on=false;h.classList.remove('con');h.classList.add('dn');R.slice().forEach(out);$('h2',r).textContent='WinterFell captured';$('.tag',r)&&$('.tag',r).remove();sfx('challenge',0.7);works();av.do('win');a.classList.remove('fl');$('#hp').remove();$('#kr').remove();appendMarkup(r, authoredTemplate(["<div class=\"loot\">","</div>"], [['i_golden_helmet','Dec 12, first Guild KOTH','Kirky'],['war','Dec 13 to 14','Vibe, 3 wins'],['netherite_sword','Dec 13','Okay, 1 win']].map((x,i)=>authoredTemplate(["<div style=\"animation-delay:","ms\">","<span>","</span><b>","</b></div>"], i*150, im(x[0]), x[1], x[2]))));say(r,`And ${plural(ME.hills,'capture')} with your name on ${ME.hills===1?'it':'them'}.`);ready()};
$('#ks').onclick=()=>{on=true;l=performance.now();sfx('horn',0.6);$('#ks').remove();const b=add($('#kr'),authoredTemplate(["<button class=\"btn w sm\">Defend it for me</button>"]));b.onclick=()=>{auto=true;b.remove()};if(calm){done();return}requestAnimationFrame(loop)};
const rivalHeight=m=>m<19?114:m<31?76:m<43?38:0;
const updateRival=(q,dt)=>{
  q.t+=dt;q.x+=q.d*dt*0.017;const m=Math.abs(q.x-50);if(m<9)q.x=50-q.d*9;q.e.style.left=q.x+'%';q.e.style.bottom=rivalHeight(m)+'px';
  if(m>=19)return false;
  q.c=(q.c||0)+dt;if(auto&&q.c>220)out(q);
  return true;
};
const updateContest=c=>{
  if(c===was)return;
  was=c;h.classList.toggle('con',c);$('#bt').textContent=c?'Contested':'Capturing';
  if(c)sfx('hat',0.5,0.6);
};
const loop=t=>{
  if(g!==generation()||!on)return;
  const dt=Math.min(50,t-l);l=t;
  if((nx-=dt)<0&&R.length<4){spawn();nx=1050-p*350}
  const c=R.slice().map(q=>updateRival(q,dt)).some(Boolean);updateContest(c);
  if(!c){p=Math.min(1,p+dt/8500);bar.style.clipPath=`inset(0 ${100-p*100}% 0 0)`}
  if(p===1)done();else requestAnimationFrame(loop)
}},
()=>{const R='diamond experience_bottle golden_apple ender_pearl red_shulker_box diamond netherite_ingot enchanted_book firework_rocket heart_of_the_sea enchanted_book totem_of_undying emerald netherite_upgrade_smithing_template enchanted_book enchanted_book enchanted_book green_shulker_box heavy_core enchanted_book netherite_ingot diamond golden_apple elytra beacon'.split(' '),MISS=ME.missedDoors,r=page(authoredTemplate(["<p class=\"tag\">December 2026</p><h2 tabindex=\"-1\">Open your Advent doors</h2><div class=\"wall\" id=\"wl\">","</div><div class=\"duo\" id=\"du\"><div class=\"av s\" id=\"a\"></div><p class=\"say\">Tap any door</p></div>"], R.map((_,i)=>authoredTemplate(["<button aria-label=\"Door ","\">","</button>"], i+1, im('d'+(i+1)))))),D=[...r.querySelectorAll('.wall button')],col=getComputedStyle($('#wl')).gridTemplateColumns.split(' ').length;av.in($('#a'),'greet');let on=false;
$('#wl').onclick=e=>{const b=e.target.closest('button');if(!b||on)return;on=true;const c=D.indexOf(b),ds=(i)=>Math.hypot(i%col-c%col,(i/col|0)-(c/col|0)),O=D.map((_,i)=>i).sort((a,b)=>ds(a)-ds(b));av.do('talk');O.forEach((i,j)=>later(()=>{const d=D[i],m=MISS.includes(i);replaceMarkup(d, im(m?'missed':R[i]));d.classList.add(m?'miss':'open');d.setAttribute('aria-label',m?`Door ${i+1}, missed`:`Door ${i+1}, opened`);if(!m){sfx('door',0.3,rp());sfx('bell',0.22,0.7+j*0.045);burst(d,R[i],3,4);if(j%6===0)av.hold(R[i])}},j*110+(j?160:0)));
later(()=>{av.do('cheer');av.hold('beacon');sfx('level',0.5);works(0.5);$('#du .say').remove();appendMarkup(r, authoredTemplate(["<div class=\"loot\">","</div>"], [['d25','Advent doors',`${ME.doors} of 25`],['mint','Peppermints',`${ME.peppermints} of 25`],ME.santa&&['red_bundle','Secret Santa','Gift sent']].filter(Boolean).map((x,i)=>authoredTemplate(["<div style=\"animation-delay:","ms\">","<span>","</span><b>","</b></div>"], i*150, im(x[0]), x[1], x[2]))));say($('#du'),'Door 25 held a beacon.'+(ME.santa?' Who you gifted, and what, stays secret.':''));later(()=>av.do('talk'),2600);ready()},3000)}},
()=>{const K=together(ME),r=page(authoredTemplate(["<h2 tabindex=\"-1\">You did not do it alone</h2><div class=\"row\">","</div><div class=\"duo\" id=\"du\"><div class=\"av s\" id=\"a\"></div></div>"], K.map(k=>authoredTemplate(["<button class=\"flip\" aria-label=\"Reveal ","\">","<span>Tap</span></button>"], k[1], im('logo')))));av.in($('#a'),'greet');let n=0;[...r.querySelectorAll('.flip')].forEach((e,i)=>e.onclick=()=>{e.onclick=null;e.classList.add('turn');sfx('page',1,rp());av.do(K[i][0]==='war'?'fight':'talk');av.hold(K[i][0]);later(()=>{replaceMarkup(e, authoredTemplate(["","<b>","</b><span>","</span>"], im(K[i][0]), f(K[i][2]), K[i][1]));e.removeAttribute('aria-label');burst(e,K[i][0],8,6);if(++n===K.length){sfx('level',0.45,1,0.25);if(K[i][0]!=='war')av.do('cheer');say($('#du'),'Letters, guildmates and good words. The server runs on them.');ready()}},150)})},
()=>{const T=[['The Architect','grass_block'],['The Warlord','netherite_sword'],['The Postmaster','letter'],['The Miner','netherite_pickaxe'],['The Nomad','elytra'],['The Merchant','gold']],r=page(authoredTemplate(["<h2 tabindex=\"-1\">What kind of player are you?</h2><div class=\"duo\"><div class=\"av\" id=\"a\"></div>","</div><p class=\"type\" id=\"t\" aria-live=\"off\">? ? ?</p><button class=\"btn\" id=\"sp\">Spin</button>"], im("logo","ty")));av.in($('#a'),'idle');$('#sp').onclick=()=>{$('#sp').remove();av.do('spin');const t=$('#t');let i=0;const st=()=>{if(i<22&&!calm){t.textContent=T[i%T.length][0];$('.ty',r).src=HD[T[i%T.length][1]]||A[T[i%T.length][1]];av.hold(T[i%T.length][1]);sfx('hat',0.45,0.6+i*0.05);i++;later(st,55+i*i*0.75)}else{t.textContent=TYPE[0];sfx('challenge',0.7);$('.ty',r).src=HD[TYPE[1]]||A[TYPE[1]];av.wear(ME.type==='overseer'||ME.type==='nomad');av.do(ME.type==='overseer'?'hover':'cheer');av.hold(TYPE[1]);t.classList.add('pop');t.setAttribute('role','status');works();say(r,TYPE[2]);ready()}};st()}}
];
}
