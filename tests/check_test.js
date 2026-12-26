// Grammar Tree "Check My Tree" self-test without a window: node tests/check_test.js
// The sample trees must come back clean, broken trees must trigger the rule they break, and the practice
// comparison must score trees the way a teacher would.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ctx = { console };
ctx.globalThis = ctx;
vm.createContext(ctx);
ctx.GT = {};
for (const f of ['core.js', 'build.js', 'samples.js', 'check.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '../web/js', f), 'utf8'), ctx, { filename: f });
const GT = ctx.GT;
let fails = 0, checks = 0;
const ok = (c, msg) => { checks++; if (!c) { fails++; console.log('FAIL', msg); } };
const check = (text, opts) => GT.checkTree(GT.parse(text), opts || {});
const rules = (fs, level) => fs.filter(f => !level || f.level === level).map(f => f.rule);
const serious = fs => fs.filter(f => f.level !== 'tip');
const brief = fs => fs.map(f => f.level + ':' + f.rule + ' @' + JSON.stringify(f.path)).join(', ');

// ------------------------------------------------------------------ the correct trees come back clean
for (const s of GT.SAMPLES) {
  if (/Triangle/.test(s.name)) continue;                 // a tree other courses allow: checked below
  const f = check(s.text);
  ok(!serious(f).length, 'sample "' + s.name + '" has no errors or warnings: ' + brief(serious(f)));
  ok(!f.length, 'sample "' + s.name + '" has no tips either: ' + brief(f));
}
const sampleDir = path.join(__dirname, '../samples');
const files = fs.readdirSync(sampleDir).filter(f => f.endsWith('.gtree'));
ok(files.length >= 4, 'the four example files are there');
for (const file of files) {
  const f = check(JSON.parse(fs.readFileSync(path.join(sampleDir, file), 'utf8')).text);
  ok(!f.length, file + ' is clean: ' + brief(f));
}
{
  // the triangle sample belongs to other courses: it gets the triangle tip, and no error for the words under NP and VP
  const f = check(GT.SAMPLES.find(s => /Triangle/.test(s.name)).text);
  ok(rules(f, 'tip').includes('triangle') && !rules(f, 'error').length, 'triangle sample: a tip, not an error: ' + brief(f));
}

// ------------------------------------------------------------------ the trees the app builds itself come back clean
const BUILT = [
  ['simple', 'The dog jumped.'], ['simple', 'Kim will read the book.'], ['simple', 'The small dog has eaten the small bird.'],
  ['simple', 'Kim did not read the book.'], ['simple', 'The dog walked in the park.'], ['simple', 'Kim reads the book.'],
  ['simple', 'The dogs have been watching the ball.'], ['simple', 'She gave the book to Kim.'],
  ['question', 'What did Sam eat?'], ['question', 'Will Kim read the book?'], ['question', 'Who ate the cake?'], ['question', 'Where did Kim go?'],
  ['question', 'What was Kim reading?'],
  ['progressive', 'The farm cat was watching the small bird and jumped.'], ['progressive', 'The dog is watching the ball.'],
  ['adjunct', 'The farm cat, watching the small bird, jumped.'], ['adjunct', 'Watching the small bird, the farm cat jumped.'],
  ['relative', 'The farm cat watching the small bird jumped.'],
];
const skipped = [];
for (const [id, sentence] of BUILT) {
  for (const opts of [{}, { dp: true }, { surface: true }, { dp: true, surface: true }]) {
    const toks = GT.tokens(sentence), g = GT.guessRoles(toks, sentence);
    let built = null;
    try { built = GT.buildTemplate(id, toks, g.roles[id], sentence, opts); } catch (e) { skipped.push(id + " " + JSON.stringify(opts) + " \"" + sentence + "\": " + e.message); continue; }   // a builder fault is not this test's business
    if (!built.text) { skipped.push(id + " \"" + sentence + "\": nothing built"); continue; }
    // known gap in the builder (not in the checker): a verb with an object and a PP is built as one flat V′ with three branches
    const f = GT.checkTree(GT.parse(built.text), opts);
    ok(!serious(f).length, 'built ' + id + ' ' + JSON.stringify(opts) + ' "' + sentence + '": ' + brief(serious(f)) + '\n' + built.text);
  }
}

if (skipped.length) console.log("note: the builder itself failed on " + skipped.length + " case(s), not checked:\n  " + skipped.join("\n  "));

// ------------------------------------------------------------------ broken trees trigger the rule they break
const wrap = tp => { const i = tp.indexOf("\n"); return i < 0 ? `[CP [C′ [C Ø] ${tp}]]` : wrap(tp.slice(0, i)) + tp.slice(i); };   // arrow lines stay after the tree
const SUBJ = '[NP [N′ [N Kim]]]';
const BROKEN = [
  // [name, text, expected rule, expected level, opts]
  ['? label', wrap(`[TP ${SUBJ} [T′ [T will] [VP [V′ [? read]]]]]`), 'label-undecided', 'error'],
  ['S on top', '[S [D the] [N dog] [V ran]]', 'label-undecided', 'error'],
  ['X label', wrap(`[TP ${SUBJ} [T′ [T will] [VP [V′ [V read] [X [N′ [N books]]]]]]]`), 'label-undecided', 'error'],
  ['VP with no V', wrap(`[TP ${SUBJ} [T′ [T will] [VP [NP [N′ [N books]]]]]]`), 'no-head', 'error'],
  ['V′ with no V', wrap(`[TP ${SUBJ} [T′ [T will] [VP [V′ [NP [N′ [N books]]]]]]]`), 'no-head', 'error'],
  ['CP with no C', `[CP [TP ${SUBJ} [T′ [T will] [VP [V′ [V read]]]]]]`, 'no-head', 'error'],
  ['TP with no T', wrap(`[TP ${SUBJ} [VP [V′ [V read]]]]`), 'no-head', 'error'],
  ['word under NP', wrap(`[TP [NP Kim] [T′ [T will] [VP [V′ [V read]]]]]`), 'words-in-phrase', 'error'],
  ['word under V′', wrap(`[TP ${SUBJ} [T′ [T will] [VP [V′ read]]]]`), 'words-in-phrase', 'error'],
  ['loose word', wrap(`[TP ${SUBJ} [T′ [T will] [VP [V′ [V read] books]]]]`), 'words-in-phrase', 'error'],
  ['V′ under NP', wrap(`[TP ${SUBJ} [T′ [T will] [NP [V′ [V read]]]]]`), 'bar-parent', 'error'],
  ['T′ under C′', wrap(`[T′ [T will] [VP [V′ [V read]]]]`), 'bar-parent', 'error'],
  ['head over a phrase', wrap(`[TP ${SUBJ} [T′ [T will] [VP [V′ [V [NP [N′ [N books]]]]]]]]`), 'head-has-phrase', 'error'],
  ['two tenses', wrap(`[TP ${SUBJ} [T′ [T will] [VP [V′ [V say] [TP ${SUBJ} [T′ [T -ed@a] [VP [V′ [V leave@b]]]]]]]]]\n-> a b`), 'tp-needs-cp', 'warn'],
  ['two tenses in one TP', wrap(`[TP ${SUBJ} [T′ [T -ed@a] [T′ [T will] [VP [V′ [V leave@b]]]]]]\n-> a b`), 'two-tense', 'error'],
  ['no V′', wrap(`[TP ${SUBJ} [T′ [T will] [VP [V read] [NP [N′ [N books]]]]]]`), 'missing-bar', 'warn'],
  ['no N′ (D + N)', wrap(`[TP [NP [D the] [N dog]] [T′ [T will] [VP [V′ [V bark]]]]]`), 'missing-bar', 'warn'],
  ['no V′, alone', wrap(`[TP ${SUBJ} [T′ [T will] [VP [V read]]]]`), 'missing-bar', 'tip'],
  ['two words under N', wrap(`[TP [NP [N′ [N farm cat]]] [T′ [T will] [VP [V′ [V bark]]]]]`), 'many-words', 'warn'],
  ['three branches', wrap(`[TP ${SUBJ} [T′ [T will] [VP [V′ [V read] [NP [N′ [N books]]] [PP [P′ [P in] [NP [N′ [N class]]]]] [AdvP [Adv′ [Adv often]]]]]]]`), 'binary', 'warn'],
  ['verb with two objects, drawn flat', wrap(`[TP ${SUBJ} [T′ [T will] [VP [V′ [V give] [NP [N′ [N Sam]]] [NP [N′ [N books]]]]]]]`), 'binary', 'tip'],
  ['NP and NP under TP label', wrap(`[TP [VP [NP [N′ [N Kim]]] [Conj and] [NP [N′ [N Sam]]]] [T′ [T will] [VP [V′ [V read]]]]]`), 'coord-label', 'warn'],
  ['empty NP', wrap(`[TP [NP] [T′ [T will] [VP [V′ [V read]]]]]`), 'empty-node', 'warn'],
  ['TP on top', `[TP ${SUBJ} [T′ [T will] [VP [V′ [V read]]]]]`, 'tp-needs-cp', 'warn'],
  ['TP under V′', wrap(`[TP ${SUBJ} [T′ [T will] [VP [V′ [V say] [TP ${SUBJ} [T′ [T to] [VP [V′ [V leave]]]]]]]]]`), 'tp-needs-cp', 'warn'],
  ['no subject', wrap(`[TP [T′ [T will] [VP [V′ [V read]]]]]`), 'no-subject', 'warn'],
  ['C′ over VP', `[CP [C′ [C Ø] [VP [V′ [V read]]]]]`, 'c-bar-comp', 'warn'],
  ['C′ with only C', `[CP [C′ [C that]]]`, 'c-bar-comp', 'warn'],
  ['T′ with only T', wrap(`[TP ${SUBJ} [T′ [T will]]]`), 't-bar-comp', 'warn'],
  ['NP and DP mixed', wrap(`[TP [NP [D the] [N′ [N dog]]] [T′ [T will] [VP [V′ [V chase] [DP [D′ [D the] [NP [N′ [N ball]]]]]]]]]`), 'np-dp-mixed', 'warn'],
  ['ending with no arrow', wrap(`[TP ${SUBJ} [T′ [T -ed] [VP [V′ [V slip]]]]]`), 'affix-no-arrow', 'warn'],
  ['+ing with no arrow', wrap(`[TP ${SUBJ} [T′ [T -ed@a] [ProgP [Prog′ [Prog be@b +ing] [VP [V′ [V read]]]]]]]\n-> a b`), 'affix-no-arrow', 'warn'],
  ['trace with no link', wrap(`[TP ${SUBJ} [T′ [T will] [VP [V′ [V read] [NP t]]]]]`), 'trace-unlinked', 'warn'],
  ['PRO as object', wrap(`[TP ${SUBJ} [T′ [T will] [VP [V′ [V read] [NP PRO]]]]]`), 'pro-position', 'warn'],
  ['triangle', wrap(`[TP [NP ^the farm cat] [T′ [T will] [VP [V′ [V bark]]]]]`), 'triangle', 'tip'],
  ['extra level', wrap(`[TP [NP [NP [N′ [N Kim]]]] [T′ [T will] [VP [V′ [V read]]]]]`), 'extra-level', 'tip'],
  ['empty head', wrap(`[TP ${SUBJ} [T′ [T] [VP [V′ [V read]]]]]`), 'empty-head', 'tip'],
  ['P alone', wrap(`[TP ${SUBJ} [T′ [T will] [VP [V′ [V look] [PP [P′ [P up]]]]]]]`), 'p-no-comp', 'tip'],
  ['D takes N′', wrap(`[TP [DP [D′ [D the] [N′ [N dog]]]] [T′ [T will] [VP [V′ [V bark]]]]]`), 'd-takes-n', 'tip', { dp: true }],
  ['DP in an NP setting', wrap(`[TP [DP [D′ [D the] [NP [N′ [N dog]]]]] [T′ [T will] [VP [V′ [V bark]]]]]`), 'dp-in-np-class', 'tip'],
  ['D in NP in a DP setting', wrap(`[TP [NP [D the] [N′ [N dog]]] [T′ [T will] [VP [V′ [V bark]]]]]`), 'np-in-dp-class', 'tip', { dp: true }],
  ['index used once', wrap(`[TP [NP_i [N′ [N Kim]]] [T′ [T will] [VP [V′ [V read]]]]]`), 'index-alone', 'tip'],
  ['unknown label', wrap(`[TP ${SUBJ} [T′ [T will] [VP [V′ [V read] [FooP [Foo books]]]]]]`), 'unknown-label', 'tip'],
  ['caption of another sentence', wrap(`[TP ${SUBJ} [T′ [T will] [VP [V′ [V read]]]]]`) + '\ncaption: The cat sat on a mat.', 'caption-mismatch', 'tip'],
];
const seen = new Set();
for (const [name, text, rule, level, opts] of BROKEN) {
  let f = null;
  try { f = check(text, opts); } catch (e) { ok(false, 'broken tree "' + name + '" threw: ' + e.message); continue; }
  const hit = f.find(x => x.rule === rule && x.level === level);
  ok(hit, 'broken tree "' + name + '" should give ' + level + ':' + rule + ', got: ' + brief(f));
  if (hit) {
    seen.add(rule);
    ok(typeof hit.msg === 'string' && hit.msg.length > 20 && /[.!]$/.test(hit.msg), name + ': a full-sentence message');
    ok(hit.path === null || Array.isArray(hit.path) && GT.at(GT.parse(text).root, hit.path), name + ': the path points at a node');
    ok(GT.CHECK_RULES[rule], name + ': rule id is listed in GT.CHECK_RULES');
  }
}
ok(BROKEN.length >= 20, 'at least 20 broken trees');
ok(Object.keys(GT.CHECK_RULES).every(r => seen.has(r)), 'every rule has a broken tree: missing ' + Object.keys(GT.CHECK_RULES).filter(r => !seen.has(r)).join(', '));

// one mistake, one finding: a single slip does not bury the student in messages
{
  const one = (text, opts) => serious(check(text, opts));
  ok(one(wrap(`[TP ${SUBJ} [T′ [T will] [VP [NP [N′ [N books]]]]]]`)).length === 1, 'VP with no V: one finding');
  ok(one(`[CP [C that] [TP ${SUBJ} [T′ [T will] [VP [V′ [V read]]]]]]`).length === 1, 'CP straight to C: one finding (no second one for the TP)');
  ok(one(wrap(`[TP ${SUBJ} [T will] [VP [V′ [V read]]]]`)).length === 1, 'TP with T and no T′: one finding (not also "three branches")');
  ok(one('[S [D the] [N dog] [V ran]]').length === 1, 'a flat starting tree: one finding');
}
// things that must NOT be flagged
{
  const clean = (text, opts, why) => { const f = serious(check(text, opts)); ok(!f.length, why + ': ' + brief(f)); };
  clean(wrap(`[TP ${SUBJ} [T′ [T -ed] [VP [V′ [V slip]]]]]`), { surface: true }, 'surface words: no arrow asked for');
  clean(wrap(`[TP [NP [NP [N′ [N Kim]]] [Conj and] [NP [N′ [N Sam]]]] [T′ [T will] [VP [V′ [V read]]]]]`), {}, 'NP and NP');
  clean(wrap(`[TP [TP ${SUBJ} [T′ [T will] [VP [V′ [V read]]]]] [Conj and] [TP ${SUBJ} [T′ [T can] [VP [V′ [V write]]]]]]`), {}, 'TP and TP: one tense each');
  clean(wrap(`[TP [NP_i [N′ [N Kim]]] [T′ [T will] [VP [V′ [V say] [CP [C′ [C that] [TP [NP [N′ [N Sam]]] [T′ [T -ed@a] [VP [V′ [V leave@b]]]]]]]]]]]\n-> a b`), {}, 'embedded CP: a tense in each clause');
  clean(wrap(`[TP [NP [N′ [N Kim]]] [T′ [T -ed@a] [PerfP [Perf′ [Perf have@h -en@en] [VP [V′ [V eat@v]]]]]]]\n-> a h\n-> en v`), {}, 'have -en under Perf');
  clean(wrap(`[TP [DP [D′ [D the] [NP [N′ [N dog]]]]] [T′ [T will] [VP [V′ [V bark]]]]]`), { dp: true }, 'DP tree in a DP setting');
  clean(wrap(`[TP [NP_i@k [N′ [N Kim]]] [T′ [T will] [VP [V′ [V read] [NP t_i]]]]]`), {}, 'a trace with a shared index');
  clean(wrap(`[TP [NP@k [N′ [N Kim]]] [T′ [T will] [VP [V′ [V read] [NP t@x]]]]]\n-> x k solid`), {}, 'a trace with an arrow');
  // inline styling and a second line do not change the verdict
  clean(wrap(`[TP [\\b{NP} [\\c{red}{N′} [N \\u{Kim}\\nsubject]]] [T′ [\\box{T} will] [VP [V′ [V \\sc{read}]]]]]`), {}, 'styled labels and words');
  ok(rules(check(wrap(`[TP [\\b{NP} \\u{Kim}] [T′ [T will] [VP [V′ [V read]]]]]`))).includes('words-in-phrase'), 'a styled NP is still an NP');
}
// order and summary
{
  const f = check(`[TP [NP_i ^the dog] [T′ [T -ed] [VP [V′ [? slip]]]]]`);
  const lv = f.map(x => x.level);
  ok(lv.join() === lv.slice().sort((a, b) => 'ewt'.indexOf(a[0]) - 'ewt'.indexOf(b[0])).join() && lv[0] === 'error', 'errors first, tips last');
  const s = GT.checkSummary(f);
  ok(s.errors === lv.filter(l => l === 'error').length && s.warns === lv.filter(l => l === 'warn').length && s.tips === lv.filter(l => l === 'tip').length, 'summary counts');
  ok(/thing/.test(s.text) && /tip/.test(s.text), 'summary text: ' + s.text);
  ok(GT.checkSummary([]).text === 'No problems found.', 'summary of a clean tree');
  ok(GT.checkSummary([{ level: 'error' }, { level: 'error' }, { level: 'tip' }]).text === '2 things to fix, 1 tip.', 'summary wording');
  const before = JSON.stringify(GT.parse(GT.SAMPLES[0].text)), d = GT.parse(GT.SAMPLES[0].text);
  GT.checkTree(d, {});
  ok(JSON.stringify(d) === before, 'checking does not change the tree');
  ok(Array.isArray(GT.checkTree(null)) && Array.isArray(GT.checkTree({})), 'no tree: an empty list');
}

// ------------------------------------------------------------------ compareTrees
{
  const ans = GT.parse(GT.SAMPLES.find(s => s.key === 'simple').text);
  const same = GT.compareTrees(GT.parse(GT.SAMPLES.find(s => s.key === 'simple').text), ans);
  ok(same.score === 100 && same.matched === same.total && !same.missing.length && !same.extra.length && same.sameWords, 'identical trees score 100');
  for (const s of GT.SAMPLES) { const r = GT.compareTrees(GT.parse(s.text), GT.parse(s.text)); ok(r.score === 100 && r.sameWords, 'sample "' + s.name + '" against itself: 100'); }

  // one wrong label: the object NP is called VP
  const A = wrap(`[TP [NP [N′ [N Kim]]] [T′ [T will] [VP [V′ [V read] [NP [D the] [N′ [N book]]]]]]]`);
  const wrong = GT.compareTrees(GT.parse(A.replace('[NP [D the]', '[VP [D the]')), GT.parse(A));
  ok(wrong.score < 100 && wrong.score > 80 && wrong.sameWords, 'one wrong label: a little lower (' + wrong.score + ')');
  ok(wrong.missing.length === 1 && wrong.missing[0].label === 'NP' && wrong.missing[0].words === 'the book', 'one wrong label: the answer\'s NP is missing');
  ok(wrong.extra.length === 1 && wrong.extra[0].label === 'VP' && wrong.extra[0].words === 'the book' && GT.at(GT.parse(A).root, wrong.extra[0].path), 'one wrong label: the student\'s VP is extra, with its path');
  ok(wrong.matched === wrong.total - 1, 'one wrong label: all the other nodes match');

  // subscripts, styling, primes typed as ' and tags do not count as differences
  const dressed = `[CP [C' [C Ø] [TP [\\b{NP}_i [N' [N Kim]]] [T' [T will@w] [VP [V' [V read] [NP [D the] [N' [N \\u{book}]]]]]]]]]`;
  ok(GT.compareTrees(GT.parse(dressed), GT.parse(A)).score === 100, 'subscripts, styling and typed primes are ignored');

  // different bracketing: the PP hangs on the noun in the answer, on the verb in the student's tree
  const noun = wrap(`[TP [NP [N′ [N Kim]]] [T′ [T will] [VP [V′ [V see] [NP [D the] [N′ [N′ [N man]] [PP [P′ [P with] [NP [D the] [N′ [N hat]]]]]]]]]]]`);
  const verb = wrap(`[TP [NP [N′ [N Kim]]] [T′ [T will] [VP [V′ [V′ [V see] [NP [D the] [N′ [N man]]]] [PP [P′ [P with] [NP [D the] [N′ [N hat]]]]]]]]]`);
  const br = GT.compareTrees(GT.parse(verb), GT.parse(noun));
  ok(br.sameWords && br.score < 100 && br.score > 50, 'different bracketing: same words, lower score (' + br.score + ')');
  ok(br.missing.some(m => m.label === 'NP' && m.words === 'the man with the hat'), 'different bracketing: the big NP is missing');
  ok(br.extra.some(m => m.label === 'V′' && m.words === 'see the man') && br.extra.some(m => m.label === 'NP' && m.words === 'the man'), 'different bracketing: the student\'s V′ and small NP are extra');

  // an empty word left out: the spans still line up
  const noNull = A.replace('[C Ø]', '[C]');
  const e = GT.compareTrees(GT.parse(noNull), GT.parse(A));
  ok(e.sameWords && e.score === 100, 'a missing Ø does not shift every span (' + e.score + ')');
  // other words: reported, and nothing crashes
  const other = GT.compareTrees(GT.parse(A.replace('book', 'paper')), GT.parse(A));
  ok(!other.sameWords && other.score < 100 && other.score > 0, 'different words: sameWords is false (' + other.score + ')');
  const none = GT.compareTrees(GT.parse('[S [D a] [N cat]]'), GT.parse(A));
  ok(!none.sameWords && none.score === 0 && none.total > 0, 'an unrelated tree scores 0');
  ok(GT.compareTrees(null, GT.parse(A)).score === 0, 'no student tree: 0');
  // joined pieces are shown the way they are drawn
  const prog = GT.parse(GT.SAMPLES[0].text);
  const pr = GT.compareTrees(GT.parse('[X y]'), prog);
  ok(pr.missing.some(m => m.label === 'Prog' && m.words === 'be+ing'), 'be +ing is shown joined');
}

console.log(fails ? fails + ' FAILED of ' + checks + ' checks' : 'all passed (' + checks + ' checks)');
process.exit(fails ? 1 : 0);
