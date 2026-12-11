import { h, getJSON, progressCell } from '../lib/dom.js';
import { getSave, progressOn } from '../lib/store.js';

const LEARNED = 0x04, CREATED = 0x10; // save inventory flag bits (see data source note)

export async function render(root) {
  const save = progressOn() ? getSave().parsed : null;
  const data = await getJSON('data/cooking.json');
  const flags = id => (save && save.itemFlags ? save.itemFlags[id] : 0);
  const learned = d => !!(flags(d.dish.id) & LEARNED);
  const made = it => !!(it && flags(it.id) & CREATED);
  const tabs = [{ id: 0, name: 'All' }, ...data.categories];
  let cat = 0, q = '', only = 'all';

  const search = h('input', { type: 'search', placeholder: 'Search dishes or ingredients…', 'aria-label': 'Search dishes or ingredients' });
  search.addEventListener('input', () => { q = search.value.trim().toLowerCase(); draw(); });
  const chips = h('div', { class: 'chips', role: 'group', 'aria-label': 'Menu' });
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

  const tag = (text, cls = '') => h('span', { class: `tag ${cls}` }, text);
  const dishCell = d => h('td', { class: 'dish' },
    h('div', { class: 'name' }, d.category === 3 ? `★ ${d.dish.name}` : d.dish.name),
    h('div', { class: 'small muted' }, d.dish.description),
    d.peculiar ? h('div', { class: 'small' }, 'Peculiar dish: ', h('b', {}, d.peculiar.name)) : null,
    d.customized ? h('div', { class: 'small' }, `★ Customized by ${d.customized_by.join(', ')}: `, h('b', {}, d.customized.name)) : null,
    d.base_dish ? h('div', { class: 'small' }, `${d.customized_by.join(', ')}'s version of `, h('b', {}, d.base_dish.name)) : null);
  const ingCell = d => h('td', {}, h('ul', { class: 'ing' }, d.ingredients.map(i => h('li', {}, `${i.name} ×${i.count}`))));
  const whereCell = d => h('td', { class: 'small' },
    d.category === 3 ? `Cook ${d.base_dish ? d.base_dish.name : 'the base dish'} with ${d.customized_by.join(', ')} as chef`
      : d.sold_at.length ? d.sold_at.join(' · ') : h('span', { class: 'muted' }, 'Not sold in any shop'));
  function saveCell(d) {
    if (!learned(d)) return h('td', {}, tag('Not learned'));
    const out = [tag('Learned', 'status-progress')];
    if (d.category === 3) { if (made(d.dish)) out.push(tag('★ Created', 'status-done')); }
    else {
      out.push(made(d.dish) ? tag('Successful ✓', 'status-done') : tag('Successful –'));
      if (d.peculiar) out.push(made(d.peculiar) ? tag('Peculiar ✓', 'status-done') : tag('Peculiar –'));
    }
    return h('td', { class: 'tags' }, out);
  }

  function matches(d) {
    if (cat && d.category !== cat) return false;
    if (save && only === 'learned' && !learned(d)) return false;
    if (save && only === 'missing' && learned(d)) return false;
    if (!q) return true;
    const text = [d.dish.name, d.dish.description, d.peculiar?.name, d.customized?.name, d.effect, ...d.ingredients.map(i => i.name), ...d.sold_at, ...d.customized_by].join(' ');
    return text.toLowerCase().includes(q);
  }

  function section(c) {
    const all = data.dishes.filter(d => d.category === c.id);
    const rows = all.filter(matches);
    if (!rows.length) return null;
    return h('section', { class: 'card' },
      h('h3', {}, `${c.name} (${all.length})`),
      save ? counter(all.filter(learned).length, all.length, 'Recipes learned') : null,
      h('div', { class: 'table-wrap' }, h('table', {},
        h('thead', {}, h('tr', {}, h('th', {}, 'Dish'), h('th', {}, 'Ingredients'), h('th', {}, 'First-time bonus'),
          h('th', {}, c.id === 3 ? 'How to make' : 'Where to taste it'), save ? h('th', {}, 'Your save') : null)),
        h('tbody', {}, rows.map(d => h('tr', {}, dishCell(d), ingCell(d), h('td', {}, d.effect), whereCell(d), save ? saveCell(d) : null))))));
  }

  function draw() {
    chipRow(chips, tabs, () => cat, v => { cat = v; });
    if (save) chipRow(saveChips, [{ id: 'all', name: 'Any' }, { id: 'learned', name: 'Learned' }, { id: 'missing', name: 'Not learned' }], () => only, v => { only = v; });
    const secs = data.categories.filter(c => !cat || c.id === cat).map(section).filter(Boolean);
    body.replaceChildren(...(secs.length ? secs : [h('p', { class: 'empty' }, 'No dishes match.')]));
  }

  const n = data.dishes.length, base = data.dishes.filter(d => d.category !== 3).length;
  const sold = data.dishes.filter(d => d.sold_at.length).length;
  root.append(
    h('h2', {}, 'Cooking'),
    h('p', { class: 'lead' }, `The Recipe Book's ${n} dishes: ${data.categories.map(c => `${data.dishes.filter(d => d.category === c.id).length} ${c.name}`).join(', ')}. `,
      `Each of the ${base} regular recipes gives a successful dish or, on a failure, a peculiar dish; the ★ customized dishes are character versions. `,
      `${sold} dishes are sold in a shop, where tasting one teaches its recipe.`),
    h('ul', { class: 'small-note' }, data.tips.map(t => h('li', {}, t))),
    save ? h('div', { class: 'note' },
      counter(data.dishes.filter(learned).length, n, 'Recipes learned'),
      counter(save.globalWork[data.counters.success] || 0, n, 'Successful dishes created'),
      counter(save.globalWork[data.counters.peculiar] || 0, base, 'Peculiar dishes created')) : '',
    h('div', { class: 'toolbar' }, search, chips, save ? saveChips : null),
    body,
    h('p', { class: 'source' }, `Source: ${data.source}. Save: “Learned” is the recipe flag the Recipe Book checks; ✓ means you have created that dish at least once.`),
  );
  draw();
}
