import { h } from '../lib/dom.js';
import { getSave, progressOn } from '../lib/store.js';
import { achievementProgress } from '../lib/achievement-progress.js';

const GRADE = ['Grade 0', 'Grade 1', 'Grade 2', 'Grade 3'];

function progressCell(p) {
  const bar = p.max ? h('progress', { value: p.value, max: p.max }) : null;
  return h('div', { class: `prog prog-${p.kind}` }, h('span', { class: 'dot' }), h('span', {}, p.text), bar);
}

async function json(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  return r.json();
}

export async function render(root) {
  const save = progressOn() ? getSave().parsed : null;
  const [data, ro] = await Promise.all([json('data/achievements.json'), save ? json('data/reward_objectives.json') : null]);
  const list = data.achievements;
  const filters = { All: () => true, Visible: a => !a.hidden, Hidden: a => a.hidden };
  let filter = 'All', q = '';
  const revealed = new Set();

  const search = h('input', { type: 'search', placeholder: 'Search achievements…', 'aria-label': 'Search achievements' });
  const chips = h('div', { class: 'chips', role: 'group', 'aria-label': 'Filter' });
  const count = h('p', { class: 'count' });
  const tbody = h('tbody');

  for (const f of Object.keys(filters)) chips.append(h('button', { type: 'button', onclick: () => { filter = f; draw(); } }, f));
  search.addEventListener('input', () => { q = search.value.trim().toLowerCase(); draw(); });

  function row(a) {
    const veiled = a.hidden && !revealed.has(a.id) && !q;
    const text = veiled
      ? h('button', { type: 'button', class: 'link', onclick: () => { revealed.add(a.id); draw(); } }, 'Hidden achievement: show spoiler')
      : a.description;
    return h('tr', {},
      h('td', { class: 'num' }, String(a.no)),
      h('td', {}, h('div', { class: 'name' }, veiled ? '???' : a.name), h('code', { class: 'apiname' }, a.id)),
      h('td', {}, text, save && progressCell(achievementProgress(a, save, ro.objectives))),
      h('td', {}, h('span', { class: `tag grade-${a.grade}` }, GRADE[a.grade] ?? `Grade ${a.grade}`),
        a.hidden ? h('span', { class: 'tag' }, 'Hidden') : null),
    );
  }

  function draw() {
    for (const b of chips.children) b.setAttribute('aria-pressed', b.textContent === filter);
    const rows = list.filter(a => filters[filter](a) &&
      (!q || `${a.name} ${a.description} ${a.id}`.toLowerCase().includes(q)));
    count.textContent = `${rows.length} of ${list.length} achievements`;
    tbody.replaceChildren(...rows.map(row));
  }

  root.append(
    h('h2', {}, 'Achievements'),
    h('p', { class: 'lead' }, `All ${list.length} Steam achievements, in the game's own order and words.`),
    save ? h('p', { class: 'note' }, 'Showing progress from your save. Steam keeps the real unlock state; this is what the save itself records.') : '',
    h('div', { class: 'toolbar' }, search, chips),
    count,
    h('div', { class: 'table-wrap' }, h('table', {},
      h('thead', {}, h('tr', {}, h('th', {}, '#'), h('th', {}, 'Achievement'), h('th', {}, 'How to unlock'), h('th', {}, 'Grade'))),
      tbody)),
    h('p', { class: 'source' }, `Source: ${data.source}. Grade is the game's own value (3 = the "unlock all" achievement).`),
  );
  draw();
}
