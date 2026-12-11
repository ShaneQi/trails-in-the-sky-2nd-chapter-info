import { h, getJSON } from '../lib/dom.js';
import { getSave, progressOn } from '../lib/store.js';
import { scenarioFlag } from '../lib/save.js';

const fmt = n => n.toLocaleString('en-US');
const stars = n => '★'.repeat(n) + '☆'.repeat(Math.max(0, 3 - n));
const short = name => name.split(':')[0];
// Game text is hard-wrapped for the in-game window; reflow it, keeping blank-line paragraph breaks.
const flow = t => t.split(/\n\s*\n/).map(p => p.replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean);

// Status of one quest in the save: reported / in progress / missed / posted / not started.
function status(q, rec, s) {
  if (rec?.reported) return { kind: 'done', text: 'Reported' };
  if (rec?.started) return { kind: 'progress', text: 'In progress' };
  if (q.flagFail && scenarioFlag(s, q.flagFail)) return { kind: 'missed', text: 'Missed' };
  if (q.flagAppear && scenarioFlag(s, q.flagAppear)) return { kind: 'info', text: 'Posted, not started' };
  return { kind: 'unknown', text: 'Not started' };
}

export async function render(root) {
  const save = progressOn() ? getSave().parsed : null;
  const data = await getJSON('data/quests.json');
  // Only the quests that count toward "Complete and report all quests"; the 12 others are hidden.
  const quests = data.quests.filter(x => x.counts);
  const groups = data.chapters.map((c, i) => ({ label: short(c), test: q => q.chapter === i }))
    .filter(g => quests.some(g.test));
  const byId = Object.fromEntries(data.quests.map(q => [q.id, q]));
  const rec = save ? Object.fromEntries(save.quests.map(r => [r.id, r])) : null;
  const st = q => save ? status(q, rec[q.id], save) : null;

  let group = 'All', type = 'All', state = 'Any', q = '';
  const types = { All: () => true, Main: x => x.main, Side: x => !x.main };
  const states = ['Any', 'Reported', 'In progress', 'Not reported'];

  const search = h('input', { type: 'search', placeholder: 'Search quests…', 'aria-label': 'Search quests' });
  const groupChips = h('div', { class: 'chips', role: 'group', 'aria-label': 'Chapter' });
  const typeChips = h('div', { class: 'chips', role: 'group', 'aria-label': 'Type' });
  const stateChips = h('div', { class: 'chips', role: 'group', 'aria-label': 'Status' });
  const count = h('p', { class: 'count' });
  const listEl = h('div', { class: 'quest-list' });
  for (const g of ['All', ...groups.map(g => g.label)]) groupChips.append(h('button', { type: 'button', onclick: () => { group = g; draw(); } }, g));
  for (const t of Object.keys(types)) typeChips.append(h('button', { type: 'button', onclick: () => { type = t; draw(); } }, t));
  if (save) for (const t of states) stateChips.append(h('button', { type: 'button', onclick: () => { state = t; draw(); } }, t));
  search.addEventListener('input', () => { q = search.value.trim().toLowerCase(); draw(); });

  function card(x) {
    const s = st(x);
    const r = rec?.[x.id];
    const desc = x.steps.find(p => p.step === 0);
    const log = x.steps.filter(p => p.step > 0);
    const parent = x.parent != null ? byId[x.parent] : null;
    return h('article', { class: `card quest${s ? ` q-${s.kind}` : ''}` },
      h('div', { class: 'quest-head' },
        h('div', {},
          h('div', { class: 'name' }, x.name),
          h('div', { class: 'muted' }, [x.client, short(data.chapters[x.chapter] || ''), x.main ? 'Main' : 'Side'].filter(Boolean).join(' · ')),
          parent ? h('div', { class: 'muted small-note' }, `Continues “${parent.name}”`) : null),
        h('div', { class: 'quest-meta' },
          h('span', { class: 'stars', title: `Importance ${x.importance}` }, stars(x.importance)),
          x.bp ? h('span', { class: 'tag' }, `${x.bp} BP`) : null,
          x.mira ? h('span', { class: 'tag' }, `${fmt(x.mira)} mira`) : null,
          s ? h('span', { class: `tag status status-${s.kind}` }, s.text) : null)),
      desc || log.length ? h('details', {},
        h('summary', {}, 'Description and journal (spoilers)'),
        desc ? flow(desc.text).map(para => h('p', { class: 'qtext' }, para)) : null,
        log.length ? h('ul', { class: 'steps' }, log.map(p => {
          const done = r && (r.stepMask >>> p.step) & 1;
          return h('li', { class: done ? 'step-done' : '' }, flow(p.text.replace(/^★\s*/, '')).join(' '));
        })) : null) : null);
  }

  function draw() {
    for (const b of groupChips.children) b.setAttribute('aria-pressed', b.textContent === group);
    for (const b of typeChips.children) b.setAttribute('aria-pressed', b.textContent === type);
    for (const b of stateChips.children) b.setAttribute('aria-pressed', b.textContent === state);
    const g = groups.find(g => g.label === group);
    const rows = quests.filter(x => (!g || g.test(x)) && types[type](x) &&
      (state === 'Any' || (() => { const k = st(x).kind; return state === 'Reported' ? k === 'done' : state === 'In progress' ? k === 'progress' : k !== 'done'; })()) &&
      (!q || `${x.name} ${x.client} ${x.steps.map(p => p.text).join(' ')}`.toLowerCase().includes(q)));
    count.textContent = `${rows.length} of ${quests.length} quests`;
    listEl.replaceChildren(...rows.map(card));
  }

  let note = '';
  if (save) {
    const live = quests.filter(x => rec[x.id]?.done);
    note = h('p', { class: 'note' },
      `Your save: ${live.length} of ${quests.length} quests reported (${fmt(live.reduce((a, x) => a + x.bp, 0))} BP from them).`);
  }

  root.append(
    h('h2', {}, 'Quests'),
    h('p', { class: 'lead' }, `The ${quests.length} quests that count toward “Complete and report all quests”. Missing any one makes it unreachable. `,
      `(${data.quests.length - quests.length} more are hidden: continuation parts reported with their main quest, and two Floating City quests the game never marks as reported.)`),
    note,
    h('div', { class: 'toolbar' }, search, typeChips, stateChips),
    h('div', { class: 'toolbar' }, groupChips),
    count, listEl,
    h('p', { class: 'source' }, `Source: ${data.source}. Item rewards are given by event scripts and aren't listed yet.`),
  );
  draw();
}
