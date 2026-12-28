import {normalise} from './wrapped-model.js';
import {readCode, showCode} from './wrapped-code.js';
import * as ART from './wrapped-art.js';
import {BLOCKS, INVENTORY, ITEMS} from './wrapped-icons.js';

// The link looks like /wrapped/#<code>. A fragment is never sent in the page request or in a referrer.
const ICONS = '/assets/market/minecraft/vanilla/textures/';
const gate = document.getElementById('gate');
const say = text => { document.getElementById('gate-text').textContent = text; };
const form = document.getElementById('gate-form');
const box = document.getElementById('gate-code');
const FORMAT = 'That is not a full code. Codes have 12 letters and numbers, like ABCD-EFGH-JKLM, and never use 0, O, 1 or I.';

function askForCode(text, wrong = false) {
  form.hidden = false;
  box.setAttribute('aria-invalid', String(wrong));
  say(text);
  if (wrong) box.focus();
}

// The code goes into the fragment, never into a form request, so it stays out of URLs the server sees.
form.addEventListener('submit', event => {
  event.preventDefault();
  const code = readCode(box.value);
  if (!code) return askForCode(FORMAT, true);
  if (location.hash === `#${code}`) location.reload();
  else location.hash = code;
});

const picture = src => new Promise((resolve, reject) => {
  const image = new Image();
  image.onload = () => resolve(image);
  image.onerror = () => reject(new Error('Image did not load'));
  image.src = src;
});
const icon = id => INVENTORY.has(id) ? `${ICONS}generated/inventory/${id}.png` : ITEMS.has(id) ? `${ICONS}item/${id}.png` : ART.A.filled_map;

// Icons this player needs that are not bundled with the page, plus block textures for the mining chips.
function extraIcons(player) {
  const extra = {};
  for (const [id] of [...player.mined, ...player.pickedUp]) if (!ART.A[id]) extra[id] = icon(id);
  for (const [id] of player.mined) if (!ART.A[`t_${id}`]) extra[`t_${id}`] = BLOCKS.has(id) ? `${ICONS}block/${id}.png` : ART.A.t_dirt;
  return extra;
}

async function face(skin) {
  const image = await picture(skin), canvas = document.createElement('canvas'), unit = image.width / 64;
  canvas.width = canvas.height = 32;
  const context = canvas.getContext('2d');
  context.imageSmoothingEnabled = false;
  for (const x of [8, 40]) context.drawImage(image, x * unit, 8 * unit, 8 * unit, 8 * unit, 0, 0, 32, 32);
  return canvas.toDataURL();
}

async function open() {
  const typed = location.hash.slice(1);
  if (!typed) return askForCode('Run /wrapped on the server to get your code, then type it here.');
  let code = null;
  try { code = readCode(decodeURIComponent(typed)); } catch { /* A broken link is treated like a wrong code. */ }
  if (!code) return askForCode(FORMAT, true);
  box.value = showCode(code);
  let response;
  try {
    response = await fetch('/api/wrapped', {headers: {authorization: `Bearer ${code}`}, cache: 'no-store', credentials: 'omit'});
  } catch { return say('We could not reach the server. Check your connection and reload the page.'); }
  if (response.status === 404) return askForCode('We could not find that code. Check it against /wrapped on the server and try again.', true);
  if (!response.ok) return say('Wrapped is having trouble right now. Try again in a few minutes.');
  const player = normalise(await response.json());
  let skin = player.skin, head;
  try { head = await face(skin); } catch { skin = '/assets/wrapped/skins/steve.png'; player.slim = false; head = await face(skin); }
  const [story] = await Promise.all([import('./wrapped-story.js'), document.fonts.load('16px MC').catch(() => null)]);
  gate.remove();
  document.body.classList.remove('waiting');
  window.wrappedStory = story.start(player, {SKIN: skin, FACE: head, EXTRA: extraIcons(player)});
  const sounds = document.createElement('script');
  sounds.src = '/assets/wrapped/vendor/sounds.js';
  document.body.append(sounds);
}

addEventListener('hashchange', () => location.reload());
// The 3D player library is a deferred classic script, so it has run by the time the document is ready.
open().catch(error => { console.error('wrapped', error); say('Something went wrong opening your Wrapped. Reload to try again.'); });
