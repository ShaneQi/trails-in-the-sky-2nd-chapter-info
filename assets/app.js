// Tiny hash router. Each tab is a module in assets/pages/ exporting
// `render(el)`; register it in TABS below to add a new tab.
const TABS = [
  { id: 'achievements', title: 'Achievements', load: () => import('./pages/achievements.js') },
];

const nav = document.getElementById('tabs');
const view = document.getElementById('view');

for (const t of TABS) {
  const a = document.createElement('a');
  a.href = `#/${t.id}`;
  a.textContent = t.title;
  a.dataset.tab = t.id;
  nav.appendChild(a);
}

async function route() {
  const id = location.hash.replace(/^#\/?/, '').split('/')[0] || TABS[0].id;
  const tab = TABS.find(t => t.id === id) || TABS[0];
  for (const a of nav.children) a.toggleAttribute('aria-current', a.dataset.tab === tab.id);
  document.title = `${tab.title} · Trails in the Sky the 2nd Chapter`;
  view.replaceChildren();
  try {
    const mod = await tab.load();
    await mod.render(view);
  } catch (err) {
    view.textContent = `Could not load this page: ${err.message}`;
  }
}

window.addEventListener('hashchange', route);
route();
