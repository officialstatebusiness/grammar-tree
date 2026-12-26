#!/usr/bin/env node
/* Grammar Tree — scoring the sentence → tree guesser against the gold trees in eval/gold/.
 *
 *   node tools/eval.js --check        check every gold tree (parse, words, labels, X-bar shape) and stop
 *   node tools/eval.js                score the guesser, print the table (dev and test)
 *   node tools/eval.js --write        also write eval/RESULTS.md
 *   node tools/eval.js --split test   only one split
 *   node tools/eval.js --show A07     print the gold and the guessed tree for one item
 *   node tools/eval.js --fails        list every sentence the guesser gets wrong
 *
 * Scores (see eval/RESULTS.md for what they mean):
 *   word labels   share of words whose own label (N, V, D, T …) matches the gold tree
 *   phrases F1    labelled bracket F1 over phrases (XP nodes): label and the span of words must both match
 *   all nodes F1  the same over every node (X′ and X levels too)
 *   exact         the whole tree matches (every node, same label and span)
 * Empty elements (Ø, PRO, t) and arrows are not scored; a node with only empty words under it is left out.
 */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');

function loadGT() {
  const ctx = { console };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  for (const f of ['core.js', 'build.js', 'lexicon.js', 'guess.js']) {
    const p = path.join(ROOT, 'web/js', f);
    if (fs.existsSync(p)) vm.runInContext(fs.readFileSync(p, 'utf8'), ctx, { filename: f });
  }
  return ctx.GT;
}
const GT = loadGT();

const LABELS = new Set('CP C′ C TP T′ T NegP Neg′ Neg AuxP Aux′ Aux VP V′ V NP N′ N D AdjP Adj′ Adj AdvP Adv′ Adv PP P′ P Conj'.split(' '));
const EMPTY = new Set(['Ø', 'PRO', 't', 'e']);

/** Gold items from every file in eval/gold: {id, split, sentence, text, file, line, group}. */
function readGold(dir = path.join(ROOT, 'eval/gold')) {
  const items = [];
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.txt')).sort()) {
    const lines = fs.readFileSync(path.join(dir, f), 'utf8').split('\n');
    let cur = null;
    const flush = () => { if (cur) { cur.text = cur.text.trim(); items.push(cur); cur = null; } };
    lines.forEach((ln, i) => {
      if (/^\s*#/.test(ln)) return;
      const m = /^([A-Z]\d{2,3})\s+(dev|test)\s{2,}(\S.*)$/.exec(ln);
      if (m) { flush(); cur = { id: m[1], split: m[2], sentence: m[3].trim(), text: '', file: f, line: i + 1, group: f.replace(/\.txt$/, '') }; return; }
      if (!ln.trim()) { flush(); return; }
      if (cur) cur.text += ln + '\n';
      else items.push({ id: '?', file: f, line: i + 1, error: 'tree line with no header above it' });
    });
    flush();
  }
  return items;
}

const base = label => GT.plain(label || '', true).replace(/_.*$/, '').replace(/''/g, '″').replace(/'/g, '′');
const wordText = w => GT.plain(w.text.replace(/^~/, ''), false).replace(/_.*$/, '');
const isEmptyWord = w => EMPTY.has(wordText(w));

/**
 * Walk a parsed tree: overt words in order (with the label right above each), and every node's label and span.
 * Pieces joined with + (be +ing) count as one word.
 */
function analyse(root) {
  const words = [], nodes = [];
  (function walk(n) {
    const start = words.length;
    n.words.forEach(w => {
      if (isEmptyWord(w)) return;
      if (w.join && words.length) { words[words.length - 1].w += wordText(w); return; }
      words.push({ w: wordText(w), label: base(n.label) });
    });
    n.kids.forEach(walk);
    if (n.label && words.length > start) nodes.push({ label: base(n.label), s: start, e: words.length });
  })(root);
  return { words, nodes };
}

/** Problems with one gold item: [{level: 'error'|'warn', msg}]. */
function checkItem(it) {
  const out = [];
  const err = msg => out.push({ level: 'error', msg }), warn = msg => out.push({ level: 'warn', msg });
  if (it.error) { err(it.error); return out; }
  if (!it.text) { err('no tree'); return out; }
  if (/[!"“”]|\d|n't\b/.test(it.sentence)) warn('sentence has !, quotes, digits or a contraction');
  let doc;
  try { doc = GT.parse(it.text); } catch (e) { err('does not parse: ' + e.message); return out; }
  const A = analyse(doc.root);
  const toks = GT.tokens(it.sentence).map(t => t.w.toLowerCase());
  const got = A.words.map(w => w.w.toLowerCase());
  if (got.join(' ') !== toks.join(' ')) err(`words differ from the sentence:\n      tree: ${got.join(' ')}\n  sentence: ${toks.join(' ')}`);
  (function walk(n, parent) {
    const L = base(n.label);
    if (!LABELS.has(L)) err(`label ${L || '(none)'} is not in the label list`);
    const c = GT.parseCat(L), kids = n.kids.map(k => GT.parseCat(base(k.label)));
    const overt = n.words.filter(w => !isEmptyWord(w));
    if (c.level === 2) {
      if (n.words.length && !(n.words.length === 1 && isEmptyWord(n.words[0]) && !n.kids.length)) err(`${L} has words right under it: ${n.words.map(w => w.text).join(' ')}`);
      if (n.kids.length) {
        const bars = kids.filter(k => k.cat === c.cat && k.level === 1).length;
        const same = kids.filter(k => k.label === L).length;
        const conj = kids.some(k => k.cat === 'Conj');
        if (conj) { if (same < 2) warn(`${L} with Conj should join two ${L}s`); }
        else if (same === 1 && n.kids.length === 2) { /* adjunction to a phrase (TP) */ }
        else if (bars !== 1) err(`${L} needs exactly one ${c.cat}′ under it (has ${kids.map(k => k.label).join(' ')})`);
        else if (n.kids.length > 2) err(`${L} has more than a specifier and a ${c.cat}′`);
        else if (n.kids.length === 2 && kids[1].label !== c.cat + '′') err(`${L}: the specifier comes before ${c.cat}′`);
      }
    } else if (c.level === 1) {
      if (n.words.length) err(`${L} has words right under it`);
      const heads = kids.filter(k => k.cat === c.cat && k.level === 0).length;
      const bars = kids.filter(k => k.label === L).length;
      const conj = kids.some(k => k.cat === 'Conj');
      if (conj) { if (bars < 2) warn(`${L} with Conj should join two ${L}s`); }
      else if (bars === 1 && heads === 0) { if (n.kids.length !== 2) err(`${L} adjunction: one ${L} and one phrase`); }
      else if (heads !== 1) err(`${L} needs exactly one head ${c.cat} (has ${kids.map(k => k.label).join(' ')})`);
      else if (kids[0].cat !== c.cat || kids[0].level !== 0) err(`${L}: the head ${c.cat} comes first`);
      kids.forEach(k => { if (k.level === 0 && k.cat !== c.cat && k.cat !== 'Conj') err(`${L} has a bare head ${k.label} as a complement (make it a phrase)`); });
    } else if (c.level === 0) {
      if (n.kids.length && !(L === 'N' && kids.every(k => k.label === 'N'))) err(`head ${L} has nodes under it`);
      if (!n.kids.length && !n.words.length) warn(`head ${L} is empty: write Ø`);
      if (overt.length > 1) warn(`head ${L} has ${overt.length} words: ${overt.map(w => w.text).join(' ')} (a compound is [N [N …] [N …]])`);
    }
    n.kids.forEach(k => walk(k, n));
  })(doc.root, null);
  if (base(doc.root.label) !== 'CP') err('the top node is not CP');
  return out;
}

// ---------------------------------------------------------------- scoring
function multiset(nodes, keep) {
  const m = new Map();
  nodes.filter(keep).forEach(n => { const k = n.label + ' ' + n.s + ' ' + n.e; m.set(k, (m.get(k) || 0) + 1); });
  return m;
}
function overlap(a, b) { let n = 0; for (const [k, v] of a) n += Math.min(v, b.get(k) || 0); return n; }
const isXP = n => GT.parseCat(n.label).level === 2;
const all = () => true;

/** Compare a guessed tree with the gold tree (both parsed). */
function compare(gold, guess) {
  const G = analyse(gold.root), P = analyse(guess.root);
  const sameWords = G.words.map(w => w.w.toLowerCase()).join(' ') === P.words.map(w => w.w.toLowerCase()).join(' ');
  const r = { words: G.words.length, wordsRight: 0, sameWords };
  if (sameWords) G.words.forEach((w, i) => { if (P.words[i].label === w.label) r.wordsRight++; });
  for (const [name, keep] of [['xp', isXP], ['all', all]]) {
    const g = multiset(G.nodes, keep), p = multiset(P.nodes, keep);
    const gn = [...g.values()].reduce((a, b) => a + b, 0), pn = [...p.values()].reduce((a, b) => a + b, 0);
    r[name] = { gold: gn, guess: pn, match: sameWords ? overlap(g, p) : 0 };
  }
  r.exact = sameWords && r.all.match === r.all.gold && r.all.match === r.all.guess;
  return r;
}
function f1(x) { const p = x.guess ? x.match / x.guess : 0, r = x.gold ? x.match / x.gold : 0; return p + r ? 2 * p * r / (p + r) : 0; }

/** Wrong spans and labels, in words, for the failure list. */
function diff(gold, guess) {
  const G = analyse(gold.root), P = analyse(guess.root);
  const words = G.words.map(w => w.w);
  const span = n => n.label + ' "' + words.slice(n.s, n.e).join(' ') + '"';
  const g = multiset(G.nodes, isXP), p = multiset(P.nodes, isXP);
  const missing = [], extra = [];
  for (const n of G.nodes.filter(isXP)) { const k = n.label + ' ' + n.s + ' ' + n.e; if (!(p.get(k) > 0)) missing.push(span(n)); else p.set(k, p.get(k) - 1); }
  for (const n of P.nodes.filter(isXP)) { const k = n.label + ' ' + n.s + ' ' + n.e; if (!(g.get(k) > 0)) extra.push(span(n)); else g.set(k, g.get(k) - 1); }
  const tags = [];
  if (G.words.length === P.words.length) G.words.forEach((w, i) => { if (P.words[i].label !== w.label) tags.push(`${w.w}: ${P.words[i].label} (gold ${w.label})`); });
  return { missing: [...new Set(missing)], extra: [...new Set(extra)], tags };
}

function guessText(sentence) {
  if (!GT.guessTree) throw new Error('no guesser loaded (web/js/guess.js)');
  return GT.guessTree(sentence, { surface: true, dp: false }).text;
}

function failed(gold, error) {
  const G = analyse(gold.root);
  return { words: G.words.length, wordsRight: 0, sameWords: false, exact: false, error,
    xp: { gold: G.nodes.filter(isXP).length, guess: 0, match: 0 }, all: { gold: G.nodes.length, guess: 0, match: 0 } };
}
/** Score the guesser on gold items; `guessFn` (sentence → bracket text) lets the tests score a made-up guesser. */
function score(items, guessFn = guessText) {
  const rows = [];
  for (const it of items) {
    const gold = GT.parse(it.text);
    let guess, err = null;
    try { guess = GT.parse(guessFn(it.sentence)); } catch (e) { err = e.message; }
    // a guess that cannot be read scores nothing, and every gold phrase counts as missed
    const r = guess ? compare(gold, guess) : failed(gold, err);
    if (guess) r.diff = diff(gold, guess);
    rows.push(Object.assign({ it }, r));
  }
  return rows;
}
function total(rows) {
  const t = { n: rows.length, words: 0, wordsRight: 0, exact: 0, xp: { gold: 0, guess: 0, match: 0 }, all: { gold: 0, guess: 0, match: 0 } };
  for (const r of rows) {
    t.words += r.words; t.wordsRight += r.wordsRight; t.exact += r.exact ? 1 : 0;
    for (const k of ['xp', 'all']) for (const f of ['gold', 'guess', 'match']) t[k][f] += r[k][f];
  }
  return t;
}
const pct = x => (100 * x).toFixed(1);
function tableRow(name, t) { return `| ${name} | ${t.n} | ${pct(t.wordsRight / t.words)} | ${pct(f1(t.xp))} | ${pct(f1(t.all))} | ${t.exact} (${pct(t.exact / t.n)}%) |`; }

function main() {
  const args = process.argv.slice(2);
  // --split dev, --show C12: an option that needs a value and has none is an error, not a silent empty table
  const opt = k => {
    const i = args.indexOf(k);
    if (i < 0) return null;
    const v = args[i + 1];
    if (!v || v.startsWith('--')) { console.error(`${k} needs a value (for example ${k === '--split' ? '--split dev' : '--show C12'})`); process.exit(2); }
    return v;
  };
  let items = readGold();
  if (args.includes('--check')) {
    let errors = 0, warns = 0;
    const ids = new Map();
    for (const it of items) {
      if (ids.has(it.id)) { console.log(`${it.file}:${it.line} ${it.id} ERROR id used twice (also ${ids.get(it.id)})`); errors++; }
      ids.set(it.id, it.file + ':' + it.line);
      for (const p of checkItem(it)) {
        console.log(`${it.file}:${it.line} ${it.id} ${p.level.toUpperCase()} ${p.msg}`);
        if (p.level === 'error') errors++; else warns++;
      }
    }
    const by = s => items.filter(i => i.split === s).length;
    console.log(`${items.length} items (dev ${by('dev')}, test ${by('test')}), ${errors} errors, ${warns} warnings`);
    process.exit(errors ? 1 : 0);
  }
  const show = opt('--show');
  if (show) {
    const it = items.find(i => i.id === show);
    if (!it) { console.log('no item ' + show); process.exit(1); }
    console.log(it.sentence + '\n\nGOLD\n' + GT.serialize(GT.parse(it.text)) + '\nGUESS\n' + GT.serialize(GT.parse(guessText(it.sentence))));
    const d = diff(GT.parse(it.text), GT.parse(guessText(it.sentence)));
    console.log('missing: ' + d.missing.join(', ') + '\nextra:   ' + d.extra.join(', ') + '\nwords:   ' + d.tags.join(', '));
    return;
  }
  const split = opt('--split');
  if (split && split !== 'dev' && split !== 'test') { console.error('--split is dev or test'); process.exit(2); }
  if (split) items = items.filter(i => i.split === split);
  const rows = score(items);
  const out = tables(rows, split);
  console.log(out);
  if (args.includes('--fails')) {
    for (const r of rows.filter(r => !r.exact)) {
      console.log(`\n${r.it.id} ${r.it.split}  ${r.it.sentence}`);
      if (r.error) { console.log('  error: ' + r.error); continue; }
      if (r.diff.tags.length) console.log('  words:   ' + r.diff.tags.join('; '));
      if (r.diff.missing.length) console.log('  missing: ' + r.diff.missing.join('; '));
      if (r.diff.extra.length) console.log('  extra:   ' + r.diff.extra.join('; '));
    }
  }
  if (args.includes('--write')) { fs.writeFileSync(path.join(ROOT, 'eval/RESULTS.md'), resultsMarkdown(rows)); console.log('wrote eval/RESULTS.md'); }
  return rows;
}

/** The score tables, one per split, one row per group. */
function tables(rows, split) {
  const groups = [...new Set(rows.map(r => r.it.group))];
  const head = '| Group | Sentences | Word labels % | Phrases F1 | All nodes F1 | Exact trees |\n|---|---:|---:|---:|---:|---:|';
  const lines = [];
  for (const s of split ? [split] : ['dev', 'test']) {
    const rs = rows.filter(r => r.it.split === s);
    if (!rs.length) continue;
    lines.push(`### ${s === 'dev' ? 'Dev split (used while writing the rules)' : 'Test split (held out)'}\n`, head);
    for (const g of groups) { const gr = rs.filter(r => r.it.group === g); if (gr.length) lines.push(tableRow(g, total(gr))); }
    lines.push(tableRow('**All**', total(rs)), '');
  }
  return lines.join('\n');
}

/** eval/RESULTS.md: the introduction, the tables for both splits, and every sentence the guesser gets wrong. */
function resultsMarkdown(rows) {
  const table = tables(rows);
  const fails = rows.filter(r => !r.exact).map(r => {
    const d = r.diff || { tags: [], missing: [], extra: [] };
    const why = r.error ? 'error: ' + r.error : [d.tags.length ? 'word labels: ' + d.tags.join('; ') : '', d.missing.length ? 'missed: ' + d.missing.join('; ') : '', d.extra.length ? 'wrong: ' + d.extra.join('; ') : ''].filter(Boolean).join('<br>') || 'bar levels (X′) differ';
    return `| ${r.it.id} | ${r.it.split} | ${r.it.sentence} | ${pct(f1(r.xp))} | ${why.replace(/\|/g, '\\|')} |`;
  });
  const md = fs.readFileSync(path.join(ROOT, 'eval/RESULTS.head.md'), 'utf8') + '\n' + table + '\n\n## Every sentence the guesser gets wrong\n\n' +
    'Phrases F1 is for that sentence alone. *missed* lists gold phrases the guess does not have; *wrong* lists phrases in the guess that are not in the gold tree.\n\n' +
    '| Id | Split | Sentence | Phrases F1 | What went wrong |\n|---|---|---|---:|---|\n' + fails.join('\n') + '\n';
  return md;
}

module.exports = { GT, readGold, checkItem, analyse, compare, diff, f1, score, total, resultsMarkdown };
if (require.main === module) main();
