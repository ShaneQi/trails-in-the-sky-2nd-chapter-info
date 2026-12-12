# Trails in the Sky the 2nd Chapter · Game Info

A static reference site for *Trails in the Sky the 2nd Chapter* (Steam, app 4225980).
No build step: plain HTML, CSS and ES modules, so it runs on GitHub Pages as is
(Settings → Pages → Deploy from branch `main`, folder `/`).

## Tabs

| Tab | Data |
|---|---|
| Achievements | `data/achievements.json` (49, from `t_achievement` PlayRecordData + exe ids); save progress via `data/reward_objectives.json` (222 rows) and `assets/lib/achievement-progress.js` |
| Quests | `data/quests.json` (99, `t_quest`, `t_chapter`; the 87 that count are shown); status and ticked journal steps from the save quest blocks |
| Books | `data/books.json` (`t_item` kind 13; the 26 2nd Chapter books shown); counters from save global work 54–56, registered = the item's "ever obtained" flag in the save; text from `t_books` |
| Arts | `data/arts.json` (72, `t_skill` SkillParam arts + `t_orbment` ArtsParam elemental values; 70 count toward "Activate all arts"); save progress from scenario flags 0x2008+row and global work 65, usable-now from character arts lists |
| Cooking | `data/cooking.json` (87 Recipe Book dishes from `t_notemenu` NoteCook*, shops from `t_shop`); learned / created from save inventory flag bits 0x04 / 0x10, totals from global work 52 / 53 |
| Items | `data/item_catalog.json` (1382 `t_item` rows; stats, effect text from `t_itemhelp`, price; via the context repo's `tools/items.js`); owned counts from inventory + equipment + set quartz |
| Fish | `data/fish.json` (26, `t_minigame_fishing` FishInfo/FishingSpot/bait/rod tables, `t_place` names; built by the context repo's `tools/fish_site.js`); caught count, best length and Rank A from the save's fish records |
| Treasure Chests | `data/treasure_chests.json` (566, `t_tbox` `TBoxParam` + `t_place` names; context repo `tools/tboxes.js`); opened = save scenario flag 1500 + table row, total from global work 57 |
| Combat Handbook | `data/combat_handbook.json` (414 enemies, `t_notemenu` `NoteMonsRecordData` + `t_status` `StatusParam`: base-level stats, elements, status efficacy, sepith, drops); recorded entries and max level seen from the save's enemy notebook, counter = global work 51 (410) |
| Rewards | `data/reward_objectives.json` (222, `t_achievement` AchievementTableData); progress from save global work + reward flags |
| My Save | the user's own save, parsed in the browser; names from `data/characters.json` (`t_name`) and `data/items.json` (`t_item`) |

Game tables come from `data/game_en/` in the context repo (made by its `tools/gamedata.js` from `table_en.pac`).

## Save file support

A floating panel (bottom right) has a **Save progress** toggle and an **Upload / Re-upload save** button.
The save (`…\Saved Games\Falcom\Trails in the Sky 2nd Chapter\savedata\saveNNN\savedata`) is parsed
client-side by `assets/lib/save.js` and kept only in the browser's IndexedDB (`assets/lib/store.js`); it is
never sent anywhere. Pages read it with `getSave()` / `progressOn()` and re-render on the `save-changed` event,
so a new tab can show save progress the same way Achievements does.

zstd decompression uses the vendored [fzstd](https://github.com/101arrowz/fzstd) 0.1.1 (MIT, `assets/vendor/`).

## Layout

```
index.html               page shell (header, tab bar, view)
assets/app.js            hash router + tab registry (TABS)
assets/pages/<tab>.js    one module per tab, exports render(el)
assets/lib/              save parser, save store + toggle, DOM helper
assets/vendor/           third-party code (fzstd)
assets/style.css         shared styles (light/dark)
data/<tab>.json          the data each tab shows
```

To add a tab: put its data in `data/`, write `assets/pages/<id>.js` with `export async function render(el)`,
and add `{ id, title, load }` to `TABS` in `assets/app.js`.

## Local preview

`fetch()` needs HTTP, so serve the folder: `python3 -m http.server` and open http://localhost:8000.

## Sources

**Game data only.** Everything shown comes from the game itself (the exe and its data files); no external
sites. See `CLAUDE.md`.
