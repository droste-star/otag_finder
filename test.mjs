import { readFileSync } from 'node:fs'; import { createEngine } from './engine.mjs';
const e = createEngine(JSON.parse(readFileSync(new URL('index-data.json', import.meta.url))));
if (process.argv[2] === '--check') {   // quick pass/fail used by the weekly refresh
  const want = { 'whenever a creature dies, each opponent loses life': 'blood-artist-ability', 'board wipe': 'sweeper', 'mana rock': 'mana-rock', 'elf tribal': 'typal-elf',
    'cards that care about having no cards in hand': 'hellbent', 'legendary creature that cares about artifacts': 'synergy-artifact' };
  const bad = Object.entries(want).filter(([d, tag]) => !e.analyze(d).tags.some(x => x.on && x.tag.s === tag));
  for (const [d, tag] of bad) console.error(`"${d}" no longer finds ${tag}`);
  console.log(bad.length ? 'FAILED' : 'All checks passed'); process.exit(bad.length ? 1 : 0);
}
const Q = process.argv.slice(2).length ? process.argv.slice(2) : readFileSync(new URL('test-queries.txt', import.meta.url),'utf8').trim().split(/\r?\n/);
for (const q of Q) { const r = e.analyze(q);
  console.log('\n> ' + q + '\n  ' + [...r.filters.map(f => f.q), ...r.tags.filter(t => t.on).map(t => 'otag:' + t.tag.s + (t.score<1.5?`(${t.score.toFixed(2)})`:''))].join(' ') + `   [rest: ${r.rest}]\n  more: ` + r.tags.filter(t => !t.on).slice(0, 6).map(t => t.tag.s + ' ' + t.score.toFixed(2)).join(', ')); }
