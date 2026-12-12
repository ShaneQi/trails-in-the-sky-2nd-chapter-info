// What a game save can tell us about each Steam achievement.
// The game records every unlock in the save as scenario flag 900 + the
// achievement's index (and re-sends those to Steam on load), so an unlock is
// read straight from the save. For achievements not yet unlocked, progress
// comes from the reward-objective counters (global work vars), the chapter
// number (global work 12), max bracer BP (global work 18) and difficulty
// (global work 10). Hero of Liberl has no unlock call in the game.
//   { kind: 'done' | 'progress' | 'info' | 'unknown', text, value?, max? }
import { scenarioFlag } from './save.js';

const fmt = n => Math.floor(n).toLocaleString('en-US');
const GW = { difficulty: 10, chapter: 12, bracerBP: 18 };
const NIGHTMARE = 5;
const FLAG = { cleared: 401, nightmareSwitched: 403, levelPlus75: 408 };
const CHAPTER_NAMES = ['Prologue', 'Chapter 1', 'Chapter 2', 'Chapter 3', 'Chapter 4', 'Chapter 5', 'Chapter 6', 'Chapter 7', 'Chapter 8', 'Final Chapter'];

export const unlockedInSave = (s, index) => scenarioFlag(s, 900 + index);

function counter(value, max) {
  const v = Math.max(0, Math.min(value, max));
  return { kind: 'progress', value: v, max, text: `${fmt(value)} / ${fmt(max)}` };
}

// a: row of data/achievements.json; all: every row; objectives: data/reward_objectives.json rows; ranks: bracer ranks
export function achievementProgress(a, s, { all, objectives, ranks } = {}) {
  const index = a.no - 1;
  if (unlockedInSave(s, index)) return { kind: 'done', text: 'Unlocked (recorded in this save)' };

  if (a.objective) {
    const o = a.objective;
    return counter(s.globalWork[o.globalWork] || 0, o.threshold);
  }
  const chapter = s.globalWork[GW.chapter] || 0;
  const cleared = scenarioFlag(s, FLAG.cleared);
  const m = a.id.match(/^TROPHY_SCENARIO_(\d)$/);
  if (m) {
    const k = +m[1];
    if (k === 9) return cleared ? { kind: 'info', text: 'Game cleared, but this save has no record of the unlock' } : { kind: 'info', text: 'Unlocks at the ending' };
    if (chapter > k) return { kind: 'info', text: `${CHAPTER_NAMES[k]} is finished, but this save has no record of the unlock` };
    return { kind: 'info', text: chapter === k ? 'Current chapter' : `Not reached yet (save is in ${CHAPTER_NAMES[chapter] ?? `chapter ${chapter}`})` };
  }
  switch (a.id) {
    case 'TROPHY_ACHIEVE_COMP': {
      const need = (objectives || []).filter(o => !o.flags.includes('not_required_for_completion'));
      return counter(need.filter(o => s.rewardFlags[o.rewardId] & 1).length, need.length);
    }
    case 'TROPHY_BRACER_LV_MAX': {
      const bp = s.globalWork[GW.bracerBP] || 0;
      const rank = (ranks || []).filter(r => bp >= r.bp).pop();
      const p = counter(bp, 450);
      p.text = `${fmt(bp)} / 450 BP${rank ? ` (${rank.name})` : ''}`;
      return p;
    }
    case 'TROPHY_BRACER_1ST':
      return { kind: 'info', text: 'Unlocks after the Prologue training battle' };
    case 'TROPHY_SCENARIO_BEGIN':
      return { kind: 'info', text: 'Unlocks in the opening scene' };
    case 'TROPHY_NIGHTMARE': {
      if (s.globalWork[GW.difficulty] !== NIGHTMARE) return { kind: 'info', text: `This save isn't on Nightmare${s.chapter.difficulty ? ` (${s.chapter.difficulty})` : ''}, so it can't earn this` };
      if (scenarioFlag(s, FLAG.nightmareSwitched)) return { kind: 'info', text: 'Difficulty was switched to or from Nightmare mid-game, so this save can\'t earn it' };
      return { kind: 'info', text: 'On track: Nightmare since the start; finish the game on this save' };
    }
    case 'TROPHY_KILL_LOWE':
      return { kind: 'info', text: 'Unlocks in a Final Chapter battle' };
    case 'TROPHY_KILL_WEISMAN_LV175':
      return scenarioFlag(s, FLAG.levelPlus75)
        ? { kind: 'info', text: 'On track: the New Game+ “enemy level +75” option is on' }
        : { kind: 'info', text: 'Needs the New Game+ “enemy level +75” option, which is off in this save' };
    case 'TROPHY_PLATINUM': {
      const others = (all || []).filter(x => x.id !== 'TROPHY_PLATINUM');
      const p = counter(others.filter(x => unlockedInSave(s, x.no - 1)).length, others.length);
      p.text += ' other achievements unlocked';
      return p;
    }
    default:
      return { kind: 'unknown', text: 'Not tracked' };
  }
}
