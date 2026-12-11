import { h, getJSON, progressCell } from '../lib/dom.js';
import { getSave, progressOn } from '../lib/store.js';

const fmt = n => n.toLocaleString('en-US');

export async function render(root) {
  const save = progressOn() ? getSave().parsed : null;
  const data = await getJSON('data/books.json');
  // Only the 2nd Chapter books: they are the ones "Register all books" counts.
  const books = data.books.filter(b => b.chapter === 2);
  const owned = save ? new Map(save.items.map(i => [i.id, i.count])) : null;
  const series = [...new Set(books.map(b => b.series))];
  let q = '';

  const search = h('input', { type: 'search', placeholder: 'Search books…', 'aria-label': 'Search books' });
  const body = h('div', {});
  search.addEventListener('input', () => { q = search.value.trim().toLowerCase(); draw(); });

  function counter(gw, max) {
    const v = Math.min(save.globalWork[gw] || 0, max);
    return progressCell(v >= max ? { kind: 'done', value: max, max, text: `${max} / ${max} registered` }
      : { kind: 'progress', value: v, max, text: `${fmt(v)} / ${fmt(max)} registered` });
  }

  function section(name) {
    const all = books.filter(b => b.series === name);
    const rows = all.filter(b => !q || `${b.name} ${b.description}`.toLowerCase().includes(q));
    if (!rows.length) return null;
    return h('section', { class: 'card' },
      h('h3', {}, `${name} (${all.length})`),
      save ? counter(data.counters[name], all.length) : null,
      h('div', { class: 'table-wrap' }, h('table', {},
        h('thead', {}, h('tr', {}, h('th', {}, 'Book'), h('th', {}, name === 'Liberl News' ? 'Headline' : 'Description'), save ? h('th', {}, 'Your save') : null)),
        h('tbody', {}, rows.map(b => h('tr', {},
          h('td', { class: 'name' }, b.name),
          h('td', {}, b.description),
          save ? h('td', {}, owned.get(b.id)
            ? h('span', { class: 'tag status status-done' }, 'In inventory')
            : h('span', { class: 'tag' }, 'Not found yet')) : null))))));
  }

  function draw() { body.replaceChildren(...series.map(section).filter(Boolean)); }

  root.append(
    h('h2', {}, 'Books'),
    h('p', { class: 'lead' }, `The ${books.length} books the 2nd Chapter adds: ${series.map(s => `${books.filter(b => b.series === s).length} ${s}`).join(' and ')}. `,
      `Registering all of them completes “Register all books”. (${data.books.length - books.length} 1st Chapter books that a cleared save carries over are hidden.)`),
    save ? h('p', { class: 'note' }, 'Your save: ', counter(data.counters.all, books.length)) : '',
    h('div', { class: 'toolbar' }, search),
    body,
    h('p', { class: 'source' }, `Source: ${data.source}. “In inventory” means the save holds the item.`),
  );
  draw();
}
