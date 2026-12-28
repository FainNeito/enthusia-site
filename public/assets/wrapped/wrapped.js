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

function icon(id) {
  if (INVENTORY.has(id)) return `${ICONS}generated/inventory/${id}.png`;
  if (ITEMS.has(id)) return `${ICONS}item/${id}.png`;
  return ART.A.filled_map;
}

function extraIcons(player) {
  const extra = Object.create(null);
  for (const [id] of [...player.mined, ...player.pickedUp]) if (!Object.hasOwn(ART.A, id)) extra[id] = icon(id);
  for (const [id] of player.mined) {
    const key = `t_${id}`;
    if (!Object.hasOwn(ART.A, key)) extra[key] = BLOCKS.has(id) ? `${ICONS}block/${id}.png` : ART.A.t_dirt;
  }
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

function codeFromFragment(fragment) {
  try { return readCode(decodeURIComponent(fragment)); }
  catch { return null; }
}

async function requestRecord(code) {
  let response;
  try {
    response = await fetch('/api/wrapped', {headers: {authorization: `Bearer ${code}`}, cache: 'no-store', credentials: 'omit'});
  } catch {
    say('We could not reach the server. Check your connection and reload the page.');
    return null;
  }
  if (response.status === 404) {
    askForCode('We could not find that code. Check it against /wrapped on the server and try again.', true);
    return null;
  }
  if (!response.ok) {
    say('Wrapped is having trouble right now. Try again in a few minutes.');
    return null;
  }
  return normalise(await response.json());
}

async function getPortrait(player) {
  try { return {SKIN: player.skin, FACE: await face(player.skin)}; }
  catch {
    const skin = '/assets/wrapped/skins/steve.png';
    player.slim = false;
    return {SKIN: skin, FACE: await face(skin)};
  }
}

async function displayStory(player) {
  const [portrait, story] = await Promise.all([
    getPortrait(player),
    import('./wrapped-story.js'),
    document.fonts.load('16px MC').catch(() => null)
  ]);
  document.body.classList.remove('waiting');
  try { window.wrappedStory = story.start(player, {...portrait, EXTRA: extraIcons(player)}); }
  catch (error) {
    document.body.classList.add('waiting');
    throw error;
  }
  gate.remove();
  const sounds = document.createElement('script');
  sounds.src = '/assets/wrapped/vendor/sounds.js';
  document.body.append(sounds);
}

async function open() {
  const typed = location.hash.slice(1);
  if (!typed) return askForCode('Run /wrapped on the server to get your code, then type it here.');
  const code = codeFromFragment(typed);
  if (!code) return askForCode(FORMAT, true);
  box.value = showCode(code);
  const player = await requestRecord(code);
  if (player) await displayStory(player);
}

addEventListener('hashchange', () => location.reload());
open().catch(error => { console.error('wrapped', error); say('Something went wrong opening your Wrapped. Reload to try again.'); });
