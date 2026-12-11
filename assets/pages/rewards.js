import { h, gameText, getJSON, progressCell } from '../lib/dom.js';
import { getSave, progressOn } from '../lib/store.js';
import { scenarioFlag } from '../lib/save.js';

const fmt = n => Math.floor(n).toLocaleString('en-US');

function objectiveProgress(o, s) {
  if (s.rewardFlags[o.rewardId] & 1) return { kind: 'done', value: o.threshold, max: o.threshold, text: 'Done' };
  const v = s.globalWork[o.globalWork] || 0;
  if (o.conditionFlag && !scenarioFlag(s, o.conditionFlag) && !v)
    return { kind: 'unknown', text: `Not open yet (unlocks later in the story) · ${fmt(v)} / ${fmt(o.threshold)}` };
  return { kind: 'progress', value: Math.min(v, o.threshold), max: o.threshold, text: `${fmt(v)} / ${fmt(o.threshold)}` };
}

export async function render(root) {
  const save = progressOn() ? getSave().parsed : null;
  const [ro, items, ach] = await Promise.all([
    getJSON('data/reward_objectives.json'), getJSON('data/items.json'), getJSON('data/achievements.json')]);
  const list = ro.objectives;
  const achName = Object.fromEntries(ach.achievements.map(a => [a.id, a.name]));
  const itemName = id => items.items[id]?.[0] ?? `Item #${id}`;
  const cats = ['All', ...new Set(list.map(o => o.category))];
  const states = save ? ['Any', 'Done', 'Not done'] : [];
  let cat = 'All', state = 'Any', q = '';
  const revealed = new Set();
  const prog = save ? new Map(list.map(o => [o.row, objectiveProgress(o, save)])) : null;

  const search = h('input', { type: 'search', placeholder: 'Search reward objectives…', 'aria-label': 'Search reward objectives' });
  const chips = h('div', { class: 'chips', role: 'group', 'aria-label': 'Category' });
  const stateChips = h('div', { class: 'chips', role: 'group', 'aria-label': 'Status' });
  const count = h('p', { class: 'count' });
  const tbody = h('tbody');
  for (const c of cats) chips.append(h('button', { type: 'button', onclick: () => { cat = c; draw(); } }, c));
  for (const c of states) stateChips.append(h('button', { type: 'button', onclick: () => { state = c; draw(); } }, c));
  search.addEventListener('input', () => { q = search.value.trim().toLowerCase(); draw(); });

  function row(o) {
    const hidden = o.flags.includes('hidden');
    const veiled = hidden && !revealed.has(o.row) && !q;
    return h('tr', {},
      h('td', { class: 'num' }, String(o.row + 1)),
      h('td', {},
        h('div', { class: 'name' }, veiled ? '???' : o.name),
        veiled
          ? h('button', { type: 'button', class: 'link', onclick: () => { revealed.add(o.row); draw(); } }, 'Hidden objective: show spoiler')
          : h('div', {}, gameText(o.description)),
        o.steam ? h('div', { class: 'muted small-note' }, `Also unlocks the Steam achievement “${achName[o.steam] ?? o.steam}”`) : null,
        o.flags.includes('not_required_for_completion') ? h('div', { class: 'muted small-note' }, 'Not needed to complete all reward objectives') : null,
        prog ? progressCell(prog.get(o.row)) : null),
      h('td', {}, o.rewards.map(r => h('div', {}, itemName(r.item), r.count > 1 ? ` ×${r.count}` : ''))),
      h('td', {}, h('span', { class: 'tag' }, o.category)),
    );
  }

  function draw() {
    for (const b of chips.children) b.setAttribute('aria-pressed', b.textContent === cat);
    for (const b of stateChips.children) b.setAttribute('aria-pressed', b.textContent === state);
    const rows = list.filter(o =>
      (cat === 'All' || o.category === cat) &&
      (state === 'Any' || (prog.get(o.row).kind === 'done') === (state === 'Done')) &&
      (!q || `${o.name} ${o.description}`.toLowerCase().includes(q)));
    count.textContent = `${rows.length} of ${list.length} reward objectives`;
    tbody.replaceChildren(...rows.map(row));
  }

  const need = list.filter(o => !o.flags.includes('not_required_for_completion'));
  const done = save ? need.filter(o => prog.get(o.row).kind === 'done').length : 0;
  root.append(
    h('h2', {}, 'Reward Objectives'),
    h('p', { class: 'lead' }, `All ${list.length} reward objectives from the camp menu. Completing the ${need.length} required ones earns “${achName.TROPHY_ACHIEVE_COMP}”.`),
    save ? h('p', { class: 'note' }, `Your save: ${done} of ${need.length} required objectives done.`) : '',
    h('div', { class: 'toolbar' }, search, chips, stateChips),
    count,
    h('div', { class: 'table-wrap' }, h('table', {},
      h('thead', {}, h('tr', {}, h('th', {}, '#'), h('th', {}, 'Objective'), h('th', {}, 'Reward'), h('th', {}, 'Category'))),
      tbody)),
    h('p', { class: 'source' }, `Source: ${ro.source}.`),
  );
  draw();
}
