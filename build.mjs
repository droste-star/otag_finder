// Rebuilds the page with Scryfall's newest oracle tags:  node build.mjs
import { gunzipSync } from 'node:zlib';
import { readFileSync, writeFileSync } from 'node:fs';
import { terms, CONCEPTS } from './engine.mjs';
const here = new URL('.', import.meta.url), H = { 'User-Agent': 'TagFinder/1.0', Accept: '*/*' };
const get = async u => { const r = await fetch(u, { headers: H }); if (!r.ok) throw new Error(`${r.status} from ${u}`); return r; };
const bulk = (await (await get('https://api.scryfall.com/bulk-data')).json()).data;
const load = async type => {
  const b = bulk.find(x => x.type === type); console.log('Downloading', type, (b.compressed_size / 1e6).toFixed(0) + ' MB');
  const text = gunzipSync(Buffer.from(await (await get(b.jsonl_download_uri)).arrayBuffer())).toString('utf8');
  return { at: b.updated_at, rows: text.trim().split('\n').map(l => JSON.parse(l)) };
};
const T = await load('oracle_tags'), C = await load('oracle_cards');

const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const cardTerms = new Map(), df = new Map();
for (const c of C.rows) {
  const faces = c.card_faces || [c];
  let txt = faces.map(f => {
    let o = f.oracle_text || '';
    for (const n of [f.name, f.name?.split(',')[0]]) if (n?.length > 3) o = o.replace(new RegExp(esc(n), 'g'), 'this');
    return o;
  }).join('\n').replace(/\([^)]*\)/g, ' ');
  if (!c.oracle_id || !txt.trim()) continue;
  const set = new Set(txt.split(/\n|\. /).flatMap(terms));
  cardTerms.set(c.oracle_id, set);
  for (const w of set) df.set(w, (df.get(w) || 0) + 1);
}
const total = cardTerms.size, byId = new Map(T.rows.map(t => [t.id, t]));
const cards = (id, seen = new Set(), out = new Set()) => {   // a parent tag also covers its children, as on Scryfall
  if (seen.has(id) || !byId.has(id)) return out; seen.add(id);
  const t = byId.get(id); t.taggings.forEach(x => out.add(x.oracle_id)); t.child_ids.forEach(c => cards(c, seen, out)); return out;
};
const used = new Set(), tags = [];
for (const t of T.rows) {
  const ids = [...cards(t.id)]; if (!ids.length) continue;
  const withText = ids.filter(i => cardTerms.has(i)), out = { s: t.slug, n: ids.length };
  if (t.description) out.d = t.description.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\s+/g, ' ').slice(0, 260);
  if (t.aliases?.length) out.a = t.aliases;
  if (withText.length >= 5 && !t.slug.startsWith('cycle-')) {
    const c = new Map(); for (const i of withText) for (const w of cardTerms.get(i)) c.set(w, (c.get(w) || 0) + 1);
    let top = [...c].filter(([w, k]) => k >= 3 && df.get(w) >= 8).map(([w, k]) => { const p = k / (withText.length + 4); return [w, p * Math.log(p / (df.get(w) / total))]; })
      .filter(x => x[1] > 0.05).sort((a, b) => b[1] - a[1]).slice(0, 18);
    const nn = Math.hypot(...top.map(x => x[1])) || 1;
    out.p = top.map(([w, v]) => (used.add(w), [w, +(v / nn).toFixed(2)]));
  }
  tags.push(out);
}
const idf = Object.fromEntries([...used].map(w => [w, +Math.log(1 + total / df.get(w)).toFixed(2)]));
// Stop rather than publish a broken page if a download came back short.
if (tags.length < 4000 || total < 25000) throw new Error(`Download looks incomplete: ${tags.length} tags, ${total} cards`);
const index = { updated: T.at.slice(0, 10), tags, idf };
const slugs = new Set(tags.map(t => t.s));
const missing = CONCEPTS.map(c => c[1]).filter(x => typeof x === 'string' && !slugs.has(x));
if (missing.length) console.warn('Phrase list points at tags Scryfall no longer has:', missing.join(', '));
writeFileSync(new URL('index-data.json', here), JSON.stringify(index));
await import('./page.mjs');
console.log(`Done: ${tags.length} tags`);
