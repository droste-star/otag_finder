import { readFileSync } from 'node:fs'; import { createEngine } from './engine.mjs';
const e = createEngine(JSON.parse(readFileSync(new URL('index-data.json', import.meta.url))));
const Q = process.argv.slice(2).length ? process.argv.slice(2) : readFileSync(new URL('test-queries.txt', import.meta.url),'utf8').trim().split(/\r?\n/);
for (const q of Q) { const r = e.analyze(q);
  console.log('\n> ' + q + '\n  ' + [...r.filters.map(f => f.q), ...r.tags.filter(t => t.on).map(t => 'otag:' + t.tag.s + (t.score<1.5?`(${t.score.toFixed(2)})`:''))].join(' ') + `   [rest: ${r.rest}]\n  more: ` + r.tags.filter(t => !t.on).slice(0, 6).map(t => t.tag.s + ' ' + t.score.toFixed(2)).join(', ')); }
