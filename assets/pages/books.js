import { h, getJSON, progressCell } from '../lib/dom.js';
import { getSave, progressOn } from '../lib/store.js';

const fmt = n => n.toLocaleString('en-US');
// Game text is hard-wrapped for the in-game window; reflow it, keeping blank-line paragraph breaks.
const flow = t => t.split(/\n\s*\n/).map(p => p.replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean);
// The game splits books into screen-sized pages, often mid-sentence; join them back into one text.
function joinPages(pages) {
  let text = '';
  for (const p of pages.map(x => x.trim()).filter(Boolean)) {
    const midSentence = text && !/[.!?…"'”)\]◆]$/.test(text) && /^[a-z,;—–-]/.test(p);
    text += !text ? p : midSentence ? ` ${p}` : `\n\n${p}`;
  }
  return text;
}

export async function render(root) {
  const save = progressOn() ? getSave().parsed : null;
  const data = await getJSON('data/books.json');
  // Only the 2nd Chapter books: they are the ones "Register all books" counts.
  const books = data.books.filter(b => b.chapter === 2);
  const series = [...new Set(books.map(b => b.series))];
  let q = '';

  const search = h('input', { type: 'search', placeholder: 'Search books…', 'aria-label': 'Search books' });
  const body = h('div', {});
  search.addEventListener('input', () => { q = search.value.trim().toLowerCase(); draw(); });

  function counter(list) {
    const v = list.filter(b => save.everObtained.has(b.id)).length, max = list.length;
    return progressCell({ kind: v >= max ? 'done' : 'progress', value: v, max, text: `${v} / ${max} registered` });
  }

  function bookRow(b) {
    const reg = save && save.everObtained.has(b.id);
    return h('article', { class: `card quest${save ? (reg ? ' q-done' : '') : ''}` },
      h('div', { class: 'quest-head' },
        h('div', {},
          h('div', { class: 'name' }, b.name, b.subtitle ? h('span', { class: 'muted' }, ` · ${b.subtitle}`) : null),
          h('div', {}, b.description),
          b.where?.length ? h('div', { class: 'muted small-note' }, `Where: ${b.where.join(' · ')}`) : null),
        save ? h('div', { class: 'quest-meta' }, reg
          ? h('span', { class: 'tag status status-done' }, 'Registered')
          : h('span', { class: 'tag' }, 'Not registered')) : null),
      b.pages?.length ? h('details', {},
        h('summary', {}, 'Read it (spoilers)'),
        h('div', { class: 'page' }, flow(joinPages(b.pages)).map(para => h('p', { class: 'qtext' }, para)))) : null);
  }

  function section(name) {
    const all = books.filter(b => b.series === name);
    const rows = all.filter(b => !q || `${b.name} ${b.subtitle || ''} ${b.description} ${(b.pages || []).join(' ')}`.toLowerCase().includes(q));
    if (!rows.length) return null;
    return h('section', {},
      h('h3', { class: 'series' }, `${name} (${all.length})`),
      save ? counter(all) : null,
      rows.map(bookRow));
  }

  function draw() { body.replaceChildren(...series.map(section).filter(Boolean)); }

  root.append(
    h('h2', {}, 'Books'),
    h('p', { class: 'lead' }, `The ${books.length} books the 2nd Chapter adds: ${series.map(s => `${books.filter(b => b.series === s).length} ${s}`).join(' and ')}. `,
      `Registering all of them completes “Register all books”. A book is registered the first time you get it, even if you sell it later. `,
      `(${data.books.length - books.length} 1st Chapter books that a cleared save carries over are hidden.)`),
    save ? h('p', { class: 'note' }, 'Your save: ', counter(books)) : '',
    h('div', { class: 'toolbar' }, search),
    body,
    h('p', { class: 'source' }, `Source: ${data.source}.`),
  );
  draw();
}
