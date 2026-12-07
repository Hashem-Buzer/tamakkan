// Biome's GritQL plugin can't read .astro markup, so this does the same check there:
// any class with a raw value in square brackets (text-[17px], bg-[#7c3aed]) fails.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const RAW = /\b(bg|text|border|rounded|p|px|py|m|mx|my|gap|w|h)-\[[^\]]+\]/;
const SKIP = new Set(['ui', 'node_modules']);

function* astroFiles(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!SKIP.has(entry.name)) yield* astroFiles(path);
    } else if (entry.name.endsWith('.astro')) {
      yield path;
    }
  }
}

let found = 0;
for (const file of astroFiles('src')) {
  readFileSync(file, 'utf8')
    .split('\n')
    .forEach((line, i) => {
      if (RAW.test(line)) {
        console.log(`${file}:${i + 1}: ${line.trim()}`);
        found++;
      }
    });
}

if (found) {
  console.error(`\n${found} raw value(s) in .astro files. Use a token: bg-primary, text-lg, rounded-box.`);
  process.exit(1);
}
