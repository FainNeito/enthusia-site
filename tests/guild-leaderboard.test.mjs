import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const source=readFileSync(new URL('../public/assets/page-leaderboards.js',import.meta.url),'utf8');
const board={id:'guilds',mode:'guild'};
function boards(answer){
  const window={};
  const document={readyState:'complete',querySelector:()=>({src:'https://site.example/assets/page-leaderboards.js'}),querySelectorAll:()=>[]};
  vm.runInNewContext(source,{window,document,URL,URLSearchParams,Intl,fetch:async path=>answer(path)});
  return window.EnthusiaBoards;
}
const feed={entries:[{name:'Vibe',level:100,memberCount:26},{name:'Returned',level:61,prestige:1,memberCount:2},{name:'Solo',level:94,memberCount:1}]};
const names=list=>Array.from(list,entry=>[entry.name,entry.value,entry.prestige]);

test('prestige guilds missing from the level feed are added once, at their full level',async()=>{
  const kit=boards(path=>Response.json(path.endsWith('prestige')
    ? {guilds:[{name:'Returned',tier:1,level:62,memberCount:3},{name:'Missing',tier:2,level:5,memberCount:4}]}
    : {items:[{name:'Solo',banner:{baseColor:'RED',patterns:[]}}]}));
  const all=await kit.complete(kit.entries(feed,board),board);
  assert.deepEqual(names(all),[['Missing','Level 205',2],['Returned','Level 162',1],['Vibe','Level 100',0],['Solo','Level 94',0]]);
  assert.equal(all[3].banner.baseColor,'RED');assert.equal(all[3].detail,'1 member');
});
test('the level feed still shows when the Hall and guild list are down, and player boards never ask for them',async()=>{
  const kit=boards(()=>{throw new Error('offline');});
  const own=kit.entries(feed,board);
  assert.deepEqual(names(await kit.complete(own,board)),[['Returned','Level 161',1],['Vibe','Level 100',0],['Solo','Level 94',0]]);
  const players=[{name:'A',value:'1h'}];
  assert.equal(await kit.complete(players,{mode:'player'}),players);
});
