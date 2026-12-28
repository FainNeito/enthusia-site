import { Miniflare } from "miniflare";
import { spawn, spawnSync } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { delimiter, resolve, join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { createHmac, createHash } from "node:crypto";
import { signedCompetitionBridgeRequest } from "../../functions/lib/competitions/bridge.js";

const root = fileURLToPath(new URL("../../", import.meta.url));
const jar = resolve(process.argv[2] ?? join(root,"minecraft/competition-bridge/target/competition-bridge-1.0.0-SNAPSHOT.jar"));
const directory = await mkdtemp(join(tmpdir(),"competition-relay-contract-"));
const java = name => process.env.JAVA_HOME ? join(process.env.JAVA_HOME,"bin",name+(process.platform==="win32"?".exe":"")) : name;
const source = join(root,"scripts/competition-relay-contract/network/enthusia/competitions/bridge/VerifyOutboundRelay.java");
const b="b".repeat(48), h="h".repeat(48), c="c".repeat(48);
const mf = new Miniflare({
  modules:true, modulesRules:[{type:"ESModule",include:["**/*.js"]}],
  scriptPath:fileURLToPath(new URL("./test-edge.js",import.meta.url)), modulesRoot:root,
  compatibilityDate:"2026-07-30", durableObjects:{COMPETITION_RELAY:{className:"CompetitionRelay",useSQLite:true}},
  bindings:{RELAY_CONNECTOR_TOKEN:c,COMPETITION_BRIDGE_BEARER_TOKEN:b,COMPETITION_BRIDGE_HMAC_SECRET:h},
  host:"127.0.0.1",port:0
});
const original=globalThis.fetch;
const env={COMPETITION_BRIDGE_ORIGIN:"https://relay.test",COMPETITION_BRIDGE_BEARER_TOKEN:b,COMPETITION_BRIDGE_HMAC_SECRET:h,COMPETITION_BRIDGE_ACCESS_REQUIRED:"true",COMPETITION_BRIDGE_ACCESS_CLIENT_ID:"site.access",COMPETITION_BRIDGE_ACCESS_CLIENT_SECRET:"s".repeat(48)};
const delay=ms=>new Promise(r=>setTimeout(r,ms));
let last;
globalThis.fetch=async(url,options)=>{
  if(new URL(url).hostname!=="relay.test") return original(url,options);
  last={url,method:options.method,headers:{...options.headers},body:options.body};
  return mf.dispatchFetch(url,{method:options.method,headers:options.headers,body:options.body});
};
const path="/v1/competitions/player-lookup";
const send=(payload={minecraftName:"Fixture"})=>signedCompetitionBridgeRequest(env,path,payload);
const connect=async(token=c)=>mf.dispatchFetch("http://localhost/v1/connector",{headers:{upgrade:"websocket",authorization:"Bearer "+token,"CF-Access-Client-Id":"connector.access","CF-Access-Client-Secret":"a".repeat(48)}});
let child;
try {
  const compiled=spawnSync(java("javac"),["-cp",jar,"-d",directory,source],{encoding:"utf8",timeout:30000});
  assert.equal(compiled.status,0,compiled.stderr || compiled.error?.message);
  const url=await mf.ready;
  const endpoint=String(url).replace("http:","ws:")+"v1/connector";
  assert.equal((await mf.dispatchFetch("http://localhost/v1/connector",{headers:{upgrade:"websocket",authorization:"Bearer "+c}})).status,403);
  assert.equal((await connect(b)).status,401);
  assert.equal((await send()).status,503);
  child=spawn(java("java"),["-cp",jar+delimiter+directory,"network.enthusia.competitions.bridge.VerifyOutboundRelay",endpoint,directory],{stdio:["pipe","pipe","pipe"]});
  let stdout="",stderr="";
  child.stdout.on("data",data=>{stdout+=data;process.stdout.write(data)});
  child.stderr.on("data",data=>{stderr+=data;process.stderr.write(data)});
  for(let i=0;i<150&&!stdout.includes("RELAY_READY")&&child.exitCode===null;i++) await delay(100);
  assert.ok(stdout.includes("RELAY_READY"),stderr);
  for(const route of ["/v1/competitions/player-lookup","/v1/competitions/player-context","/v1/competitions/guild-members",
    "/v1/competitions/rewards/deliver","/v1/competitions/notifications/submission","/v1/competitions/notifications/contributor",
    "/v1/competitions/link/register","/v1/competitions/link/status","/v1/competitions/link/consume"]) {
    const payload={synthetic:"é 🌻",path:route};
    const r=await signedCompetitionBridgeRequest(env,route,payload);
    assert.equal(r.status,200,route);
    assert.deepEqual(await r.json(),payload);
  }
  const replay=await mf.dispatchFetch(last.url,{method:last.method,headers:last.headers,body:last.body});
  assert.equal(replay.status,409);assert.equal((await replay.json()).error,"replayed_nonce");
  assert.equal((await mf.dispatchFetch(last.url,{method:last.method,headers:last.headers,body:"{}"})).status,401);
  assert.equal((await mf.dispatchFetch("https://relay.test/v1/not-real",{method:"POST",headers:last.headers,body:last.body})).status,404);
  assert.equal((await send({oversized:"a".repeat(65536)})).status,413);
  assert.equal(stdout.split("HANDLED ").length-1,9);

  // Replacing/disconnecting the peer cannot trigger queued operations later.
  const replacement=await connect(); const replaceSocket=replacement.webSocket; replaceSocket.accept();
  replaceSocket.close(1000,"reconnect fixture");
  for(let i=0;i<120&&stderr.split("connected (outbound)").length<3;i++) await delay(100);
  // Native readiness log is on stderr; verify a fresh operation reaches the same Java process.
  const recovered=await send({synthetic:"reconnected"});
  assert.equal(recovered.status,200,stderr);
  assert.deepEqual(await recovered.json(),{synthetic:"reconnected"});
  child.stdin.end();await new Promise(resolveExit=>child.once("exit",resolveExit));child=null;

  const responder=await connect();assert.equal(responder.status,101);
  const ws=responder.webSocket;ws.accept();
  const next=()=>new Promise(r=>ws.addEventListener("message",event=>r(JSON.parse(event.data)),{once:true}));
  let frame=next(), pending=send(), req=await frame;
  const body=Buffer.from(JSON.stringify({fixture:true}));
  const signed=(id,bytes,status=200)=>({id,status,body:bytes.toString("base64url"),
    signature:createHmac("sha256",h).update("RESPONSE\n"+id+"\n"+status+"\n"+createHash("sha256").update(bytes).digest("base64url")).digest("base64url")});
  // The Minecraft host's clock may differ from Cloudflare's, so no wall-clock deadline is sent.
  assert.deepEqual(Object.keys(req).sort(),["body","headers","id","path"]);
  ws.send(JSON.stringify({...signed(req.id,body),signature:"A".repeat(43)}));
  assert.equal((await pending).status,502);
  frame=next();pending=send();req=await frame;
  ws.send(JSON.stringify(signed(req.id,body)));assert.equal((await pending).status,200);
  frame=next();pending=send();await frame;
  ws.close(1000,"fixture disconnected");assert.equal((await pending).status,503);
  const timeoutRes=await connect();const ws2=timeoutRes.webSocket;ws2.accept();
  const unresponded=send();const received=await new Promise(r=>ws2.addEventListener("message",e=>r(JSON.parse(e.data)),{once:true}));
  assert.equal((await unresponded).status,504);
  ws2.send(JSON.stringify(signed(received.id,body)));await delay(50);
  const fresh=send();const freshReq=await new Promise(r=>ws2.addEventListener("message",e=>r(JSON.parse(e.data)),{once:true}));
  ws2.send(JSON.stringify(signed(freshReq.id,body)));assert.equal((await fresh).status,200);
  ws2.close(1000,"done");
  console.log("PASS: nine routes, real Java connector and durable nonce verification, wrong token, offline, tamper, replay, unknown route, oversized request, reconnect, forged response, disconnect, timeout and late response.");
} finally {
  globalThis.fetch=original;
  if(child && child.exitCode === null && child.signalCode === null) {
    const exited = new Promise(r=>child.once("exit",r));
    child.stdin.end();child.kill();await exited;
  }
  await mf.dispose();
  assert.equal(dirname(directory),resolve(tmpdir()));
  await rm(directory,{recursive:true,force:true});
}
