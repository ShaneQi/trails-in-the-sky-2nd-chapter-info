import { h, getJSON, progressCell } from '../lib/dom.js';
import { getSave, progressOn } from '../lib/store.js';

const CLASSES = [{ id: 'small', name: 'Small Fish' }, { id: 'medium', name: 'Medium Fish' }, { id: 'large', name: 'Large Fish' }];
const CAUGHT = 1, RANK_A = 2; // save fish record flag bits
const fmt = n => n.toLocaleString('en-US');

export async function render(root) {
  const save = progressOn() ? getSave().parsed : null;
  const data = await getJSON('data/fish.json');
  const unit = ` ${data.size_unit}`;
  const rec = f => (save && save.fishRecords ? save.fishRecords[f.record] : null);
  const caught = f => !!(rec(f) && rec(f).flags & CAUGHT);
  let cls = 'all', q = '', only = 'all';

  const search = h('input', { type: 'search', placeholder: 'Search fish, bait or places…', 'aria-label': 'Search fish, bait or places' });
  search.addEventListener('input', () => { q = search.value.trim().toLowerCase(); draw(); });
  const chips = h('div', { class: 'chips', role: 'group', 'aria-label': 'Size' });
  const saveChips = h('div', { class: 'chips', role: 'group', 'aria-label': 'Save filter' });
  const body = h('div', {});

  function chipRow(el, list, get, set) {
    el.replaceChildren(...list.map(t => {
      const b = h('button', { type: 'button', 'aria-pressed': String(get() === t.id) }, t.name);
      b.addEventListener('click', () => { set(t.id); draw(); });
      return b;
    }));
  }
  const counter = (v, max, label) => progressCell({ kind: v >= max ? 'done' : 'progress', value: Math.min(v, max), max, text: `${label}: ${v} / ${max}` });
  const tag = (text, c = '') => h('span', { class: `tag ${c}` }, text);
  const size = n => (Number.isInteger(n) ? String(n) : n.toFixed(1));

  const fishCell = f => h('td', { class: 'dish' },
    h('div', { class: 'name' }, f.name),
    h('div', { class: 'small muted' }, f.summary),
    h('details', { class: 'small' }, h('summary', {}, 'Fishing Notebook'), h('p', { style: 'white-space: pre-line; margin: .3rem 0 0' }, f.text)));
  const sizeCell = f => h('td', { class: 'small' },
    f.min === f.max ? `${size(f.max)}${unit}` : `${size(f.min)}–${size(f.max)}${unit}`,
    h('div', { class: 'muted' }, `Rank A: ${size(f.rank_a)}${unit}+`));
  const baitCell = f => h('td', { class: 'small' },
    f.bait.length ? h('ul', { class: 'ing' }, f.bait.map(b => h('li', {}, b))) : h('span', { class: 'muted' }, 'None listed'),
    f.used_as_bait ? h('div', { class: 'muted' }, 'Also works as bait') : null);
  const whereCell = f => h('td', { class: 'small' }, h('ul', { class: 'ing' }, f.where.map(w =>
    h('li', {}, w.place, w.when.length ? h('span', { class: 'muted' }, ` (${w.when.join('; ')})`) : null))));
  function saveCell(f) {
    const r = rec(f);
    if (!caught(f)) return h('td', {}, tag('Not caught'));
    return h('td', { class: 'tags' },
      tag(`Caught ×${fmt(r.count)}`, 'status-done'),
      tag(`Best ${r.best.toFixed(1)}${unit}`),
      r.flags & RANK_A ? tag('Rank A ✓', 'status-done') : tag('Rank A –'));
  }

  function matches(f) {
    if (cls !== 'all' && f.size_class !== cls) return false;
    if (save && only === 'caught' && !caught(f)) return false;
    if (save && only === 'missing' && caught(f)) return false;
    if (!q) return true;
    return [f.name, f.summary, f.text, ...f.bait, ...f.where.map(w => w.place)].join(' ').toLowerCase().includes(q);
  }

  function section(c) {
    const all = data.fish.filter(f => f.size_class === c.id);
    const rows = all.filter(matches);
    if (!rows.length) return null;
    return h('section', { class: 'card' },
      h('h3', {}, `${c.name} (${all.length})`),
      save ? counter(all.filter(caught).length, all.length, 'Types caught') : null,
      h('div', { class: 'table-wrap' }, h('table', {},
        h('thead', {}, h('tr', {}, h('th', {}, 'Fish'), h('th', {}, 'Length'), h('th', {}, 'Bait'), h('th', {}, 'Where to catch'), save ? h('th', {}, 'Your save') : null)),
        h('tbody', {}, rows.map(f => h('tr', {}, fishCell(f), sizeCell(f), baitCell(f), whereCell(f), save ? saveCell(f) : null))))));
  }

  const rods = h('section', { class: 'card' },
    h('h3', {}, `Rods (${data.rods.length})`),
    h('div', { class: 'table-wrap' }, h('table', {},
      h('thead', {}, h('tr', {}, h('th', {}, 'Rod'), h('th', {}, 'Usable bait'))),
      h('tbody', {}, data.rods.map(r => h('tr', {},
        h('td', { class: 'dish' }, h('div', { class: 'name' }, r.name), h('div', { class: 'small muted' }, r.description)),
        h('td', { class: 'small' }, r.baits.join(', '))))))));

  function draw() {
    chipRow(chips, [{ id: 'all', name: 'All' }, ...CLASSES], () => cls, v => { cls = v; });
    if (save) chipRow(saveChips, [{ id: 'all', name: 'Any' }, { id: 'caught', name: 'Caught' }, { id: 'missing', name: 'Not caught' }], () => only, v => { only = v; });
    const secs = CLASSES.filter(c => cls === 'all' || c.id === cls).map(section).filter(Boolean);
    body.replaceChildren(...(secs.length ? secs : [h('p', { class: 'empty' }, 'No fish match.')]), rods);
  }

  const n = data.fish.length;
  root.append(
    h('h2', {}, 'Fish'),
    h('p', { class: 'lead' }, `The Fishing Notebook's ${n} fish: ${CLASSES.map(c => `${data.fish.filter(f => f.size_class === c.id).length} ${c.name.toLowerCase()}`).join(', ')}. `,
      `Catching all ${n} types completes “Catch every type of fish” (Master Angler). A catch at or above the Rank A length marks the fish as Rank A. `,
      'Some fishing spots change from Chapter 8, adding the biggest fish.'),
    save ? h('div', { class: 'note' },
      counter(data.fish.filter(caught).length, n, 'Types caught'),
      h('div', { class: 'small' }, `Number caught: ${['Small', 'Medium', 'Large'].map((s, k) => `${s} ${fmt(save.fishCaught[k])}`).join(' · ')}`)) : '',
    h('div', { class: 'toolbar' }, search, chips, save ? saveChips : null),
    body,
    h('p', { class: 'source' }, `Source: ${data.source}. Lengths are in the notebook's unit (${data.size_unit}); Rank A is the game's own threshold (min + ⅔ of the range). `,
      'Places are the map each fishing spot is on; “Chapter 8 onward” etc. come from the scenario flags each spot needs. Save: count, best length and Rank A come from the fish records.'),
  );
  draw();
}
