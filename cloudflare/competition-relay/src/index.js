import { competitionBridgeRoute } from "../../../functions/lib/competitions/bridge.js";

const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8", { fatal: true });
const MAX_REQUEST_BYTES = 65536;
const MAX_RESPONSE_BYTES = 262144;
const MAX_IN_FLIGHT = 16;
const TIMEOUT_MS = 4500;
const SIGNED_HEADERS = ["authorization", "content-type", "x-enthusia-timestamp", "x-enthusia-nonce", "x-enthusia-content-sha256", "x-enthusia-signature"];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const B64 = /^[A-Za-z0-9_-]+$/;
const json = (body, status) => new Response(JSON.stringify(body), {
  status, headers: {"content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff"}
});
const problem = (code, status) => json({error: code}, status);

function validSecret(value) {
  return typeof value === "string" && value.length >= 32 && !/REPLACE_WITH_|CHANGE_ME/i.test(value);
}

function configured(env) {
  const values = [env.RELAY_CONNECTOR_TOKEN, env.COMPETITION_BRIDGE_BEARER_TOKEN, env.COMPETITION_BRIDGE_HMAC_SECRET];
  return values.every(validSecret) && new Set(values).size === values.length;
}

async function key(secret) {
  return crypto.subtle.importKey("raw", encoder.encode(secret), {name:"HMAC", hash:"SHA-256"}, false, ["sign","verify"]);
}

async function authorized(headers, secret) {
  const value = headers.get("authorization");
  if (!value?.startsWith("Bearer ") || value.length > 1024) return false;
  const challenge = encoder.encode("competition-relay-token-v1");
  const signature = await crypto.subtle.sign("HMAC", await key(value.slice(7)), challenge);
  return crypto.subtle.verify("HMAC", await key(secret), signature, challenge);
}

async function connectorTag(token) {
  return "connector-" + b64(new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(token))));
}

function b64(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
}

function unb64(value, max) {
  if (typeof value !== "string" || !B64.test(value) || value.length > Math.ceil(max * 4 / 3)) throw Error("invalid encoding");
  const raw = atob(value.replace(/-/g,"+").replace(/_/g,"/"));
  const bytes = Uint8Array.from(raw, c => c.charCodeAt(0));
  if (bytes.length > max || b64(bytes) !== value) throw Error("invalid size or encoding");
  return bytes;
}

async function limitedBody(request, max) {
  if (Number(request.headers.get("content-length")) > max) throw Error("too large");
  const reader = request.body?.getReader();
  if (!reader) return new Uint8Array();
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const {done,value} = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > max) throw Error("too large");
      chunks.push(value);
    }
    const data = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) { data.set(chunk, offset); offset += chunk.byteLength; }
    return data;
  } finally {
    await reader.cancel().catch(() => {});
  }
}

async function signedRequest(request, path, env, bytes) {
  const headers = request.headers;
  if (!await authorized(headers, env.COMPETITION_BRIDGE_BEARER_TOKEN)) return false;
  const timestamp = headers.get("x-enthusia-timestamp");
  const nonce = headers.get("x-enthusia-nonce");
  const hash = headers.get("x-enthusia-content-sha256");
  const signature = headers.get("x-enthusia-signature");
  if (!/^\d{13}$/.test(timestamp ?? "") || Math.abs(Date.now() - Number(timestamp)) > 15000 || !UUID.test(nonce ?? "")) return false;
  if (hash !== b64(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)))) return false;
  try {
    const canonical = `POST\n${path}\n${timestamp}\n${nonce}\n${hash}`;
    return await crypto.subtle.verify("HMAC", await key(env.COMPETITION_BRIDGE_HMAC_SECRET), unb64(signature, 32), encoder.encode(canonical));
  } catch { return false; }
}

export default {
  async fetch(request, env) {
    if (!configured(env)) return problem("relay_not_configured", 503);
    const path = new URL(request.url).pathname;
    if (!await authorized(request.headers, path === "/v1/connector" ? env.RELAY_CONNECTOR_TOKEN : env.COMPETITION_BRIDGE_BEARER_TOKEN)) return problem("unauthorized", 401);
    // No proxy target, path, or account selection from the caller.
    return env.COMPETITION_RELAY.get(env.COMPETITION_RELAY.idFromName("competition-bridge-v1")).fetch(request);
  }
};

export class CompetitionRelay {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
    this.pending = new Map();
    // Idle heartbeat does not wake the hibernating object.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
  }

  async fetch(request) {
    if (!configured(this.env)) return problem("relay_not_configured", 503);
    const url = new URL(request.url);
    if (url.search || url.hash) return problem("invalid_target", 400);
    if (url.pathname === "/v1/connector") {
      if (request.method !== "GET" || request.headers.get("upgrade")?.toLowerCase() !== "websocket") return problem("upgrade_required", 426);
      if (!await authorized(request.headers, this.env.RELAY_CONNECTOR_TOKEN)) return problem("unauthorized", 401);
      const tag = await connectorTag(this.env.RELAY_CONNECTOR_TOKEN);
      // A reconnect invalidates old pending operations; no automatic request retry.
      for (const socket of this.ctx.getWebSockets("connector")) {
        this.failSocket(socket);
        try { socket.close(1012, "connector replaced"); } catch { /* disconnected */ }
      }
      const [client, server] = Object.values(new WebSocketPair());
      this.ctx.acceptWebSocket(server, ["connector", tag]);
      return new Response(null, {status:101, webSocket:client});
    }
    if (request.method !== "POST") return problem("method_not_allowed", 405);
    try { competitionBridgeRoute(url.pathname); }
    catch { return problem("unknown_route", 404); }
    if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") return problem("json_required", 415);
    // Authenticate the caller before reading the body.
    if (!await authorized(request.headers, this.env.COMPETITION_BRIDGE_BEARER_TOKEN)) return problem("unauthorized", 401);
    let bytes;
    try { bytes = await limitedBody(request, MAX_REQUEST_BYTES); }
    catch { return problem("request_too_large", 413); }
    if (!await signedRequest(request, url.pathname, this.env, bytes)) return problem("invalid_signature", 401);
    const sockets = this.ctx.getWebSockets(await connectorTag(this.env.RELAY_CONNECTOR_TOKEN)).filter(ws => ws.readyState === 1);
    const socket = sockets.at(-1);
    if (!socket) return problem("connector_offline", 503);
    if (this.pending.size >= MAX_IN_FLIGHT) return problem("relay_busy", 503);
    const id = crypto.randomUUID();
    const deadline = Date.now() + TIMEOUT_MS;
    const headers = Object.fromEntries(SIGNED_HEADERS.map(name => [name, request.headers.get(name)]));
    return new Promise(resolve => {
      const finish = (response) => {
        clearTimeout(timer);
        this.pending.delete(id);
        resolve(response);
      };
      const timer = setTimeout(() => finish(problem("operation_timeout", 504)), TIMEOUT_MS);
      this.pending.set(id, {socket, finish});
      try {
        socket.send(JSON.stringify({id, path:url.pathname, deadline, headers, body:b64(bytes)}));
      } catch {
        finish(problem("connector_offline", 503));
      }
    });
  }

  async webSocketMessage(socket, message) {
    if (typeof message !== "string" || message.length > Math.ceil(MAX_RESPONSE_BYTES * 4 / 3) + 1024) {
      this.failSocket(socket);
      try { socket.close(1009, "message too large"); } catch { /* disconnected */ }
      return;
    }
    let result;
    try { result = JSON.parse(message); } catch { return; }
    const pending = this.pending.get(result?.id);
    if (!pending || pending.socket !== socket) return; // Unknown, expired, or another connection.
    try {
      if (!Number.isInteger(result.status) || result.status < 200 || result.status > 599 || [204,205,304].includes(result.status)) throw Error("invalid status");
      const bytes = unb64(result.body, MAX_RESPONSE_BYTES);
      const hash = b64(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)));
      const canonical = `RESPONSE\n${result.id}\n${result.status}\n${hash}`;
      if (!await crypto.subtle.verify("HMAC", await key(this.env.COMPETITION_BRIDGE_HMAC_SECRET), unb64(result.signature, 32), encoder.encode(canonical))) throw Error("invalid response signature");
      if (this.pending.get(result.id) !== pending) return;
      const data = JSON.parse(decoder.decode(bytes));
      if (!data || typeof data !== "object" || Array.isArray(data)) throw Error("invalid body");
      pending.finish(new Response(bytes, {status: result.status, headers: {"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff"}}));
    } catch { if (this.pending.get(result.id) === pending) pending.finish(problem("invalid_connector_response", 502)); }
  }

  failSocket(socket) {
    for (const pending of this.pending.values()) {
      if (pending.socket === socket) pending.finish(problem("connector_disconnected", 503));
    }
  }

  webSocketClose(socket) { this.failSocket(socket); }
  webSocketError(socket) { this.failSocket(socket); }
}
