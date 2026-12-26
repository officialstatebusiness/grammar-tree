// The tree logic on its own (web/js/core.js): node tests/tree_test.js
'use strict';
const path = require('path');
require(path.join(__dirname, '../web/js/core.js'));
const GT = globalThis.GT;
let fails = 0;
const ok = (c, msg) => { if (!c) { fails++; console.log('FAIL', msg); } };
const same = (got, want, msg) => ok(JSON.stringify(got) === JSON.stringify(want), msg + ': got ' + JSON.stringify(got));
const strip = d => JSON.parse(JSON.stringify(d, (k, v) => k.startsWith('_') ? undefined : v));
const error = text => { try { GT.parse(text); } catch (e) { return e; } return null; };

// reading
const doc = GT.parse('# a note\n[TP [NP@n [D the] [N dog]] [T\' [T -ed@t] [VP [V bark@v]]]]\n-> t v solid bend=9 over\n-> @n @v bend=x\ncaption: The dog barked.');
same([doc.root.label, doc.root.kids.map(k => k.label)], ['TP', ['NP', "T'"]], 'labels');
same(doc.arrows, [{ from: 't', to: 'v', style: 'solid', bend: 4, over: true }, { from: 'n', to: 'v', style: 'dashed', bend: 0 }], 'arrow options are read and kept in range');
same(doc.caption, 'The dog barked.', 'caption');
same(GT.parse('[V be +ing]').root.words.map(w => w.join), [false, true], '+ joins to the piece before');
same(GT.parse('[NP ^the farm cat]').root.triangle, true, 'triangle');
same(GT.parse('[NP_{[a b]} x]').root.label, 'NP_{[a b]}', 'brackets and spaces inside braces stay in the label');
same(GT.parse('[N a@b.com]').root.words[0], { text: 'a@b.com', id: '', join: false }, 'an @ that is not a tag stays in the word');

// mistakes come with a message and a place
for (const [text, message, pos] of [
  ['', /Type a tree/, 0], ['NP', /starts with \[/, 0], ['[NP [N x]', /\[NP is never closed/, 0], ['[NP x]]', /One \] too many/, 6],
  ['[NP x] [VP y]', /Only one tree/, 7], ['[NP [] ]', /needs a label/, 4], ['[NP x]\n-> a', /two tags/, 7],
  ['[NP x@a]\n-> a b', /tagged @b/, null],
]) {
  const e = error(text);
  ok(e instanceof GT.ParseError && message.test(e.message), 'message for ' + JSON.stringify(text) + ': ' + (e && e.message));
  if (e && pos !== null) same(e.pos, pos, 'place of the mistake in ' + JSON.stringify(text));
}

// helpers used by editing
same(GT.at(doc.root, [1, 1, 0]).words[0].text, 'bark', 'at follows child numbers');
same([...GT.collectIds(doc.root)].sort(), ['n', 't', 'v'], 'collectIds');
same([GT.nextId(doc, 't'), GT.nextId(GT.parse('[V a@t1 b@t2]'), 't')], ['t1', 't3'], 'nextId skips tags in use');
const copy = GT.clone(doc.root); copy.kids[0].label = 'X';
same(doc.root.kids[0].label, 'NP', 'clone does not share nodes');
same(GT.cleanLabel('  small  clause '), 'small-clause', 'a typed label becomes one piece');
same(GT.cleanLabel('   '), 'X', 'an empty label gets a stand-in');

// writing back: random trees, the same every run, read back unchanged
let seed = 12345;
const rnd = n => (seed = (seed * 48271) % 2147483647) % n;
const pick = a => a[rnd(a.length)];
const WORDS = ['the', 'dog', 'Ø', 'PRO_i', '+ing', '-ed', "o'clock", 'María', 't_{[-fin]}', '\\theta', 'averyveryverylongwordindeed'];
let tag = 0;
const node = depth => {
  const label = pick(['S', 'NP', 'VP', "T'", 'N_i', 'CP']) + (rnd(5) ? '' : '@g' + ++tag);
  if (depth > 3 || !rnd(3)) return '[' + label + ' ' + (rnd(8) ? '' : '^') + Array.from({ length: 1 + rnd(3) }, () => pick(WORDS)).join(' ') + ']';
  return '[' + label + ' ' + Array.from({ length: 1 + rnd(3) }, () => node(depth + 1)).join(' ') + ']';
};
for (let i = 0; i < 2000; i++) {
  const text = node(0);
  const a = GT.parse(text), out = GT.serialize(a), b = GT.parse(out);
  if (JSON.stringify(strip(a)) !== JSON.stringify(strip(b))) { ok(false, 'round trip of ' + text); break; }
  if (GT.serialize(b) !== out) { ok(false, 'writing twice gives the same text: ' + text); break; }
}

console.log(fails ? fails + ' FAILED' : 'all passed');
process.exit(fails ? 1 : 0);
