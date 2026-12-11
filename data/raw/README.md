# Raw game data (English)

Extracted from the game's own files only: `pac/steam/table_en.pac` and the Steam achievement ids in `sora_2nd.exe`
(game build 26290169), with `tools/gamedata.js` in the context repo. Text and numbers only.

| File | Source table / section | Rows |
|---|---|---|
| `achievements.json` | `t_achievement.tbl` `PlayRecordData` + `TROPHY_*` ids from the exe | 49 |
| `reward_objectives.json` | `t_achievement.tbl` `AchievementTableData` | 222 |
| `reward_objective_categories.json` | `t_achievement.tbl` `AchievementCategoryData` | 6 |
| `items.json` | `t_item.tbl` `ItemTableData` | 1382 |
| `item_kinds.json` | `t_item.tbl` `ItemKindParam2` | 30 |
| `characters.json` | `t_name.tbl` `NameTableData` | 1583 |

Reward objective fields: `global_work` is the save's global-work counter index, `threshold` the value to reach,
`reward_id` the index into the save's reward flags, `condition_flag` a scenario flag that must be set before the
objective is active (0 = always), `steam_index` the Steam achievement it unlocks (index into `achievements.json`).
`grade` in `achievements.json` is the raw value 0–3 (3 = the "unlock all" achievement); the bronze/silver/gold
names are inferred. Description strings keep the game's colour tags (`<C3>…</C>`).
