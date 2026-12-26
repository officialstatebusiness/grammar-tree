// Practice: every sentence has a whole guess that passes Check My Tree, and "build it" starts each word with the
// label the answer has.   node tests/practice_test.js
'use strict';
const path = require('path');
globalThis.GT = {};
for (const f of ['core', 'layout', 'samples', 'build', 'lexicon', 'guess', 'check']) require(path.join(__dirname, '../web/js/' + f + '.js'));
let fails = 0, checks = 0;
const ok = (c, msg) => { checks++; if (!c) { fails++; console.log('FAIL', msg); } };
const list = GT.PRACTICE.flatMap(g => g.list);
ok(list.length === 24 && new Set(list).size === 24, '24 different practice sentences');
for (const opts of [{}, { dp: true }, { surface: true }]) for (const s of list) {
  const r = GT.guessTree(s, opts);
  ok(!r.unsure, JSON.stringify(opts) + ' no whole tree for: ' + s);
  const doc = GT.parse(r.text);
  const f = GT.checkTree(doc, opts).filter(x => x.level !== 'tip');
  ok(!f.length, JSON.stringify(opts) + ' ' + s + ': ' + f.map(x => x.rule).join(', '));
  ok(GT.compareTrees(doc, GT.parse(r.text)).score === 100, 'a tree matches itself: ' + s);
}
const flat = (s, o) => GT.flatTree(GT.tokens(s), s, o).split('\n')[0];
for (const s of list) {
  const words = GT.guessTree(s, { surface: true }).words;
  ok(flat(s, {}) === '[S ' + words.map(w => '[' + w.label + ' ' + w.w + ']').join(' ') + ']', 'starting labels for: ' + s + ' ' + flat(s, {}));
}
ok(flat('Kim will blick the book.', {}).includes('blick]'), 'a made-up word still gets a starting label box');
// words the guesser cannot place fall back to the rules and the word lists
ok(GT.wordClass('dog').includes('n') && GT.wordClass('constructor') === '' && GT.wordClass('zzzz') === '', 'word classes from the lists');
console.log(fails ? fails + ' FAILED of ' + checks : 'practice: all passed (' + checks + ' checks)');
process.exit(fails ? 1 : 0);
