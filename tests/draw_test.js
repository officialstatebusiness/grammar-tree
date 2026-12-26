// Drawing extras: text styles, second lines, words on one line, right-to-left, LaTeX and import.
//   node tests/draw_test.js            run the checks
//   node tests/draw_test.js --record   write tests/layout_snapshot.json again (only when a change to the
//                                      drawing of plain trees is meant; the checks compare against it)
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');
const ctx = { console, btoa: s => Buffer.from(s, 'latin1').toString('base64'), atob: s => Buffer.from(s, 'base64').toString('latin1'),
  unescape, encodeURIComponent };
ctx.globalThis = ctx;
vm.createContext(ctx);
// the same stand-in for font measuring as tests/test.js (it takes no notice of bold)
ctx.GT = { measureText: (t, size, italic) => [...t].reduce((w, ch) => w + size * (/[mwMW]/.test(ch) ? 0.8 : /[il.,'′]/.test(ch) ? 0.3 : 0.52), 0) };
for (const f of ['core.js', 'layout.js', 'render.js', 'export.js']) {
  const p = path.join(__dirname, '../web/js', f);
  if (fs.existsSync(p)) vm.runInContext(fs.readFileSync(p, 'utf8'), ctx, { filename: f });
}
const GT = ctx.GT;
let fails = 0;
const ok = (c, msg) => { if (!c) { fails++; console.log('FAIL', msg); } };

// ---- what a plain tree's drawing comes down to: every number of the layout, and the SVG and PDF made from it
const r6 = n => Math.round(n * 1e6) / 1e6;
const sha = s => crypto.createHash('sha256').update(s, 'latin1').digest('hex').slice(0, 16);
function snap(L) {
  const pdf = GT.toPDF(L).data;
  return {
    width: L.width, height: L.height,
    texts: L.texts.map(t => [r6(t.x), r6(t.y), t.kind, t.path.join('.'), t.wi === undefined ? -1 : t.wi, !!t.italic, t.runs.map(r => (r.sub ? '_' : '') + r.t).join('|')]),
    lines: L.lines.map(l => [r6(l.x1), r6(l.y1), r6(l.x2), r6(l.y2)]),
    tris: L.tris.map(t => t.map(p => [r6(p[0]), r6(p[1])])),
    arrows: L.arrows.map(a => [r6(a.x0), r6(a.y0), a.c1.map(r6), a.c2.map(r6), r6(a.x1), r6(a.y1), a.head.map(p => p.map(r6)), a.style, a.index]),
    hits: L.hits.map(h => [r6(h.x), r6(h.y), r6(h.w), r6(h.h), h.kind, h.path.join('.'), h.wi === undefined ? -1 : h.wi]),
    caption: L.caption ? [r6(L.caption.x), r6(L.caption.y), r6(L.caption.w), L.caption.size, L.caption.runs.map(r => (r.sub ? '_' : '') + r.t).join('|')] : null,
    svg: sha(GT.toSVG(L)),
    pdfDrawing: sha(pdf.slice(pdf.indexOf('stream\n'), pdf.indexOf('\nendstream'))),
  };
}
const STYLES = { default: {}, compact: { spacing: 'tidy', wordLines: true }, big: { size: 20, font: 'Helvetica' } };
const SNAP_FILE = path.join(__dirname, 'layout_snapshot.json');
function snapshotNow() {
  const out = {};
  for (const n of [1, 2, 3, 4]) {
    const j = JSON.parse(fs.readFileSync(path.join(__dirname, '../samples/example-' + n + '.gtree'), 'utf8'));
    for (const [name, st] of Object.entries(STYLES)) out['example-' + n + ' ' + name] = snap(GT.layout(GT.parse(j.text), Object.assign({}, j.style, st)));
  }
  return out;
}
if (process.argv[2] === '--record') {
  fs.writeFileSync(SNAP_FILE, JSON.stringify(snapshotNow()) + '\n');
  console.log('recorded', SNAP_FILE);
  process.exit(0);
}

const J = x => JSON.stringify(x);
const same = (got, want, msg) => ok(J(got) === J(want), msg + ': got ' + J(got));
const strip = d => JSON.parse(JSON.stringify(d, (k, v) => k.startsWith('_') ? undefined : v));
const runs = (raw, isLabel) => GT.markupLines(raw, !!isLabel);

// ---- plain trees draw as they always did (the four example trees, three styles, every number, the SVG and the PDF drawing)
{
  const want = JSON.parse(fs.readFileSync(SNAP_FILE, 'utf8')), got = snapshotNow();
  same(Object.keys(got), Object.keys(want), 'snapshot has the same trees');
  for (const k of Object.keys(want)) for (const part of Object.keys(want[k])) ok(J(got[k][part]) === J(want[k][part]), 'unchanged drawing: ' + k + ' / ' + part);
}

// ---- the markup: what each form turns into
same(runs('\\b{dog}'), [[{ t: 'dog', sub: false, b: true }]], 'bold');
same(runs('\\s{t_i}'), [[{ t: 't', sub: false, s: true }, { t: 'i', sub: true, s: true }]], 'struck through, with a subscript inside');
same(runs('\\u{a}b'), [[{ t: 'a', sub: false, u: true }, { t: 'b', sub: false }]], 'underline');
same(runs('\\sc{Past}'), [[{ t: 'P', sub: false }, { t: 'AST', sub: false, sc: true }]], 'small capitals');
same(runs('x^{2}'), [[{ t: 'x', sub: false }, { t: '2', sub: false, sup: true }]], 'raised text');
same(runs('^{2}'), [[{ t: '^{2}', sub: false }]], 'a leading ^ is not raised text');
same(runs('x^2'), [[{ t: 'x^2', sub: false }]], 'a ^ without braces is a plain sign');
same(runs('\\c{red}{dog}'), [[{ t: 'dog', sub: false, c: '#c62828' }]], 'a colour by name');
same(runs('\\c{#AA3300}{x}'), [[{ t: 'x', sub: false, c: '#aa3300' }]], 'a colour by code');
same(runs('\\box{NP}', true), [[{ t: 'NP', sub: false, box: true }]], 'a box');
same(runs('\\b{\\s{\\c{blue}{x}}}'), [[{ t: 'x', sub: false, b: true, s: true, c: '#1558b0' }]], 'styles inside each other');
same(runs('\\b{\\theta}_i'), [[{ t: 'θ', sub: false, b: true }, { t: 'i', sub: true }]], 'Greek inside bold, then a subscript');
same(runs('\\b{T\'}_{[-fin]}', true), [[{ t: 'T′', sub: false, b: true }, { t: '[-fin]', sub: true }]], 'a prime inside bold, a braced subscript');
same(runs('\\s{\\0}'), [[{ t: 'Ø', sub: false, s: true }]], 'the empty sign struck through');
same(runs('T\\n{[past, 3sg]}', true), [[{ t: 'T', sub: false }], [{ t: '[past, 3sg]', sub: false }]], 'a feature line under a label');
same(runs('gato\\ncat'), [[{ t: 'gato', sub: false }], [{ t: 'cat', sub: false }]], 'a gloss under a word');
same(runs('a\\n\\b{b}\\nc').length, 3, 'three lines');
same(runs('\\[a\\]\\{\\}\\\\'), [[{ t: '[a]{}\\', sub: false }]], 'backslash + sign is still that sign');
same(runs('*The'), [[{ t: '*The', sub: false }]], 'a star stays a star');
same(runs('**The** *dog*'), [[{ t: '**The** *dog*', sub: false }]], 'stars never mean bold');
same(runs("T'", true), [[{ t: 'T′', sub: false }]], 'old markup gives the same runs as before');
same(GT.plain('\\b{NP}_i\\n{x}', true), 'NPi', 'plain text is the first line without the styles');
ok(GT.isUpright('\\s{t_i}') && GT.isUpright('\\s{PRO}') && !GT.isUpright('\\s{dog}'), 'a struck-through trace stays upright');
// colours are checked before they go into a drawing
for (const bad of ['evil"', 'red;x', '#12345', '#12345g', 'url(x)', 'constructor', '"><script>']) same(GT.colour(bad), '', 'colour not accepted: ' + bad);
same(runs('\\c{"><script>}{x}'), [[{ t: 'x', sub: false }]], 'text with a colour that is not accepted is drawn plain');
same([GT.colour('red'), GT.colour('grey'), GT.colour(' #ABCDEF ')], ['#c62828', '#666666', '#abcdef'], 'colours that are accepted');

// ---- every form survives text → tree → text → tree, as a word and as a label
const FORMS = ['\\b{dog}', '\\s{t_i}', '\\u{dog}', '\\sc{past}', 'x^{2}', '\\c{red}{dog}', '\\c{#aa3300}{dog}', '\\box{dog}', '\\b{the dog}',
  '\\b{\\s{\\c{blue}{x}}}', 'gato\\ncat', 'gato\\n{the cat}', 'T\\n{[past]}', '\\b{\\theta}_{i j}', '+\\s{ing}', '~\\b{dog}', '*The', '\\[a\\]', '\\{', '\\\\'];
for (const f of FORMS) {
  const text = '[XP [' + f + '@lab ' + f + '@w1 other] [YP ' + f + ' [Z z]]]\n-> w1 lab\n';
  let a = null, b = null, out = '';
  try { a = GT.parse(text); out = GT.serialize(a); b = GT.parse(out); } catch (e) { /* reported below */ }
  ok(a && b && J(strip(a)) === J(strip(b)), 'round trip keeps ' + f);
  ok(a && a.root.kids[0].label === f && a.root.kids[0].words[0].text === f && a.root.kids[0].words[0].id === 'w1', 'read as one piece: ' + f);
  ok(b && GT.serialize(b) === out, 'writing twice gives the same text: ' + f);
  ok(J(runs(GT.escapeText(f))) === J(runs(f)) && GT.escapeText(GT.escapeText(f)) === GT.escapeText(f), 'typing it into a field keeps how it looks: ' + f);
}
{
  const d = GT.parse('[CP [C *The] [N *dog*]]');
  ok(d.root.kids[0].words[0].text === '*The' && GT.serialize(d).includes('[C *The]'), '*The stays as typed in the text');
  const L = GT.layout(d, {});
  ok(L.texts.some(t => t.runs[0].t === '*The' && !t.runs[0].b) && GT.toSVG(L).includes('>*The<') && !GT.toSVG(L).includes('font-weight'), '*The is drawn as a plain star and word');
}

// ---- the menu's style switches
same(GT.restyle('NP', 'b', true), '\\b{NP}', 'bold on');
same(GT.restyle('\\b{NP}', 'b', false), 'NP', 'bold off');
same(GT.restyle('\\b{NP}', 'b'), 'NP', 'no value: switch');
same(GT.restyle('\\s{\\b{NP}}', 'b', false), '\\s{NP}', 'an inner style comes off');
same(GT.restyle('\\c{red}{\\b{NP}}', 'c', 'blue'), '\\c{blue}{\\b{NP}}', 'a colour is replaced');
same(GT.restyle('\\c{red}{\\b{NP}}', 'c', ''), '\\b{NP}', 'colour off');
same(GT.restyle('NP', 'c', 'x"y'), 'NP', 'a colour that is not accepted is not written');
same(GT.restyle('T', 'under', '[past] 3sg'), 'T\\n{\\[past\\] 3sg}', 'a line under a label');
same(GT.restyle('T\\n{x}', 'b', true), '\\b{T}\\n{x}', 'bold goes on the first line only');
same(GT.restyle('T\\n{x}', 'under', ''), 'T', 'the line under is taken away');
same(GT.restyle('+ing', 's', true, true), '+\\s{ing}', 'the + of a joined piece stays in front');
same(GT.restyle('~dog', 'box', true, true), '~\\box{dog}', 'the ~ stays in front');
same(GT.styleOf('\\c{red}{\\b{NP}}\\n{a b}'), { c: 'red', b: true, under: 'a b' }, 'reading the styles back');
same(GT.plain(GT.restyle('T', 'under', '[past] 3sg'), true) + '|' + runs(GT.restyle('T', 'under', '[past] 3sg'), true)[1][0].t, 'T|[past] 3sg', 'the line under shows as typed');
same(GT.splitWords('be +ing \\c{red}{a b}  x'), ['be', '+ing', '\\c{red}{a b}', 'x'], 'words are split outside braces');
same(GT.splitWords('{a b'), ['{a', 'b'], 'a brace with no partner does not hold words together');
for (const f of FORMS) {
  const words = GT.parse('[N ' + GT.splitWords('one ' + f + ' two').map(GT.escapeText).join(' ') + ']').root.words;
  ok(words.length === 3 && J(runs(words[1].text)) === J(runs(f)), 'typed in the words field: ' + f);
}

// ---- drawing the styles
const noOverlap = (L, doc, name) => {
  const hs = L.hits;
  for (let i = 0; i < hs.length; i++) for (let j = i + 1; j < hs.length; j++) {
    const a = hs[i], b = hs[j];
    if (a.kind === 'word' && b.kind === 'word' && a.path.join() === b.path.join()) continue;
    if (a.x + 1 < b.x + b.w && b.x + 1 < a.x + a.w && a.y + 1 < b.y + b.h && b.y + 1 < a.y + a.h) ok(false, 'overlap in ' + name + ': ' + J([a.path, a.kind]) + ' / ' + J([b.path, b.kind]));
  }
  for (const l of L.lines) for (const h of hs) {
    for (let t = 0.12; t < 0.89; t += 0.04) {
      const x = l.x1 + (l.x2 - l.x1) * t, y = l.y1 + (l.y2 - l.y1) * t;
      if (x > h.x + 1 && x < h.x + h.w - 1 && y > h.y + 2 && y < h.y + h.h - 2) { ok(false, 'a line runs through ' + J([h.path, h.kind]) + ' in ' + name); break; }
    }
  }
};
const STYLED = '[TP [NP_i [D \\b{the}] [N \\box{dog}\\n{el perro}]] [T′ [T\\n{[past]}\\n{3sg} -ed@t] [VP [V′ [V \\s{bark}\\n{to bark}@v] [NP [D \\c{red}{el}\\nthe] [N \\u{gato}\\ncat x^{2} \\sc{Past}]] home]]]]\n-> t v\ncaption: A \\b{bold} caption\n';
{
  const doc = GT.parse(STYLED);
  const plainDoc = GT.parse(STYLED.replace(/\\n\{[^}]*\}|\\n[a-z]+/g, ''));
  for (const [name, st] of Object.entries({ even: {}, compact: { spacing: 'tidy' }, lines: { wordLines: true }, bottom: { alignWords: true }, 'bottom compact': { alignWords: true, spacing: 'tidy' }, rtl: { direction: 'rtl' }, big: { size: 22 } })) {
    const L = GT.layout(doc, st);
    ok(!L.problems.length, 'arrows found: ' + name);
    noOverlap(L, doc, 'styled tree, ' + name);
    const svg = GT.toSVG(L), pdf = GT.toPDF(L);
    ok(svg.includes('font-weight="bold"') && svg.includes('fill="#c62828"') && /<rect [^>]*fill="none"/.test(svg) && (svg.match(/<line [^>]*stroke="#000" stroke-width/g) || []).length >= 2, 'svg has bold, colour, box, rules: ' + name);
    ok(pdf.data.startsWith('%PDF-1.4') && pdf.data.trim().endsWith('%%EOF') && !pdf.missing.length, 'pdf of the styled tree: ' + name);
    ok(/\/F4 [\d.]+ Tf/.test(pdf.data) && /\/F5 [\d.]+ Tf/.test(pdf.data) && pdf.data.includes('0.78 0.16 0.16 rg') && / re S Q/.test(pdf.data), 'pdf uses bold, bold italic, colour, box: ' + name);
    const xrefAt = +/startxref\n(\d+)/.exec(pdf.data)[1];
    const offs = pdf.data.slice(xrefAt).match(/^\d{10} 00000 n/mg).map(x => +x.slice(0, 10));
    ok(offs.length === 10 && offs.every((o, i) => pdf.data.slice(o).startsWith((i + 1) + ' 0 obj')), 'pdf objects are where the table says: ' + name);
  }
  const L = GT.layout(doc, {}), P = GT.layout(plainDoc, {});
  ok(L.height > P.height + 30, 'second lines make the tree taller: ' + L.height + ' against ' + P.height);
  const second = L.texts.filter(t => t.line), first = L.texts.filter(t => !t.line);
  ok(second.length === 6 && second.every(t => t.size === 15 * GT.LINE2 && !t.italic), 'second lines are smaller and upright');
  // a second line sits under its first line, centred on it
  const w = t => GT.runsWidth(t.runs, t.size || 15, t.italic, 'Times New Roman');
  for (const t of second) {
    const top = first.find(f => f.kind === t.kind && f.path.join() === t.path.join() && f.wi === t.wi);
    ok(top && t.y > top.y + 8 && Math.abs((t.x + w(t) / 2) - (top.x + w(top) / 2)) < 0.01, 'second line under its first line: ' + t.runs[0].t);
  }
  // branch lines start below the last line of a label
  const tLab = L.hits.find(h => h.kind === 'label' && h.path.join() === '1,0'), tWord = L.hits.find(h => h.kind === 'word' && h.path.join() === '1,0');
  ok(tLab.h > 40 && tWord.y >= tLab.y + tLab.h - 1, 'the word of a head hangs below the label\'s last line');
  const vp = L.hits.find(h => h.kind === 'label' && h.path.join() === '1,1');
  ok(L.lines.filter(l => Math.abs(l.x1 - (vp.x + vp.w / 2)) < 0.01 && Math.abs(l.y1 - (vp.y + vp.h - 1)) < 4).length === 1, 'a label with one line keeps its usual branch start');
  // the pdf has the bold fonts for both font families; plain trees get them declared too (always there)
  ok(GT.toPDF(L).data.includes('/BaseFont /Times-Bold ') && GT.toPDF(L).data.includes('/BaseFont /Times-BoldItalic '), 'pdf declares the bold serif fonts');
  ok(GT.toPDF(GT.layout(doc, { font: 'Helvetica' })).data.includes('/BaseFont /Helvetica-BoldOblique '), 'pdf declares the bold sans fonts');
  // measuring is told about bold; a stand-in that takes no notice of it still works
  const keep = GT.measureText, seen = [];
  GT.measureText = (t, size, italic, font, bold) => { seen.push([t, !!bold]); return keep(t, size, italic); };
  GT.layout(doc, {});
  GT.measureText = keep;
  ok(seen.some(s => s[0] === 'the' && s[1]) && seen.some(s => s[0] === 'TP' && !s[1]), 'bold text is measured as bold');
  // nothing typed can get into the SVG as markup through a colour
  const evil = GT.toSVG(GT.layout(GT.parse('[N \\c{"/><script>alert(1)</script>}{x} \\c{#fff" onload="x}{y}]'), {}));
  ok(!evil.includes('<script') && !evil.includes('onload'), 'a colour cannot inject markup');
}

// ---- all words on one line at the bottom
{
  const doc = GT.parse(STYLED);
  for (const st of [{ alignWords: true }, { alignWords: true, spacing: 'tidy' }, { alignWords: true, direction: 'rtl' }]) {
    const L = GT.layout(doc, st);
    const ys = [...new Set(L.texts.filter(t => t.kind === 'word' && !t.line).map(t => r6(t.y)))];
    ok(ys.length === 1, 'every word has the same baseline: ' + J(ys));
    const labelBottom = Math.max(...L.hits.filter(h => h.kind === 'label').map(h => h.y + h.h));
    ok(L.hits.filter(h => h.kind === 'word').every(h => h.y >= labelBottom), 'the words sit under the deepest label');
    const thin = L.lines.filter(l => l.thin);
    ok(thin.length === 7 && thin.every(l => l.x1 === l.x2 && l.y2 > l.y1), 'a thin line runs straight down to each word: ' + thin.length);
    ok(GT.toSVG(L).includes('stroke-width="0.54"') && GT.toPDF(L).data.includes('0.54 w '), 'the thin lines are thinner in the SVG and the PDF');
  }
  const off = GT.layout(doc, {});
  ok(new Set(off.texts.filter(t => t.kind === 'word' && !t.line).map(t => r6(t.y))).size > 1 && !off.lines.some(l => l.thin), 'off by default');
  const tri = GT.layout(GT.parse('[TP [NP ^the big dog] [VP [V ran] home]]'), { alignWords: true });
  ok(tri.tris.length === 1 && Math.abs(tri.tris[0][1][1] - tri.tris[0][2][1]) < 1e-9 && tri.lines.filter(l => l.thin).length === 2, 'a triangle reaches down to the word line');
  noOverlap(tri, null, 'triangle with words at the bottom');
}

// ---- right to left
{
  const doc = GT.parse('[TP [NP [D the] [N dog]] [T′ [T will] [VP [V′ [V be +ing] [AdvP ^very fast] home]]]]');
  for (const sp of ['even', 'tidy']) {
    const A = GT.layout(doc, { spacing: sp }), B = GT.layout(doc, { spacing: sp, direction: 'rtl' });
    ok(A.width === B.width && A.height === B.height, 'same size both ways (' + sp + ')');
    const centre = h => h.x + h.w / 2;
    // each piece is as far from the right edge of the drawing as it was from the left edge (the width is rounded up to a whole point)
    let mirrored = true;
    const edge = centre(A.hits[0]) + centre(B.hits[0]);
    ok(Math.abs(edge - A.width) < 1, 'the mirror line is the middle of the page (' + sp + ')');
    A.hits.forEach(h => { const m = B.hits.find(x => x.kind === h.kind && x.path.join() === h.path.join() && x.wi === h.wi); if (!m || Math.abs(centre(m) + centre(h) - edge) > 0.01 || Math.abs(m.y - h.y) > 0.01 || Math.abs(m.w - h.w) > 0.01) mirrored = false; });
    ok(mirrored, 'right to left is the mirror picture (' + sp + ')');
    const x = (L, p) => centre(L.hits.find(h => h.kind === 'label' && h.path.join() === p));
    ok(x(A, '0') < x(A, '1') && x(B, '0') > x(B, '1'), 'the first child is on the right (' + sp + ')');
    const piece = (L, wi) => L.hits.find(h => h.kind === 'word' && h.path.join() === '1,1,0,0' && h.wi === wi).x;
    ok(piece(A, 0) < piece(A, 1) && piece(B, 0) > piece(B, 1), 'the pieces of one head run from the right too (' + sp + ')');
    noOverlap(B, doc, 'right to left, ' + sp);
  }
}
{
  const st = GT.cleanStyle({ alignWords: true, direction: 'rtl' }), bad = GT.cleanStyle({ alignWords: 'yes', direction: 'up"' });
  ok(st.alignWords === true && st.direction === 'rtl' && bad.alignWords === false && bad.direction === 'ltr', 'the new settings are checked like the others');
  ok(GT.DEFAULT_STYLE.alignWords === false && GT.DEFAULT_STYLE.direction === 'ltr', 'both are off to start with');
}

// ---- LaTeX
{
  const balanced = t => { let d = 0; for (const ch of t.replace(/\\[\[\]]/g, '')) { if (ch === '[') d++; else if (ch === ']' && --d < 0) return false; } return d === 0; };
  const braces = t => { let d = 0; for (const ch of t.replace(/\\[{}]/g, '')) { if (ch === '{') d++; else if (ch === '}' && --d < 0) return false; } return d === 0; };
  const j = JSON.parse(fs.readFileSync(path.join(__dirname, '../samples/example-2.gtree'), 'utf8')), doc = GT.parse(j.text);
  const tex = GT.toForest(doc, j.style);
  const body = tex.slice(tex.indexOf('\\begin{forest}'), tex.indexOf('\\end{forest}'));
  ok(tex.includes('\\usepackage{forest}') && tex.includes('\\begin{forest}') && tex.trim().split('\n').some(l => l === '\\end{forest}'), 'a whole forest snippet');
  ok(balanced(body) && braces(tex.split('\n').filter(l => !l.startsWith('%')).join('\n')), 'brackets and braces pair up');
  same((tex.match(/\\draw\[/g) || []).length, doc.arrows.length, 'one \\draw for each arrow');
  ok(tex.includes('\\draw[->,dashed] (ing.south) to[out=south,in=west] (watch.west);'), 'a dashed arrow between the named pieces');
  ok(tex.includes('name=ing') && tex.includes('name=watch') && tex.includes('name=ed') && tex.includes('name=jump'), 'the arrow ends are named');
  ok(tex.includes("[C$'$") && tex.includes('[$\\emptyset$, no edge]') && tex.includes('NP\\textsubscript{\\textit{i}}') && tex.includes('{TP\\textsubscript{[$-$fin]}}'), 'primes, the empty sign and subscripts');
  ok(tex.includes('[\\textit{farm}, no edge]') && tex.includes('[PRO\\textsubscript{\\textit{i}}, no edge]'), 'words in italics, PRO upright');
  ok(tex.includes('% Caption: The farm cat, watching the small bird, jumped.'), 'the caption as a comment');
  ok(GT.toForest(GT.parse('[N x]\ncaption: A \\b{bold} word_i'), {}).includes('% Caption: A bold wordi\n'), 'the caption comment has no markup in it');
  ok(!tex.includes('ulem') && !tex.includes('xcolor') && !tex.includes('linguistics'), 'extra packages are named only when they are needed');
  ok(!GT.toForest(doc, { italicWords: false }).includes('\\textit{farm}'), 'upright words when the style says so');
  ok(GT.toForest(doc, { wordLines: true }).includes('[\\textit{farm}]'), 'lines to the words when the style says so');

  const fancy = GT.toForest(GT.parse(STYLED.replace('-> t v', '-> t v solid\n-> v t dotted over')), { alignWords: true });
  ok(fancy.includes('\\textbf{') && fancy.includes('\\sout{') && fancy.includes('\\underline{') && fancy.includes('\\textsc{ast}') && fancy.includes('\\textsuperscript{') && fancy.includes('\\fbox{') && fancy.includes('\\textcolor[HTML]{C62828}{'), 'bold, strike, underline, small capitals, raised, box, colour');
  ok(fancy.includes('normalem]{ulem}') && fancy.includes('{xcolor}') && fancy.includes('tier=word'), 'ulem and xcolor are named when used; words on one tier');
  ok(fancy.includes('{T\\\\{\\footnotesize [past]}\\\\{\\footnotesize 3sg}}') && fancy.includes('\\\\{\\footnotesize to bark}'), 'second lines');
  ok(fancy.includes('\\draw[->] (t.south)') && fancy.includes('\\draw[->,dotted] (v.north) to[out=north,in=north] (t.north);'), 'solid and dotted arrows, a curve above');
  ok(balanced(fancy.slice(fancy.indexOf('\\begin'), fancy.indexOf('\\end{forest}'))), 'brackets pair up in the styled tree too');
  const hard = GT.toForest(GT.parse('[NP ^a&b 50% $5 #1 x\\_y \\{z\\} a~b a^b c\\\\d \\[e\\] p,q r=s \\alpha]'), { italicWords: false });
  ok(hard.includes('a\\&b 50\\% \\$5 \\#1 x\\_y \\{z\\} a\\textasciitilde{}b a\\textasciicircum{}b c\\textbackslash{}d [e] p,q r=s $\\alpha$'), 'LaTeX signs are made safe: ' + hard.split('\n')[4]);
  ok(/\[\{a\\&b[^\n]*\}, roof\]/.test(hard) && hard.includes('\\usepackage[linguistics]{forest}') && braces(hard.split('\n').filter(l => !l.startsWith('%')).join('\n')), 'a triangle is a roof, and text with [ ] , = sits in braces');
  ok(GT.toForest(GT.parse('[TP [NP a] [VP b]]'), { direction: 'rtl' }).indexOf('[VP') < GT.toForest(GT.parse('[TP [NP a] [VP b]]'), { direction: 'rtl' }).indexOf('[NP'), 'right to left: children in the other order');
}

// ---- trees from other tools
{
  const penn = '(S (NP (DT the) (NN dog)) (VP (VBD barked)))';
  const got = GT.importBrackets(penn), doc = GT.parse(got);
  same(got, '[S [NP [DT the] [NN dog]] [VP [VBD barked]]]\n', 'treebank parentheses become brackets');
  same([doc.root.label, doc.root.kids.map(k => k.label), doc.root.kids[0].kids[1].words[0].text], ['S', ['NP', 'VP'], 'dog'], 'and read as a tree');
  const hard = GT.parse(GT.importBrackets('( (S (NP-SBJ-1 (DT The) (NN dog_1)) (VP (VBD barked) (NP (-NONE- *T*-1)) (PP (IN at) (NP (-LRB- -LRB-) (NN x[1]) (-RRB- -RRB-) (NN ^a) (NN +b) (NN ~c) (NN a\\b) ({ {)))) (. .)) )'));
  const leaves = []; (function walk(n) { n.words.forEach(w => leaves.push(GT.plain(w.text, false))); n.kids.forEach(walk); })(hard.root);
  same(leaves, ['The', 'dog_1', 'barked', '*T*-1', 'at', '(', 'x[1]', ')', '^a', '+b', '~c', 'a\\b', '{', '.'], 'every word shows as it was written');
  ok(hard.root.label === 'S' && hard.root.kids[0].label === 'NP-SBJ-1' && !hard.root.kids[1].kids[2].kids[1].kids.some(k => k.triangle || k.words.some(w => w.join)), 'the outer wrapper is taken off; no sign is read as markup');
  ok(GT.parse(GT.importBrackets('(S (NP a)) (S (NP b))')).root.label === 'ROOT', 'two trees go under one top node');
  for (const own of ['[NP [D the] [N dog]]\n-> a b\ncaption: (x)\n', '# (note)\n[NP x]', '  [T\' [T (will)]]', '']) same(GT.importBrackets(own), own, 'this app\'s own text comes back unchanged');
  same(GT.parse(GT.importBrackets('[.S [.NP the dog ] [.VP barked ] ]')).root.kids.map(k => k.label), ['NP', 'VP'], 'labels written with a dot');
  let threw = false; try { GT.importBrackets('(S (NP the'); } catch (e) { threw = e instanceof GT.ParseError; }
  ok(threw, 'a missing ) is reported');
}

console.log(fails ? fails + ' FAILED' : 'all passed');
process.exit(fails ? 1 : 0);
