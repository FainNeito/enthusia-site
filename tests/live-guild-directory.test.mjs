import test from 'node:test';
import assert from 'node:assert/strict';
import {readLiveGuildDirectory,readPublicLeaderboardPlayers,resolvePublicGuildMembers,serverMemberNames,withLiveRosters} from '../functions/lib/live-guild-directory.js';

const env={GUILDS_DIRECTORY_API_URL:'https://guilds.example/api/community/guild-directory',GUILDS_API_BEARER:'test-secret'};
const revision='a'.repeat(64);
const entry=id=>({id,name:id});
const first={generatedAt:'2026-01-01T00:00:00Z',directoryRevision:revision,total:2,offset:0,nextOffset:1,entries:[entry('a')]};
const last={...first,offset:1,nextOffset:null,entries:[entry('b')]};

test('assembles a bounded directory and keeps credentials on the configured upstream',async()=>{
  const calls=[];
  const result=await readLiveGuildDirectory(env,async(url,options)=>{
    calls.push({url,options});return Response.json(calls.length===1?first:last);
  });
  assert.deepEqual(result.entries.map(x=>x.id),['a','b']);
  assert.equal(calls.length,2);assert.equal(calls[0].options.headers.Authorization,'Bearer test-secret');
  assert.equal(calls[0].options.redirect,'manual');assert.equal(new URL(calls[1].url).searchParams.get('offset'),'1');
  assert.equal(new URL(calls[0].url).searchParams.has('revision'),false);
  assert.equal(new URL(calls[1].url).searchParams.get('revision'),revision);
});

test('rejects changed revisions, duplicate identities, malformed paging, errors and insecure endpoints',async()=>{
  for (const changed of [
    {...last,directoryRevision:'b'.repeat(64)},
    {...last,generatedAt:'2026-01-01T00:00:01Z'},
    {...last,entries:[entry('a')]},
    {...last,entries:[entry('A')]},
    {...last,total:3},
    {...last,offset:2},
    {...last,nextOffset:2},
  ]) {
    let calls=0;
    assert.equal(await readLiveGuildDirectory(env,async()=>Response.json(++calls===1?first:changed)),null);
  }
  assert.equal(await readLiveGuildDirectory(env,async()=>{throw Error('offline');}),null);
  assert.equal(await readLiveGuildDirectory({...env,GUILDS_DIRECTORY_API_URL:'http://guilds.example/'},async()=>{throw Error('must not fetch');}),null);
  assert.equal(await readLiveGuildDirectory({...env,GUILDS_API_BEARER:''},async()=>{throw Error('must not fetch');}),null);
  assert.equal(await readLiveGuildDirectory(env,async()=>Response.json({...first,generatedAt:new Date(Date.now()+86400000).toISOString()})),null);
});

test('resolves roster names only when the complete roster has public player identities',()=>{
  const id='12345678-1234-1234-1234-123456789abc';
  const directory={entries:[{id:'guild',memberCount:1,memberUuids:[id]}]};
  assert.deepEqual(resolvePublicGuildMembers(directory,[{id,name:'Player'}]).entries[0].membersList,['Player']);
  assert.equal(resolvePublicGuildMembers(directory,[]).entries[0].membersList,undefined);
  assert.equal(resolvePublicGuildMembers({entries:[{id:'guild',memberCount:2,memberUuids:[id]}]},[{id,name:'Player'}]).entries[0].membersList,undefined);
  assert.equal(resolvePublicGuildMembers({entries:[{id:'guild',memberCount:2,memberUuids:[id,id]}]},[{id,name:'Player'}]).entries[0].membersList,undefined);
  assert.equal(resolvePublicGuildMembers(directory,[{id,name:'Player'},{id,name:'Other'}]).entries[0].membersList,undefined);
});

test('uses only recent public leaderboard identities and sends no private credentials',async()=>{
  const id='12345678-1234-1234-1234-123456789abc';let seen;
  const fetcher=async(url,options)=>{seen={url,options};return Response.json({generatedAt:new Date().toISOString(),players:[{uuid:id,username:'Player',private:'omit'}]});};
  assert.deepEqual(await readPublicLeaderboardPlayers(fetcher),[{id,name:'Player'}]);
  assert.equal(seen.options.headers.Authorization,undefined);assert.equal(seen.options.redirect,'manual');
  assert.deepEqual(await readPublicLeaderboardPlayers(async()=>Response.json({generatedAt:'2020-01-01T00:00:00Z',players:[{uuid:id,username:'Player'}]})),[]);
});

const [boss,zed,amy,stranger]=[1,2,3,4].map(n=>'00000000-0000-4000-8000-00000000000'+n);
const names=[{id:boss,name:'Boss'},{id:zed,name:'zed'},{id:amy,name:'Amy'}];
const rank=(name,priority,memberUuids)=>({name,priority,memberUuids});
const roster=(memberUuids,memberRanks,players=names,saved=[])=>resolvePublicGuildMembers({entries:[{id:'guild',memberCount:memberUuids.length,memberUuids,memberRanks}]},players,saved).entries[0];

test('live ranks list current holders in order and only count members without a public name',()=>{
  const {liveRoster}=roster([boss,zed,amy,stranger],[rank('Member',2,[zed,amy.toUpperCase(),stranger]),rank('Elder',1,[]),rank('Owner',0,[boss])]);
  assert.deepEqual(liveRoster.rankGroups,[{name:'Owner',priority:0,members:['Boss']},{name:'Elder',priority:1,members:[]},{name:'Member',priority:2,members:['Amy','zed']}]);
  assert.deepEqual(liveRoster.membersList,['Boss','Amy','zed']);assert.equal(liveRoster.membersUnnamed,1);
  assert.equal(JSON.stringify(liveRoster).includes(stranger),false);
  assert.deepEqual(roster([boss,zed],[rank('Owner',0,[boss])]).liveRoster.rankGroups.at(-1),{name:'Rank unavailable',priority:null,members:['zed']});
});
test('missing or malformed live ranks are ignored as a whole',()=>{
  for(const ranks of [undefined,null,[],[rank('Owner',0,[stranger])],[rank('Owner',0,[boss,boss])],[rank('',0,[boss])],[rank('Owner',-1,[boss])],[rank('Owner',0,null)],[null]])
    assert.equal(roster([boss],ranks).liveRoster,null);
  assert.equal(roster([boss,boss],[rank('Owner',0,[boss])]).liveRoster,null);
});
test('the saved roster names players the fresh sources do not list, and a fresh name wins',()=>{
  assert.deepEqual(roster([boss,stranger],undefined,[{id:boss,name:'Renamed'}],[[boss,'Boss'],[stranger,'Newcomer']]).membersList,['Renamed','Newcomer']);
});
test('a feed cannot supply names or groups of its own',()=>{
  const entry={id:'guild',name:'Guild',memberCount:1,memberUuids:[stranger],liveRoster:{rankGroups:[{name:'x',members:['Private']}]}};
  const {entries}=resolvePublicGuildMembers({entries:[entry]},names);
  assert.deepEqual(withLiveRosters({items:[{id:'guild'}]},entries).items,[{id:'guild'}]);
});
test('names the server sends win over older ones, and only for that guild\'s own members',()=>{
  const ranks=[rank('Owner',0,[boss]),rank('Member',1,[zed,stranger])];
  const entry={id:'guild',memberCount:3,memberUuids:[boss,zed,stranger],memberRanks:ranks,memberNames:{[boss.toUpperCase()]:'Renamed',[stranger]:'*New_Bedrock',[amy]:'NotAMember'}};
  const {liveRoster}=resolvePublicGuildMembers({entries:[entry]},[...names,{id:boss,name:'Other'}]).entries[0];
  assert.deepEqual(liveRoster.membersList,['Renamed','*New_Bedrock','zed']);assert.equal(liveRoster.membersUnnamed,undefined);
  assert.deepEqual([...serverMemberNames({entries:[entry]}).keys()],[boss,stranger]);
});
test('unusable server names are ignored one by one',()=>{
  for(const memberNames of [null,'x',['Boss'],{[boss]:'<b>x</b>'},{[boss]:'two words'},{[boss]:''},{[boss]:7},{[boss]:'x'.repeat(30)}])
    assert.equal(serverMemberNames({entries:[{memberCount:1,memberUuids:[boss],memberNames}]}).size,0);
  assert.equal(serverMemberNames({entries:[{memberCount:2,memberUuids:[boss],memberNames:{[boss]:'Boss'}}]}).size,0);
  assert.equal(serverMemberNames(null).size,0);
});
