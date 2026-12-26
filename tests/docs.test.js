// Every relative link and image in the Markdown files points at a file that exists, and every #anchor at a
// heading that exists: node tests/docs.test.js
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');

const mdFiles = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith('.') || e.name === 'node_modules' || e.name === 'build') continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p); else if (e.name.endsWith('.md')) mdFiles.push(p);
  }
})(ROOT);

// GitHub's heading anchors: lower case, spaces to -, most punctuation dropped
const anchor = h => h.trim().toLowerCase().replace(/[^\p{L}\p{N} _-]/gu, '').replace(/ /g, '-');
const anchorsOf = file => new Set(fs.readFileSync(file, 'utf8').split('\n').filter(l => /^#{1,6} /.test(l)).map(l => anchor(l.replace(/^#+ /, ''))));

let fails = 0, links = 0;
for (const file of mdFiles) {
  const text = fs.readFileSync(file, 'utf8').replace(/```[\s\S]*?```/g, '');
  for (const m of text.matchAll(/!?\[[^\]]*\]\(([^)\s]+)\)/g)) {
    const target = m[1];
    if (/^(https?:|mailto:)/.test(target)) continue;
    links++;
    const [rel, hash] = target.split('#');
    const dest = rel ? path.resolve(path.dirname(file), rel) : file;
    const where = path.relative(ROOT, file);
    if (!fs.existsSync(dest)) { fails++; console.log(`FAIL ${where}: ${target} does not exist`); continue; }
    if (hash && dest.endsWith('.md') && !anchorsOf(dest).has(hash)) { fails++; console.log(`FAIL ${where}: no heading for #${hash} in ${path.relative(ROOT, dest)}`); }
  }
}
console.log(fails ? `${fails} of ${links} links broken` : `all ${links} links in ${mdFiles.length} Markdown files resolve`);
process.exit(fails ? 1 : 0);
