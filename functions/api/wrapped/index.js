import {tokenHash, validToken, wrappedEnabled} from '../../lib/wrapped/access.js';
import {SAMPLES} from '../../lib/wrapped/samples.js';

const headers = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'private, no-store',
  vary: 'Authorization'
};
const reply = (body, status) => new Response(body, {status, headers});
const missing = () => reply('{"error":"not_found"}', 404);
const unavailable = () => reply('{"error":"unavailable"}', 503);

function sampleResponse(env, token) {
  if (env.WRAPPED_SAMPLES !== 'true' || !Object.hasOwn(SAMPLES, token)) return null;
  return Response.json(SAMPLES[token], {status: 200, headers});
}

async function lookupRecord(db, token) {
  if (!db) return unavailable();
  try {
    const hash = await tokenHash(token);
    const row = await db.prepare('SELECT record FROM wrapped_players WHERE token_hash = ?1').bind(hash).first();
    return row ? reply(row.record, 200) : missing();
  } catch {
    return unavailable();
  }
}

// The token arrives in a header, so it stays out of URLs and access logs. The database holds only its hash.
export async function onRequestGet({request, env}) {
  if (!wrappedEnabled(env)) return missing();
  const token = request.headers.get('authorization')?.match(/^Bearer (\S{1,80})$/)?.[1] ?? '';
  const sample = sampleResponse(env, token);
  if (sample) return sample;
  if (!validToken(token)) return missing();
  return lookupRecord(env.WRAPPED_DB, token);
}
