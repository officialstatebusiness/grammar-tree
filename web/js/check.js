/* Grammar Tree — "Check My Tree": looks at a finished tree and says, in plain words, what breaks the X-bar rules
 * this app draws by, and compares a student's tree with an answer tree for practice.
 *
 * Holds no window code, so the self-test can load it (after core.js and build.js):
 *   GT.checkTree(doc, opts)      → [{level: 'error'|'warn'|'tip', path: [child indexes] | null, msg, rule}], errors first
 *                                  opts: {dp: trees are drawn with DPs, surface: words drawn as spoken (no endings, no lowering arrows)}
 *   GT.checkSummary(findings)    → {errors, warns, tips, text}
 *   GT.compareTrees(student, answer) → {score 0..100, matched, total, missing: [{label, words}], extra: [{label, words, path}], sameWords}
 *   GT.CHECK_RULES               → {rule id: short description}
 *   GT.PRACTICE                  → [{name, list: [sentences]}] for Practice
 *
 * Three levels, on purpose:
 *   error  breaks X-bar itself or a rule of this app's style (a phrase with no head, a word under a phrase label, two tenses in one clause)
 *   warn   very likely wrong (no X′, three branches, a clause with no CP, an ending with no arrow)
 *   tip    a style point, or something where courses differ; never worded as a mistake
 * A wrong "error" shown to a student is worse than a missed tip, so labels this file does not know are only tipped.
 */
(function (GT) {
  'use strict';

  // ------------------------------------------------------------------ small helpers
  const STYLE_CMDS = ['box', 'sc', 'b', 's', 'u', 'c'];
  /** Take out inline styling (\b{..} \s{..} \u{..} \sc{..} \c{colour}{..} \box{..}) and a second line after \n. */
  function strip(raw) {
    let s = String(raw == null ? '' : raw);
    const nl = s.search(/\\n(?!ull)/);
    if (nl >= 0) s = s.slice(0, nl);
    const group = (str, i) => {          // str[i] is '{': returns the index of its closing brace, or -1
      let d = 0;
      for (let j = i; j < str.length; j++) {
        if (str[j] === '\\') { j++; continue; }
        if (str[j] === '{') d++;
        else if (str[j] === '}' && --d === 0) return j;
      }
      return -1;
    };
    for (let guard = 0; guard < 50; guard++) {
      let hit = false;
      for (const cmd of STYLE_CMDS) {
        const at = s.indexOf('\\' + cmd + '{');
        if (at < 0) continue;
        let open = at + cmd.length + 1, close = group(s, open);
        if (close < 0) continue;
        if (cmd === 'c') {               // \c{colour}{text}: the first group is the colour
          if (s[close + 1] !== '{') { s = s.slice(0, at) + s.slice(close + 1); hit = true; break; }
          open = close + 1; close = group(s, open);
          if (close < 0) continue;
        }
        s = s.slice(0, at) + s.slice(open + 1, close) + s.slice(close + 1);
        hit = true;
        break;
      }
      if (!hit) break;
    }
    return s.trim();
  }
  const runs = (raw, isLabel) => GT.markup(strip(raw), isLabel);
  const baseText = (raw, isLabel) => runs(raw, isLabel).filter(r => !r.sub).map(r => r.t).join('');
  const subTexts = (raw, isLabel) => runs(raw, isLabel).filter(r => r.sub).map(r => r.t.trim());
  const show = label => GT.plain(strip(label), true);
  const catOf = nd => nd.label ? GT.parseCat(strip(nd.label)) : { label: '', cat: '', level: -1 };

  const EMPTY = new Set(['PRO', 'pro', 'Ø', '∅', 't', 'e', 'ec', 'Op', 'OP']);
  const UNDECIDED = new Set(['?', 'S', 'X']);
  const KNOWN = new Set(['C', 'T', 'Neg', 'Perf', 'Prog', 'Aux', 'V', 'N', 'D', 'Adj', 'Adv', 'P', 'Conj', 'Pass', 'Deg', 'Num',
    'Poss', 'Q', 'v', 'Voice', 'Asp', 'Mod', 'A', 'I']);
  const AFFIX_HEADS = new Set(['T', 'Prog', 'Perf', 'Aux', 'Pass', 'Asp']);
  const MODALS = new Set(['will', 'would', 'can', 'could', 'shall', 'should', 'may', 'might', 'must']);
  const TENSED = new Set(['-ed', '-s', '-es', 'did', 'does', 'do']);
  const TENSED_SURFACE = new Set(['was', 'were', 'is', 'are', 'am', 'has', 'had']);
  const INDEX = /^[A-Za-z0-9]$/;

  const wordBase = w => baseText(String(w.text).replace(/^~/, ''), false);
  const wordShow = w => GT.plain(strip(String(w.text).replace(/^~/, '')), false);
  const isEmptyWord = w => EMPTY.has(wordBase(w));
  const isAffix = w => /^[-+–][^\s]/.test(wordBase(w));
  const isConj = nd => { const c = catOf(nd); return c.cat === 'Conj' && c.level === 0; };
  const an = cat => /^(N$|[AEIOU])/.test(cat) ? 'an' : 'a';
  const bar = cat => cat + '′', phr = cat => cat + 'P';
  const HEAD_HINT = { C: ' Write Ø under C when nothing is said there.', T: ' T holds the tense ending (-ed, -s), a modal such as will, or to.' };

  GT.CHECK_RULES = {
    'label-undecided': 'a label is still ?, S or X',
    'no-head': 'a phrase or bar level with no head of its own kind under it',
    'words-in-phrase': 'a word sits under a phrase or bar label, not under its own head',
    'bar-parent': 'an X′ that is not under X′ or XP of the same kind',
    'head-has-phrase': 'a head with a phrase under it',
    'two-tense': 'more than one finite T in one clause',
    'missing-bar': 'XP goes straight to X with no X′',
    'many-words': 'more than one word under one head',
    'binary': 'three or more branches under one node',
    'coord-label': 'joined parts under a node with a different label',
    'empty-node': 'a phrase with nothing under it',
    'tp-needs-cp': 'a TP that is not under C′',
    'no-subject': 'a TP with no subject before T′',
    'c-bar-comp': 'a C′ with no TP after C',
    't-bar-comp': 'a T′ with nothing after T',
    'np-dp-mixed': 'NP style and DP style in one tree',
    'affix-no-arrow': 'an ending under T/Prog/Perf with no lowering arrow',
    'trace-unlinked': 'a trace with no arrow and no shared index',
    'pro-position': 'PRO that is not the subject of a TP',
    'triangle': 'a triangle (every word is normally drawn)',
    'extra-level': 'a node whose only child has the same label',
    'empty-head': 'a head with no word under it',
    'p-no-comp': 'a P with nothing after it',
    'd-takes-n': 'a D that takes N or N′, not NP',
    'dp-in-np-class': 'a DP while the setting is NP',
    'np-in-dp-class': 'a D inside NP while the setting is DP',
    'index-alone': 'an index used only once',
    'unknown-label': 'a label the checker does not know',
    'caption-mismatch': 'the words of the tree and the sentence under it differ',
  };

  // ------------------------------------------------------------------ checkTree
  function checkTree(doc, opts) {
    opts = opts || {};
    const out = [];
    if (!doc || !doc.root) return out;
    const arrows = doc.arrows || [];
    const touched = new Set();
    arrows.forEach(a => { touched.add(a.from); touched.add(a.to); });
    let order = 0;
    const add = (level, path, rule, msg) => out.push({ level, path: path ? path.slice() : null, msg, rule, _o: order++ });

    // one pass to list every node with its parent and path
    const all = [], recs = new Map();
    (function walk(nd, parent, path) {
      const rec = { nd, parent, path, c: catOf(nd) };
      all.push(rec);
      recs.set(nd, rec);
      nd.kids.forEach((k, i) => walk(k, rec, path.concat(i)));
    })(doc.root, null, []);
    const recOf = nd => recs.get(nd);
    const kidCats = nd => nd.kids.map(k => recOf(k).c);

    // indexes (NP_i, PRO_i, t_j): which nodes carry each one
    const holders = new Map();
    for (const r of all) {
      const subs = subTexts(r.nd.label || '', true).concat(...r.nd.words.map(w => subTexts(w.text, false)));
      for (const s of subs) if (INDEX.test(s)) { if (!holders.has(s)) holders.set(s, new Set()); holders.get(s).add(r.nd); }
    }
    const unknownSeen = new Set();

    for (const r of all) {
      const { nd, parent, path, c } = r;
      const name = show(nd.label);
      const pc = parent ? parent.c : null;
      const parentUndecided = pc && UNDECIDED.has(pc.cat);

      // ---- a word with no label of its own, mixed in with brackets
      if (!nd.label) {
        const w = nd.words.map(wordShow).join(' ');
        add('error', path, 'words-in-phrase', `The word “${w}” sits right under ${show(parent.nd.label)} with no label of its own. Every word goes under its own head: give it a label such as N, V or D.`);
        continue;
      }
      // ---- labels still undecided
      if (UNDECIDED.has(c.cat)) {
        add('error', path, 'label-undecided', c.cat === '?'
          ? 'This node is still “?”. Pick a label for it (for example N, V, D, Adj or P).'
          : `“${name}” is a label to change later. Pick a real label: a whole sentence is a CP over a TP; a group of words is a phrase such as NP, VP or PP.`);
        continue;
      }
      const known = KNOWN.has(c.cat);
      if (!known && (nd.kids.length || c.level > 0) && !unknownSeen.has(c.label)) {
        unknownSeen.add(c.label);
        add('tip', path, 'unknown-label', `I do not know the label “${name}”, so I did not check what is under it. If your course uses it, that is fine.`);
      }
      if (nd.triangle) add('tip', path, 'triangle', `This ${name} is drawn as a triangle. This app draws every word under its own head, with no triangles; many courses allow them for parts that do not matter.`);

      const kc = kidCats(nd);
      const hasConj = nd.kids.some(isConj);
      const realWords = nd.words.filter(w => !isEmptyWord(w));

      // ---- leaves
      if (!nd.kids.length) {
        if (c.level >= 1) {
          if (!nd.words.length) add('warn', path, 'empty-node', `This ${name} has nothing under it. Add what belongs here, or delete it.`);
          else if (realWords.length && !nd.triangle && known) {
            const many = realWords.length > 1, shown = realWords.map(wordShow).join(' ');
            add('error', path, 'words-in-phrase', many
              ? `This ${name} holds the words “${shown}” directly. Words go under heads, not under a phrase or bar label: give each word its own head (such as D, Adj or N), then join the heads inside this ${name}.`
              : `This ${name} holds the word “${shown}” directly. A word goes under a head, not under a phrase or bar label: put it under ${an(c.cat)} ${c.cat}${c.level === 2 ? ` (inside ${an(c.cat)} ${bar(c.cat)})` : ''}.`);
          }
        } else if (c.level === 0) {
          if (!nd.words.length) add('tip', path, 'empty-head', `This ${name} has no word under it. If nothing is said here, write Ø under it so the reader knows it is empty on purpose.`);
          else if (!nd.triangle && nd.words.filter(w => !w.join && !isAffix(w)).length > 1) {
            add('warn', path, 'many-words', `There are ${nd.words.length} words under this one ${name} (“${nd.words.map(wordShow).join(' ')}”). Each word gets its own node: split them, then join the nodes into a phrase.`);
          }
        }
      }

      // ---- nodes with children
      let missingBar = false;
      if (nd.kids.length && known) {
        const same = kc.filter(k => k.cat === c.cat);
        if (c.level === 2) {
          const dStandsIn = c.cat === 'N' && kc.some(k => k.cat === 'D' && k.level === 0);
          if (!same.length && !dStandsIn) {
            add('error', path, 'no-head', `This ${name} has no ${c.cat} under it. Every phrase needs its head: add ${an(c.cat)} ${c.cat} (inside ${an(c.cat)} ${bar(c.cat)}).${HEAD_HINT[c.cat] || ''}`);
          } else if (!hasConj && same.some(k => k.level === 0) && !same.some(k => k.level >= 1)) {
            missingBar = nd.kids.length === 3 && kc.findIndex(k => k.cat === c.cat && k.level === 0) > 0;   // adding the bar level fixes the count too
            if (nd.kids.length > 1) add('warn', path, 'missing-bar', `This ${name} goes straight down to ${c.cat} with no ${bar(c.cat)} between. This app draws the bar level: put ${c.cat} (with its complement, if it has one) under ${an(c.cat)} ${bar(c.cat)}, and the ${bar(c.cat)} under ${name}.`);
            else add('tip', path, 'missing-bar', `This ${name} goes straight down to ${c.cat}. This app draws ${an(c.cat)} ${bar(c.cat)} between them even when the head is alone; many other courses leave it out.`);
          }
        } else if (c.level === 1) {
          if (!same.some(k => k.level <= 1)) {
            add('error', path, 'no-head', `This ${name} has no ${c.cat} under it. A bar level sits between the phrase and its head: add ${an(c.cat)} ${c.cat} under it.${HEAD_HINT[c.cat] || ''}`);
          }
        } else if (c.level === 0 && c.cat !== 'Conj') {
          const bad = nd.kids.find(k => recOf(k).c.level >= 1);
          if (bad) add('error', path, 'head-has-phrase', `${name} is a head, but it has the phrase ${show(bad.label)} under it. A head holds only a word (or two heads of the same kind, as in a compound noun). Change this label to ${bar(c.cat)} or ${phr(c.cat)}, or move ${show(bad.label)} out to be its sister.`);
        }
      }
      // ---- X′ must sit under X′ or XP of the same kind
      if (c.level === 1 && known && !parentUndecided) {
        if (!parent) add('warn', path, 'bar-parent', `The top of the tree is ${name}. A bar level is the middle of a phrase: add ${an(c.cat)} ${phr(c.cat)} above it.`);
        else if (!(pc.cat === c.cat && pc.level >= 1)) {
          add('error', path, 'bar-parent', `This ${name} sits under ${show(parent.nd.label)}. ${an(c.cat) === 'an' ? 'An' : 'A'} ${bar(c.cat)} is the middle level of ${an(c.cat)} ${phr(c.cat)}, so the node above it must be ${phr(c.cat)} (or another ${bar(c.cat)}). Add ${an(c.cat)} ${phr(c.cat)} above it, or change the label.`);
        }
      }
      // ---- branching
      if (nd.kids.length >= 3 && !hasConj && !missingBar && nd.kids.every(k => k.label)) {
        const compound = c.level === 0 && kc.every(k => k.level === 0);
        // gave Kim a book / told us that …: a verb with two things after it is often drawn flat in a first course
        const twoComps = c.cat === 'V' && c.level === 1 && nd.kids.length === 3 && kc[0].cat === 'V' && kc[0].level === 0 && kc[1].level === 2 && kc[2].level === 2;
        if (twoComps) add('tip', path, 'binary', `This ${name} has 3 branches: the verb and two things it needs (two objects, or an object and a clause). Many first courses draw this flat; later chapters split it into two layers. Ask which one your course wants.`);
        else add(compound ? 'tip' : 'warn', path, 'binary', compound
          ? `This ${name} has ${nd.kids.length} parts side by side. Many courses join a long compound two at a time.`
          : `This ${name} has ${nd.kids.length} branches. This app uses binary branching (two branches at most): group two of them under ${c.level === 1 && known ? 'another ' + bar(c.cat) : c.level === 2 && known ? an(c.cat) + ' ' + bar(c.cat) : 'a new node'} first.`);
      }
      if (hasConj && nd.kids.length >= 3) {
        const i = nd.kids.findIndex(isConj);
        if (i > 0 && i < nd.kids.length - 1) {
          const a = kc[i - 1], b = kc[i + 1];
          if (a.label && a.cat === b.cat && a.level === b.level && (a.cat !== c.cat || a.level !== c.level) && !UNDECIDED.has(a.cat)) {
            add('warn', path, 'coord-label', `Two ${a.label} nodes are joined by “${nd.kids[i].words.map(wordShow).join(' ')}” here, so the node above them is ${a.label} too (X → X Conj X). Change this ${name} to ${a.label}, and put what was above back on top.`);
          }
        }
      }
      if (nd.kids.length === 1 && nd.kids[0].label && kc[0].cat === c.cat && kc[0].level === c.level) {
        add('tip', path, 'extra-level', `This ${name} has only one branch, to another ${kc[0].label}. The extra level adds nothing: you can delete one of them.`);
      }

      // ---- clause structure
      if (c.cat === 'T' && c.level === 2) {
        const underCP = pc && pc.cat === 'C';
        const okParent = pc && ((pc.cat === 'C' && pc.level === 1) || (pc.cat === 'T' && pc.level === 2) || parentUndecided ||
          (underCP && pc.level === 2 && kidCats(parent.nd).some(k => k.cat === 'C' && k.level === 0)));
        if (!okParent) {
          add('warn', path, 'tp-needs-cp', !parent
            ? 'The top of this tree is TP. In this app’s style every clause is a CP over a TP: add a C′ with [C Ø] and this TP under it, and a CP on top.'
            : `This TP sits under ${show(parent.nd.label)}. In this app’s style every clause is a CP over a TP: put a CP above it, with a C′ that holds [C Ø] and this TP.`);
        }
        const tb = kc.findIndex(k => k.cat === 'T' && k.level === 1);
        if (tb >= 0 && !hasConj && !kc.some(k => k.cat === 'T' && k.level === 2) && !kc.slice(0, tb).some(k => k.level === 2)) {
          add('warn', path, 'no-subject', 'This TP has no subject. The subject is the phrase on the left of T′ (the specifier of TP). Add the subject NP there; if the subject is not spoken, as in an -ing or to clause, add [NP PRO].');
        }
      }
      if (c.cat === 'C' && c.level === 1 && kc.some(k => k.cat === 'C' && k.level === 0) && !kc.some(k => k.cat === 'T' && k.level === 2)) {
        add('warn', path, 'c-bar-comp', nd.kids.length > 1
          ? `The sister of C here is ${kc.filter(k => !(k.cat === 'C' && k.level === 0)).map(k => k.label).join(' and ')}. The complement of C is a TP: put the clause under a TP.`
          : 'This C′ has only a C under it. The complement of C is a TP: add the TP as the sister of C.');
      }
      if (c.cat === 'T' && c.level === 1 && kc.some(k => k.cat === 'T' && k.level === 0) && !kc.some(k => k.level === 2)) {
        add('warn', path, 't-bar-comp', 'This T′ has a T but nothing after it. T takes one phrase as its complement, most often a VP (or NegP, PerfP, ProgP): add it as the sister of T.');
      }
      if (c.cat === 'P' && c.level === 1 && nd.kids.length === 1 && kc[0].cat === 'P' && kc[0].level === 0) {
        add('tip', path, 'p-no-comp', 'This P has nothing after it. That is fine for a particle (look up); a preposition most often takes an NP as its complement.');
      }
      if (opts.dp && c.cat === 'D' && c.level >= 1 && kc.some(k => k.cat === 'D' && k.level === 0) && kc.some(k => k.cat === 'N' && k.level < 2) && !kc.some(k => k.cat === 'N' && k.level === 2)) {
        add('tip', path, 'd-takes-n', 'D takes a whole NP as its complement in the DP analysis. Many courses want an NP (with N′ and N inside) as the sister of D here.');
      }

      // ---- words: endings, traces, PRO
      nd.words.forEach(w => {
        const b = wordBase(w);
        if (!opts.surface && c.level === 0 && AFFIX_HEADS.has(c.cat) && isAffix(w) && !(w.id && touched.has(w.id)) && !(nd.id && touched.has(nd.id))) {
          add('warn', path, 'affix-no-arrow', `The ending ${wordShow(w)} is not a word by itself: it should lower onto the verb. Draw an arrow from ${wordShow(w)} to the verb below it.`);
        }
        if (b === 't') {
          const idx = subTexts(w.text, false).concat(subTexts(nd.label, true)).filter(s => INDEX.test(s));
          const linked = (w.id && touched.has(w.id)) || (nd.id && touched.has(nd.id)) || idx.some(s => holders.get(s) && holders.get(s).size > 1);
          // many books leave the gap of a relative clause (a CP on an N′) unmarked by arrow or index
          let inRelative = false;
          for (let a = r.parent; a; a = a.parent) if (a.c.cat === 'C' && a.c.level === 2 && a.parent && a.parent.c.cat === 'N' && a.parent.c.level === 1) inRelative = true;
          if (!linked && inRelative) add('tip', path, 'trace-unlinked', 'This trace (t) marks the gap in a relative clause. Some courses also draw an arrow or give it an index; others leave it as it is.');
          else if (!linked) add('warn', path, 'trace-unlinked', 'This trace (t) is not linked to anything. A trace marks the place a word or phrase moved from: draw an arrow from it to the moved phrase, or give both the same index (t_i and NP_i).');
        }
        if (b === 'PRO') {
          // climb through the phrase that holds PRO (N → N′ → NP), then it must be a phrase on the left of T′ in a TP
          let h = r;
          while (h.parent && h.parent.nd.kids.length === 1 && h.parent.c.cat === h.c.cat && h.c.level < 2) h = h.parent;
          const p = h.parent;
          const tbar = p ? kidCats(p.nd).findIndex(k => k.cat === 'T' && k.level === 1) : -1;
          const ok = p && p.c.cat === 'T' && p.c.level === 2 && h.c.level === 2 && (tbar < 0 || p.nd.kids.indexOf(h.nd) < tbar);
          if (!ok) add('warn', path, 'pro-position', 'PRO is the unspoken subject of an -ing or to clause, so it belongs in the subject place: the NP on the left of T′, right under TP. Move it there.');
        }
      });
    }

    // ---- an index used once
    for (const [idx, set] of holders) {
      if (set.size !== 1) continue;
      const nd = [...set][0];
      add('tip', recOf(nd).path, 'index-alone', `The index ${idx} is used only once. An index needs a partner: put the same index on the phrase it refers to (for example NP_${idx} and PRO_${idx}).`);
    }

    // ---- NP or DP
    const dps = all.filter(r => r.c.cat === 'D' && r.c.level >= 1);
    const dInNP = all.filter(r => r.c.cat === 'D' && r.c.level === 0 && r.parent && r.parent.c.cat === 'N' && r.parent.c.level >= 1);
    if (dps.length && dInNP.length) {
      add('warn', dInNP[0].path, 'np-dp-mixed', 'This tree mixes two styles: here a D sits inside an NP, but another part uses a DP. Pick one style for the whole tree (this app’s usual style: D inside NP).');
    } else if (dps.length && !opts.dp) {
      add('tip', dps[0].path, 'dp-in-np-class', 'This tree uses DP. This app usually uses NP, with the D inside the NP. If your course uses DP, switch the setting “Noun phrases” to DP.');
    } else if (dInNP.length && opts.dp) {
      add('tip', dInNP[0].path, 'np-in-dp-class', 'Your setting is DP, but here the D sits inside an NP. In the DP analysis D is the head of a DP and takes the NP as its complement.');
    }

    // ---- one finite T for each clause
    const tensedWord = w => { const b = wordBase(w).toLowerCase(); return MODALS.has(b) || TENSED.has(b) || (opts.surface && TENSED_SURFACE.has(b)); };
    const tenseList = (nd, top) => {
      const c = recOf(nd).c;
      if (!top && (c.cat === 'C' || c.cat === 'T') && c.level === 2) return [];
      if (c.cat === 'T' && c.level === 0 && !nd.kids.length) { const w = nd.words.find(tensedWord); return w ? [wordShow(w)] : []; }
      const lists = nd.kids.map(k => tenseList(k, false));
      if (nd.kids.some(isConj)) return lists.reduce((a, b) => b.length > a.length ? b : a, []);
      return [].concat(...lists);
    };
    for (const r of all) {
      if (!(r.c.cat === 'T' && r.c.level === 2)) continue;
      const ts = tenseList(r.nd, true);
      if (ts.length > 1) add('error', r.path, 'two-tense', `This clause has ${ts.length} tenses (${ts.join(' and ')}). There is one finite T for each clause. If there are two clauses, give each its own CP and TP; if two parts are joined by and, put them under one node with a Conj between; a helping verb such as be or have goes under Prog, Perf or Aux, not under a second T.`);
    }

    // ---- the sentence under the tree
    if (doc.caption) {
      const m = captionMismatch(doc, all);
      if (m) add('tip', null, 'caption-mismatch', `The words in the tree do not match the sentence under it (${m}). Check for a missing or misspelled word, or update the sentence.`);
    }

    const rank = { error: 0, warn: 1, tip: 2 };
    out.sort((a, b) => rank[a.level] - rank[b.level] || a._o - b._o);
    out.forEach(f => delete f._o);
    return out;
  }

  // ------------------------------------------------------------------ caption (a soft check)
  const FAMILY = [['be', 'is', 'am', 'are', 'was', 'were', 'been', 'being'], ['have', 'has', 'had', 'having'], ['do', 'does', 'did', 'done', 'doing'],
    ['go', 'goes', 'went', 'gone', 'going'], ['will', 'wo'], ['can', 'ca'], ['shall', 'sha'], ['not', "n't", 'nt']];
  function related(a, b) {
    if (a === b) return true;
    if (FAMILY.some(f => f.includes(a) && f.includes(b))) return true;
    const sh = Math.min(a.length, b.length);
    if (sh >= 3) {
      let cp = 0;
      while (cp < sh && a[cp] === b[cp]) cp++;
      if (cp >= Math.max(3, sh - 1)) return true;
    }
    if (GT.verbParts) {
      try { if (GT.verbParts(a).v === b || GT.verbParts(b).v === a) return true; } catch (e) { /* a word the word lists cannot read */ }
    }
    return false;
  }
  function captionWords(caption) {
    const text = String(caption).replace(/^\s*[A-Za-z ]{1,24}:\s*/, '');
    const out = [];
    text.split(/\s+/).forEach(raw => {
      let w = raw.toLowerCase().replace(/’/g, "'").replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
      if (!w) return;
      const neg = /n't$/.test(w);
      if (neg) w = w.slice(0, -3);
      w = w.replace(/'.*$/, '');
      if (w) out.push(w);
      if (neg) out.push('not');
    });
    return out;
  }
  function captionMismatch(doc, all) {
    const cap = captionWords(doc.caption);
    const tree = [];
    for (const r of all) for (const w of r.nd.words) {
      if (isEmptyWord(w) || isAffix(w)) continue;
      const t = wordBase(w).toLowerCase().replace(/’/g, "'").replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
      if (t) tree.push(t);
    }
    if (cap.length < 2 || !tree.length) return '';
    const capMiss = cap.filter(c => !tree.some(t => related(c, t)));
    const treeMiss = tree.filter(t => !cap.some(c => related(c, t)));
    if (capMiss.length / cap.length > 0.3) return 'not in the tree: ' + capMiss.slice(0, 4).join(', ');
    if (treeMiss.length / tree.length > 0.3) return 'not in the sentence: ' + treeMiss.slice(0, 4).join(', ');
    return '';
  }

  // ------------------------------------------------------------------ summary
  function checkSummary(findings) {
    const n = l => (findings || []).filter(f => f.level === l).length;
    const errors = n('error'), warns = n('warn'), tips = n('tip');
    const parts = [];
    if (errors) parts.push(errors + (errors === 1 ? ' thing to fix' : ' things to fix'));
    if (warns) parts.push(warns + (warns === 1 ? ' thing to check' : ' things to check'));
    if (tips) parts.push(tips + (tips === 1 ? ' tip' : ' tips'));
    return { errors, warns, tips, text: parts.length ? parts.join(', ') + '.' : 'No problems found.' };
  }

  // ------------------------------------------------------------------ compareTrees (practice mode)
  const leafKey = w => { const b = wordBase(w).toLowerCase(); return b === '∅' ? 'ø' : b; };
  function constituents(root, dropEmpty) {
    const leaves = [], list = [];
    (function walk(nd, path) {
      const s = leaves.length;
      nd.words.forEach(w => { if (!(dropEmpty && isEmptyWord(w))) leaves.push({ key: leafKey(w), text: wordShow(w), join: w.join }); });
      nd.kids.forEach((k, i) => walk(k, path.concat(i)));
      if (nd.label) list.push({ label: catOf(nd).label, s, e: leaves.length, path });
    })(root, []);
    list.forEach(c => { c.words = leaves.slice(c.s, c.e).reduce((t, l) => t + (t && !l.join ? ' ' : '') + l.text, ''); });
    list.sort((a, b) => a.path.length - b.path.length || a.s - b.s);
    return { leaves, list };
  }
  function compareTrees(studentDoc, answerDoc) {
    const empty = { score: 0, matched: 0, total: 0, missing: [], extra: [], sameWords: false };
    if (!studentDoc || !studentDoc.root || !answerDoc || !answerDoc.root) return empty;
    const same = (a, b) => a.leaves.length === b.leaves.length && a.leaves.every((l, i) => l.key === b.leaves[i].key);
    let S = constituents(studentDoc.root, false), A = constituents(answerDoc.root, false);
    let sameWords = same(S, A);
    if (!sameWords) {
      S = constituents(studentDoc.root, true); A = constituents(answerDoc.root, true);
      sameWords = same(S, A);
    }
    const key = sameWords ? c => c.label + '|' + c.s + '-' + c.e : c => c.label + '|' + c.words.toLowerCase();
    const count = list => { const m = new Map(); list.forEach(c => m.set(key(c), (m.get(key(c)) || 0) + 1)); return m; };
    const left = count(A.list), leftS = count(S.list);
    let matched = 0;
    const extra = [], missing = [];
    for (const c of S.list) {
      const k = key(c);
      if (left.get(k) > 0) { left.set(k, left.get(k) - 1); matched++; } else extra.push({ label: c.label, words: c.words, path: c.path });
    }
    for (const c of A.list) {
      const k = key(c);
      if (leftS.get(k) > 0) leftS.set(k, leftS.get(k) - 1); else missing.push({ label: c.label, words: c.words });
    }
    const total = A.list.length, denom = total + S.list.length;
    return { score: denom ? Math.round(200 * matched / denom) : 0, matched, total, missing, extra, sameWords };
  }

  Object.assign(GT, { checkTree, checkSummary, compareTrees });

  /** Practice sentences, easiest first. The answer to each is the app's own guess, which the tests check is whole. */
  GT.PRACTICE = [
    { name: 'Simple sentences', list: ['The dog slipped.', 'Kim will read the book.', 'The cat sat on the mat.', 'The very old man walked slowly.', 'She gave him a book.', 'The tall man with the hat left yesterday.'] },
    { name: 'Helping verbs and questions', list: ['The children were playing in the park.', 'The dog has eaten the food.', 'The window was broken by the storm.', 'Kim did not eat the cake.', 'Will Kim read the book?', 'What did Sam eat?'] },
    { name: 'A clause inside a clause', list: ['The teacher said that the students passed the test.', 'I wonder whether Lee left.', 'The students left because the bell rang.', 'The book that Kim read was long.', 'The teacher who helped me smiled.', 'The fact that Kim left surprised me.'] },
    { name: 'To and -ing clauses', list: ['Kim wants to leave.', 'Kim persuaded Lee to leave.', 'Kim seems to like music.', 'Holding the map, Lena saw a fox.', 'Mia went out to buy bread.', 'Sam wants Leo to swim.'] },
  ];
})(typeof window !== 'undefined' ? (window.GT = window.GT || {}) : (globalThis.GT = globalThis.GT || {}));
