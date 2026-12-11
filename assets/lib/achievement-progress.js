// What a game save can tell us about each Steam achievement.
// Steam keeps the real unlock state. 31 achievements are tied to an in-game
// reward objective (t_achievement AchievementTableData): its counter lives in
// the save's global work vars and its "done" bit in the save's reward flags,
// so their progress is exact. The rest are derived where possible.
//   { kind: 'done' | 'progress' | 'info' | 'unknown', text, value?, max? }

const SCENARIO = ['TROPHY_SCENARIO_0', 'TROPHY_SCENARIO_1', 'TROPHY_SCENARIO_2', 'TROPHY_SCENARIO_3',
  'TROPHY_SCENARIO_4', 'TROPHY_SCENARIO_5', 'TROPHY_SCENARIO_6', 'TROPHY_SCENARIO_7',
  'TROPHY_SCENARIO_8', 'TROPHY_SCENARIO_9'];

const fmt = n => Math.floor(n).toLocaleString('en-US');
const unknown = text => ({ kind: 'unknown', text });

function counter(s, value, max, done) {
  if (done) return { kind: 'done', value: max, max, text: 'Done in this save' };
  const v = Math.max(0, Math.min(value, max));
  return { kind: 'progress', value: v, max, text: `${fmt(value)} / ${fmt(max)}` };
}

// objectives: rows of data/reward_objectives.json
export function achievementProgress(a, s, objectives) {
  if (a.objective) {
    const o = a.objective;
    return counter(s, s.globalWork[o.globalWork] || 0, o.threshold, !!(s.rewardFlags[o.rewardId] & 1));
  }
  if (a.id === 'TROPHY_ACHIEVE_COMP' && objectives) {
    const need = objectives.filter(o => !o.flags.includes('not_required_for_completion'));
    const done = need.filter(o => s.rewardFlags[o.rewardId] & 1).length;
    return counter(s, done, need.length, done === need.length);
  }
  const ch = s.chapter.index;
  const k = SCENARIO.indexOf(a.id);
  if (k >= 0) {
    if (ch == null) return unknown('Chapter not recognised in this save.');
    if (ch > k) return { kind: 'done', text: `Done (save is in ${s.chapter.title.split(':')[0]})` };
    if (ch === k) return { kind: 'info', text: 'In progress: this is the current chapter' };
    return { kind: 'info', text: 'Not reached yet' };
  }
  switch (a.id) {
    case 'TROPHY_SCENARIO_BEGIN':
      return { kind: 'done', text: 'Done (the save is past the opening scene)' };
    case 'TROPHY_NIGHTMARE':
      return s.chapter.difficulty === 'Nightmare'
        ? { kind: 'info', text: 'Playing on Nightmare: finish the game on this save' }
        : { kind: 'info', text: `This save is on ${s.chapter.difficulty || 'another difficulty'}, so it can't earn this` };
    case 'TROPHY_PLATINUM':
      return unknown('Steam tracks this; the save does not.');
    default:
      return unknown('Set by a story event whose flag is not decoded yet.');
  }
}
