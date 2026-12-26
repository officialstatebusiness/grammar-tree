// Tests for the sentence → tree guesser (web/js/guess.js): node tests/guess.test.js
// Checks the analyses the guide asks for, the "fix one word" rebuild, all four notations, the gold trees, and that
// eval/RESULTS.md is up to date and the scores have not dropped.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ev = require('../tools/eval.js');
const ROOT = path.join(__dirname, '..');

// the guesser with the layout code too, to check that every guessed tree can be drawn
const ctx = { console, btoa: s => Buffer.from(s, 'latin1').toString('base64'), unescape, encodeURIComponent };
ctx.globalThis = ctx;
vm.createContext(ctx);
ctx.GT = { measureText: (t, size) => [...t].length * size * 0.52 };
for (const f of ['core.js', 'layout.js', 'render.js', 'build.js', 'lexicon.js', 'guess.js']) vm.runInContext(fs.readFileSync(path.join(ROOT, 'web/js', f), 'utf8'), ctx, { filename: f });
const GT = ctx.GT;

let fails = 0, count = 0;
const ok = (c, msg) => { count++; if (!c) { fails++; console.log('FAIL', msg); } };
const tree = (s, o = { surface: true }) => GT.serialize(GT.parse(GT.guessTree(s, o).text)).replace(/\s+/g, ' ');
const has = (s, frag, o) => { const t = tree(s, o); ok(t.includes(frag), `${s}\n   expected ${frag}\n   got      ${t}`); };
const labels = (s, o) => GT.guessTree(s, o).words.map(w => w.label).join(' ');

// --- the analyses the guide asks for (sentences written for these tests, not from the evaluation set)
has('The baker sliced the warm loaf.', '[NP [D the] [N′ [AdjP [Adj′ [Adj warm]]] [N′ [N loaf]]]]');
has('The baker sliced the warm loaf.', '[T′ [T Ø] [VP [V′ [V sliced]');
has('Rosa will have been waiting.', '[T will] [AuxP [Aux′ [Aux have] [AuxP [Aux′ [Aux been] [VP [V′ [V waiting]]]]]]]');
has('The pears are ripe.', '[T are@m1] [VP [V′ [V t@m1t] [AdjP [Adj′ [Adj ripe]]]]]');
has('Leo did not answer.', '[T did] [NegP [Neg′ [Neg not] [VP [V′ [V answer]]]]]');
has('Will the shop open?', '[CP [C′ [C will@m1] [TP [NP [D the] [N′ [N shop]]] [T′ [T t@m1t]');
has('What did the twins build?', '[V′ [V build] [NP t@m');
has('Who painted the fence?', '[CP [NP@m1 [N′ [N who]]] [C′ [C Ø] [TP [NP t@m1t]');
has('Where did Omar park?', '[V′ [V′ [V park]] [AdvP t@m');
has('Ana said that the river was high.', '[V′ [V said] [CP [C′ [C that] [TP');
has('Ana hopes to win.', '[CP [C′ [C Ø] [TP [NP PRO] [T′ [T to] [VP [V′ [V win]]]]]]]');
has('Ana asked Leo to wait.', '[V′ [V asked] [CP [C′ [C Ø] [TP [NP [N′ [N Leo]]] [T′ [T to]');
has('The coat that Mira lost was blue.', '[N′ [N′ [N coat]] [CP [C′ [C that] [TP [NP [N′ [N Mira]]] [T′ [T Ø] [VP [V′ [V lost] [NP t]]]]]]]]');
has('The boy who sings won.', '[CP [NP@m1 [N′ [N who]]] [C′ [C Ø] [TP [NP t@m1t]');
has('Kim sang and Lee danced.', '[TP [TP [NP [N′ [N Kim]]]');
has('Kim washed and dried the cups.', '[T′ [T′ [T Ø] [VP [V′ [V washed]]]] [Conj and] [T′');
has('We will wash and dry the cups.', '[T will] [VP [VP');
has('Nadia put the jar on the shelf.', '[V′ [V put] [NP [D the] [N′ [N jar]]] [PP');
has('Nadia ate lunch in the garden.', '[V′ [V′ [V ate] [NP [N′ [N lunch]]]] [PP [P′ [P in]');
has('The lamp on the desk flickered.', '[N′ [N′ [N lamp]] [PP [P′ [P on]');
has('A cup of tea helps.', '[N′ [N cup] [PP [P′ [P of]');
has('Yesterday, the ferry left early.', '[TP [AdvP [Adv′ [Adv yesterday]]] [TP');
has('The lights went out because the wind was strong.', '[CP [C′ [C because]');
has('Open the door.', '[TP [NP Ø] [T′ [T Ø] [VP [V′ [V open]');
has('There is a mouse in the barn.', '[NP [N′ [N there]]] [T′ [T is');
// fixes from a stress test on new sentences
has('We don\'t like rain.', '[T do] [NegP [Neg′ [Neg n\'t] [VP [V′ [V like]');
has('Isn\'t the shop open?', '[CP [C′ [C isn\'t@m1]');
has('Why didn\'t you call?', '[C′ [C didn\'t@m2] [TP [NP [N′ [N you]]]');
has('It\'s raining.', '[TP [NP [N′ [N it]]] [T′ [T \'s] [VP [V′ [V raining]]]]]');
has('Do not touch the stove.', '[TP [NP Ø] [T′ [T do] [NegP [Neg′ [Neg not] [VP [V′ [V touch]');
has('Please water the flowers.', '[TP [AdvP [Adv′ [Adv please]]] [TP [NP Ø]');
has('THE DOG BARKED.', '[NP [D the] [N′ [N dog]]] [T′ [T Ø] [VP [V′ [V barked]]]]');
has('The fence was painted by our neighbor.', '[V′ [V′ [V painted]] [PP [P′ [P by]');
has('The woman who lives upstairs owns a parrot.', '[VP [V′ [V′ [V lives]] [AdvP [Adv′ [Adv upstairs]]]]]');
has('The old man sitting on the bench waved.', '[N′ [N′ [AdjP [Adj′ [Adj old]]] [N′ [N man]]] [CP [C′ [C Ø] [TP [NP PRO] [T′ [T Ø] [VP [V′ [V′ [V sitting]]');
has('Rain stopped the children from playing.', '[PP [P′ [P from] [CP [C′ [C Ø] [TP [NP PRO] [T′ [T Ø] [VP [V′ [V playing]]]]]]]]]');
has('It is hard to park here.', '[Adj′ [Adj hard] [CP [C′ [C Ø] [TP [NP PRO] [T′ [T to] [VP');
has('The house whose roof leaks was sold.', '[CP [NP@m1 [D whose] [N′ [N roof]]] [C′ [C Ø] [TP [NP t@m1t]');
has('We will leave next week.', '[NP [N′ [AdjP [Adj′ [Adj next]]] [N′ [N week]]]]');
has('Did the girl leave her watch on the bench?', '[V′ [V leave] [NP [D her] [N′ [N watch]]]]');
has('We will stay home.', '[V′ [V′ [V stay]] [AdvP [Adv′ [Adv home]]]]');
has('The barn is older than the house.', '[AdjP [Adj′ [Adj older] [PP [P′ [P than] [NP [D the] [N′ [N house]]]]]]]');
has('Omar\'s bike is red.', '[NP [NP [N′ [N Omar\'s]]] [N′ [N bike]]]');
// word classes are chosen together with the tree: watch is a verb here, a noun there
ok(labels('The guards watch the gate.') === 'D N V D N', 'watch as a verb: ' + labels('The guards watch the gate.'));
ok(labels('The watch stopped.') === 'D N V', 'watch as a noun: ' + labels('The watch stopped.'));

// --- the default notation: endings in T, PerfP and ProgP, lowering arrows
const affix = s => GT.guessTree(s, {}).text;
ok(/\[T -ed@(\w+)\][\s\S]*\[V jump@(\w+)\][\s\S]*-> \1 \2/.test(affix('Kim jumped.')), 'affix style: -ed in T lowers onto jump');
ok(/\[Perf have@\w+ \+en@\w+\][\s\S]*\[Prog be@\w+ \+ing@\w+\][\s\S]*\[V sleep@/.test(affix('She will have been sleeping.')), 'affix style: PerfP and ProgP');
ok(/\[Aux be@\w+ \+en@\w+\][\s\S]*\[V replace@/.test(affix('The window was replaced.')), 'affix style: passive be +en');
ok(/\[T -ing@\w+\][\s\S]*\[V hold@/.test(affix('Holding the map, Lena smiled.')), 'affix style: -ing clause');
ok(/\[DP \[D′ \[D the\] \[NP/.test(GT.guessTree('The cat slept.', { dp: true }).text), 'DP option');

// --- fixing one word's class rebuilds the tree around it
{
  const s = 'Visiting relatives can be boring.';
  const g = GT.guessTree(s, { surface: true });
  const i = 1;
  const before = g.words[i].label;
  const fixed = GT.guessTree(s, { surface: true, fix: { [i]: before === 'N' ? 'V' : 'N' } });
  ok(fixed.words[i].label !== before && fixed.words[i].fixed, `fix one word: ${before} → ${fixed.words[i].label}`);
  ok(fixed.text !== g.text, 'fix one word: the tree changes');
  // a class that leaves no whole analysis still gives a tree, with the fixed word labelled as asked
  const f2 = GT.guessTree('The farmers plant corn.', { surface: true, fix: { 2: 'N' } });
  ok(f2.words[2].label === 'N' && f2.words[2].fixed && f2.unsure, 'fix "plant" as a noun: ' + f2.words.map(w => w.label).join(' '));
  const f3 = GT.guessTree('The farmers plant corn.', { surface: true, fix: { 2: 'V' } });
  ok(f3.words.map(w => w.label).join(' ') === 'D N V N' && !f3.unsure, 'fix "plant" as a verb: ' + f3.words.map(w => w.label).join(' '));
  ok(GT.GUESS_ROLES.length >= 10 && GT.GUESS_ROLES.every(r => r.role && r.name), 'word classes to pick from');
}

// --- every guess can be drawn, in all four notations, and never throws
{
  const extra = ['Hello there.', 'Quickly!', 'María no ha comido la manzana.', '', '???', 'a', 'The the the.',
    'We should probably have left earlier because the roads were icy and the bus was full.',
    'Whose umbrella is leaning against the wall?', 'I asked the guide where the castle was.'];
  const all = ev.readGold().map(i => i.sentence).concat(extra);
  let drawn = 0, slow = 0;
  for (const s of all) for (const o of [{}, { surface: true }, { dp: true }, { dp: true, surface: true }]) {
    const t0 = Date.now();
    try {
      const r = GT.guessTree(s, o);
      if (!r.text) { drawn++; continue; }          // no words at all
      const L = GT.layout(GT.parse(r.text), {});
      if (L.problems.length) ok(false, `arrows missing in ${JSON.stringify(o)}: ${s} ${L.problems}`); else drawn++;
    } catch (e) { ok(false, `throws in ${JSON.stringify(o)}: ${s}: ${e.message}`); }
    if (Date.now() - t0 > 400) slow++;
  }
  ok(drawn === all.length * 4, `every guess draws (${drawn} of ${all.length * 4})`);
  ok(slow === 0, `${slow} guesses took over 400 ms`);
  ok(GT.guessTree('María no ha comido la manzana.').unsure, 'another language is flagged as unsure');
  ok(GT.guessTree('Hello there.').unsure, 'no clause: flagged as unsure');
}

// --- the gold trees are well formed, the results file is current, the scores have not dropped
{
  const items = ev.readGold();
  const errs = items.flatMap(it => ev.checkItem(it).filter(p => p.level === 'error').map(p => it.id + ' ' + p.msg));
  ok(items.length === 200 && !errs.length, `200 gold trees, no errors (${items.length}, ${errs.slice(0, 3).join('; ')})`);
  const rows = ev.score(items);
  const md = ev.resultsMarkdown(rows);
  ok(fs.readFileSync(path.join(ROOT, 'eval/RESULTS.md'), 'utf8') === md, 'eval/RESULTS.md is up to date (run node tools/eval.js --write)');
  for (const split of ['dev', 'test']) {
    const t = ev.total(rows.filter(r => r.it.split === split));
    const pf = ev.f1(t.xp), ex = t.exact / t.n;
    ok(pf >= 0.95 && ex >= 0.8, `${split}: phrases F1 ${(100 * pf).toFixed(1)} (floor 95), exact ${(100 * ex).toFixed(0)}% (floor 80%)`);
  }
}

console.log(fails ? `${fails} of ${count} FAILED` : `all ${count} passed`);
process.exit(fails ? 1 : 0);
