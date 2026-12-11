import { h, getJSON } from '../lib/dom.js';
import { getSave, progressOn } from '../lib/store.js';
import { scenarioFlag } from '../lib/save.js';

const fmt = n => n.toLocaleString('en-US');
const stars = n => '★'.repeat(n) + '☆'.repeat(Math.max(0, 3 - n));
const short = name => name.split(':')[0];

// Status of one quest in the save: reported / in progress / missed / not started.
function status(q, rec, s, fc) {
  if (rec?.reported) return { kind: 'done', text: 'Reported' };
  if (rec?.started) return { kind: 'progress', text: 'In progress' };
  if (!fc && q.flagFail && scenarioFlag(s, q.flagFail)) return { kind: 'missed', text: 'Missed' };
  if (!fc && q.flagAppear && scenarioFlag(s, q.flagAppear)) return { kind: 'info', text: 'Posted, not started' };
  return { kind: 'unknown', text: 'Not started' };
}

export async function render(root) {
  const save = progressOn() ? getSave().parsed : null;
  const data = await getJSON('data/quests.json');
  const fcLabel = '1st Chapter (carried over)';
  const groups = [...data.chapters.map((c, i) => ({ label: short(c), test: q => !q.fc && q.chapter === i })),
    { label: fcLabel, test: q => q.fc }];
  const all = [...data.quests.map(q => ({ ...q, fc: false })), ...data.questsFC.map(q => ({ ...q, fc: true }))];
  const byId = Object.fromEntries(data.quests.map(q => [q.id, q]));
  const rec = save ? {
    live: Object.fromEntries(save.quests.map(r => [r.id, r])),
    fc: Object.fromEntries(save.questsFC.map(r => [r.id, r])),
  } : null;
  const st = q => save ? status(q, (q.fc ? rec.fc : rec.live)[q.id], save, q.fc) : null;

  let group = 'All', type = 'All', state = 'Any', q = '';
  const FC_KEY = 'sky2.showCarryOver';
  let showFC = localStorage.getItem(FC_KEY) === '1';
  const fcToggle = h('input', { type: 'checkbox', role: 'switch', id: 'fc-toggle' });
  fcToggle.checked = showFC;
  fcToggle.addEventListener('change', () => {
    showFC = fcToggle.checked;
    localStorage.setItem(FC_KEY, showFC ? '1' : '0');
    if (!showFC && group === fcLabel) group = 'All';
    draw();
  });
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
    const r = save ? (x.fc ? rec.fc : rec.live)[x.id] : null;
    const desc = x.steps.find(p => p.step === 0);
    const log = x.steps.filter(p => p.step > 0);
    const parent = x.parent != null ? byId[x.parent] : null;
    return h('article', { class: `card quest${s ? ` q-${s.kind}` : ''}` },
      h('div', { class: 'quest-head' },
        h('div', {},
          h('div', { class: 'name' }, x.name),
          h('div', { class: 'muted' }, [x.client, x.fc ? '1st Chapter' : short(data.chapters[x.chapter] || ''), x.main ? 'Main' : 'Side']
            .filter(Boolean).join(' · ')),
          parent ? h('div', { class: 'muted small-note' }, `Continues “${parent.name}”`) : null,
          !x.fc && !x.counts ? h('div', { class: 'muted small-note' }, x.notCountedReason === 'part'
            ? 'Not counted for “Complete and report all quests”: it is reported along with the quest it continues.'
            : 'Not counted for “Complete and report all quests”: the game never marks it as reported.') : null),
        h('div', { class: 'quest-meta' },
          h('span', { class: 'stars', title: `Importance ${x.importance}` }, stars(x.importance)),
          x.bp ? h('span', { class: 'tag' }, `${x.bp} BP`) : null,
          x.mira ? h('span', { class: 'tag' }, `${fmt(x.mira)} mira`) : null,
          s ? h('span', { class: `tag status status-${s.kind}` }, s.text) : null)),
      desc || log.length ? h('details', {},
        h('summary', {}, 'Description and journal (spoilers)'),
        desc ? h('p', { class: 'qtext' }, desc.text) : null,
        log.length ? h('ul', { class: 'steps' }, log.map(p => {
          const done = r && (r.stepMask >>> p.step) & 1;
          return h('li', { class: done ? 'step-done' : '' }, p.text.replace(/^★\s*/, ''));
        })) : null) : null);
  }

  function draw() {
    for (const b of groupChips.children) {
      b.setAttribute('aria-pressed', b.textContent === group);
      b.hidden = b.textContent === fcLabel && !showFC;
    }
    fcNote.hidden = !showFC;
    for (const b of typeChips.children) b.setAttribute('aria-pressed', b.textContent === type);
    for (const b of stateChips.children) b.setAttribute('aria-pressed', b.textContent === state);
    const g = groups.find(g => g.label === group);
    const pool = showFC ? all : all.filter(x => !x.fc);
    const rows = pool.filter(x => (!g || g.test(x)) && types[type](x) &&
      (state === 'Any' || (() => { const k = st(x).kind; return state === 'Reported' ? k === 'done' : state === 'In progress' ? k === 'progress' : k !== 'done'; })()) &&
      (!q || `${x.name} ${x.client} ${x.steps.map(p => p.text).join(' ')}`.toLowerCase().includes(q)));
    count.textContent = `${rows.length} of ${pool.length} quests`;
    listEl.replaceChildren(...rows.map(card));
  }

  let note = '';
  const fcNote = h('span', {});
  if (save) {
    const live = data.quests.filter(x => rec.live[x.id]?.reported);
    const counted = data.quests.filter(x => x.counts);
    const countedDone = counted.filter(x => rec.live[x.id]?.done).length;
    const fcDone = data.questsFC.filter(x => rec.fc[x.id]?.reported).length;
    note = h('p', { class: 'note' },
      `Your save: ${live.length} of ${data.quests.length} quests reported (${fmt(live.reduce((a, x) => a + x.bp, 0))} BP from them); `,
      `${countedDone} of ${counted.length} count toward “Complete and report all quests”.`,
      fcNote);
    fcNote.textContent = ` ${fcDone} of ${data.questsFC.length} 1st Chapter quests were carried over as reported.`;
  }

  root.append(
    h('h2', {}, 'Quests'),
    h('p', { class: 'lead' }, `All ${data.quests.length} quests in the 2nd Chapter. ${data.quests.filter(x => x.counts).length} of them count toward the “Complete and report all quests” objective, and missing any one makes it unreachable.`),
    h('label', { class: 'switch inline', for: 'fc-toggle' }, fcToggle, h('span', { class: 'track' }),
      `Show the ${data.questsFC.length} 1st Chapter quests a cleared save carries over`),
    note,
    h('div', { class: 'toolbar' }, search, typeChips, stateChips),
    h('div', { class: 'toolbar' }, groupChips),
    count, listEl,
    h('p', { class: 'source' }, `Source: ${data.source}. Item rewards are given by event scripts and aren't listed yet.`),
  );
  draw();
}
