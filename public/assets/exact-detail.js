const preview=()=>document.documentElement.hasAttribute('data-preview-root');
function clone(name){return document.getElementById('exact-detail-'+name).content.cloneNode(true);}
function date(value){return value?new Date(value).toLocaleDateString('en-US',{month:'long',day:'numeric'}):'To be announced';}
function overviewFacts(node,config){
  const panel=node.querySelector('.panel');panel.querySelector('p').textContent=config.public?.description??config.public?.summary??'';
  const facts=[config.public?.theme??'To be announced',(config.entries?.allowedTypes??[]).join(', '),'PNG or JPEG, up to 8 MB each','Sign in with Discord and link your Minecraft account'];panel.querySelectorAll(':scope>div').forEach((row,index)=>row.lastElementChild.textContent=facts[index]);
}
export function exactDetailOverview(competition){
  const node=clone('overview');if(preview()&&competition.visualVariant==='reference')return node;
  const config=competition.config??{};overviewFacts(node,config);
  const schedule=config.schedule??{};node.querySelectorAll('.tip>div').forEach((row,index)=>row.lastElementChild.textContent=[date(schedule.submissionsOpenAt),date(schedule.votingOpenAt),date(schedule.resultsPublishedAt)][index]);return node;
}
