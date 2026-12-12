// Tiny hash router. Each tab is a module in assets/pages/ exporting
// `render(el)`; register it in TABS below to add a new tab. Pages re-render
// when the save or the "Save progress" toggle changes.
import { h } from './lib/dom.js';
import { loadStored, setFile, getSave, progressOn, setProgress } from './lib/store.js';

const TABS = [
  { id: 'achievements', title: 'Achievements', load: () => import('./pages/achievements.js') },
  { id: 'quests', title: 'Quests', load: () => import('./pages/quests.js') },
  { id: 'books', title: 'Books', load: () => import('./pages/books.js') },
  { id: 'arts', title: 'Arts', load: () => import('./pages/arts.js') },
  { id: 'cooking', title: 'Cooking', load: () => import('./pages/cooking.js') },
  { id: 'items', title: 'Items', load: () => import('./pages/items.js') },
  { id: 'fish', title: 'Fish', load: () => import('./pages/fish.js') },
  { id: 'chests', title: 'Treasure Chests', load: () => import('./pages/chests.js') },
  { id: 'combat-handbook', title: 'Combat Handbook', load: () => import('./pages/combat-handbook.js') },
  { id: 'rewards', title: 'Rewards', load: () => import('./pages/rewards.js') },
  { id: 'my-save', title: 'My Save', load: () => import('./pages/my-save.js') },
];

const nav = document.getElementById('tabs');
const view = document.getElementById('view');

for (const t of TABS) nav.append(h('a', { href: `#/${t.id}`, 'data-tab': t.id }, t.title));

let seq = 0;
async function route() {
  const run = ++seq;
  const id = location.hash.replace(/^#\/?/, '').split('/')[0] || TABS[0].id;
  const tab = TABS.find(t => t.id === id) || TABS[0];
  for (const a of nav.children) a.toggleAttribute('aria-current', a.dataset.tab === tab.id);
  document.title = `${tab.title} · Trails in the Sky the 2nd Chapter`;
  const scroll = window.scrollY;
  const next = document.createElement('div');
  try {
    const mod = await tab.load();
    await mod.render(next);
  } catch (err) {
    next.textContent = `Could not load this page: ${err.message}`;
  }
  if (run !== seq) return;
  view.replaceChildren(...next.childNodes);
  window.scrollTo(0, scroll);
}

// Floating save widget: progress toggle + (re)upload button.
const fileInput = h('input', { type: 'file', hidden: true });
const toggle = h('input', { type: 'checkbox', role: 'switch', id: 'progress-toggle' });
const uploadBtn = h('button', { type: 'button', class: 'upload-btn' });
const status = h('div', { class: 'save-status', 'aria-live': 'polite' });
const widget = h('aside', { class: 'save-widget', 'aria-label': 'Save file' },
  h('label', { class: 'switch', for: 'progress-toggle' }, toggle, h('span', { class: 'track' }), 'Save progress'),
  uploadBtn, status, fileInput);
document.body.append(widget);

toggle.addEventListener('change', () => setProgress(toggle.checked));
uploadBtn.addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', async () => {
  const f = fileInput.files[0];
  fileInput.value = '';
  if (!f) return;
  status.textContent = 'Reading…';
  try {
    await setFile(f);
    status.textContent = '';
  } catch (e) {
    status.textContent = e.message;
  }
});

function syncWidget() {
  const s = getSave();
  toggle.checked = progressOn();
  toggle.disabled = !s;
  widget.title = s ? `Loaded: ${s.name}` : 'No save loaded';
  uploadBtn.textContent = s ? 'Re-upload save' : 'Upload save';
}

window.addEventListener('hashchange', route);
window.addEventListener('save-changed', () => { syncWidget(); route(); });
syncWidget();
route();
loadStored();
