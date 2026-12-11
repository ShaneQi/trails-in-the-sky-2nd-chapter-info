import { h, getJSON, gameText, progressCell } from '../lib/dom.js';
import { getSave, progressOn } from '../lib/store.js';
import { scenarioFlag } from '../lib/save.js';

const fmt = n => n.toLocaleString('en-US');

export async function render(root) {
  const save = progressOn() ? getSave().parsed : null;
  const [data, names] = await Promise.all([getJSON('data/arts.json'), save ? getJSON('data/characters.json') : null]);
  const arts = data.arts;
  const counted = arts.filter(a => a.flag != null);
  const total = counted.length;

  // Save: scenario flag 0x2008 + row is set once any party member has had the art (what "Activate N different arts"
  // counts); the per-character arts lists say who can cast it right now.
  const activated = a => save && a.flag != null && scenarioFlag(save, a.flag);
  const knownBy = new Map();
  if (save) for (const c of save.characters) for (const id of c.arts) {
    if (!knownBy.has(id)) knownBy.set(id, []);
    knownBy.get(id).push(names.characters[c.id] ?? `Character #${c.id}`);
  }

  let element = 'All', state = 'Any', q = '';
  const states = { Any: () => true, Activated: a => activated(a), 'Not yet': a => a.flag != null && !activated(a) };
  const search = h('input', { type: 'search', placeholder: 'Search arts…', 'aria-label': 'Search arts' });
  const elementChips = h('div', { class: 'chips', role: 'group', 'aria-label': 'Element' });
  const stateChips = h('div', { class: 'chips', role: 'group', 'aria-label': 'Status' });
  const count = h('p', { class: 'count' });
  const body = h('div', {});
  search.addEventListener('input', () => { q = search.value.trim().toLowerCase(); draw(); });

  function chips(el, options, get, set) {
    el.replaceChildren(...options.map(o => h('button', {
      type: 'button', 'aria-pressed': String(get() === o), onclick: () => { set(o); draw(); },
    }, o)));
  }

  function counter(list) {
    const v = list.filter(activated).length, max = list.length;
    return progressCell(v >= max ? { kind: 'done', value: max, max, text: `${max} / ${max} activated` }
      : { kind: 'progress', value: v, max, text: `${fmt(v)} / ${fmt(max)} activated` });
  }

  const needs = a => a.needs
    ? h('span', { class: 'needs' }, Object.entries(a.needs).map(([e, v]) => h('span', { class: `tag el el-${e.toLowerCase()}` }, `${e} ${v}`)))
    : h('span', { class: 'muted' }, 'Not from quartz');

  function saveCell(a) {
    const who = knownBy.get(a.id);
    return h('td', {},
      a.flag == null ? h('span', { class: 'tag' }, 'Not counted')
        : activated(a) ? h('span', { class: 'tag status status-done' }, 'Activated')
          : h('span', { class: 'tag' }, 'Not yet'),
      who ? h('div', { class: 'small-note muted' }, `Usable now: ${who.join(', ')}`) : null);
  }

  function section(el) {
    const all = arts.filter(a => a.element === el);
    const rows = all.filter(a => states[state](a) && (!q || `${a.name} ${a.description}`.toLowerCase().includes(q)));
    if (!rows.length) return null;
    return h('section', { class: 'card' },
      h('h3', {}, `${el} (${all.length})`),
      save ? counter(all.filter(a => a.flag != null)) : null,
      h('div', { class: 'table-wrap' }, h('table', { class: 'arts' },
        h('thead', {}, h('tr', {}, h('th', {}, 'Art'), h('th', { class: 'num' }, 'EP Cost'), h('th', {}, 'Elemental value'),
          h('th', {}, 'Description'), save ? h('th', {}, 'Your save') : null)),
        h('tbody', {}, rows.map(a => h('tr', {},
          h('td', { class: 'name' }, a.name),
          h('td', { class: 'num' }, fmt(a.ep)),
          h('td', {}, needs(a)),
          h('td', {}, gameText(a.description)),
          save ? saveCell(a) : null))))));
  }

  function draw() {
    chips(elementChips, ['All', ...data.elements], () => element, v => { element = v; });
    if (save) chips(stateChips, Object.keys(states), () => state, v => { state = v; });
    const shown = arts.filter(a => (element === 'All' || a.element === element) && states[state](a)
      && (!q || `${a.name} ${a.description}`.toLowerCase().includes(q)));
    count.textContent = `${shown.length} of ${arts.length} arts`;
    body.replaceChildren(...data.elements.filter(e => element === 'All' || e === element).map(section).filter(Boolean));
  }

  const extra = arts.filter(a => a.flag == null);
  const gw = save ? Math.min(save.globalWork[data.activate_all_work] || 0, total) : 0;
  root.append(
    h('h2', {}, 'Arts'),
    h('p', { class: 'lead' }, `The ${arts.length} orbal arts. An art becomes usable when a character's equipped quartz reach `,
      `its elemental values. The ${total} that quartz can grant count toward “Activate all arts”; `,
      `${extra.map(a => a.name).join(' and ')} are not in the game's orbment arts table and do not count.`),
    save ? h('p', { class: 'note' }, 'Your save: ', progressCell(gw >= total
      ? { kind: 'done', value: total, max: total, text: `${total} / ${total} activated` }
      : { kind: 'progress', value: gw, max: total, text: `${fmt(gw)} / ${fmt(total)} activated` })) : '',
    h('div', { class: 'toolbar' }, search, elementChips, save ? stateChips : null),
    count,
    body,
    h('p', { class: 'source' }, `Source: ${data.source}. “Activated” means the save has the game's per-art flag that `,
      '“Activate N different arts” counts; “Usable now” lists the characters whose orbment has the art.'),
  );
  draw();
}
