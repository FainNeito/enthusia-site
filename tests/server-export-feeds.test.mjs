import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {handleCommunity} from '../functions/lib/community/service.js';
import {storeMirror} from '../functions/lib/koth-storage.js';
import {guildQuestPreview} from '../scripts/guild-quests-preview-data.mjs';

const secret='w'.repeat(32), path='/api/community/ingest';
let nonces=0;

function bucket(){
  const files=new Map();
  let version=0;
  return {
    get:async key=>files.get(key)??null,
    put:async(key,body,{onlyIf}={})=>{
      const current=files.get(key);
      if(onlyIf?.etagMatches&&current?.etag!==onlyIf.etagMatches)return null;
      if(onlyIf?.etagDoesNotMatch&&current)return null;
      files.set(key,{etag:String(++version),json:async()=>JSON.parse(body)});
      return files.get(key);
    }
  };
}
const noDatabase={prepare(){throw new Error('D1 must not be needed');}};
const site=()=>({EVENTS_DATA:bucket(),COMMUNITY_DB:noDatabase,WARZONE_INGEST_SECRET:secret});

function send(env,input,{key=secret,nonce='server-export-'+String(++nonces).padStart(4,'0')}={}){
  const body=JSON.stringify(input),time=String(Date.now());
  const signature=createHmac('sha256',key).update([time,nonce,path,body].join('\n')).digest('hex');
  return handleCommunity({env,params:{path:'ingest'},request:new Request('https://enthusia.info'+path,{method:'POST',body,headers:{
    'content-type':'application/json','x-enthusia-timestamp':time,'x-enthusia-nonce':nonce,'x-enthusia-signature':signature}})});
}
async function read(env,kind){
  const response=await handleCommunity({env,params:{path:kind},request:new Request('https://enthusia.info/api/community/'+kind)});
  assert.equal(response.status,200);
  return response.json();
}
const ago=minutes=>new Date(Date.now()-minutes*60000).toISOString();
const bounty=(name,gold)=>({id:'156a13b8-807e-427f-a328-b31fb100bece',name,gold,state:'open',setter:'private-setter'});
const bounties=(generatedAt,...items)=>({kind:'bounties',schemaVersion:1,generatedAt,limited:true,source:'server_export',items});
const votes=(generatedAt,items,history=[])=>({kind:'monthly-votes',generatedAt,month:generatedAt.slice(0,7),items,history});

test('a signed bounty delivery replaces the old saved copy',async()=>{
  const env=site();
  await storeMirror(env.EVENTS_DATA,'bounties',bounties(ago(20000),bounty('Old',10)),'old-copy');
  assert.equal((await read(env,'bounties')).stale,true);
  assert.equal((await send(env,bounties(ago(0),bounty('*Fains_Mom',150.5)))).status,200);
  const page=await read(env,'bounties');
  assert.equal(page.stale,false);
  assert.deepEqual(page.items.map(row=>[row.name,row.gold]),[['*Fains_Mom',150.5]]);
  assert.doesNotMatch(JSON.stringify(page),/private-setter|receipts/);
  assert.equal((await send(env,bounties(ago(0)))).status,200);
  assert.deepEqual((await read(env,'bounties')).items,[],'claimed bounties leave the page');
});

test('a signed vote delivery updates this month and keeps earlier months',async()=>{
  const env=site(),now=new Date(Date.now()-1000).toISOString();
  const history=[{month:'2026-01',items:[{name:'Earlier',votes:9}]}];
  assert.equal((await send(env,votes(now,[{name:'Timbob82',votes:46}],history))).status,200);
  const page=await read(env,'monthly-votes');
  assert.equal(page.stale,false);
  assert.deepEqual(page.items,[{name:'Timbob82',votes:46}]);
  assert.deepEqual(page.history,history);
});

test('the community key retains bounty access but cannot publish monthly votes',async()=>{
  const communityKey='c'.repeat(32), env={...site(),COMMUNITY_INGEST_SECRET:communityKey};
  const now=new Date(Date.now()-1000).toISOString();
  assert.equal((await send(env,bounties(now,bounty('Public',10)),{key:communityKey})).status,200);
  assert.equal((await send(env,votes(now,[{name:'InvalidWriter',votes:99}]),{key:communityKey})).status,401);
  assert.equal((await send(env,votes(now,[{name:'AuthorizedWriter',votes:5}]))).status,200);
  assert.deepEqual((await read(env,'monthly-votes')).items,[{name:'AuthorizedWriter',votes:5}]);
});

test('signed guild quests keep using D1 with a mirror bucket present',async()=>{
  const queries=[];
  const db={
    prepare(query){return {bind(...args){return {query,args};}};},
    async batch(statements){queries.push(...statements);return statements.map(()=>({meta:{changes:1}}));}
  };
  const communityKey='c'.repeat(32),env={...site(),COMMUNITY_DB:db,COMMUNITY_INGEST_SECRET:communityKey};
  const input=guildQuestPreview();
  assert.equal((await send(env,input,{key:communityKey})).status,200);
  assert.equal(queries.length,3);
  assert.match(queries[0].query,/INSERT INTO community_nonces/);
  assert.match(queries[1].query,/INSERT INTO community_snapshots/);
  assert.equal(queries[1].args[0],'guildquests');
  assert.equal(await env.EVENTS_DATA.get('community/guildquests.json'),null);
});

test('existing OIDC guild quest and vote mirrors still reach R2',async()=>{
  const algorithm={name:'RSASSA-PKCS1-v1_5',hash:'SHA-256',modulusLength:2048,publicExponent:new Uint8Array([1,0,1])};
  const keys=await crypto.subtle.generateKey(algorithm,true,['sign','verify']);
  const jwk=await crypto.subtle.exportKey('jwk',keys.publicKey);
  const realFetch=globalThis.fetch;
  const env=site();
  const now=Math.floor(Date.now()/1000);
  const encode=value=>Buffer.from(JSON.stringify(value)).toString('base64url');
  async function oidcSend(input,workflow){
    const claims={iss:'https://token.actions.githubusercontent.com',aud:'https://enthusia.info/api/community/ingest/'+input.kind,
      repository_id:'1321388518',repository_owner_id:'208424056',workflow_ref:'wsg138/Enthusia-Server/.github/workflows/'+workflow+'.yml@refs/heads/main',
      ref:'refs/heads/main',event_name:'schedule',iat:now,nbf:now,exp:now+300,jti:'unit-test-oidc-nonce-'+input.kind};
    const content=encode({alg:'RS256',kid:'unit'})+'.'+encode(claims);
    const signature=Buffer.from(await crypto.subtle.sign(algorithm,keys.privateKey,Buffer.from(content))).toString('base64url');
    return handleCommunity({env,params:{path:'ingest'},request:new Request('https://enthusia.info'+path,{method:'POST',body:JSON.stringify(input),headers:{
      'content-type':'application/json',authorization:'Bearer '+content+'.'+signature}})});
  }
  globalThis.fetch=async(url,options)=>{
    assert.equal(url,'https://token.actions.githubusercontent.com/.well-known/jwks');
    assert.equal(options.redirect,'manual');
    return Response.json({keys:[{...jwk,kid:'unit'}]});
  };
  try{
    assert.equal((await oidcSend(guildQuestPreview(),'community-feed-sync')).status,200);
    assert.ok(await env.EVENTS_DATA.get('community/guildquests.json'));
    const vote=votes(new Date().toISOString(),[{name:'MirrorWriter',votes:8}]);
    assert.equal((await oidcSend(vote,'monthly-vote-sync')).status,200);
    assert.deepEqual((await read(env,'monthly-votes')).items,vote.items);
  }finally{globalThis.fetch=realFetch;}
});

test('wrong keys, repeats and older deliveries are refused',async()=>{
  const env=site();
  assert.equal((await send(env,bounties(ago(1)),{key:'x'.repeat(32)})).status,401);
  assert.equal((await send(env,bounties(ago(5),bounty('A',1)),{nonce:'server-export-once'})).status,200);
  assert.equal((await send(env,bounties(ago(4),bounty('B',1)),{nonce:'server-export-once'})).status,409);
  assert.equal((await send(env,bounties(ago(9),bounty('C',1)))).status,409);
  assert.deepEqual((await read(env,'bounties')).items.map(row=>row.name),['A']);
});
