// Tests for the scorer (tools/eval.js): node tests/eval.test.js
// The accuracy table is only as honest as the code that counts it, so this checks the counting on small trees whose
// right answers are worked out by hand.
'use strict';
const ev = require('../tools/eval.js');
const { GT } = ev;

let fails = 0, count = 0;
const ok = (c, msg) => { count++; if (!c) { fails++; console.log('FAIL', msg); } };
const P = t => GT.parse(t);
const cmp = (gold, guess) => ev.compare(P(gold), P(guess));

// "the dog barked" with the guide's labels: 4 phrases (CP, TP, NP, VP) and 11 nodes with words under them
// (CP C′ TP NP D N′ N T′ VP V′ V; the empty C and T have none)
const GOLD = '[CP [C′ [C Ø] [TP [NP [D the] [N′ [N dog]]] [T′ [T Ø] [VP [V′ [V barked]]]]]]]';

// --- the same tree scores 100
{
  const r = cmp(GOLD, GOLD);
  ok(r.exact && r.sameWords && r.wordsRight === 3, 'the gold tree matches itself');
  ok(r.xp.gold === 4 && r.xp.guess === 4 && r.xp.match === 4, `4 phrases (CP TP NP VP), all matched: ${JSON.stringify(r.xp)}`);
  ok(r.all.gold === 11 && r.all.match === 11, `11 nodes over words: ${JSON.stringify(r.all)}`);
}

// --- empty elements (Ø, t, PRO) are not words: a tree that leaves them out scores the same
{
  const r = cmp(GOLD, '[CP [C′ [TP [NP [D the] [N′ [N dog]]] [T′ [VP [V′ [V barked]]]]]]]');
  ok(r.exact, 'leaving out Ø changes nothing');
}

// --- one wrong word class: one word wrong, its phrase wrong, the rest right
{
  const r = cmp(GOLD, '[CP [C′ [C Ø] [TP [NP [D the] [N′ [N dog]]] [T′ [T Ø] [AdjP [Adj′ [Adj barked]]]]]]]');
  ok(!r.exact && r.wordsRight === 2, `barked as Adj: 2 of 3 words right (${r.wordsRight})`);
  ok(r.xp.match === 3 && r.xp.gold === 4 && r.xp.guess === 4, `AdjP for VP: 3 of 4 phrases (${JSON.stringify(r.xp)})`);
  ok(Math.abs(ev.f1(r.xp) - 0.75) < 1e-9, 'F1 = 0.75');
}

// --- a wrong attachment: a PP inside the object NP instead of under the verb
{
  const gold = '[TP [NP [N′ [N Kim]]] [T′ [VP [V′ [V′ [V saw] [NP [D the] [N′ [N man]]]] [PP [P′ [P with] [NP [D a] [N′ [N kite]]]]]]]]]';
  const guess = '[TP [NP [N′ [N Kim]]] [T′ [VP [V′ [V saw] [NP [D the] [N′ [N′ [N man]] [PP [P′ [P with] [NP [D a] [N′ [N kite]]]]]]]]]]]';
  const r = cmp(gold, guess);
  ok(r.wordsRight === 7 && !r.exact, 'same word classes, different tree');
  // gold phrases: TP, NP Kim, VP, NP the man, PP, NP a kite = 6; the guess has NP "the man with a kite" instead
  ok(r.xp.gold === 6 && r.xp.guess === 6 && r.xp.match === 5, `5 of 6 phrases (${JSON.stringify(r.xp)})`);
  const d = ev.diff(P(gold), P(guess));
  ok(d.missing.join() === 'NP "the man"' && d.extra.join() === 'NP "the man with a kite"', `diff names the phrases: ${JSON.stringify(d)}`);
}

// --- labels in the guide's other spellings count as the same label (X' and X′, numbered heads)
{
  const r = cmp(GOLD, "[CP [C' [C Ø] [TP [NP [D the] [N' [N dog]]] [T' [T Ø] [VP [V' [V barked]]]]]]]");
  ok(r.exact, "a straight ' is the same as a bar ′");
}

// --- different words: nothing can be compared, nothing matches
{
  const r = cmp(GOLD, '[TP [NP [D the] [N′ [N cat]]] [VP [V′ [V barked]]]]');
  ok(!r.sameWords && r.wordsRight === 0 && r.xp.match === 0 && r.all.match === 0, 'different words: no credit');
}

// --- F1 edge cases
ok(ev.f1({ gold: 0, guess: 0, match: 0 }) === 0, 'F1 of nothing is 0, not NaN');
ok(ev.f1({ gold: 4, guess: 0, match: 0 }) === 0, 'F1 with no guess is 0');
ok(ev.f1({ gold: 4, guess: 2, match: 2 }).toFixed(4) === (2 * 1 * 0.5 / 1.5).toFixed(4), 'F1: precision 1, recall 0.5');

// --- a guess that crashes or cannot be read scores nothing, and every gold phrase counts as missed.
// (This was once wrong: a failed guess added 0 to the gold count, so a crash raised recall instead of lowering it.)
{
  const items = [{ id: 'X1', sentence: 'The dog barked.', text: GOLD }];
  const good = ev.total(ev.score(items, () => GOLD));
  const crash = ev.total(ev.score(items, () => { throw new Error('boom'); }));
  const junk = ev.total(ev.score(items, () => '[NP [N oops'));
  ok(good.exact === 1 && ev.f1(good.xp) === 1, 'a right guess scores 1');
  for (const [name, t] of [['a crash', crash], ['unreadable text', junk]]) {
    ok(t.exact === 0 && t.wordsRight === 0 && t.words === 3, `${name}: no words right`);
    ok(t.xp.gold === 4 && t.all.gold === 11 && t.xp.match === 0, `${name}: the 4 gold phrases still count (${JSON.stringify(t.xp)})`);
  }
  // half right, half crashed: recall is 50%, not 100%
  const two = [items[0], { id: 'X2', sentence: 'The dog barked.', text: GOLD }];
  let k = 0;
  const half = ev.total(ev.score(two, () => { if (k++) throw new Error('second one fails'); return GOLD; }));
  ok(half.xp.gold === 8 && half.xp.match === 4 && ev.f1(half.xp).toFixed(3) === (2 * 1 * 0.5 / 1.5).toFixed(3), `half crashed: recall 50% (${JSON.stringify(half.xp)})`);
}

// --- the gold-tree checker catches the mistakes it is there for
{
  const errs = it => ev.checkItem(it).filter(p => p.level === 'error').map(p => p.msg).join(' | ');
  ok(errs({ sentence: 'The dog barked.', text: GOLD }) === '', 'a good gold tree has no errors');
  ok(/words differ/.test(errs({ sentence: 'The cat barked.', text: GOLD })), 'a tree whose words are not the sentence');
  ok(/not in the label list/.test(errs({ sentence: 'The dog barked.', text: GOLD.replace('[N dog]', '[Noun dog]') })), 'an unknown label');
  ok(/does not parse/.test(errs({ sentence: 'The dog barked.', text: '[CP [C′' })), 'broken brackets');
  ok(/words right under it/.test(errs({ sentence: 'The dog barked.', text: GOLD.replace('[NP [D the] [N′ [N dog]]]', '[NP the dog]') })), 'a word right under a phrase (NP dog)');
}

console.log(fails ? `${fails} of ${count} FAILED` : `all ${count} passed`);
process.exit(fails ? 1 : 0);
