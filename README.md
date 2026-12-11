# Trails in the Sky the 2nd Chapter · Game Info

A static reference site for *Trails in the Sky the 2nd Chapter* (Steam, app 4225980).
No build step: plain HTML, CSS and ES modules, so it runs on GitHub Pages as is
(Settings → Pages → Deploy from branch `main`, folder `/`).

## Tabs

| Tab | Data |
|---|---|
| Achievements | `data/achievements.json` (49 entries) |

## Layout

```
index.html               page shell (header, tab bar, view)
assets/app.js            hash router + tab registry (TABS)
assets/pages/<tab>.js    one module per tab, exports render(el)
assets/style.css         shared styles (light/dark)
data/<tab>.json          the data each tab shows
```

To add a tab: put its data in `data/`, write `assets/pages/<id>.js` with `export async function render(el)`,
and add `{ id, title, load }` to `TABS` in `assets/app.js`.

## Local preview

`fetch()` needs HTTP, so serve the folder: `python3 -m http.server` and open http://localhost:8000.

## Sources

- Achievement API names and order: `sora_2nd.exe` (build 26290169) registers exactly 49 `TROPHY_*` ids.
- English names and descriptions: the Steam achievement list.
