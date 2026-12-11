export const h = (tag, attrs = {}, ...kids) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === false || v == null) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat().filter(k => k != null && k !== false));
  return el;
};

// Game text uses colour tags like <C3>5</C>; render the tagged part highlighted.
export function gameText(str = '') {
  const out = [];
  const re = /<C\d+>(.*?)<\/C>/gis;
  let last = 0, m;
  while ((m = re.exec(str))) {
    if (m.index > last) out.push(str.slice(last, m.index));
    out.push(h('span', { class: 'hl' }, m[1]));
    last = re.lastIndex;
  }
  if (last < str.length) out.push(str.slice(last));
  return out;
}

export async function getJSON(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  return r.json();
}

export function progressCell(p) {
  const bar = p.max ? h('progress', { value: p.value, max: p.max }) : null;
  return h('div', { class: `prog prog-${p.kind}` }, h('span', { class: 'dot' }), h('span', {}, p.text), bar);
}
