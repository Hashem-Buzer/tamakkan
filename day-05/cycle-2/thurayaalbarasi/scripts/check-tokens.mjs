// check:tokens — fail if .astro files use arbitrary Tailwind values like bg-[#fff] or p-[13px]
// for colour, border, radius, spacing or size utilities. Use theme tokens instead.
// Same as: ! grep -rnE '\b(bg|text|border|rounded|p|px|py|m|gap|w|h)-\[' src --include='*.astro' --exclude-dir=ui
// written in Node so it runs the same on Windows (cmd), bun and POSIX shells.
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../apps/web/src');
const pattern = /\b(bg|text|border|rounded|p|px|py|m|gap|w|h)-\[/;

const walk = dir =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === 'ui' ? [] : walk(full);
    return entry.name.endsWith('.astro') ? [full] : [];
  });

const hits = [];
for (const file of walk(root)) {
  fs.readFileSync(file, 'utf8')
    .split(/\r?\n/)
    .forEach((line, i) => {
      if (pattern.test(line)) hits.push(`${path.relative(process.cwd(), file)}:${i + 1}: ${line.trim()}`);
    });
}

if (hits.length) {
  console.error(hits.join('\n'));
  console.error(`\n${hits.length} arbitrary Tailwind value(s) found. Use theme tokens instead.`);
  process.exit(1);
}
console.log('check:tokens passed: no arbitrary Tailwind values in .astro files.');
