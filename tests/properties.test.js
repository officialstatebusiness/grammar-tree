// Properties of the guesser that must hold for every sentence, checked on all 200 evaluation sentences:
// node tests/properties.test.js
// Each one found a real bug when it was first written: see the notes.
'use strict';
const ev = require('../tools/eval.js');
const { GT } = ev;

let fails = 0, count = 0;
const ok = (c, msg) => { count++; if (!c) { fails++; console.log('FAIL', msg); } };
const check = (name, bad) => ok(!bad.length, `${name}: ${bad.length} sentences, e.g.\n   ${bad.slice(0, 3).join('\n   ')}`);
const O = { surface: true };
const sentences = ev.readGold().map(it => it.sentence);
const labels = r => r.words.map(w => w.label).join(' ');
const noCaption = t => t.replace(/\ncaption:.*$/s, '');

const det = [], stable = [], selfFix = [], selfFixAll = [], punct = [], caps = [];
for (const s of sentences) {
  const g = GT.guessTree(s, O);
  // the same sentence gives the same tree (no state carried from one guess to the next)
  if (GT.guessTree(s, O).text !== g.text) det.push(s);
  // the text is already in the app's own form: reading and writing it again changes nothing
  const once = GT.serialize(GT.parse(g.text));
  if (GT.serialize(GT.parse(once)) !== once) stable.push(s);
  // fixing a word to the class the app already gave it changes nothing. A fix only narrows the choice.
  // (Found: a fix zeroed the word's costs and dropped penalties that describe the word, and possessive "her",
  // drawn as D, was offered as N, so fixing it "as it is" broke the tree.)
  if (!g.unsure) {
    g.words.forEach((w, i) => { if (GT.guessTree(s, Object.assign({ fix: { [i]: w.role } }, O)).text !== g.text) selfFix.push(`${s} (${w.w} as ${w.role})`); });
    const all = {}; g.words.forEach((w, i) => { all[i] = w.role; });
    if (GT.guessTree(s, Object.assign({ fix: all }, O)).text !== g.text) selfFixAll.push(s);
  }
  // the full stop does not change the tree
  if (!/\?$/.test(s) && noCaption(GT.guessTree(s.replace(/[.!]$/, ''), O).text) !== noCaption(g.text)) punct.push(s);
  // a sentence typed in capitals gets the same word classes
  // (Found: names in capitals became unknown lower-case words, and "THE KITE ARJUN BUILT FLEW…" fell apart.)
  const up = GT.guessTree(s.toUpperCase(), O);
  if (labels(up) !== labels(g)) caps.push(`${s}: ${labels(up)} (not ${labels(g)})`);
}
check('the same guess every time', det);
check('the text reads back unchanged', stable);
check('fixing one word to its own class changes nothing', selfFix);
check('fixing every word to its own class changes nothing', selfFixAll);
check('a sentence with no full stop gets the same tree', punct);
check('a sentence in capitals gets the same word classes', caps);

// --- fix every word of every sentence to every class: the guess never throws, and the word gets the class picked
// (Found: a wh-word fixed as D or N could still be drawn in its other use, and a word fixed as a helper and moved
// to C was reported as a clause word.) About 16,600 guesses, a few seconds.
{
  const roles = GT.GUESS_ROLES.map(r => r.role);
  const bad = []; let n = 0, slowest = 0;
  for (const s of sentences) {
    const g = GT.guessTree(s, O);
    g.words.forEach((w, i) => roles.forEach(role => {
      const t0 = Date.now(); n++;
      try {
        const r = GT.guessTree(s, Object.assign({ fix: { [i]: role } }, O));
        GT.parse(r.text);
        if (r.words[i].role !== role || !r.words[i].fixed) bad.push(`${s} (${w.w} as ${role}: got ${r.words[i].label})`);
      } catch (e) { bad.push(`${s} (${w.w} as ${role}: throws ${e.message})`); }
      slowest = Math.max(slowest, Date.now() - t0);
    }));
  }
  check(`${n} single-word fixes give the word the class picked`, bad);
  ok(slowest < 400, `the slowest fixed guess took ${slowest} ms (limit 400)`);
}

console.log(fails ? `${fails} of ${count} FAILED` : `all ${count} passed`);
process.exit(fails ? 1 : 0);
