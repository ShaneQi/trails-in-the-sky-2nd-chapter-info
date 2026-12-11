const h = (tag, attrs = {}, ...kids) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  el.append(...kids.flat());
  return el;
};

export async function render(root) {
  const res = await fetch('data/achievements.json');
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  const list = data.achievements;
  const cats = ['All', ...new Set(list.map(a => a.category))];
  let cat = 'All';
  let q = '';

  const search = h('input', { type: 'search', placeholder: 'Search achievements…', 'aria-label': 'Search achievements' });
  const chips = h('div', { class: 'chips', role: 'group', 'aria-label': 'Category' });
  const count = h('p', { class: 'count' });
  const tbody = h('tbody');

  for (const c of cats) {
    const b = h('button', { type: 'button' }, c);
    b.addEventListener('click', () => { cat = c; draw(); });
    chips.append(b);
  }
  search.addEventListener('input', () => { q = search.value.trim().toLowerCase(); draw(); });

  function draw() {
    for (const b of chips.children) b.setAttribute('aria-pressed', b.textContent === cat);
    const rows = list.filter(a =>
      (cat === 'All' || a.category === cat) &&
      (!q || `${a.name} ${a.description} ${a.id}`.toLowerCase().includes(q)));
    count.textContent = `${rows.length} of ${list.length} achievements`;
    tbody.replaceChildren(...rows.map(a => h('tr', {},
      h('td', { class: 'num' }, String(a.no)),
      h('td', {}, h('div', { class: 'name' }, a.name), h('code', { class: 'apiname' }, a.id)),
      h('td', {}, a.description),
      h('td', {}, h('span', { class: `tag tag-${a.category.toLowerCase()}` }, a.category)),
    )));
  }

  root.append(
    h('h2', {}, 'Achievements'),
    h('p', { class: 'lead' }, `All ${list.length} Steam achievements, in the game's own order.`),
    h('div', { class: 'toolbar' }, search, chips),
    count,
    h('div', { class: 'table-wrap' }, h('table', {},
      h('thead', {}, h('tr', {}, h('th', {}, '#'), h('th', {}, 'Achievement'), h('th', {}, 'How to unlock'), h('th', {}, 'Category'))),
      tbody)),
    h('p', { class: 'source' }, 'Sources: ', data.sources.join('; '), '.'),
  );
  draw();
}
