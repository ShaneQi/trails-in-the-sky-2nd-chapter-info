import { h, getJSON, gameText, progressCell } from '../lib/dom.js';
import { getSave, progressOn } from '../lib/store.js';

const fmt = n => n.toLocaleString('en-US');

// Item kinds (t_item +0x29, names from ItemKindParam2) grouped into the site's categories.
const GROUPS = [
  { id: 'consumables', title: 'Consumables', kinds: [1, 2, 31, 32] },
  { id: 'food', title: 'Food', kinds: [3, 4, 7] },
  { id: 'equipment', title: 'Equipment', kinds: [8, 9, 10, 11] },
  { id: 'quartz', title: 'Quartz', kinds: [20, 21, 22, 23, 24, 25, 26] },
  { id: 'materials', title: 'Materials', kinds: [27, 0, 5] },
  { id: 'fishing', title: 'Fishing', kinds: [30, 28, 29] },
  { id: 'key', title: 'Key Items', kinds: [12] },
  { id: 'books', title: 'Books', kinds: [13] },
  { id: 'cosmetic', title: 'Costumes & Covers', kinds: [16, 17] },
];

// Kept between re-renders (save toggle, re-upload).
const state = { group: 'consumables', q: '', ownedOnly: false };

export async function render(root) {
  const save = progressOn() ? getSave().parsed : null;
  const data = await getJSON('data/item_catalog.json');
  // 1st Chapter books that a cleared save carries over are separate rows; hide them like the Books tab does.
  const items = data.items.filter(i => !i.fc);
  const hidden = data.items.length - items.length;
  const byId = new Map(data.items.map(i => [i.id, i]));

  let owned = null;
  if (save) {
    owned = new Map();
    const add = (id, n, where) => {
      const o = owned.get(id) || { bag: 0, equipped: 0 };
      o[where] += n;
      owned.set(id, o);
    };
    for (const it of save.items) add(it.id, it.count, 'bag');
    for (const c of save.characters) for (const id of [...(c.equipment || []), ...(c.quartz || [])]) add(id, 1, 'equipped');
  }
  const has = i => owned && owned.has(i.id);

  const search = h('input', { type: 'search', placeholder: 'Search items, effects…', 'aria-label': 'Search items', value: state.q });
  const chips = h('div', { class: 'chips', role: 'group', 'aria-label': 'Category' });
  const ownedChip = save ? h('div', { class: 'chips' }) : null;
  const count = h('p', { class: 'count' });
  const body = h('div', {});
  search.addEventListener('input', () => { state.q = search.value.trim().toLowerCase(); draw(); });

  function groupItems(g) { return items.filter(i => g.kinds.includes(i.kind)); }

  function drawChips() {
    chips.replaceChildren(...GROUPS.map(g => {
      const all = groupItems(g);
      const label = save ? `${g.title} ${all.filter(has).length}/${all.length}` : `${g.title} (${all.length})`;
      return h('button', { type: 'button', 'aria-pressed': String(state.group === g.id),
        onclick: () => { state.group = g.id; drawChips(); draw(); } }, label);
    }));
    if (ownedChip) ownedChip.replaceChildren(h('button', { type: 'button', 'aria-pressed': String(state.ownedOnly),
      onclick: () => { state.ownedOnly = !state.ownedOnly; drawChips(); draw(); } }, 'Owned only'));
  }

  const matches = i => !state.q || [i.name, i.desc, ...(i.effects || []), ...Object.keys(i.stats || {})]
    .join(' ').toLowerCase().includes(state.q);

  function effectCell(i) {
    const stats = Object.entries(i.stats || {}).map(([k, v]) =>
      h('span', { class: 'tag stat' }, `${k} ${typeof v === 'number' && v > 0 ? '+' : ''}${v}`));
    const eff = (i.effects || []).map(e => h('div', { class: 'effect' }, e));
    const next = i.next && byId.get(i.next) ? h('div', { class: 'small-note muted' }, `Upgrades to ${byId.get(i.next).name}`) : null;
    return h('td', {}, stats.length ? h('div', { class: 'stat-tags' }, stats) : null, eff, next);
  }

  function ownCell(i) {
    const o = owned.get(i.id);
    if (!o) return h('td', {}, h('span', { class: 'tag' }, 'Not owned'));
    const parts = [];
    if (o.bag) parts.push(`×${fmt(o.bag)}`);
    if (o.equipped) parts.push(`${o.equipped} equipped`);
    return h('td', {}, h('span', { class: 'tag status status-done' }, parts.join(' · ')));
  }

  function section(kind, all) {
    const rows = all.filter(i => matches(i) && (!state.ownedOnly || has(i)));
    if (!rows.length) return null;
    const showEffect = all.some(i => i.stats || i.effects);
    const showPrice = all.some(i => i.price);
    const got = save ? all.filter(has).length : 0;
    return h('section', { class: 'card' },
      h('h3', {}, `${data.kinds[kind] || 'Other'} (${all.length})`),
      save ? progressCell(got >= all.length ? { kind: 'done', value: got, max: all.length, text: `${got} / ${all.length} owned` }
        : { kind: 'progress', value: got, max: all.length, text: `${fmt(got)} / ${fmt(all.length)} owned` }) : null,
      h('div', { class: 'table-wrap' }, h('table', { class: 'items' },
        h('thead', {}, h('tr', {}, h('th', {}, 'Item'), showEffect ? h('th', {}, 'Stats & effects') : null,
          showPrice ? h('th', { class: 'price' }, 'Price') : null, save ? h('th', {}, 'Your save') : null)),
        h('tbody', {}, rows.map(i => h('tr', {},
          h('td', { class: 'item-cell' }, h('div', { class: 'name' }, i.name),
            i.desc ? h('div', { class: 'desc' }, gameText(i.desc)) : null),
          showEffect ? effectCell(i) : null,
          showPrice ? h('td', { class: 'price' }, i.price ? fmt(i.price) : '–') : null,
          save ? ownCell(i) : null))))));
  }

  function draw() {
    const g = GROUPS.find(x => x.id === state.group) || GROUPS[0];
    const all = groupItems(g);
    const kinds = g.kinds.filter(k => all.some(i => i.kind === k));
    const secs = kinds.map(k => section(k, all.filter(i => i.kind === k))).filter(Boolean);
    const shown = all.filter(i => matches(i) && (!state.ownedOnly || has(i))).length;
    count.textContent = `${fmt(shown)} of ${fmt(all.length)} ${g.title.toLowerCase()} shown`;
    body.replaceChildren(...(secs.length ? secs : [h('p', { class: 'muted' }, 'No items match.')]));
  }

  const totalOwned = save ? items.filter(has).length : 0;
  root.append(
    h('h2', {}, 'Items'),
    h('p', { class: 'lead' }, `All ${fmt(items.length)} items in the game's item table, with stats, effects and prices. `,
      `(${hidden} 1st Chapter books that a cleared save carries over are hidden.)`),
    save ? h('p', { class: 'note' }, 'Your save: ', progressCell({ kind: 'progress', value: totalOwned, max: items.length,
      text: `${fmt(totalOwned)} / ${fmt(items.length)} kinds of item owned (inventory, equipment and set quartz)` })) : '',
    h('div', { class: 'toolbar' }, search, ownedChip),
    h('div', { class: 'toolbar' }, chips),
    count,
    body,
    h('p', { class: 'source' }, `Source: ${data.source}. Prices are the table's price value in mira. `,
      'Stats ACC, EVA, AEV and CRT are percentages.'),
  );
  drawChips();
  draw();
}
