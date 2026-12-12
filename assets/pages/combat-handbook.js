import { h, getJSON, progressCell } from '../lib/dom.js';
import { getSave, progressOn } from '../lib/store.js';

const fmt = n => n.toLocaleString('en-US');
const EL_CLASS = ['earth', 'water', 'fire', 'wind', 'time', 'space', 'mirage'];

export async function render(root) {
  const save = progressOn() ? getSave().parsed : null;
  const data = await getJSON('data/combat_handbook.json');
  const L = data.labels;
  const note = save && save.monsterNote ? save.monsterNote : null;
  const recorded = e => !!(note && note[e.index] && note[e.index][0] & 1);
  const counted = data.entries.filter(e => e.counts);
  const tabs = [{ id: -1, name: 'All' }, ...data.areas];
  let area = -1, q = '', only = 'all';

  const search = h('input', { type: 'search', placeholder: 'Search enemies, drops or notes…', 'aria-label': 'Search enemies' });
  search.addEventListener('input', () => { q = search.value.trim().toLowerCase(); draw(); });
  const chips = h('div', { class: 'chips', role: 'group', 'aria-label': 'Area' });
  const saveChips = h('div', { class: 'chips', role: 'group', 'aria-label': 'Save filter' });
  const body = h('div', {});

  function chipRow(el, list, get, set) {
    el.replaceChildren(...list.map(t => {
      const b = h('button', { type: 'button', 'aria-pressed': String(get() === t.id) }, t.name);
      b.addEventListener('click', () => { set(t.id); draw(); });
      return b;
    }));
  }
  const counter = (value, max, label) => {
    const v = Math.min(value, max);
    return progressCell({ kind: v >= max ? 'done' : 'progress', value: v, max, text: `${label}: ${fmt(v)} / ${fmt(max)}` });
  };
  const tag = (text, cls = '') => h('span', { class: `tag ${cls}` }, text);
  const absorb = v => L.absorb.replace('%d', -v).replace('%%', '%');

  // Elements above 100% take extra damage, below 0% absorb.
  const elTag = (v, i) => tag(v < 0 ? `${data.elements[i]} ${absorb(v)}` : `${data.elements[i]} ${v}%`,
    `el-${EL_CLASS[i]}${v > 100 || v < 0 ? ' strong' : ''}`);
  const weakCell = e => {
    const out = e.elements.map((v, i) => [v, i]).filter(([v]) => v > 100 || v < 0).map(([v, i]) => elTag(v, i));
    return h('td', { class: 'tags' }, out.length ? out : h('span', { class: 'muted' }, '—'));
  };
  const dropsCell = e => h('td', { class: 'small-cell' }, e.drops.length
    ? h('ul', { class: 'ing' }, e.drops.map(d => h('li', {}, `${d.name} `, h('span', { class: 'muted' }, `${d.chance}%`))))
    : h('span', { class: 'muted' }, '—'));

  function details(e) {
    const stat = (label, v) => h('div', {}, h('div', { class: 'stat-label' }, label), h('div', { class: 'stat-value' }, v));
    return h('details', { class: 'mon-details' }, h('summary', {}, 'Details'),
      h('div', { class: 'mon-grid' },
        h('div', {}, h('h4', {}, L.parameters), h('div', { class: 'mon-stats' },
          stat(L.str, fmt(e.str)), stat(L.def, fmt(e.def)), stat(L.spd, fmt(e.spd)), stat(L.ats, fmt(e.ats)),
          stat(L.adf, fmt(e.adf)), stat(L.acc, e.acc), stat(L.eva, e.eva), stat(L.mov, e.mov))),
        h('div', {}, h('h4', {}, L.weak), h('div', { class: 'tags' }, e.elements.map(elTag))),
        h('div', {}, h('h4', {}, L.status), h('div', { class: 'tags' }, e.status.map((v, i) =>
          tag(`${data.status[i]} ${v}%`, v === 0 ? 'immune' : v > 100 ? 'status-missed' : '')))),
        h('div', {}, h('h4', {}, L.sepith), h('div', { class: 'tags' }, e.sepith.map((v, i) => v
          ? tag(`${data.sepith[i].replace(/ Sepith$/, '')} ${v}`, i < 7 ? `el-${EL_CLASS[i]}` : '') : null))),
      ));
  }

  function saveCell(e) {
    if (!recorded(e)) return h('td', {}, tag('Not recorded'));
    const lv = note[e.index][1];
    return h('td', { class: 'tags' }, tag('Recorded', 'status-done'), lv ? h('div', { class: 'desc' }, `Max Lv. seen ${lv}`) : null);
  }

  function matches(e) {
    if (area >= 0 && e.area !== area) return false;
    if (save && only === 'yes' && !recorded(e)) return false;
    if (save && only === 'no' && recorded(e)) return false;
    if (!q) return true;
    return [e.name, e.notes, ...e.drops.map(d => d.name)].join(' ').toLowerCase().includes(q);
  }

  function section(a) {
    const all = data.entries.filter(e => e.area === a.id).sort((x, y) => x.no - y.no);
    const rows = all.filter(matches);
    if (!rows.length) return null;
    return h('section', { class: 'card' },
      h('h3', {}, `${a.name} (${all.length})`),
      save ? counter(all.filter(recorded).length, all.length, 'Recorded') : null,
      h('div', { class: 'table-wrap' }, h('table', { class: 'mons' },
        h('thead', {}, h('tr', {}, h('th', {}, 'No.'), h('th', {}, 'Enemy'), h('th', { class: 'num' }, L.base_level),
          h('th', { class: 'num' }, L.hp), h('th', { class: 'num' }, L.stun), h('th', { class: 'num' }, L.exp),
          h('th', {}, 'Weak / absorbs'), h('th', {}, L.drops), save ? h('th', {}, 'Your save') : null)),
        h('tbody', {}, rows.map(e => h('tr', {},
          h('td', { class: 'num muted' }, String(e.no).padStart(2, '0')),
          h('td', { class: 'mon-cell' },
            h('div', { class: 'name' }, e.name, e.counts ? null : h('span', { class: 'tag small-tag', title: 'Not counted toward the “record all” achievement' }, 'not counted')),
            h('div', { class: 'desc' }, (e.notes || '').replace(/\s*\n\s*/g, ' ')), details(e)),
          h('td', { class: 'num' }, e.level),
          h('td', { class: 'num' }, fmt(e.hp)),
          h('td', { class: 'num' }, e.stun > 0 ? fmt(e.stun) : L.stun_none),
          h('td', { class: 'num' }, fmt(e.exp)),
          weakCell(e), dropsCell(e), save ? saveCell(e) : null))))));
  }

  function draw() {
    chipRow(chips, tabs, () => area, v => { area = v; });
    if (save) chipRow(saveChips, [{ id: 'all', name: 'Any' }, { id: 'yes', name: 'Recorded' }, { id: 'no', name: 'Not recorded' }], () => only, v => { only = v; });
    const secs = data.areas.filter(a => area < 0 || a.id === area).map(section).filter(Boolean);
    body.replaceChildren(...(secs.length ? secs : [h('p', { class: 'empty' }, 'No enemies match.')]));
  }

  const n = data.entries.length;
  root.append(
    h('h2', {}, L.title),
    h('p', { class: 'lead' }, `The ${n} enemies of the in-game ${L.title}, grouped by area like its ${L.list}: `,
      `${data.areas.map(a => `${data.entries.filter(e => e.area === a.id).length} ${a.name}`).join(', ')}. `,
      `${counted.length} of them count toward recording every enemy type (the ${n - counted.length} marked “not counted” do not).`),
    h('ul', { class: 'small-note' },
      h('li', {}, `${L.hp}, ${L.exp}, ${L.stun} and parameters are the game's own values at the ${L.base_level}, before the difficulty setting scales them.`),
      h('li', {}, `${L.weak}: 100% is normal damage, higher takes more, a negative value absorbs. ${L.status}: the chance multiplier for each ailment; 0% means it never lands.`),
      h('li', {}, `${L.drops} show the drop chance.`)),
    save ? h('div', { class: 'note' },
      counter(save.globalWork[data.counter] || 0, counted.length, `Enemy types recorded (achievement counter)`),
      note ? counter(data.entries.filter(recorded).length, n, 'Handbook entries recorded') : null) : '',
    h('div', { class: 'toolbar' }, search, chips, save ? saveChips : null),
    body,
    h('p', { class: 'source' }, `Source: ${data.source}. Save: “Recorded” is the save's enemy notebook entry; “Max Lv. seen” is the highest level you fought it at.`),
  );
  draw();
}
