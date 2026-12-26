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

// typed words and labels with [ ] { } \ # -> in them survive saving and opening again
{
  const strip2 = n => ({ l: n.label, w: n.words.map(w => w.text), k: n.kids.map(strip2) });
  for (const w of ['a]b', 'x[y', '{a', 'b}', 'end\\', '#1', '->', 'caption:', 't_{i}', '\\theta']) {
    const leaf = { label: 'N', id: '', kids: [], words: [], triangle: false }; GT.setWords(leaf, [GT.escapeText(w)]);
    const bare = { label: '', id: '', kids: [], words: [], triangle: false }; GT.setWords(bare, [GT.escapeText(w)]);
    const long = { label: 'VP', id: '', kids: [{ label: 'V', id: '', kids: [], words: [{ text: 'a'.repeat(70), id: '', join: false }], triangle: false }], words: [], triangle: false };
    const root = { label: 'NP', id: '', kids: [leaf, long, bare, { label: GT.cleanLabel(w), id: '', kids: [], words: [{ text: 'x', id: '', join: false }], triangle: false }], words: [], triangle: false };
    let back = null; try { back = GT.parse(GT.serialize({ root, arrows: [], caption: '' })); } catch (e) { }
    ok(back && JSON.stringify(strip2(back.root)) === JSON.stringify(strip2(root)), 'typed text survives a save: ' + JSON.stringify(w));
    ok(GT.escapeText(GT.escapeText(w)) === GT.escapeText(w), 'escaping twice changes nothing: ' + JSON.stringify(w));
  }
  ok(GT.plain(GT.escapeText('a]b'), false) === 'a]b' && GT.plain(GT.escapeText('t_{i}'), false) === 'ti', 'escaped text shows as typed');
  const cap = GT.parse(GT.serialize({ root: { label: 'N', id: '', kids: [], words: [{ text: 'x', id: '', join: false }], triangle: false }, arrows: [], caption: 'one\n[NP two' }));
  ok(cap.caption === 'one [NP two', 'a caption with a line break stays a caption');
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
  ok(JSON.stringify(shape(r.root)) === JSON.stringify(shape(GT.parse(GT.SAMPLES.find(s => s.key === 'modal').text).root)), 'simple template with a modal');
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

// ---- 1.2: trust in the quick shapes, labels, names
const best = s => GT.guessRoles(GT.tokens(s), s).best;
ok(best('What did Sam eat?') === 'question' && best('Will Kim read the book?') === 'question' && best('Who ate the cake?') === 'question', 'questions get the question shape');
ok(best('The teacher who my brother met yesterday said that the test was easy.') === 'flat', 'relative and embedded clauses: no quick shape is starred');
ok(best('María no ha comido la manzana.') === 'flat' && GT.analyze(GT.tokens('María no ha comido la manzana.'), '').foreign, 'other languages are noticed');
ok(best('The bird sang.') === 'simple' && best('The excited kids played.') === 'simple' && best('Kim had finished the work.') === 'simple', 'simple sentences stay simple');
ok(!!GT.analyze(GT.tokens('Kim will leave'), 'Kim will leave').starters.includes('modal'), 'a starter is found from the sentence');
{
  const t = GT.tokens('The students will finish the test.'), g = GT.guessRoles(t);
  ok(g.roles.simple.aux.join() === '2' && g.roles.simple.verb.join() === '3', 'a modal is a helping verb, not the main verb');
  const q = GT.tokens('What did Sam eat?'), gq = GT.guessRoles(q, 'What did Sam eat?');
  ok(gq.roles.question.aux.join() === '1' && gq.roles.question.verb.join() === '3', 'did is a helping verb in a question');
  const d = GT.parse(GT.buildTemplate('question', q, gq.roles.question, 'What did Sam eat?').text);
  ok(d.root.kids[0].id === 'wh' && d.arrows.length === 2 && d.arrows.every(a => a.style === 'solid') && !GT.layout(d, {}).problems.length, 'question shape: wh phrase in CP, did in C, two movement arrows');
  for (const s of ['Kim has eaten the cake.', 'Kim will not leave.', "Kim didn't leave.", 'She will have been sleeping.', 'Was Kim happy?', 'Who did you talk to?', 'Where did Kim go?']) {
    const tk = GT.tokens(s), gg = GT.guessRoles(tk, s), id = gg.best === 'flat' ? 'simple' : gg.best;
    let good = true;
    for (const o of [{}, { dp: true }, { surface: true }, { dp: true, surface: true }]) {
      try { const r = GT.buildTemplate(id, tk, gg.roles[id], s, o); const dd = GT.parse(r.text); if (r.missing.length || GT.layout(dd, {}).problems.length) good = false; } catch (e) { good = false; }
    }
    ok(good, 'shape builds in all four notations: ' + s);
  }
  const perf = GT.buildTemplate('simple', GT.tokens('Kim has eaten the cake.'), GT.guessRoles(GT.tokens('Kim has eaten the cake.')).roles.simple).text;
  ok(/\[Perf have@\w+ \+en@\w+\]/.test(perf) && /\[V eat@/.test(perf), 'have + -en goes under Perf, eat under V');
  ok(/\[NegP \[Neg′ \[Neg not\]/.test(GT.buildTemplate('simple', GT.tokens('Kim will not leave.'), GT.guessRoles(GT.tokens('Kim will not leave.')).roles.simple).text), 'not gets its own NegP');
  const dp = GT.buildTemplate('simple', GT.tokens('The cat sang.'), GT.guessRoles(GT.tokens('The cat sang.')).roles.simple, '', { dp: true }).text;
  ok(/\[DP \[D′ \[D the\] \[NP/.test(dp), 'DP option: D heads a DP over the NP');
  const sf = GT.buildTemplate('progressive', GT.tokens('My sister is cooking dinner.'), GT.guessRoles(GT.tokens('My sister is cooking dinner.')).roles.progressive, '', { surface: true });
  ok(/\[T is\]/.test(sf.text) && /\[V cooking\]/.test(sf.text) && !/->/.test(sf.text), 'surface option: the words as said, no arrows');
}
ok(GT.flatTree(GT.tokens('María no ha comido'), '', { foreign: true }).startsWith('[S [? María] [? no] [? ha] [? comido]]'), 'other languages: every word starts as ?');
ok(GT.guessLabel('yesterday') === '?' && GT.guessLabel('cat', 'the') === 'N' && GT.guessLabel('will') === 'T', 'unknown words get ?, not a guess');
ok(sug(['D', 'NP']) === 'D′' && sug(['D′']) === 'DP' && GT.suggestLabels(['D', 'N′']).includes('DP') && GT.suggestLabels(['D', 'N′'], { dp: true }).includes('NP'), 'DP and D′ are suggested where they fit');
ok(sug(['Neg', 'VP']) === 'Neg′' && sug(['Perf', 'VP']) === 'Perf′' && sug(['Neg′']) === 'NegP', 'negation and perfect follow X-bar too');
const allLabels = GT.LABEL_GROUPS.flatMap(g => g.labels);
ok(['DP', 'D′', 'NegP', 'Neg', 'AuxP', 'Aux', 'PerfP', 'Perf'].every(l => allLabels.includes(l)), 'picker has DP, D′, NegP, Neg, AuxP, Aux, PerfP, Perf');
ok(allLabels.concat('?').every(l => GT.labelInfo(l) && !/you typed/.test(GT.labelInfo(l))), 'every label in the picker has a meaning');
ok(GT.labelInfo('NP') === 'NP: noun phrase: a noun and its words', 'label meaning text');
ok(GT.titleFrom('María no ha comido la manzana.') === 'María no ha comido la manzana' && GT.safeFile('Él: ¿qué? / sí') === 'Él ¿qué  sí', 'accents kept in titles and file names');
ok(GT.titleFrom('word '.repeat(30)).length <= 61, 'long titles are cut at a word');
// arrows never run over a word or a label in the starters and examples
for (const s of GT.SAMPLES) {
  const L = GT.layout(GT.parse(s.text), {});
  for (const a of L.arrows) {
    let hitN = 0;
    for (const h of L.hits) {
      const p0 = GT.bez(a, 0.02), p1 = GT.bez(a, 0.98);
      const own = (p0[0] >= h.x - 3 && p0[0] <= h.x + h.w + 3 && p0[1] >= h.y - 3 && p0[1] <= h.y + h.h + 3) || (p1[0] >= h.x - 9 && p1[0] <= h.x + h.w + 9 && p1[1] >= h.y - 9 && p1[1] <= h.y + h.h + 9);
      if (own) continue;
      for (let t = 0.1; t < 0.9; t += 0.02) { const p = GT.bez(a, t); if (p[0] > h.x + 1 && p[0] < h.x + h.w - 1 && p[1] > h.y + 1 && p[1] < h.y + h.h - 1) { hitN++; break; } }
    }
    ok(!hitN, 'arrow ' + a.index + ' runs over a word in ' + s.name);
  }
}
{
  const d = GT.parse(GT.SAMPLES[0].text), a = GT.layout(d, { size: 15 }), b = GT.layout(d, { size: 24 });
  ok(b.height / a.height > 1.4, 'bigger type gives taller levels');
}
ok(/\[NP_i \[D the\]/.test(GT.SAMPLES[3].text) && /Advanced/.test(GT.SAMPLES[3].name), 'example 4: index on the NP, marked Advanced');
{
  // a tree file made by someone else cannot put markup into the drawing through its style settings
  const bad = '1"><image href="x" onerror="alert(1)"/><g a="';
  const keys = Object.keys(GT.DEFAULT_STYLE);
  const L = GT.layout(GT.parse('[NP [N dog]]'), Object.fromEntries(keys.map(k => [k, bad])));
  ok(!GT.toSVG(L).includes('onerror') && !GT.toPDF(L).data.includes('onerror'), 'style values cannot inject markup');
  ok(keys.every(k => L.style[k] === GT.DEFAULT_STYLE[k]), 'a setting that makes no sense falls back to the default');
  const st = GT.cleanStyle({ size: '18', lineWidth: 99, font: 'Georgia', wordLines: true, spacing: 'tidy', font2: 'x' });
  ok(st.size === 18 && st.lineWidth === 10 && st.font === 'Georgia' && st.wordLines && st.spacing === 'tidy' && !('font2' in st), 'good settings are kept, wild numbers are reined in');
  ok(GT.cleanStyle({ font: 'constructor' }).font === GT.DEFAULT_STYLE.font, 'a font name must be one on the menu');
}
console.log(fails ? fails + ' FAILED' : 'all passed');
process.exit(fails ? 1 : 0);
