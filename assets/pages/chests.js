import { h, getJSON, progressCell } from '../lib/dom.js';
import { getSave, progressOn } from '../lib/store.js';
import { scenarioFlag } from '../lib/save.js';

const OTHER = 'Other areas';

export async function render(root) {
  const save = progressOn() ? getSave().parsed : null;
  const data = await getJSON('data/treasure_chests.json');
  const chests = data.chests;
  const opened = c => !!save && scenarioFlag(save, c.flag);
  const regionOf = c => c.region || OTHER;
  // Region chips in the game's region order (Rolent, Bose, Ruan, Zeiss, Grancel, Liber Ark), then the rest.
  const ORDER = ['Rolent', 'Bose', 'Ruan', 'Zeiss', 'Grancel', 'Liber Ark'];
  const rank = r => (ORDER.indexOf(r) + 1) || 99;
  const regions = [...new Set(chests.map(regionOf))].sort((a, b) => rank(a) - rank(b));
  // One section per map, in table order (which follows the story).
  const maps = [...new Set(chests.map(c => c.map))];
  let region = 'all', q = '', only = 'all';

  const search = h('input', { type: 'search', placeholder: 'Search places or items…', 'aria-label': 'Search places or items' });
  search.addEventListener('input', () => { q = search.value.trim().toLowerCase(); draw(); });
  const chips = h('div', { class: 'chips', role: 'group', 'aria-label': 'Region' });
  const saveChips = h('div', { class: 'chips', role: 'group', 'aria-label': 'Save filter' });
  const body = h('div', {});

  function chipRow(el, list, get, set) {
    el.replaceChildren(...list.map(t => {
      const b = h('button', { type: 'button', 'aria-pressed': String(get() === t.id) }, t.name);
      b.addEventListener('click', () => { set(t.id); draw(); });
      return b;
    }));
  }

  function counter(value, max, label) {
    const v = Math.min(value, max);
    return progressCell({ kind: v >= max ? 'done' : 'progress', value: v, max, text: `${label}: ${v} / ${max}` });
  }

  const tag = (text, cls = '', title) => h('span', { class: `tag ${cls}`, title }, text);
  const itemList = list => h('ul', { class: 'ing' }, list.map(([name, n]) => h('li', {}, n > 1 ? `${name} ×${n}` : name)));
  const label = c => `Chest ${String(c.no ?? '?').padStart(2, '0')}`;

  function matches(c) {
    if (region !== 'all' && regionOf(c) !== region) return false;
    if (save && only === 'opened' && !opened(c)) return false;
    if (save && only === 'missing' && opened(c)) return false;
    if (!q) return true;
    const text = [c.place, c.spot, c.region, ...c.items.map(i => i[0]), ...(c.alt || []).map(i => i[0])].join(' ');
    return text.toLowerCase().includes(q);
  }

  function row(c) {
    const kind = [c.monster ? tag('Monster', 'monster', 'Guarded by monsters: a battle starts when you open it') : null];
    return h('tr', { class: save && opened(c) ? 'row-done' : null },
      h('td', { class: 'nowrap' }, h('div', { class: 'name' }, label(c)), c.spot && c.spot !== c.place ? h('div', { class: 'small muted' }, c.spot) : null, kind),
      h('td', {}, itemList(c.items)),
      h('td', { class: 'small' }, c.alt
        ? [h('div', { class: 'muted' }, 'If opened after a later story point:'), itemList(c.alt)]
        : h('span', { class: 'muted' }, '—')),
      save ? h('td', {}, opened(c) ? tag('Opened', 'status-done') : tag('Not opened')) : null);
  }

  function section(map) {
    const all = chests.filter(c => c.map === map);
    const rows = all.filter(matches).sort((a, b) => (a.no ?? 0) - (b.no ?? 0));
    if (!rows.length) return null;
    const c0 = all[0];
    return h('section', { class: 'card' },
      h('h3', {}, `${c0.place} (${all.length})`, c0.region ? h('span', { class: 'muted' }, ` · ${c0.region}`) : null),
      save ? counter(all.filter(opened).length, all.length, 'Opened') : null,
      h('div', { class: 'table-wrap' }, h('table', {},
        h('thead', {}, h('tr', {}, h('th', {}, 'Chest'), h('th', {}, 'Contents'), h('th', {}, 'Later contents'),
          save ? h('th', {}, 'Your save') : null)),
        h('tbody', {}, rows.map(row)))));
  }

  function draw() {
    chipRow(chips, [{ id: 'all', name: 'All' }, ...regions.map(r => ({ id: r, name: r }))], () => region, v => { region = v; });
    if (save) chipRow(saveChips, [{ id: 'all', name: 'Any' }, { id: 'opened', name: 'Opened' }, { id: 'missing', name: 'Not opened' }], () => only, v => { only = v; });
    const secs = maps.map(section).filter(Boolean);
    body.replaceChildren(...(secs.length ? secs : [h('p', { class: 'empty' }, 'No chests match.')]));
  }

  const monsters = chests.filter(c => c.monster).length, alts = chests.filter(c => c.alt).length;
  root.append(h('div', { class: 'chests' },
    h('h2', {}, 'Treasure Chests'),
    h('p', { class: 'lead' }, `All ${chests.length} treasure chests in ${maps.length} areas, with what each one holds. `,
      `Opening all of them completes “Open all ${chests.length} treasure chests”. ${monsters} chests are guarded by monsters. `,
      `${alts} chests hold better items if you first open them after a later point in the story.`),
    save ? h('div', { class: 'note' },
      counter(chests.filter(opened).length, chests.length, 'Chests opened'),
      ' ', h('span', { class: 'muted small' }, `(game counter: ${save.globalWork[data.counter_work] || 0})`)) : '',
    h('div', { class: 'toolbar' }, search, chips, save ? saveChips : null),
    body,
    h('p', { class: 'source' }, `Source: ${data.source}. Area names are the game's place names; the chest numbers are the game's own.`),
  ));
  draw();
}
