// Optional authenticated producer. Never forward browser credentials or follow redirects.
export function directoryHeaders(env){
  const headers={Accept:'application/json',Authorization:'Bearer '+env.GUILDS_API_BEARER};
  if(env.CF_ACCESS_CLIENT_ID&&env.CF_ACCESS_CLIENT_SECRET){headers['CF-Access-Client-Id']=env.CF_ACCESS_CLIENT_ID;headers['CF-Access-Client-Secret']=env.CF_ACCESS_CLIENT_SECRET;}
  return headers;
}
export function guildDirectoryRequest(env) {
  const endpoint=env.GUILDS_DIRECTORY_API_URL || env.GUILDS_DIRECTORY_DEFAULT_URL;
  if (!endpoint || !env.GUILDS_API_BEARER) return null;
  try {
    const url=new URL(endpoint);
    if(url.protocol!=='https:'||url.username||url.password)return null;
    return {url,headers:directoryHeaders(env)};
  } catch {return null;}
}
function validDirectoryTimestamp(data){
  const stamp=Date.parse(data.generatedAt);
  return Number.isFinite(stamp)&&stamp<=Date.now()+300000&&/^[0-9a-f]{64}$/.test(data.directoryRevision);
}
function validDirectoryShape(data,state){
  return Number.isInteger(data.total)&&data.total>=0&&data.total<=1000&&data.offset===state.offset&&Array.isArray(data.entries)&&data.entries.length<=50;
}
function validDirectorySequence(data,state){
  return state.revision===null||(state.revision===data.directoryRevision&&state.total===data.total&&state.generatedAt===data.generatedAt);
}
function validDirectoryPage(data,state){
  return validDirectoryTimestamp(data)&&validDirectoryShape(data,state)&&validDirectorySequence(data,state);
}
function collectDirectoryEntries(data,state){
  for(const entry of data.entries){
    if(!entry||typeof entry.id!=='string')return false;
    const id=entry.id.toLowerCase();
    if(state.ids.has(id))return false;
    state.ids.add(id);state.entries.push(entry);
  }
  return true;
}
function acceptDirectoryPage(data,state){
  if(!validDirectoryPage(data,state)||!collectDirectoryEntries(data,state))return 'invalid';
  state.revision=data.directoryRevision;state.total=data.total;state.generatedAt=data.generatedAt;
  const expected=state.offset+data.entries.length;
  if(data.nextOffset==null)return expected===state.total?'complete':'invalid';
  if(data.entries.length===0||data.nextOffset!==expected||expected>=state.total)return 'invalid';
  state.offset=expected;return 'next';
}
async function fetchDirectoryPage(request,fetchImpl){
  const response=await fetchImpl(request.url.toString(),{headers:request.headers,redirect:'manual',signal:globalThis.AbortSignal.timeout(5000)});
  if(!response.ok)throw new Error('upstream_http_'+response.status);
  return response.json();
}
export async function readLiveGuildDirectory(env,fetchImpl=fetch){
  const request=guildDirectoryRequest(env);
  if(!request){
    if(env.GUILDS_DIRECTORY_API_URL || env.GUILDS_DIRECTORY_DEFAULT_URL)console.warn('Guild directory credentials or configuration unavailable');
    return null;
  }
  const state={entries:[],ids:new Set(),offset:0,revision:null,total:null,generatedAt:null};
  try {
    for(let page=0;page<20;page++){
      request.url.searchParams.set('offset',String(state.offset));request.url.searchParams.set('limit','50');
      if(state.revision!==null)request.url.searchParams.set('revision',state.revision);
      const status=acceptDirectoryPage(await fetchDirectoryPage(request,fetchImpl),state);
      if(status==='invalid'){
        console.warn('Guild directory returned an inconsistent page');
        return null;
      }
      if(status==='complete')return {entries:state.entries,generatedAt:state.generatedAt};
    }
  } catch (error) {
    const httpStatus=/^upstream_http_(\d{3})$/.exec(error?.message)?.[1];
    console.warn('Guild directory request failed', {httpStatus:httpStatus??null, category:error?.name==='TimeoutError'?'timeout':'upstream'});
    return null;
  }
  return null;
}
function validPlayerBoard(data){
  const stamp=Date.parse(data.generatedAt);
  return Number.isFinite(stamp)&&stamp<=Date.now()+300000&&Date.now()-stamp<=900000&&Array.isArray(data.players)&&data.players.length<=1000;
}
function validPublicPlayer(player){
  return typeof player?.uuid==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(player.uuid)&&typeof player.username==='string'&&/^[A-Za-z0-9_]{3,16}$/.test(player.username);
}
export async function readPublicLeaderboardPlayers(fetchImpl=fetch){
  try {
    const response=await fetchImpl('https://enthusia.info/api/leaderboards/playtime-active-all',{
      headers:{Accept:'application/json'},redirect:'manual',signal:globalThis.AbortSignal.timeout(3000)
    });
    if(!response.ok)return [];
    const data=await response.json();
    if(!validPlayerBoard(data))return [];
    return data.players.filter(validPublicPlayer).map(player=>({id:player.uuid,name:player.username}));
  } catch {return [];}
}

const PLAYER_ID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PLAYER_NAME=/^[*.]?[A-Za-z0-9_]{1,24}$/;
const byName=(left,right)=>left.localeCompare(right,'en-US',{sensitivity:'base'});

// Current names the server sends for a guild's own members. Anything else in the list is ignored.
export function serverMemberNames(directory){
  const names=new Map();
  for (const entry of directory?.entries??[]) {
    const sent=entry.memberNames, ids=memberIds(entry);
    if (!ids || !sent || typeof sent!=='object' || Array.isArray(sent)) continue;
    for (const [id,name] of Object.entries(sent))
      if (ids.has(id.toLowerCase()) && typeof name==='string' && PLAYER_NAME.test(name)) names.set(id.toLowerCase(),name);
  }
  return names;
}
// Names the website already publishes, used where the server sent none. The saved roster fills in players the fresher sources do not list.
function publicNames(players,savedRoster){
  const known=new Map(), conflicts=new Set();
  for (const player of players) {
    if (typeof player?.id==='string' && typeof player.name==='string' && player.name.trim()) {
      const key=player.id.toLowerCase();
      if (known.has(key) && known.get(key)!==player.name) conflicts.add(key);
      known.set(key,player.name);
    }
  }
  for (const [id,name] of savedRoster) if (!known.has(id.toLowerCase())) known.set(id.toLowerCase(),name);
  for (const id of conflicts) known.delete(id);
  return known;
}
function memberIds(entry){
  const ids=entry.memberUuids;
  if (!Array.isArray(ids) || ids.length>200 || ids.length!==entry.memberCount || ids.some(id=>typeof id!=='string' || !PLAYER_ID.test(id))) return null;
  const unique=new Set(ids.map(id=>id.toLowerCase()));
  return unique.size===ids.length ? unique : null;
}
function validRank(rank){
  return typeof rank?.name==='string' && rank.name.trim() && rank.name.length<=48 && Number.isInteger(rank.priority) &&
    rank.priority>=0 && rank.priority<=1000 && Array.isArray(rank.memberUuids);
}
// The plugin's own ranks. A malformed list is ignored as a whole; members without a known name are only counted.
function liveRoster(ranks,ids,known){
  if (!Array.isArray(ranks) || !ranks.length || ranks.length>50 || !ranks.every(validRank)) return null;
  const left=new Set(ids), named=list=>list.filter(id=>known.has(id)).map(id=>known.get(id)).sort(byName);
  const rankGroups=[];
  for (const rank of ranks) {
    const holders=rank.memberUuids.map(id=>String(id).toLowerCase());
    if (!holders.every(id=>left.delete(id))) return null;
    rankGroups.push({name:rank.name.trim(),priority:rank.priority,members:named(holders)});
  }
  rankGroups.sort((first,second)=>first.priority-second.priority);
  if (left.size) rankGroups.push({name:'Rank unavailable',priority:null,members:named([...left])});
  const membersList=rankGroups.flatMap(group=>group.members), unnamed=ids.size-membersList.length;
  return {rankGroups,membersList,rosterLive:true,...(unnamed ? {membersUnnamed:unnamed} : {})};
}
// Without live ranks, an incomplete or malformed roster remains unavailable instead of looking complete.
export function resolvePublicGuildMembers(directory, players, savedRoster=[]) {
  const known=new Map([...publicNames(players,savedRoster),...serverMemberNames(directory)]);
  return {...directory,entries:directory.entries.map(entry=>{
    const ids=memberIds(entry), complete=ids && [...ids].every(id=>known.has(id));
    return {...entry,liveRoster:ids && liveRoster(entry.memberRanks,ids,known),
      ...(complete ? {membersList:[...ids].map(id=>known.get(id))} : {})};
  })};
}
export function withLiveRosters(projected, entries) {
  return {...projected,items:projected.items.map((guild,index)=>({...guild,...entries[index].liveRoster}))};
}
