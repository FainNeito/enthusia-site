/* Competitions: the theme, the clock, the entries, the builders and every past round. The single-competition page shares its top, cards and entry viewer. */
import { el } from './community-dom.js';
import { head, icon } from './page-kit.js';
import { humanError } from './competitions-participant-v2.js?v=4';
const API = '/api/competitions', DONE = ['COMPLETED', 'ARCHIVED'], ORDER = ['VOTING', 'SUBMISSIONS_OPEN', 'JUDGING', 'REVIEW', 'RESULTS_READY', 'UPCOMING'];
const shot = n => new URL('./screenshots/slide-' + n + '.webp', import.meta.url).href;
const time = value => { const at = Date.parse(value ?? ''); return Number.isFinite(at) ? at : null; };
const date = (value, year) => new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(year ? { year: 'numeric' } : {}) });
const month = value => new Date(value).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
const done = competition => DONE.includes(competition.lifecycleState);
const press = (cls, text, run, more = {}) => el('button', { type: 'button', class: cls, text, onclick: run, ...more });
const nth = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');
const count = (n, one, many = one + 's') => n + ' ' + (n === 1 ? one : many);
export const builders = entry => { const names = [...new Set((entry?.participants ?? []).map(p => p.playerName).filter(Boolean))]; return names.length || !entry?.ownerName ? names : [entry.ownerName]; };
export const detailUrl = (competition, hash = '') => 'detail.html?competition=' + encodeURIComponent(competition.slug) + hash;
export function entryShareUrl(competition, id, currentHref) {
  return new URL(detailUrl(competition, '#entry-' + encodeURIComponent(id)), currentHref).href;
}
export function linkedEntry(payload, hash) {
  if (!payload.entriesVisible || !hash.startsWith('#entry-')) return null;
  return (payload.submissions ?? []).find(entry => '#entry-' + encodeURIComponent(entry.id) === hash) ?? null;
}
export function picture(competition) {
  const id = competition.config?.appearance?.bannerImageId;
  if (typeof id === 'string' && /^[0-9a-f-]{36}$/i.test(id)) return API + '/media/' + encodeURIComponent(id.toLowerCase());
  // No banner yet: one of the server's own screenshots, the same one each time.
  const list = /map/i.test(competition.category + competition.title) ? ['11'] : ['01', '08', '12', '16', '17', '22', '23', '24'];
  return shot(list[[...String(competition.slug)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % list.length]);
}
const photo = (src, alt, more = {}) => { const node = el('img', { src, alt, loading: 'lazy', decoding: 'async', ...more }); node.addEventListener('error', () => { node.src = shot('01'); }, { once: true }); return node; };

/* ---- where a competition stands ---- */
export function stages(competition) {
  const s = competition.config?.schedule ?? {}, voting = competition.config?.voting?.enabled, judging = competition.config?.judging?.enabled;
  return [
    ['UPCOMING', 'Getting ready', 'paper', null, s.submissionsOpenAt, 'Entries open'],
    ['SUBMISSIONS_OPEN', 'Submissions', 'bricks', s.submissionsOpenAt, s.submissionsCloseAt, 'Entries close'],
    ['REVIEW', 'Entry review', 'spyglass', s.submissionsCloseAt, voting ? s.votingOpenAt : judging ? s.judgingOpenAt : s.reviewCloseAt, voting ? 'Voting opens' : judging ? 'Judging starts' : 'Review ends'],
    voting && ['VOTING', 'Community voting', 'poppy', s.votingOpenAt, s.votingCloseAt, 'Voting closes'],
    judging && ['JUDGING', 'Judging', 'writable_book', s.judgingOpenAt, s.judgingCloseAt, 'Judging ends'],
    ['RESULTS_READY', 'Final checks', 'clock', null, s.resultsPublishedAt, 'Results'],
    ['COMPLETED', 'Results published', 'gold_ingot', s.resultsPublishedAt, null, '']
  ].filter(Boolean).map(([state, label, item, from, to, next]) => ({ state, label, item, from: time(from), to: time(to), next }));
}
const position = competition => { const list = stages(competition), at = done(competition) ? list.length - 1 : list.findIndex(s => s.state === competition.lifecycleState); return { list, at, now: list[at] }; };
/* Not started, and the date has gone by: it is waiting for a new one. */
const waiting = competition => competition.lifecycleState === 'UPCOMING' && !(stages(competition)[0].to > Date.now());
const label = competition => waiting(competition) ? 'Dates to be announced' : ({ UPCOMING: 'Coming up', SUBMISSIONS_OPEN: 'Entries open', REVIEW: 'Entries under review', VOTING: 'Voting open', JUDGING: 'Judging', RESULTS_READY: 'Final checks' })[competition.lifecycleState] ?? 'Results published';
function left(ms) { const m = Math.floor(ms / 60000), d = Math.floor(m / 1440), h = Math.floor(m / 60) % 24; return d ? `${d}d ${h}h ${m % 60}m` : h ? `${h}h ${m % 60}m` : m ? `${m}m ${Math.floor(ms / 1000) % 60}s` : `${Math.max(0, Math.floor(ms / 1000))}s`; }
export function clock(competition) {
  const { now } = position(competition), node = el('p', { class: 'cv-clock' });
  if (done(competition) || !now?.to || now.to <= Date.now()) { node.classList.add('still'); node.append(el('b', { text: label(competition) })); return node; }
  const value = el('b', { title: new Date(now.to).toLocaleString() }), tick = () => { value.textContent = left(Math.max(0, now.to - Date.now())); };
  node.append(now.next + ' in ', value); tick();
  const timer = setInterval(() => { if (node.isConnected) tick(); else clearInterval(timer); }, 1000);
  return node;
}
export function tracker(competition) {
  const { list, at } = position(competition);
  return el('ol', { class: 'cv-track' + (list.length > 6 ? ' many' : ''), 'aria-label': 'Competition stages' }, list.map((s, i) => el('li', { class: i === at ? 'now' : i < at ? 'done' : '', ...(i === at ? { 'aria-current': 'step' } : {}) }, [icon(s.item), el('div', {}, [el('strong', { text: s.label }),
    el('small', { text: i === at ? 'Now' : i < at ? 'Done' : waiting(competition) || !(s.from ?? s.to) ? 'Date to be announced' : (s.from ? 'From ' : 'By ') + date(s.from ?? s.to) })])])));
}

/* ---- the top ---- */
export function hero(competition, extra = []) {
  const config = competition.config ?? {}, src = picture(competition), when = time(config.schedule?.submissionsOpenAt), kind = String(competition.category ?? 'Community').toLowerCase().replace(/_/g, ' ');
  return el('section', { class: 'cv-hero hero-vars', 'aria-labelledby': 'cv-title' }, [
    photo(src, '', { class: 'cv-blur', loading: 'eager', 'aria-hidden': 'true' }),
    el('div', { class: 'cv-in' }, [
      el('div', { class: 'cv-frame' }, [photo(src, '', { loading: 'eager' })]),
      el('div', { class: 'cv-copy' }, [
        el('p', { class: 'cv-kick', text: `${kind} competition` + (when && !waiting(competition) ? ' · ' + month(when) : '') }),
        el('h1', { id: 'cv-title', text: competition.title }),
        config.public?.theme ? el('p', { class: 'tag tag-gold', text: 'Theme: ' + config.public.theme }) : null,
        el('p', { class: 'cv-lead', text: waiting(competition) ? 'Being rescheduled. The new dates will be announced on Discord.' : config.public?.summary || 'Open the rules to see what to build.' }), ...extra
      ])
    ]), el('div', { class: 'crenel' })
  ]);
}

/* ---- one entry ---- */
const photos = entry => { const list = (entry.images ?? []).map(i => i.url).filter(Boolean); return list.length ? list : [entry.coverImageUrl || shot('01')]; };
const faces = names => el('div', { class: 'cv-faces' }, [...names.slice(0, 3).map(name => { const node = head(name); node.title = name; return node; }), names.length === 1 || names.length > 3 ? el('span', { text: names.length === 1 ? names[0] : '+' + (names.length - 3) }) : null]);
export function entryCard(entry, { competition, entries = [entry], place = 0, ballot = null } = {}) {
  const list = photos(entry), cover = photo(entry.coverImageUrl || list[0], ''), open = el('button', { type: 'button', class: 'cv-open', 'aria-label': 'Open ' + entry.title, onclick: () => openEntry(competition, entries, entry.id, ballot) }, [cover]);
  const card = el('article', { class: 'panel cv-card' + (place && place < 4 ? ' p' + place : '') }, [open,
    place ? el('span', { class: 'cv-ribbon', text: nth(place) + ' place' }) : null,
    list.length > 1 ? el('span', { class: 'cv-many', text: count(list.length, 'photo') }) : null,
    el('div', { class: 'cv-text' }, [el('h3', { text: entry.title }), el('p', { text: entry.description }), entry.staffEdited ? el('small', { text: 'Edited by staff' }) : null]),
    el('div', { class: 'cv-foot' }, [entry.entryType === 'GUILD' && entry.guildName ? el('div', { class: 'cv-faces' }, [el('span', { text: entry.guildName })]) : faces(builders(entry)), ballot ? ballot.heart(entry) : null])]);
  // Hovering flips through the photos.
  if (list.length > 1 && matchMedia('(hover:hover) and (prefers-reduced-motion:no-preference)').matches) {
    let timer = 0, i = 0;
    card.addEventListener('pointerenter', () => { clearInterval(timer); timer = setInterval(() => { if (!card.isConnected) return clearInterval(timer); i = (i + 1) % list.length; cover.src = list[i]; }, 1400); });
    card.addEventListener('pointerleave', () => { clearInterval(timer); i = 0; cover.src = entry.coverImageUrl || list[0]; });
  }
  return card;
}
const ROLES = { OWNER: 'Owner', MAIN: 'Builder', HELPER: 'Helper', GUILD_WORKER: 'Guild worker' };
export function openEntry(competition, entries, id, ballot = null) {
  let at = entries.findIndex(entry => entry.id === id), shown = 0;
  if (at < 0) return;
  const from = document.activeElement, box = el('div', { class: 'cv-view' }), dialog = el('dialog', { class: 'en cv-dialog' }, [box]);
  const draw = () => {
    const entry = entries[at]; if (!entry) return dialog.close();
    const list = photos(entry), big = photo(list[shown], `${entry.title}, photo ${shown + 1} of ${list.length}`, { loading: 'eager' });
    const turn = by => { shown = (shown + by + list.length) % list.length; draw(); }, move = by => { at = (at + by + entries.length) % entries.length; shown = 0; draw(); box.scrollTop = 0; };
    const stage = el('div', { class: 'cv-stage' }, [el('button', { type: 'button', class: 'cv-big', 'aria-label': 'Enlarge photo', onclick: () => dialog.classList.toggle('full') }, [big]),
      ...(list.length > 1 ? [press('btn btn-dark cv-prev', '‹', () => turn(-1), { 'aria-label': 'Previous photo' }), press('btn btn-dark cv-next', '›', () => turn(1), { 'aria-label': 'Next photo' }), el('span', { class: 'cv-many', text: `${shown + 1} / ${list.length}` })] : [])]);
    const share = press('btn btn-dark', 'Copy link', async () => { try { await navigator.clipboard.writeText(entryShareUrl(competition, entry.id, location.href)); share.textContent = 'Copied'; } catch { share.textContent = 'Could not copy'; } });
    const team = entry.participants?.length ? entry.participants : builders(entry).map(playerName => ({ playerName, role: 'OWNER' }));
    box.replaceChildren(press('btn btn-gold cv-close', '×', () => dialog.close(), { 'aria-label': 'Close entry' }), stage, el('div', { class: 'cv-about' }, [
      el('div', { class: 'cv-title' }, [el('h2', { text: entry.title }), el('div', { class: 'cv-acts' }, [ballot ? ballot.heart(entry) : null, share])]),
      el('p', { class: 'cv-words', text: entry.description }), el('h3', { text: entry.entryType === 'GUILD' && entry.guildName ? 'Built by ' + entry.guildName : 'Built by' }),
      el('ul', { class: 'cv-team', role: 'list' }, team.map(p => el('li', {}, [head(p.playerName), el('span', {}, [el('b', { text: p.playerName }), el('small', { text: ROLES[p.role] ?? '' })])]))),
      entries.length > 1 ? el('div', { class: 'cv-step' }, [press('btn btn-dark', '‹ Previous entry', () => move(-1)), el('span', { text: `${at + 1} of ${entries.length}` }), press('btn btn-dark', 'Next entry ›', () => move(1))]) : null]));
    dialog.setAttribute('aria-label', entry.title); dialog.turn = turn;
  };
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('keydown', event => { if (event.key === 'ArrowLeft') dialog.turn(-1); if (event.key === 'ArrowRight') dialog.turn(1); });
  dialog.addEventListener('close', () => { dialog.remove(); document.documentElement.style.overflow = ''; from?.focus?.(); });
  draw(); document.body.append(dialog); dialog.showModal(); document.documentElement.style.overflow = 'hidden';
}

/* ---- votes: the server keeps one ballot per player, so every heart saves the whole ballot ---- */
function makeBallot(competition) {
  const path = `${API}/${encodeURIComponent(competition.slug)}/vote`, note = el('p', { class: 'cv-note', role: 'status' }), hearts = new Set();
  let limit = competition.config.voting.votesPerVoter ?? 1, picked = new Set(), saved = new Set(), free = Boolean(competition.config.voting.allowChangesUntilClose), ready = false, busy = false, problem = null;
  const send = press('btn btn-gold', 'Submit votes', () => save([...picked]));
  const locked = () => !free && saved.size > 0;
  const paint = () => {
    for (const { node, id } of hearts) { node.setAttribute('aria-pressed', String(picked.has(id))); node.lastChild.textContent = picked.has(id) ? 'Voted' : 'Vote'; node.disabled = busy || (ready && locked()); }
    send.hidden = free || locked() || !picked.size; send.disabled = busy;
  };
  const say = (text, link) => note.replaceChildren(el('span', { text }), ...(link ? [link] : []));
  const tally = () => say(locked() ? `Your ${count(saved.size, 'vote')} ${saved.size === 1 ? 'is' : 'are'} in.` : `${picked.size} of ${count(limit, 'vote')} used.` + (free ? ' You can change them until voting closes.' : ' Submitted votes cannot be changed.'));
  function fail(error) {
    const code = error.code, back = '/competitions/?competition=' + encodeURIComponent(competition.slug);
    if (error.status === 401 || code === 'discord_reauthentication_required') return say('Sign in with Discord to vote.', el('a', { class: 'btn btn-gold', href: `${API}/auth/discord/start?returnTo=${encodeURIComponent(back)}`, text: 'Sign in' }));
    if (code === 'minecraft_link_required') return say(humanError(error), el('a', { class: 'btn btn-gold', href: '../account.html', text: 'Link account' }));
    say(error.payload?.requiredMinutes === undefined ? humanError(error) : `${humanError(error)} You have ${error.payload.activeMinutes} of ${error.payload.requiredMinutes} minutes.`);
  }
  async function call(options = {}) {
    const response = await fetch(path, { credentials: 'same-origin', headers: { accept: 'application/json', ...(options.body ? { 'content-type': 'application/json' } : {}) }, ...options }), payload = await response.json().catch(() => ({}));
    if (!response.ok) throw Object.assign(new Error(payload.error ?? 'vote_unavailable'), { code: payload.error ?? 'Voting is unavailable right now. Try again later.', status: response.status, payload });
    return payload;
  }
  async function save(ids) {
    busy = true; paint();
    try { const result = await call({ method: 'POST', body: JSON.stringify({ submissionIds: ids }) }); saved = new Set(result.selections?.length === ids.length ? result.selections : ids); picked = new Set(saved); tally(); } catch (error) { picked = new Set(saved); fail(error); }
    busy = false; paint();
  }
  function toggle(id) {
    if (!ready) { if (problem) { fail(problem); note.scrollIntoView({ block: 'center', behavior: 'smooth' }); } return; }
    const next = new Set(picked);
    if (!next.delete(id)) { if (next.size >= limit) return say(`All ${count(limit, 'vote')} used. Take one back first.`); next.add(id); }
    picked = next; if (free) save([...next]); else { tally(); paint(); }
  }
  say('Checking your votes...');
  call().then(b => { limit = b.votesPerVoter ?? limit; free = b.allowChangesUntilClose ?? free; saved = new Set(b.selections ?? []); picked = new Set(saved); ready = true; tally(); paint(); }).catch(error => { problem = error; fail(error); });
  return { bar: el('div', { class: 'cv-ballot' }, [note, send]), heart(entry) {
    const node = el('button', { type: 'button', class: 'chip cv-heart', 'aria-label': 'Vote for ' + entry.title, onclick: () => toggle(entry.id) }, [el('i', { 'aria-hidden': 'true' }), el('span', { text: 'Vote' })]);
    for (const old of hearts) if (old.seen && !old.node.isConnected) hearts.delete(old); else old.seen ||= old.node.isConnected;
    hearts.add({ node, id: entry.id }); paint(); return node;
  } };
}

/* ---- rules and rewards ---- */
const RANK = { devotee: 'tag-devotee.png', avid: 'tag-avid.png' };
function prize(reward) {
  const visual = reward.visual ?? {}, rank = Object.keys(RANK).find(name => String(visual.rank ?? '').toLowerCase().includes(name)), money = reward.rewardType === 'MONEY';
  const pic = rank ? el('img', { class: 'px cv-rank', src: new URL('./' + RANK[rank], import.meta.url).href, alt: '' }) : icon(String(visual.itemKey ?? '').split(':').at(-1) || (money ? 'raw_gold' : reward.rewardType === 'LORE_ITEM' ? 'nether_star' : 'name_tag'));
  return el('li', {}, [pic, el('div', {}, [el('b', { text: money ? Number(visual.amount ?? 0).toLocaleString() + ' Raw Gold' : (visual.amount > 1 ? visual.amount + ' × ' : '') + reward.publicLabel }), reward.publicDescription && !money ? el('small', { text: reward.publicDescription }) : null])]);
}
function rewards(competition) {
  const all = competition.config?.rewards?.definitions ?? [];
  if (!all.length) return el('p', { text: 'No rewards have been announced yet.' });
  const places = [...new Set(all.map(r => r.placement))].sort((a, b) => a - b);
  return el('div', { class: 'cv-prizes' }, places.map(p => el('section', { class: 'panel p' + p }, [el('h3', { text: nth(p) + ' place' }), el('ul', { role: 'list' }, all.filter(r => r.placement === p).map(prize))])));
}
function rules(competition, standard) {
  const own = String(competition.config?.public?.rules ?? '').trim(), limits = competition.config?.entries ?? {}, types = (limits.allowedTypes ?? []).map(t => t.toLowerCase());
  return el('div', { class: 'cv-rules' }, [
    own ? el('div', { class: 'cv-own' }, [el('h3', { text: 'For this competition' }), el('p', { text: own })]) : null,
    el('ul', {}, [types.length ? 'Entry types: ' + types.join(', ') + '.' : '', limits.maxEntriesPerPlayer ? `Up to ${count(limits.maxEntriesPerPlayer, 'entry', 'entries')} per player.` : '', competition.config?.voting?.enabled ? `Each voter gets ${count(competition.config.voting.votesPerVoter, 'vote')}.` : ''].filter(Boolean).map(text => el('li', { text }))),
    el('div', { class: 'cv-std' }, standard.map(([title, text]) => el('details', {}, [el('summary', { text: title }), el('p', { text })])))]);
}

/* ---- the main page ---- */
const cache = new Map();
function load(slug) {
  if (!cache.has(slug)) cache.set(slug, fetch(`${API}/${encodeURIComponent(slug)}`, { credentials: 'same-origin', headers: { accept: 'application/json' } }).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).catch(error => { cache.delete(slug); throw error; }));
  return cache.get(slug);
}
const tile = (item, title, text, href) => el(href ? 'a' : 'div', { class: 'cv-tile', ...(href ? { href } : {}) }, [icon(item), el('b', { text: title }), el('span', { text })]);
function firstTile(competition) {
  switch (competition.lifecycleState) {
    case 'SUBMISSIONS_OPEN': return tile('bricks', 'Submit your build', 'Add a title, your team and screenshots', detailUrl(competition, '#entry-form'));
    case 'UPCOMING': return tile('clock', waiting(competition) ? 'Dates to be announced' : 'Entries open soon', 'Read the rules and start planning', detailUrl(competition));
    case 'REVIEW': return tile('spyglass', 'Entries closed', 'Need to fix yours? Open your entry', detailUrl(competition));
    default: return null;
  }
}
const HIDDEN = { UPCOMING: 'How this one will run', SUBMISSIONS_OPEN: 'Entries stay secret until voting starts', REVIEW: 'Staff are checking the entries' };
export function renderCatalog(competitions, standard) {
  const top = document.querySelector('#featuredCompetition'), past = document.querySelector('#competitionHistory'), board = document.querySelector('#topBuilders');
  const live = competitions.filter(c => ORDER.includes(c.lifecycleState)).sort((a, b) => ORDER.indexOf(a.lifecycleState) - ORDER.indexOf(b.lifecycleState));
  const old = competitions.filter(done).sort((a, b) => ended(b) - ended(a));
  let run = 0;
  async function show(competition) {
    const mine = ++run, panel = el('div', { class: 'tip cv-panel', hidden: '' }), grid = el('div', { class: 'cv-grid' }), chip = el('span', { class: 'cv-count', text: label(competition) }), under = el('div', { class: 'cv-under' });
    const tabs = [['Rules', () => rules(competition, standard)], ['Rewards', () => rewards(competition)], ['Schedule', () => tracker(competition)]].map(([name, make]) => press('chip', name, () => {
      const open = node(name).getAttribute('aria-expanded') !== 'true'; tabs.forEach(t => t.setAttribute('aria-expanded', String(open && t.textContent === name)));
      panel.hidden = !open; if (open) panel.replaceChildren(el('h2', { text: name === 'Schedule' ? 'Schedule' : 'Competition ' + name.toLowerCase() }), make());
    }, { 'aria-expanded': 'false' })), node = name => tabs.find(t => t.textContent === name);
    const pick = live.length > 1 ? el('div', { class: 'cv-pick', role: 'group', 'aria-label': 'Choose a competition' }, live.map(c => el('button', { type: 'button', class: 'chip', 'aria-pressed': String(c === competition), onclick: () => { if (c !== competition) { const url = new URL(location.href); url.searchParams.set('competition', c.slug); url.hash = ''; history.replaceState(null, '', url); show(c).then(() => top.querySelector('.cv-pick [aria-pressed=true]')?.focus()); } } }, [el('b', { text: c.title }), el('small', { text: label(c) })]))) : null;
    top.replaceChildren(hero(competition), el('section', { class: 's-cream cv-now', 'aria-label': 'Entries' }, [el('div', { class: 'cv-wrap', style: 'max-width: 1240px' }, [pick,
      el('div', { class: 'cv-bar' }, [chip, clock(competition), el('div', { class: 'cv-tabs' }, [...tabs, el('a', { class: 'btn btn-dark', href: detailUrl(competition), text: 'Full page' })])]), panel, under, grid])]));
    const first = firstTile(competition), plan = title => el('div', { class: 'panel cv-plan' }, [el('h2', { text: title }), tracker(competition)]);
    if (HIDDEN[competition.lifecycleState]) return void grid.append(first, plan(HIDDEN[competition.lifecycleState]));
    grid.append(el('p', { class: 'cv-wait', role: 'status', text: 'Loading entries...' }));
    try {
      const payload = await load(competition.slug); if (mine !== run) return;
      const entries = payload.entriesVisible ? payload.submissions ?? [] : [];
      chip.textContent = count(entries.length, 'entry', 'entries');
      const ballot = competition.lifecycleState === 'VOTING' && competition.config?.voting?.enabled && entries.length ? makeBallot(competition) : null;
      if (ballot) under.append(ballot.bar);
      grid.replaceChildren(...(entries.length ? entries.map(entry => entryCard(entry, { competition, entries, ballot })) : [tile('bricks', 'No entries yet', 'Approved entries appear here'), plan('How this one will run')]));
      const wanted = linkedEntry(payload, location.hash); if (wanted) openEntry(competition, entries, wanted.id, ballot);
    } catch { if (mine === run) grid.replaceChildren(el('div', { class: 'cv-wait' }, [el('p', { text: 'The entries could not be loaded.' }), press('btn btn-dark', 'Try again', () => show(competition))])); }
  }
  const asked = new URLSearchParams(location.search).get('competition');
  if (live.length) show(live.find(c => c.slug === asked) ?? live[0]);
  else top.replaceChildren(el('section', { class: 'hero hero-vars' }, [el('div', { class: 'hero-in' }, [el('h1', { class: 't-hero2 hero-title', text: 'COMPETITIONS' }), el('p', { class: 'hero-lead', text: 'Nothing is running right now. The next competition will be announced on Discord.' })]), el('div', { class: 'crenel' })]));
  renderPast(past, old); if (old.length) renderBoard(board, old);
}
const ended = c => time(c.config?.schedule?.resultsPublishedAt) ?? time(c.config?.schedule?.votingCloseAt) ?? time(c.config?.schedule?.submissionsCloseAt) ?? time(c.publishedAt) ?? 0;
const places = payload => new Map((payload.results ?? []).map(r => [r.submissionId, r.placement]));

function renderPast(root, list) {
  if (!list.length) { root.replaceChildren(el('div', { class: 'cv-tile cv-none' }, [icon('gold_ingot'), el('b', { text: 'No finished competitions yet' }), el('span', { text: 'Winners and every entry will stay here for good.' })])); return; }
  const row = competition => {
    const body = el('div', { class: 'cv-past-body', id: 'past-' + competition.slug, hidden: '' });
    const open = el('button', { type: 'button', class: 'cv-banner', 'aria-expanded': 'false', 'aria-controls': body.id }, [photo(picture(competition), ''), el('span', {}, [el('b', { text: competition.title }), el('small', { text: ended(competition) ? month(ended(competition)) : 'Finished' })]), el('i', { 'aria-hidden': 'true' })]);
    const fill = async () => {
      body.replaceChildren(el('p', { class: 'cv-wait', role: 'status', text: 'Loading entries...' }));
      try {
        const payload = await load(competition.slug), rank = places(payload), entries = [...(payload.entriesVisible ? payload.submissions ?? [] : [])].sort((a, b) => (rank.get(a.id) ?? 999) - (rank.get(b.id) ?? 999));
        body.replaceChildren(el('div', { class: 'cv-bar' }, [el('span', { class: 'cv-count', text: count(entries.length, 'entry', 'entries') }), el('div', { class: 'cv-tabs' }, [el('a', { class: 'btn btn-dark', href: detailUrl(competition), text: 'Full results' })])]), entries.length ? el('div', { class: 'cv-grid' }, entries.map(entry => entryCard(entry, { competition, entries, place: rank.get(entry.id) ?? 0 }))) : el('p', { text: 'No entries were published.' }));
      } catch { body.replaceChildren(el('div', { class: 'cv-wait' }, [el('p', { text: 'The entries could not be loaded.' }), press('btn btn-dark', 'Try again', fill)])); }
    };
    open.addEventListener('click', () => { const on = open.getAttribute('aria-expanded') !== 'true'; open.setAttribute('aria-expanded', String(on)); body.hidden = !on; if (on && !body.childElementCount) fill(); });
    return el('div', { class: 'cv-past' }, [open, body]);
  };
  const more = press('btn btn-dark cv-older', 'Show older competitions', () => { const next = list.slice(root.querySelectorAll('.cv-past').length); more.remove(); root.append(...next.map(row)); });
  root.replaceChildren(...list.slice(0, 4).map(row), ...(list.length > 4 ? [more] : []));
}
/* Ranked by wins, then second places, then third: counted from the published results. */
async function renderBoard(section, list) {
  const recent = list.slice(0, 12), loaded = (await Promise.allSettled(recent.map(c => load(c.slug)))).filter(r => r.status === 'fulfilled').map(r => r.value), tally = new Map();
  for (const payload of loaded) { const rank = places(payload); for (const entry of payload.submissions ?? []) { const place = rank.get(entry.id); if (place > 3 || !place) continue; for (const name of builders(entry)) { const row = tally.get(name) ?? [0, 0, 0]; row[place - 1] += 1; tally.set(name, row); } } }
  if (!tally.size) return;
  const top = [...tally].sort(([a, x], [b, y]) => y[0] - x[0] || y[1] - x[1] || y[2] - x[2] || a.localeCompare(b)).slice(0, 10);
  section.querySelector('[data-cv-from]').textContent = loaded.length === 1 ? 'Top-three finishes in the last competition.' : `Top-three finishes across the last ${loaded.length} competitions.`;
  section.querySelector('ol').replaceChildren(...top.map(([name, row], i) => el('li', { class: i < 3 ? 'p' + (i + 1) : '' }, [el('span', { class: 'cv-no', text: String(i + 1) }), head(name), el('b', { text: name }), el('span', { class: 'cv-medals' }, row.map((n, k) => n ? el('i', { class: 'm' + (k + 1), title: count(n, nth(k + 1) + ' place'), text: `${nth(k + 1)}${n > 1 ? ' ×' + n : ''}` }) : null))])));
  section.hidden = false;
}

/* ---- the single-competition page ---- */
export function detailStage(competition, tabs) {
  const to = { SUBMISSIONS_OPEN: ['Start your entry', 'my-submission'], VOTING: ['Vote now', 'vote'], COMPLETED: ['See the results', 'results'], ARCHIVED: ['See the results', 'results'] }[competition.lifecycleState] ?? ['Read the rules', 'rules'];
  return [el('div', { class: 'cv-bar' }, [el('span', { class: 'cv-count', text: label(competition) }), clock(competition), el('div', { class: 'cv-tabs' }, [press('btn btn-gold', to[0], () => { tabs.querySelector(`[data-tab="${to[1]}"]`)?.click(); tabs.scrollIntoView({ behavior: 'smooth' }); })])]), tracker(competition)];
}
