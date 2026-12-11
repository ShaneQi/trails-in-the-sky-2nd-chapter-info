// What a game save can tell us about each Steam achievement.
// Steam keeps the real unlock state; the save only holds game progress, so
// these are derived where the save allows and marked "unknown" otherwise.
//   { kind: 'done' | 'progress' | 'info' | 'unknown', text, value?, max? }

const SCENARIO = ['TROPHY_SCENARIO_0', 'TROPHY_SCENARIO_1', 'TROPHY_SCENARIO_2', 'TROPHY_SCENARIO_3',
  'TROPHY_SCENARIO_4', 'TROPHY_SCENARIO_5', 'TROPHY_SCENARIO_6', 'TROPHY_SCENARIO_7',
  'TROPHY_SCENARIO_8', 'TROPHY_SCENARIO_9'];

const fmt = n => n.toLocaleString('en-US');
const unknown = text => ({ kind: 'unknown', text });
const COUNTER = 'Counted by the game, but which save value holds it is not decoded yet.';

export function achievementProgress(id, s) {
  const ch = s.chapter.index;
  const k = SCENARIO.indexOf(id);
  if (k >= 0) {
    if (ch == null) return unknown('Chapter not recognised in this save.');
    if (ch > k) return { kind: 'done', text: `Done (save is in ${s.chapter.title.split(':')[0]})` };
    if (ch === k) return { kind: 'info', text: 'In progress: this is the current chapter' };
    return { kind: 'info', text: 'Not reached yet' };
  }
  switch (id) {
    case 'TROPHY_SCENARIO_BEGIN':
      return { kind: 'done', text: 'Done (the save is past the opening scene)' };
    case 'TROPHY_NIGHTMARE':
      return s.chapter.difficulty === 'Nightmare'
        ? { kind: 'info', text: 'Playing on Nightmare: finish the game on this save' }
        : { kind: 'info', text: `This save is on ${s.chapter.difficulty || 'another difficulty'}, so it can't earn this` };
    case 'TROPHY_MONS_NOTE_COMP':
      return { kind: 'progress', value: s.monstersRecorded, max: 410, text: `${s.monstersRecorded} / 410 enemies recorded` };
    case 'TROPHY_MONEY':
      return { kind: 'info', text: `${fmt(s.mira)} mira on hand (the lifetime total isn't decoded)` };
    case 'TROPHY_FISH_COMP':
      return { kind: 'info', text: `${s.fishTypesCaught} fish types caught (total number of types unknown)` };
    case 'TROPHY_QUEST_COMP': {
      const r = s.quests.filter(q => q.reported).length;
      return { kind: 'info', text: `${r} quests reported, ${s.quests.length} started (total unknown)` };
    }
    case 'TROPHY_ACHIEVE_COMP':
      return { kind: 'info', text: `${s.rewardsDone} reward objectives completed (total unknown)` };
    case 'TROPHY_ARTS_COMP':
      return { kind: 'info', text: `${s.artsKnown} different arts learned across the party` };
    case 'TROPHY_BRACER_1ST':
    case 'TROPHY_KILL_LOWE':
    case 'TROPHY_KILL_WEISMAN_LV175':
      return unknown('Set by a story event whose flag is not decoded yet.');
    case 'TROPHY_PLATINUM':
      return unknown('Steam tracks this; the save does not.');
    default:
      return unknown(COUNTER);
  }
}
