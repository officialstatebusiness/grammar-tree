// Grammar Tree self-test without a window: node tests/test.js
// Checks reading, writing back, layout (no overlaps), SVG and PDF output for every sample tree.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ctx = { console, btoa: s => Buffer.from(s, 'latin1').toString('base64'), atob: s => Buffer.from(s, 'base64').toString('latin1'),
  unescape, encodeURIComponent };
ctx.globalThis = ctx;
vm.createContext(ctx);
// a stand-in for font measuring: proportional widths
ctx.GT = { measureText: (t, size, italic) => [...t].reduce((w, ch) => w + size * (/[mwMW]/.test(ch) ? 0.8 : /[il.,'′]/.test(ch) ? 0.3 : 0.52), 0) };
for (const f of ['core.js', 'layout.js', 'render.js', 'samples.js', 'build.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '../web/js', f), 'utf8'), ctx, { filename: f });
const GT = ctx.GT;
let fails = 0;
const ok = (c, msg) => { if (!c) { fails++; console.log('FAIL', msg); } };

// markup
ok(JSON.stringify(GT.markup("T'", true)) === JSON.stringify([{ t: 'T′', sub: false }]), 'prime');
ok(GT.markup('NP_i', true)[1].t === 'i' && GT.markup('NP_i', true)[1].sub, 'subscript');
ok(GT.markup('TP_{[-fin]}', true)[1].t === '[-fin]', 'braced subscript');
ok(GT.plain('\\0', false) === 'Ø', 'null symbol');
ok(GT.isUpright('PRO_i') && GT.isUpright('Ø') && !GT.isUpright('dog'), 'upright words');
// errors
for (const bad of ['[NP the', '[NP the]]', '[]', 'NP', '[NP x@a]\n-> a b']) {
  let threw = false; try { GT.parse(bad); } catch (e) { threw = e instanceof GT.ParseError; }
  ok(threw, 'error for ' + JSON.stringify(bad));
}

for (const s of GT.SAMPLES) {
  const doc = GT.parse(s.text);
  // round trip: text → tree → text → tree gives the same tree
  const again = GT.parse(GT.serialize(doc));
  ok(JSON.stringify(strip(again)) === JSON.stringify(strip(doc)), 'round trip ' + s.name);
  const L = GT.layout(doc, {});
  ok(!L.problems.length, 'arrows found ' + s.name);
  // no two boxes overlap
  const hs = L.hits;
  for (let i = 0; i < hs.length; i++) for (let j = i + 1; j < hs.length; j++) {
    const a = hs[i], b = hs[j];
    if (a.kind === 'word' && b.kind === 'word' && a.path.join() === b.path.join()) continue; // pieces of one head (be+ing) touch on purpose
    const ov = a.x + 1 < b.x + b.w && b.x + 1 < a.x + a.w && a.y + 1 < b.y + b.h && b.y + 1 < a.y + a.h;
    if (ov) { ok(false, `overlap in ${s.name}: ${label(doc, a)} / ${label(doc, b)}`); }
  }
  // no branch line passes through a word
  for (const l of L.lines) for (const h of hs) {
    if (h.kind !== 'word') continue;
    for (let t = 0.15; t < 0.86; t += 0.05) {
      const x = l.x1 + (l.x2 - l.x1) * t, y = l.y1 + (l.y2 - l.y1) * t;
      if (x > h.x + 1 && x < h.x + h.w - 1 && y > h.y + 2 && y < h.y + h.h - 2) { ok(false, `line through ${label(doc, h)} in ${s.name}`); break; }
    }
  }
  const svg = GT.toSVG(L);
  ok(svg.startsWith('<svg') && svg.includes('</svg>'), 'svg ' + s.name);
  const pdf = GT.toPDF(L, { title: s.name });
  ok(pdf.data.startsWith('%PDF-1.4') && pdf.data.trim().endsWith('%%EOF') && !pdf.missing.length, 'pdf ' + s.name + ' missing ' + pdf.missing);
  // xref offsets point at the objects
  const xrefAt = +/startxref\n(\d+)/.exec(pdf.data)[1];
  ok(pdf.data.slice(xrefAt, xrefAt + 4) === 'xref', 'pdf xref ' + s.name);
  const offs = pdf.data.slice(xrefAt).match(/^\d{10} 00000 n/mg).map(x => +x.slice(0, 10));
  offs.forEach((o, i) => ok(pdf.data.slice(o).startsWith((i + 1) + ' 0 obj'), 'pdf object ' + (i + 1) + ' ' + s.name));
  if (process.argv[2]) {
    fs.mkdirSync(process.argv[2], { recursive: true });
    const base = path.join(process.argv[2], s.name.replace(/[^A-Za-z0-9]+/g, '-'));
    fs.writeFileSync(base + '.svg', svg); fs.writeFileSync(base + '.pdf', Buffer.from(pdf.data, 'latin1'));
  }
  console.log('ok', s.name.padEnd(28), L.width + '×' + L.height + 'pt');
}
function strip(d) { return JSON.parse(JSON.stringify(d, (k, v) => k.startsWith('_') ? undefined : v)); }
function label(doc, h) { const n = GT.at(doc.root, h.path); return h.kind === 'word' ? n.words[h.wi].text : n.label; }

// ---- tap-to-build (build.js)
const shape = n => ({ l: n.label, w: n.words.map(w => w.text), k: n.kids.map(shape) });
const EXAMPLES = ['The farm cat was watching the small bird and jumped.', 'The farm cat, watching the small bird, jumped.',
  'Watching the small bird, the farm cat jumped.', 'The farm cat watching the small bird jumped.'];
const BEST = ['progressive', 'adjunct', 'adjunct', 'relative'];
EXAMPLES.forEach((sent, i) => {
  const t = GT.tokens(sent), g = GT.guessRoles(t);
  ok(g.best === BEST[i], 'template guess for example sentence ' + (i + 1) + ': ' + g.best);
  const r = GT.buildTemplate(g.best, t, g.roles[g.best], sent);
  const a = GT.parse(r.text), b = GT.parse(GT.SAMPLES[i].text);
  ok(JSON.stringify(shape(a.root)) === JSON.stringify(shape(b.root)), 'template rebuilds example tree ' + (i + 1));
  ok(a.arrows.length === b.arrows.length && !GT.layout(a, {}).problems.length, 'template arrows for example tree ' + (i + 1));
});
{
  const t = GT.tokens('Kim will read the book.'), g = GT.guessRoles(t);
  const r = GT.parse(GT.buildTemplate('simple', t, g.roles.simple).text);
  ok(JSON.stringify(shape(r.root)) === JSON.stringify(shape(GT.parse(GT.SAMPLES.find(s => s.name === 'Modal').text).root)), 'simple template with a modal');
  ok(GT.buildTemplate('progressive', t, { subject: [0] }).missing.join() === 'be,ing', 'missing parts are reported');
}
const sug = l => GT.suggestLabels(l)[0];
ok(sug(['D', 'N′']) === 'NP' && sug(['D', 'N']) === 'NP', 'suggest NP (not DP) over D + noun');
ok(sug(['NP', 'T′']) === 'TP' && sug(['T', 'VP']) === 'T′' && sug(['C', 'TP']) === 'C′' && sug(['C′']) === 'CP', 'suggest the clause spine');
ok(sug(['Prog', 'VP']) === 'Prog′' && sug(['Prog′']) === 'ProgP' && sug(['V', 'NP']) === 'V′', 'suggest progressive and verb phrases');
ok(sug(['N', 'N']) === 'N' && sug(['AdjP', 'N′']) === 'N′' && sug(['CP', 'TP']) === 'TP' && sug(['T′', 'Conj', 'T′']) === 'T′', 'compounds, adjuncts, fronting, coordination');
const vp = w => { const p = GT.verbParts(w); return p.t + ' ' + p.v; };
ok(vp('jumped') === '-ed jump' && vp('stopped') === '-ed stop' && vp('chased') === '-ed chase' && vp('ran') === '-ed run' && vp('watches') === '-s watch' && vp('tried') === '-ed try', 'tense ending and stem');
ok(GT.flatTree(GT.tokens('The bird sang.'), 'The bird sang.').startsWith('[S [D the] [N bird] [V sang]]'), 'flat starting tree');
console.log(fails ? fails + ' FAILED' : 'all passed');
process.exit(fails ? 1 : 0);
