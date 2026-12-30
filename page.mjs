// Reassembles the page from the saved tag index, no download:  node page.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const at = f => new URL(f, import.meta.url), read = f => readFileSync(at(f), 'utf8');
const html = read('template.html').replace('/*ENGINE*/', () => read('engine.mjs').replace(/^export /gm, ''))
  .replace('/*INDEX*/', () => read('index-data.json').replace(/</g, '\\u003c'));
for (const f of ['Scryfall Tag Finder.html', 'index.html']) writeFileSync(at(f), html);   // index.html is the one GitHub Pages serves
