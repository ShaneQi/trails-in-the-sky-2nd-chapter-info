// Parser for Trails in the Sky the 2nd Chapter (Steam) game saves (`savedata`, type 2).
// Runs entirely in the browser; nothing is uploaded anywhere.
// Written from the published layout (offsets are into the decompressed state).
import { decompress } from '../vendor/fzstd.js';

const STATE_SIZE = 0x20BD50;

const OFF = {
  scenarioFlags: 0x00000C, // 0x1000 bytes, 32768 bits
  globalWork: 0x05100C,    // i32[256]
  map: 0x05140C,           // char[32]
  parties: 0x05144C,       // 4 x 0x188
  activeParty: 0x051A6C,
  characters: 0x1142F0,    // 100 x 0x2A0
  inventory: 0x128A44,     // 5000 x {u16 count, u16 flags}
  quests: 0x1FF950,        // 256 x 0x50
  questsImported: 0x204950,
  monsterNote: 0x209950,   // 1024 x 4
  fishRecords: 0x20A950,   // 64 x 8
  fishCounts: 0x20AB50,    // u32[4]
  rewardFlags: 0x20B3A0,   // u8[0x200]
  sepith: 0x20B620,        // u32[8]
  mira: 0x20B640,
  medals: 0x20B644,
  playtime: 0x20B648,      // f64 seconds
};

const CRC_T = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function checksum(s) {
  let c = (s.length - 12) >>> 0;
  for (let i = 12; i < s.length; i++) c = (CRC_T[(c ^ s[i]) & 255] ^ (c >>> 8)) >>> 0;
  return c;
}

const CHAPTERS = ['Prologue', 'Chapter 1', 'Chapter 2', 'Chapter 3', 'Chapter 4', 'Chapter 5',
  'Chapter 6', 'Chapter 7', 'Chapter 8', 'Final Chapter'];

// "Prologue: A Young Girl's Decision [Nightmare]" -> { index: 0, title, difficulty }
function parseChapter(s = '') {
  const m = s.match(/^(.*?)\s*\[([^\]]+)\]\s*$/);
  const title = (m ? m[1] : s).trim();
  const difficulty = m ? m[2] : null;
  const head = title.split(':')[0].trim();
  let index = CHAPTERS.findIndex(c => c.toLowerCase() === head.toLowerCase());
  if (index < 0) index = null;
  return { index, title, difficulty };
}

// Script work values carry a 2-bit type tag: 1 = int (30-bit), 2 = float.
function workValue(u) {
  const tag = u >>> 30;
  if (tag === 1) return (u << 2) >> 2;
  if (tag === 2) { const f = new DataView(new ArrayBuffer(4)); f.setUint32(0, (u << 2) >>> 0, true); return f.getFloat32(0, true); }
  return null;
}

function parseQuests(dv, base) {
  const out = [];
  for (let id = 0; id < 256; id++) {
    const o = base + id * 0x50;
    const state = dv.getUint8(o + 2), reported = dv.getUint8(o + 3);
    if (!state && !reported) continue;
    out.push({ id, state, started: !!(state & 0x20), reported: reported === 1 || !!(state & 0x04), done: reported === 1, stepMask: dv.getUint32(o + 0x4C, true) });
  }
  return out;
}

export class SaveError extends Error {}

export function parseSave(buf) {
  const b = new Uint8Array(buf);
  if (b.length < 0x28) throw new SaveError('File is too small to be a save.');
  const hv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const u64 = i => Number(hv.getBigUint64(i * 8, true));
  const [stateOff, stateSize, thumbOff, thumbSize, metaOff] = [0, 1, 2, 3, 4].map(u64);
  if (stateOff !== 0x28 || stateOff + stateSize > b.length || thumbOff + thumbSize > b.length || metaOff > b.length)
    throw new SaveError('This does not look like a Trails in the Sky 2nd Chapter save file.');

  let state;
  try { state = decompress(b.subarray(stateOff, stateOff + stateSize)); }
  catch { throw new SaveError('Could not decompress the save data.'); }
  const dv = new DataView(state.buffer, state.byteOffset, state.byteLength);
  const version = dv.getUint32(0, true), type = dv.getUint32(4, true);
  if (type === 3) throw new SaveError('This is the system/options file (sdmem). Pick a game save (saveNNN) instead.');
  if (type !== 2 || state.length !== STATE_SIZE) throw new SaveError('Unsupported save type or size.');
  const checksumOk = dv.getUint32(8, true) === checksum(state);

  const meta = [];
  for (let p = metaOff; p < b.length && b[p] !== 0;) {
    const n = b[p];
    meta.push(new TextDecoder().decode(b.subarray(p + 1, p + 1 + n)));
    p += 1 + n;
  }
  const [stamp = '', chapterLine = '', location = '', info = ''] = meta;
  const savedAt = /^\d{14}$/.test(stamp)
    ? `${stamp.slice(0, 4)}-${stamp.slice(4, 6)}-${stamp.slice(6, 8)} ${stamp.slice(8, 10)}:${stamp.slice(10, 12)}:${stamp.slice(12, 14)}`
    : stamp;
  const objective = info.split('\n')[0].trim();
  const leader = (info.match(/-\s*([^\n]+)/) || [])[1]?.trim() || null;

  const u32 = o => dv.getUint32(o, true);
  const cstr = (o, n) => { const s = state.subarray(o, o + n); const z = s.indexOf(0); return new TextDecoder().decode(z < 0 ? s : s.subarray(0, z)); };

  const characters = [];
  for (let i = 0; i < 100; i++) {
    const o = OFF.characters + i * 0x2A0;
    const id = u32(o);
    if (id === 0xFFFF || (id === 0 && u32(o + 4) === 0)) continue;
    const u16s = (off, n) => Array.from({ length: n }, (_, k) => dv.getUint16(o + off + k * 2, true)).filter(v => v && v !== 0xFFFF);
    characters.push({
      slot: i, id, level: u32(o + 4), exp: u32(o + 8),
      hp: [u32(o + 0x0C), u32(o + 0x10)], ep: [u32(o + 0x14), u32(o + 0x18)], cp: [u32(o + 0x1C), u32(o + 0x20)],
      crafts: u16s(0x16C, 16), arts: u16s(0x18C, 80),
      quartz: Array.from({ length: 7 }, (_, k) => u32(o + 0x22C + k * 4)).filter(Boolean),
      slotLevels: Array.from({ length: 7 }, (_, k) => u32(o + 0x248 + k * 4)),
      equipment: Array.from({ length: 10 }, (_, k) => u32(o + 0x264 + k * 4)).filter(Boolean),
    });
  }

  const parties = [];
  for (let p = 0; p < 4; p++) {
    const o = OFF.parties + p * 0x188, members = [];
    for (let k = 0; k < 64; k++) { const c = dv.getUint16(o + 8 + k * 2, true); if (c !== 0xFFFF) members.push(c); }
    parties.push(members);
  }

  const items = [], everObtained = new Set();
  for (let id = 0; id < 5000; id++) {
    const n = dv.getUint16(OFF.inventory + id * 4, true);
    const flags = dv.getUint16(OFF.inventory + id * 4 + 2, true);
    if (n) items.push({ id, count: n });
    if (flags & 1) everObtained.add(id);   // set the first time the item is obtained; never cleared
  }

  let scenarioFlags = 0;
  for (let i = 0; i < 0x1000; i++) { let v = state[OFF.scenarioFlags + i]; while (v) { scenarioFlags += v & 1; v >>= 1; } }

  let monstersRecorded = 0;
  for (let i = 0; i < 1024; i++) if (state[OFF.monsterNote + i * 4] & 1) monstersRecorded++;

  let fishTypesCaught = 0;
  for (let i = 0; i < 64; i++) if (state[OFF.fishRecords + i * 8] & 1) fishTypesCaught++;

  let rewardsDone = 0;
  for (let i = 0; i < 0x200; i++) if (state[OFF.rewardFlags + i] & 1) rewardsDone++;

  const globalWork = Array.from({ length: 256 }, (_, i) => workValue(u32(OFF.globalWork + i * 4)) ?? 0);
  const rewardFlags = state.slice(OFF.rewardFlags, OFF.rewardFlags + 0x200);

  const quests = parseQuests(dv, OFF.quests);
  const arts = new Set(characters.flatMap(c => c.arts));

  return {
    version, checksumOk,
    savedAt, chapter: parseChapter(chapterLine), location, objective, leader,
    thumbnail: thumbSize ? b.slice(thumbOff, thumbOff + thumbSize) : null,
    playtimeSec: dv.getFloat64(OFF.playtime, true),
    mira: u32(OFF.mira), medals: u32(OFF.medals),
    sepith: Array.from({ length: 8 }, (_, k) => u32(OFF.sepith + k * 4)),
    map: cstr(OFF.map, 32),
    activeParty: u32(OFF.activeParty), parties, characters, items, everObtained,
    quests, questsImported: parseQuests(dv, OFF.questsImported).length, questsFC: parseQuests(dv, OFF.questsImported),
    scenarioFlags, monstersRecorded, fishTypesCaught,
    fishCaught: Array.from({ length: 4 }, (_, k) => u32(OFF.fishCounts + k * 4)),
    fishRecords: Array.from({ length: 64 }, (_, k) => { const o = OFF.fishRecords + k * 8; return { flags: state[o], count: dv.getUint16(o + 2, true), best: dv.getFloat32(o + 4, true) }; }), // flags: 1 caught, 2 rank A
    // enemy notebook: per handbook index, [flags (bit0 recorded), level seen]
    monsterNote: Array.from({ length: 1024 }, (_, i) => [state[OFF.monsterNote + i * 4], dv.getUint16(OFF.monsterNote + i * 4 + 2, true)]),
    itemFlags: Uint16Array.from({ length: 5000 }, (_, id) => dv.getUint16(OFF.inventory + id * 4 + 2, true)), // per item: 0x04 recipe learned, 0x10 dish created
    rewardsDone, rewardFlags, scenarioFlagBits: state.slice(OFF.scenarioFlags, OFF.scenarioFlags + 0x1000), artsKnown: arts.size, globalWork,
  };
}

export const scenarioFlag = (s, n) => !!(s.scenarioFlagBits[n >> 3] & (1 << (n & 7)));

export function formatPlaytime(sec) {
  const s = Math.floor(sec), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
  return `${h}:${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}
