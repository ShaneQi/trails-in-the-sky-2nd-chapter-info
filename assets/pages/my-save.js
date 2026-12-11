import { h } from '../lib/dom.js';
import { getSave, clear } from '../lib/store.js';
import { formatPlaytime } from '../lib/save.js';

const fmt = n => n.toLocaleString('en-US');
const KNOWN_CHR = { 0: 'Estelle' };   // chr ids; more names need the game's name table
const chrName = id => KNOWN_CHR[id] ?? `Character #${id}`;

const stat = (label, value) => h('div', { class: 'stat' }, h('div', { class: 'stat-label' }, label), h('div', { class: 'stat-value' }, value));
const section = (title, ...kids) => h('section', { class: 'card' }, h('h3', {}, title), ...kids);

export function render(root) {
  const rec = getSave();
  root.append(h('h2', {}, 'My Save'));

  if (!rec) {
    root.append(
      h('p', { class: 'lead' }, 'Load one of your saves to see its details here, and progress on the other tabs.'),
      h('div', { class: 'card empty' },
        h('p', {}, 'Use the ', h('strong', {}, 'Upload save'), ' button in the corner. Your saves are in:'),
        h('pre', {}, '%USERPROFILE%\\Saved Games\\Falcom\\Trails in the Sky 2nd Chapter\\savedata\\saveNNN\\savedata'),
        h('p', { class: 'muted' }, 'Pick the file named savedata inside a saveNNN folder (save000 is the first slot). ',
          'The file is read in your browser and kept only in this browser. It is never uploaded anywhere.')),
    );
    return;
  }

  const s = rec.parsed;
  const thumb = s.thumbnail ? URL.createObjectURL(new Blob([s.thumbnail], { type: 'image/png' })) : null;
  const party = s.parties[s.activeParty] || [];
  const members = s.characters.filter(c => c.level > 0);
  const reported = s.quests.filter(q => q.reported).length;
  const itemTotal = s.items.reduce((a, i) => a + i.count, 0);

  root.append(
    h('p', { class: 'lead' }, `Loaded ${rec.name} (${fmt(rec.size)} bytes). Read in your browser only; it is never uploaded.`),
    h('section', { class: 'card hero' },
      thumb && h('img', { src: thumb, alt: 'Save screenshot', class: 'thumb' }),
      h('div', {},
        h('div', { class: 'chapter' }, s.chapter.title || 'Unknown chapter'),
        h('div', { class: 'muted' }, [s.chapter.difficulty, s.location].filter(Boolean).join(' · ')),
        s.objective && h('p', {}, h('strong', {}, 'Objective: '), s.objective),
        h('div', { class: 'stats' },
          stat('Playtime', formatPlaytime(s.playtimeSec)),
          stat('Saved', s.savedAt),
          stat('Mira', fmt(s.mira)),
          stat('Medals', fmt(s.medals)),
        ))),
    section('Party',
      h('p', { class: 'muted' }, `Active party: ${party.map(chrName).join(', ') || 'none'}`),
      h('div', { class: 'table-wrap' }, h('table', {},
        h('thead', {}, h('tr', {}, ...['Character', 'Level', 'EXP', 'HP', 'EP', 'CP', 'Crafts', 'Arts'].map(t => h('th', {}, t)))),
        h('tbody', {}, members.map(c => h('tr', {},
          h('td', {}, chrName(c.id)), h('td', {}, String(c.level)), h('td', {}, fmt(c.exp)),
          h('td', {}, `${fmt(c.hp[0])} / ${fmt(c.hp[1])}`), h('td', {}, `${c.ep[0]} / ${c.ep[1]}`),
          h('td', {}, `${c.cp[0]} / ${c.cp[1]}`), h('td', {}, String(c.crafts.length)), h('td', {}, String(c.arts.length)))))))),
    section('Progress',
      h('div', { class: 'stats' },
        stat('Quests reported', `${reported} (${s.quests.length} started)`),
        stat('1st Chapter quests carried over', String(s.questsImported)),
        stat('Enemies recorded', `${s.monstersRecorded} / 410`),
        stat('Fish types caught', String(s.fishTypesCaught)),
        stat('Reward objectives done', String(s.rewardsDone)),
        stat('Story flags set', fmt(s.scenarioFlags)),
      )),
    section('Inventory',
      h('div', { class: 'stats' },
        stat('Different items', fmt(s.items.length)),
        stat('Total items', fmt(itemTotal)),
        stat('Sepith (8 kinds)', s.sepith.map(fmt).join(' · ')),
      ),
      h('p', { class: 'muted' }, 'Item names need the game\'s item table, which this site doesn\'t have yet.')),
    h('p', { class: 'muted small' },
      `Save version ${s.version}, map ${s.map}, checksum ${s.checksumOk ? 'OK' : 'does not match (file may be damaged)'}. `,
      h('button', { type: 'button', class: 'link', onclick: () => clear() }, 'Remove this save from the browser')),
  );
}
