/* Grammar Tree — guessing a whole X-bar tree from a sentence.
 *
 *   GT.guessTree(sentence, opts) → {text, words, cost, unsure, notes}
 *     opts.fix      {wordIndex: role}: the user's own word class for a word (see GT.GUESS_ROLES); the guess is rebuilt
 *                   around it
 *     opts.dp       draw DPs (D heads a DP over the NP)
 *     opts.surface  the words as said (no -ed / be+ing split off, no lowering arrows)
 *     text          the tree as bracket text, ready for GT.parse
 *     words         [{w, label, role, fixed}] one per word: its label in the tree, its class (GT.GUESS_ROLES), and
 *                   whether the user fixed it
 *     unsure        true when no full analysis was found and some words were left as "?"
 *   GT.GUESS_ROLES  the word classes a user can pick for one word: [{role, name}]
 *
 * How it works. Every word gets a few possible word classes, each with a small cost (a noun that is also a verb, like
 * "watch", gets both). A grammar of English clauses, written as functions below, then looks for the cheapest whole
 * analysis: rules that are rarer (a PP inside a noun phrase rather than on the verb, a clause with no "that") add a
 * little to the cost. Each function returns, for every place the phrase could end, only its cheapest analysis, so
 * the search is exact and fast (the same idea as a chart parser). Choosing word classes and building the tree happen
 * together: "watch" is tagged a verb when that is the only way the sentence becomes a clause.
 * Everything here is hand-written rules and word lists (web/js/lexicon.js); there is no trained or borrowed model.
 * The tree style is the one in eval/GUIDE.md, the guide the evaluation trees follow.
 */
(function (GT) {
  'use strict';

  // ------------------------------------------------------------------ fixed English words
  const set = s => new Set(s.split(/\s+/).filter(Boolean));
  // word-keyed tables with no prototype, so a word such as "constructor" is not found in them by accident
  const dict = o => Object.assign(Object.create(null), o);
  const DET = set('the a an this that these those every some no each my your his her its our their any all both many several few much another either neither enough');
  const NUM = set('one two three four five six seven eight nine ten eleven twelve thirteen fifteen twenty thirty forty fifty hundred thousand');
  const PRON = set('i you he she it we they me him her us them myself yourself himself herself itself ourselves yourselves themselves everyone everybody everything someone somebody something anyone anybody anything nobody nothing mine yours hers ours theirs');
  const PREP = set('in on at with to of by from for into onto over under about after before through near behind across along around between beside without toward towards against during since until past inside outside above below beneath beyond among underneath off up down out like upon within despite except throughout round opposite');
  const BARE_P = set('back away ahead apart aside forward forwards upstairs downstairs indoors outdoors');
  const SUBORD = set('because although though while unless whereas once when if since until before after as');
  const CONJ = set('and or but nor');
  const MODAL = set('will would can could shall should may might must');
  const WH = set('what who whom whose which where when why how');
  const WH_ADV = set('where when why how');
  const DEGREE = set('very quite too so really rather extremely fairly pretty incredibly slightly almost more most less least');
  const BE = dict({ be: ['base'], am: ['pres'], is: ['pres3'], are: ['pres'], was: ['past'], were: ['past'], been: ['part'], being: ['ing'] });
  const HAVE = dict({ have: ['base', 'pres'], has: ['pres3'], had: ['past', 'part'], having: ['ing'] });
  const DO = dict({ do: ['base', 'pres'], does: ['pres3'], did: ['past'], done: ['part'], doing: ['ing'] });
  const GOAL_P = set('to into onto toward towards across through up down out');                  // guide rule 8
  const GOAL_BARE = set('outside inside back away home upstairs downstairs indoors outdoors');
  const ADJ_P = set('of to with about at for than');   // proud of, taller than
  const NOUN_CP = set('news fact idea hope feeling belief rumour rumor chance sign promise claim story report worry fear thought sense proof evidence message reason');
  const TIME_D = set('last next this every each that one some');
  const ADJ_ADV = set('late early hard fast daily weekly monthly yearly straight long high low deep well far near first last loud quick slow right wrong');
  const PLACE_ADV = set('here there home outside inside upstairs downstairs abroad away back nearby');
  // adverbs that do not go before a verb: place and time words, and the ones that are adjectives too (works hard)
  const NOT_PRE = new Set([...PLACE_ADV, ...ADJ_ADV, ...'yesterday today tomorrow tonight later ago overnight indoors outdoors ahead together alone again'.split(' ')]);

  // ------------------------------------------------------------------ the word lists (lexicon.js), indexed once
  let LX = null;
  function lex() {
    if (LX) return LX;
    const src = GT.LEXICON || {};
    const words = k => String(src[k] || '').split(/\s+/).filter(Boolean);
    const pairs = k => { const m = new Map(); words(k).forEach(e => { const [a, b] = e.split(':'); if (!m.has(a)) m.set(a, new Set()); (b || '').split(',').filter(Boolean).forEach(x => m.get(a).add(x)); }); return m; };
    const irregular = new Map(), irrForms = new Map();
    words('irregular').forEach(e => {
      const [b, p, pp] = e.split(':');
      if (!b || !p) return;
      irregular.set(b, { past: p.split(','), part: (pp || p).split(',') });
      const note = (f, kind) => { if (!irrForms.has(f)) irrForms.set(f, []); irrForms.get(f).push({ lemma: b, kind }); };
      p.split(',').forEach(f => note(f, 'past'));
      (pp || p).split(',').forEach(f => note(f, 'part'));
    });
    const plurals = new Map();
    words('plurals').forEach(e => { const [s, p] = e.split(':'); if (p) plurals.set(p, s); });
    LX = {
      irregular, irrForms, plurals,
      verbs: new Set(words('verbs')), nouns: new Set(words('nouns')), mass: new Set(words('massNouns')),
      adj: new Set(words('adjectives')), adv: new Set(words('adverbs')), degree: new Set(words('degree').concat([...DEGREE])),
      time: new Set(words('timeNouns')),
      intrans: new Set(words('intransitive')), ditrans: new Set(words('ditransitive')), clause: new Set(words('clause')),
      question: new Set(words('question')), inf: new Set(words('infinitive')), objInf: new Set(words('objectInfinitive')),
      linking: new Set(words('linking')), put: new Set(words('put')), motion: new Set(words('motion')),
      selects: pairs('selectsPP'), particles: pairs('particles'), giveTo: new Set(words('giveTo')),
    };
    return LX;
  }
  const isVerbLemma = l => lex().verbs.has(l) || lex().irregular.has(l) || l === 'be' || l === 'have' || l === 'do';

  /** The verb analyses of a word: [{lemma, forms}] with forms from base pres pres3 past part ing. */
  function verbForms(l) {
    const X = lex(), out = [];
    const add = (lemma, forms) => { const o = out.find(x => x.lemma === lemma); if (o) forms.forEach(f => o.forms.add(f)); else out.push({ lemma, forms: new Set(forms) }); };
    if (isVerbLemma(l)) add(l, ['base', 'pres']);
    (X.irrForms.get(l) || []).forEach(x => add(x.lemma, [x.kind]));
    const stem = cands => cands.find(isVerbLemma);
    let s;
    if (/s$/.test(l) && (s = stem([l.slice(0, -1), /es$/.test(l) ? l.slice(0, -2) : '', /ies$/.test(l) ? l.slice(0, -3) + 'y' : ''].filter(Boolean)))) add(s, ['pres3']);
    if (/ed$/.test(l) && (s = stem([l.slice(0, -2), l.slice(0, -1), /([^aeiou])\1ed$/.test(l) ? l.slice(0, -3) : '', /ied$/.test(l) ? l.slice(0, -3) + 'y' : ''].filter(Boolean))) && !X.irregular.has(s)) add(s, ['past', 'part']);
    if (/ing$/.test(l) && (s = stem([l.slice(0, -3), l.slice(0, -3) + 'e', /([^aeiou])\1ing$/.test(l) ? l.slice(0, -4) : '', /ying$/.test(l) ? l.slice(0, -4) + 'ie' : ''].filter(Boolean)))) add(s, ['ing']);
    return out;
  }
  /** 'sing', 'plural' or '' for a noun. */
  function nounForm(l) {
    const X = lex();
    if (X.nouns.has(l) || X.mass.has(l) || X.time.has(l)) return 'sing';
    if (X.plurals.has(l)) return 'plural';
    if (/s$/.test(l) && [l.slice(0, -1), /es$/.test(l) && l.slice(0, -2), /ies$/.test(l) && l.slice(0, -3) + 'y', /ves$/.test(l) && l.slice(0, -3) + 'f', /ves$/.test(l) && l.slice(0, -3) + 'fe'].some(x => x && (X.nouns.has(x) || X.time.has(x)))) return 'plural';
    return '';
  }
  /** A guess at the forms of a verb nobody listed, from its ending. */
  function guessVerb(l) {
    if (/ing$/.test(l)) return [{ lemma: l.replace(/ing$/, ''), forms: new Set(['ing']) }];
    if (/ed$/.test(l)) return [{ lemma: l.replace(/e?d$/, ''), forms: new Set(['past', 'part']) }];
    if (/[^s]s$/.test(l)) return [{ lemma: l.slice(0, -1), forms: new Set(['pres3']) }];
    return [{ lemma: l, forms: new Set(['base', 'pres']) }];
  }

  /**
   * Possible word classes of one word, with costs. Tags: D N NAME PRON POSS V MOD BE HAVE DO NEG ADJ ADV DEG P TO C
   * CONJ WH. Verbs carry their lemma and forms; BE/HAVE/DO are the helping verbs (as main verbs they are V).
   */
  function wordCands(tok, i) {
    const w = tok.w, l = w.toLowerCase(), X = lex(), out = [];
    const add = (t, c, x) => out.push(Object.assign({ t, c }, x || {}));
    if (tok.isBE) { add('BE', 0, { forms: new Set(['pres3']) }); add('V', 0.2, { lemma: 'be', forms: new Set(['pres3']) }); return out; }
    if (l === "n't") { add('NEG', 0); return out; }
    if (tok.negHelper) { wordCands({ w: tok.negHelper }, 1).filter(c => /^(MOD|BE|HAVE|DO)$/.test(c.t)).forEach(c => out.push(c)); return out; }
    if (CLITIC[l]) { const f = CLITIC_FORMS[l];
      if (CLITIC[l] === 'MOD') add('MOD', 0); else { add(CLITIC[l], 0, { forms: new Set(f) }); add('V', 0.2, { lemma: CLITIC[l] === 'BE' ? 'be' : 'have', forms: new Set(f) }); }
      return out; }
    if (/^.+'s?$/i.test(w) && /'s$|s'$/i.test(w) && w.length > 2) { add('POSS', 0); return out; }
    if (w === 'I') { add('PRON', 0); return out; }
    const closed = [];
    const cadd = (t, c, x) => closed.push([t, c, x]);
    if (l === 'that') { cadd('D', 0.3); cadd('C', 0.3); cadd('PRON', 1.6); }
    else if (l === 'to') { cadd('P', 0.1); cadd('TO', 0.1); }
    else if (l === 'her') { cadd('D', 0.1); cadd('PRON', 0.1); }
    else if (l === 'there') { cadd('PRON', 0.3); cadd('ADV', 0.3); }
    else if (l === 'not' || l === 'never') { cadd('NEG', 0); if (l === 'never') cadd('ADV', 0.6); }
    else if (l === 'so') { cadd('DEG', 0.3); cadd('ADV', 0.8); cadd('CONJ', 0.8); }
    else if (l === 'too') { cadd('DEG', 0.2); cadd('ADV', 0.3); }
    else if (l === 'as') { cadd('C', 0.4); cadd('P', 0.4); }
    else if (l === 'than') cadd('P', 0);                              // taller than Lee: a PP after the adjective
    else if (l === 'please') cadd('ADV', 0);
    else if (l === 'like') { cadd('P', 0.5); cadd('V', 0.3, { lemma: 'like', forms: new Set(['base', 'pres']) }); }
    else if (WH.has(l)) { cadd('WH', 0); if (l === 'when') cadd('C', 0.2); }
    else if (MODAL.has(l)) { cadd('MOD', 0); if (l === 'can' || l === 'will' || l === 'may') cadd('N', 1.5); }
    else if (BE[l]) { cadd('BE', 0, { forms: new Set(BE[l]) }); cadd('V', 0.2, { lemma: 'be', forms: new Set(BE[l]) }); }
    else if (HAVE[l]) { cadd('HAVE', 0, { forms: new Set(HAVE[l]) }); cadd('V', 0.15, { lemma: 'have', forms: new Set(HAVE[l]) }); }
    else if (DO[l]) { cadd('DO', 0, { forms: new Set(DO[l]) }); cadd('V', 0.3, { lemma: 'do', forms: new Set(DO[l]) }); }
    else if (CONJ.has(l)) cadd('CONJ', 0);
    else if (l === 'that' || l === 'whether' || l === 'if') cadd('C', 0);
    if (closed.length) { closed.forEach(x => add(...x)); return out; }
    if (DET.has(l)) { add('D', 0); if (/^(all|both|this|these|those|some|any|many|few|several|much|enough|either|neither|each|one)$/.test(l)) add('PRON', 0.9); if (l === 'much' || l === 'enough') add('ADV', 0.8); }
    if (NUM.has(l)) { add('D', 0); add('ADJ', 0.4); add('PRON', 1); }
    if (PRON.has(l)) add('PRON', 0);
    if (PREP.has(l)) { add('P', 0); if (SUBORD.has(l)) add('C', 0.2); }
    else if (SUBORD.has(l)) add('C', 0);
    if (BARE_P.has(l)) add('P', 0.1);
    if (X.degree.has(l)) add('DEG', 0.1);
    if (out.length && !X.adv.has(l) && !X.adj.has(l) && !X.nouns.has(l) && !isVerbLemma(l)) return out;
    // open words
    const cap = /^\p{Lu}/u.test(w) && i > 0;
    if (cap) { add('NAME', 0); add('N', 1.5, { nf: 'sing' }); return out; }
    const nf = nounForm(l), vf = verbForms(l), isA = X.adj.has(l), isAdv = X.adv.has(l) || (/ly$/.test(l) && l.length > 4 && !isA && !nf);
    const kinds = (nf ? 1 : 0) + (vf.length ? 1 : 0) + (isA ? 1 : 0) + (isAdv ? 1 : 0);
    const k = kinds > 1 ? 0.25 : 0;
    if (nf) add('N', k + (vf.length && nf === 'plural' && /s$/.test(l) ? 0.05 : 0), { nf });
    // most English verbs are nouns too (a walk, the lights): a word the lists only know as a verb may still be a noun
    else if (vf.some(v => v.forms.has('base') || v.forms.has('pres3'))) add('N', 0.8, { nf: vf.some(v => v.forms.has('pres3')) ? 'plural' : 'sing' });
    // saw, found, left: the past of see / find / leave is far more common than the verbs saw, found, left
    const irrPast = vf.some(v => X.irregular.has(v.lemma) && v.lemma !== l);
    vf.forEach(v => add('V', k + (v.forms.has('ing') && !nf ? -0.05 : 0) + (irrPast && v.lemma === l ? 0.3 : 0), v));
    if (isA) add('ADJ', k + (/ing$/.test(l) && vf.length ? 0.3 : 0));   // sleeping, running: usually the verb
    if (l === 'next' && !isA) add('ADJ', 0);                         // next week: Adj, like last (guide rule 13)
    if (ADJ_ADV.has(l) && !isAdv) add('ADV', 0.25);
    // a participle can describe a noun: the torn net, the sleeping baby
    if (!isA && vf.some(v => v.forms.has('part') || v.forms.has('ing'))) add('ADJ', vf.some(v => v.forms.has('part')) ? 0.35 : 0.8, { prenom: true });
    // comparative and superlative: higher, highest, nicer, biggest
    if (!kinds) { const b = l.replace(/(?:er|est)$/, ''); if (b !== l && [b, b + 'e', b.replace(/i$/, 'y'), b.replace(/(.)\1$/, '$1')].some(x => X.adj.has(x))) { add('ADJ', 0); return out; } }
    if (ADJ_ADV.has(l)) out.forEach(c => { if (c.t === 'N') c.c += 0.5; });
    if (isAdv) add('ADV', k);
    if (/^\p{Lu}/u.test(w)) add('NAME', kinds ? 0.9 : 0);           // a capital first word that is a name
    if (!kinds && !/^\p{Lu}/u.test(w)) {
      // a word in no list: guess from its ending
      if (/ly$/.test(l)) { add('ADV', 0.2); add('ADJ', 1.4); }
      else if (/ing$/.test(l)) { add('V', 0.4, guessVerb(l)[0]); add('ADJ', 1.0); add('N', 1.2, { nf: 'sing' }); }
      else if (/ed$/.test(l)) { add('V', 0.4, guessVerb(l)[0]); add('ADJ', 0.8); }
      else if (/(tion|sion|ment|ness|ity|ance|ence|ship|hood|ism|ist|er|or|ery)s?$/.test(l)) { add('N', 0.3, { nf: /s$/.test(l) ? 'plural' : 'sing' }); add('V', 1.5, guessVerb(l)[0]); }
      else if (/(ful|ous|ive|able|ible|al|ic|less|ish|ary)$/.test(l)) { add('ADJ', 0.4); add('N', 1.0, { nf: 'sing' }); }
      else if (/[^s]s$/.test(l)) { add('N', 0.5, { nf: 'plural' }); add('V', 0.9, guessVerb(l)[0]); }
      else { add('N', 0.6, { nf: 'sing' }); add('V', 1.0, guessVerb(l)[0]); add('ADJ', 1.2); }
      if (tok.caps) add('NAME', i > 0 ? 0 : 0.3);                   // capitals hid whether it was a name
    }
    return out;
  }

  // the word classes a user can pick for one word, and the tags each one allows
  GT.GUESS_ROLES = [
    { role: 'N', name: 'Noun or name (N)' }, { role: 'V', name: 'Verb (V)' }, { role: 'Aux', name: 'Helping verb or to (T / Aux)' },
    { role: 'D', name: 'Determiner (D)' }, { role: 'Adj', name: 'Adjective (Adj)' }, { role: 'Adv', name: 'Adverb (Adv)' },
    { role: 'P', name: 'Preposition (P)' }, { role: 'C', name: 'Clause word (C): that, because, if' }, { role: 'Conj', name: 'Joining word (Conj)' },
    { role: 'Neg', name: 'not, never (Neg)' },
  ];
  const ROLE_TAGS = dict({ N: ['N', 'NAME', 'PRON', 'POSS', 'WH'], V: ['V'], Aux: ['MOD', 'BE', 'HAVE', 'DO', 'TO'], D: ['D', 'POSS', 'WH'], Adj: ['ADJ'], Adv: ['ADV', 'DEG', 'WH'],
    P: ['P'], C: ['C'], Conj: ['CONJ'], Neg: ['NEG'] });
  /** The user's word class for a word: keep only the matching tags, or make one up when the word has none. */
  function fixCands(cands, role, tok) {
    const allow = ROLE_TAGS[role] || [];
    let keep = cands.filter(c => allow.includes(c.t));
    if (role === 'N') keep = keep.filter(c => c.t !== 'WH' || /^(what|who|whom|which)$/i.test(tok.w));
    // a possessive is drawn as a noun with 's (Omar's, the cat's) but as a determiner on its own (her, my, their)
    const sPoss = /'s$|s'$/i.test(tok.w);
    keep = keep.filter(c => c.t !== 'POSS' || (role === 'N') === sPoss);
    if (role === 'Adv') keep = keep.filter(c => c.t !== 'WH' || WH_ADV.has(tok.w.toLowerCase()));
    if (role === 'D') keep = keep.filter(c => c.t !== 'WH' || /^(which|whose|what)$/i.test(tok.w));
    // a wh-word is drawn as N (who), D (which book) or Adv (where) by where it stands: remember which one was picked
    keep = keep.map(c => c.t === 'WH' ? Object.assign({}, c, { as: role }) : c);
    // keep the costs as they are (less the cheapest, so the chosen class costs nothing): a fix only narrows the choice,
    // so fixing a word to the class it already has gives the same tree
    if (keep.length) { const m = Math.min(...keep.map(c => c.c)); return keep.map(c => Object.assign({}, c, { c: c.c - m })); }
    const l = tok.w.toLowerCase();
    if (role === 'V') { const vf = verbForms(l); return (vf.length ? vf : [{ lemma: l, forms: new Set(['base', 'pres', 'pres3', 'past', 'part', 'ing']) }]).map(v => Object.assign({ t: 'V', c: 0 }, v)); }
    if (role === 'N') return [{ t: 'N', c: 0, nf: nounForm(l) || 'sing' }];
    if (role === 'Aux') return [{ t: 'MOD', c: 0 }];
    return [{ t: { D: 'D', Adj: 'ADJ', Adv: 'ADV', P: 'P', C: 'C', Conj: 'CONJ', Neg: 'NEG' }[role], c: 0 }];
  }

  // ------------------------------------------------------------------ costs of the rarer choices
  // The cheapest analysis wins. A plain analysis costs 0; each entry is what one rarer choice adds. The numbers were
  // set by hand against the dev half of the evaluation set (eval/gold, odd ids) and are only meaningful relative to
  // each other: about 0.1 is "slightly less usual", about 1 is "only if nothing else works".
  const W = {
    // the whole sentence
    imperative: 1.2,        // no subject: an order (Open the door.)
    questionMark: 2.5,      // a statement that ends in "?"
    noQuestionMark: 1.5,    // a question without "?"
    // things in front of the subject (Yesterday, …; After lunch, …): more when no comma follows
    frontNoComma: 0.8, frontAdv: 0.2, frontPP: 0.3, frontCP: 0.2,
    // what follows the verb
    missingObj: 0.5,        // a verb not listed as intransitive with no object
    intransObj: 0.6,        // an object after a verb that can also be intransitive
    secondObj: 0.1,         // a second object after a verb listed as ditransitive (gave Kim a book)
    extraObj: 2.5,          // a second object after a verb not listed as ditransitive
    herTwoObjects: 0.3,     // leave her watch: two objects only when "her" cannot be the determiner
    selPP: -0.15,           // a PP the verb selects (put … on, depend on): slightly preferred as a complement
    copulaNone: 4,          // be with nothing after it
    adjOther: 1.8,          // an adjective after a verb that is not a linking verb (seem, look, stay …)
    timeObj: 1.2,           // a time phrase (next week) taken as an object
    passiveObj: 0.8,        // an object after a passive participle (was given books)
    passiveAdj: 1,          // a participle before "by" read as an adjective rather than a passive verb
    participleAfterBe: 0.8, // be given new books: a participle right after be read as an adjective on the noun
    thatOther: 1.4,         // a that-clause after a verb not listed as taking one
    nullThat: 0.6,          // a clause with no "that" after a verb that takes clauses (said it rained)
    nullThatOther: 2.5,     // … after any other verb
    embQ: 0.1,              // an embedded question (asked where …) after a verb listed as taking one
    embQOther: 1,           // … after any other verb
    objInf: 0.1,            // an object + to-infinitive after a verb listed as taking one (asked Leo to wait)
    objInfOther: 1.2,       // … after any other verb
    infOther: 0.5,          // a to-infinitive after a verb not listed as taking one
    auxChain: 0,            // one more helping verb (have been …)
    // adjuncts on the verb (a V′ layer each)
    ppAdj: 0.4, advAdj: 0.3, timeNP: 0.3, cpAdj: 0.4,
    purpose: 0.6,           // a to-infinitive of purpose (came to help)
    preAdv: 0.25,           // an adverb before the verb (often visits)
    far: 0.05,              // per word between an adjunct and what it attaches to: prefer the nearest (late closure)
    // inside a noun phrase
    npPPsubj: 0.25, npPPobj: 0.55, npPPpobj: 0.55,   // a PP on a noun, by the noun phrase's role; on the verb is usual
    timeOnNoun: 0.5,        // a time PP (on Sunday) on a noun rather than the verb
    rel: 0.2,               // a relative clause with who / which / that
    relNone: 0.9,           // a relative clause with no relative word (the cake Mia baked)
    ingRel: 0.5,            // an -ing clause after a noun (the man sitting on the bench)
    compound: 0.45,         // each extra noun in a compound (tool shed)
    compoundVerb: 0.3,      // a compound part that can also be a verb; twice for an -ing form (man sitting)
    bareSing: 0.5,          // a singular count noun with no determiner
    poss: 0.1,              // a possessor ('s) in the specifier
    nounCP: 0.1,            // a that-clause complement of a noun (the news that …)
    // smaller phrases
    adjComp: 0.1,           // a complement of an adjective (proud of …, ready to go)
    adjThat: 0.3,           // a that-clause after an adjective (glad that …)
    toAfterAdj: 0.6,        // hard to park: "to" + a plain verb after an adjective read as a PP
    timeAdv: 1,             // next week, last spring: next / last read as an adverb before a time noun
    bareP: 0.7,             // a preposition with no object (fell down)
    coord: 0.15, vpCoord: 0.05,   // two phrases joined by and / or / but
  };

  // ------------------------------------------------------------------ tree nodes
  // a node: {L: label, k: kids, w: words}; a word: {i: token index} or {x: 'Ø' | 't' | 'PRO'}, with .link for a trace
  // and .ante on what moved (both point at one shared object, which becomes an arrow)
  const nd = (L, k, w) => ({ L, k: k || [], w: w || [] });
  const hd = (L, i) => nd(L, [], [{ i }]);
  const empty = (L, x, link) => nd(L, [], [{ x, link }]);
  const xp = (cat, spec, barKids) => nd(cat + 'P', spec ? [spec, nd(cat + '′', barKids)] : [nd(cat + '′', barKids)]);

  // ------------------------------------------------------------------ the grammar
  function parseAll(toks, fix) {
    const n = toks.length;
    const C0 = toks.map((t, i) => wordCands(t, i));     // every class each word could have
    const C = C0.map((c, i) => fix && fix[i] ? fixCands(c, fix[i], toks[i]) : c);   // the classes allowed (narrowed by a fix)
    const memo = new Map();
    let linkN = 0;
    const newLink = () => ({ id: ++linkN });
    const cand = (i, t, test) => { if (i >= n) return null; let b = null; for (const c of C[i]) if (c.t === t && (!test || test(c)) && (!b || c.c < b.c)) b = c; return b; };
    const cands = (i, t) => i < n ? C[i].filter(c => c.t === t) : [];
    /** May the wh-word at i be drawn as label L (N, D or Adv)? Only as the class the user fixed, if any. */
    const whAs = (i, L) => { const c = cand(i, 'WH'); return !!c && (!c.as || c.as === L); };
    /** Could word i be a t at all (whatever the user fixed)? For costs that describe the word, not the choice. */
    const couldBe = (i, t, test) => i < n && C0[i].some(c => c.t === t && (!test || test(c)));
    const lw = i => i >= 0 && i < n ? toks[i].w.toLowerCase() : '';
    /** A PP of time (on Sunday, during the storm, for years): it goes with the verb, not a noun. */
    const isTimePP = (i, e) => /^(during|until|since|before|after|for)$/.test(lw(i)) || lex().time.has(lw(e - 1)) || /day$/.test(lw(e - 1));
    const hasCP = x => x.L === 'CP' || x.k.some(hasCP);
    const comma = i => i >= 0 && i < n && toks[i].comma;
    // results: [{e: end, g: gaps used (0/1), c: cost, n: node}], cheapest per (e, g)
    const keep = list => { const m = new Map(); for (const r of list) { r.g = r.g || 0; const k = r.e * 2 + r.g; const o = m.get(k); if (!o || r.c < o.c - 1e-9) m.set(k, r); } return [...m.values()]; };
    // memoise one grammar function at one position. The empty entry stored first stops a rule that asks for itself at
    // the same position (directly or through other rules) from looping forever: the inner call sees no results yet.
    const M = (key, f) => { if (memo.has(key)) return memo.get(key); memo.set(key, []); const r = keep(f()); memo.set(key, r); return r; };
    const gk = G => G ? G.kind + G.link.id : '-';
    const rest = (G, r) => r.g ? null : G;

    /** Finite forms a verb can have as the only verb of a clause. */
    const FIN = new Set(['pres', 'pres3', 'past']);
    const formOk = (forms, req) => req === 'fin' ? [...forms].some(f => FIN.has(f)) : req === 'ing|part' ? forms.has('ing') || forms.has('part') : forms.has(req);

    // --- noun phrases
    function NP(i, role, G) {
      return M(`NP|${i}|${role}|${gk(G)}`, () => {
        const out = [];
        if (G && G.kind === 'np' && role !== 'subj') out.push({ e: i, g: 1, c: 0, n: empty('NP', 't', G.link) });
        for (const a of NPone(i, role)) {
          out.push(a);
          if (cand(a.e, 'CONJ')) for (const b of NP(a.e + 1, role, null)) out.push({ e: b.e, g: 0, c: a.c + b.c + W.coord, n: nd('NP', [a.n, hd('Conj', a.e), b.n]) });
        }
        return out;
      });
    }
    function NPone(i, role) {
      return M(`NP1|${i}|${role}`, () => {
        const out = [];
        const p = cand(i, 'PRON');
        if (p && (lw(i) !== 'there' || role === 'subj')) {
          out.push({ e: i + 1, c: p.c, n: nd('NP', [nd('N′', [hd('N', i)])]) });
          // everyone who …, something on the table
          for (const r of NPpost(i + 1, role)) out.push({ e: r.e, c: p.c + r.c, n: nd('NP', [r.wrap(nd('N′', [hd('N', i)]))]) });
        }
        for (const d of Det(i)) for (const h of Nhead(d.e, !!d.det)) for (const r of NPpost(h.e, role)) {
          let nb = h.n;
          out.push({ e: r.e, c: d.c + h.c + r.c, n: nd('NP', d.det ? [d.det, r.wrap(nb)] : [r.wrap(nb)]) });
        }
        return out;
      });
    }
    /** A determiner, a possessor (Omar's, the teacher's) or nothing. */
    function Det(i) {
      return M(`Det|${i}`, () => {
        const out = [{ e: i, c: 0, det: null }];
        const d = cand(i, 'D');
        if (d) out.push({ e: i + 1, c: d.c, det: hd('D', i) });
        // a possessor: (D) (Adj) N* POSS
        for (const d2 of d ? [{ e: i + 1, c: d.c, det: hd('D', i) }, { e: i, c: 0, det: null }] : [{ e: i, c: 0, det: null }]) {
          let j = d2.e, c = d2.c;
          const adjs = [];
          while (cand(j, 'ADJ')) { adjs.push(j); c += cand(j, 'ADJ').c; j++; }
          const ns = [];
          while (cand(j, 'N') || cand(j, 'NAME')) { ns.push(j); j++; }
          const ps = cand(j, 'POSS');
          if (!ps) continue;
          let head = ns.length ? nd('N', ns.map(k => hd('N', k)).concat([hd('N', j)])) : hd('N', j);
          let nb = nd('N′', [head]);
          for (let k = adjs.length - 1; k >= 0; k--) nb = nd('N′', [xp('Adj', null, [hd('Adj', adjs[k])]), nb]);
          out.push({ e: j + 1, c: c + ps.c + W.poss, det: nd('NP', d2.det ? [d2.det, nb] : [nb]) });
        }
        return out;
      });
    }
    /** Adjectives and the noun (or compound noun, or name) after a determiner: an N′. */
    function Nhead(i, hasDet) {
      return M(`Nh|${i}|${hasDet}`, () => {
        const out = [];
        // adjectives first (each with an optional degree word): the cheapest run of adjectives ending at each word.
        // A number or last / next after a determiner is an adjective too (its ADJ tag comes from wordCands).
        const bestAdj = new Map([[i, { e: i, c: 0, adjs: [] }]]);
        for (let e = i; e < n; e++) {
          const s = bestAdj.get(e);
          if (s) for (const a of AdjP(e, true)) { const o = bestAdj.get(a.e); if (!o || s.c + a.c < o.c) bestAdj.set(a.e, { e: a.e, c: s.c + a.c, adjs: s.adjs.concat([a.n]) }); }
        }
        for (const s of bestAdj.values()) {
          let j = s.e;
          const names = [];
          while (cand(j, 'NAME')) names.push(j++);
          const tryHead = (idx, cost) => {
            let head = idx.length > 1 ? nd('N', idx.map(k => hd('N', k))) : hd('N', idx[0]);
            let nb = nd('N′', [head]);
            out.push({ e: idx[idx.length - 1] + 1, c: s.c + cost, n: nb, adjs: s.adjs, head: idx[idx.length - 1] });
          };
          if (names.length) for (let m = 1; m <= names.length; m++) tryHead(names.slice(0, m), cand(names[0], 'NAME').c + (m > 1 ? 0.1 : 0) + (hasDet ? 0.6 : 0));
          // common nouns: N+ (a compound when there are several)
          let c = 0;
          const ns = [];
          for (let k = s.e; k < n && ns.length < 4; k++) {
            const nc = cand(k, 'N');
            if (!nc) break;
            ns.push(k); c += nc.c;
            // a word that can be a verb is seldom the second half of a compound: the man sitting…, the boats leave…
            if (ns.length > 1 && couldBe(k, 'V')) c += W.compoundVerb * (couldBe(k, 'V', v => v.forms.has('ing')) ? 2 : 1);
            const last = nc;
            let cost = c + (ns.length - 1) * W.compound;
            if (!hasDet && last.nf === 'sing' && !lex().mass.has(lw(k)) && !lex().time.has(lw(k))) cost += W.bareSing;
            tryHead(ns.slice(), cost);
          }
        }
        // wrap the adjectives: the first one highest
        return out.map(o => { let nb = o.n; for (let k = o.adjs.length - 1; k >= 0; k--) nb = nd('N′', [o.adjs[k], nb]); return { e: o.e, c: o.c, n: nb, head: o.head }; });
      });
    }
    /**
     * What follows the noun: an of-PP or that-clause complement, then adjuncts (PPs, relative clauses).
     * Returns {e, c, wrap(N′) → N′}; adjectives already sit on the N′ passed in, so post-noun adjuncts go above them.
     */
    function NPpost(i, role) {
      return M(`NPp|${i}|${role}`, () => {
        const out = [{ e: i, c: 0, wrap: nb => nb, comps: [] }];
        // complements stay next to the noun head: built by re-wrapping the innermost N′
        const withComp = [{ e: i, c: 0, comp: null }];
        if (lw(i) === 'of') for (const p of PP(i, null)) withComp.push({ e: p.e, c: p.c - 0.2, comp: p.n });
        const tc = cand(i, 'C', () => lw(i) === 'that');
        if (tc && NOUN_CP.has(lw(i - 1))) for (const t of TP(i + 1, null, false)) withComp.push({ e: t.e, c: t.c + W.nounCP, comp: xp('C', null, [hd('C', i), t.n]) });
        const res = [];
        for (const wc of withComp) {
          const seq = [{ e: wc.e, c: wc.c, adj: [] }];
          for (let k = 0; k < seq.length && k < 40; k++) {
            const s = seq[k];
            if (s.adj.length >= 3) continue;
            const far = (s.e - i) * W.far;
            if (s.rel) continue;                                 // nothing attaches to the noun after a relative clause
            if (lw(s.e) !== 'of') for (const p of PP(s.e, null)) seq.push({ e: p.e, c: s.c + p.c + far + (role === 'subj' ? W.npPPsubj : role === 'pobj' ? W.npPPpobj : W.npPPobj) + (isTimePP(s.e, p.e) ? W.timeOnNoun : 0), adj: s.adj.concat([p.n]) });
            for (const r of RelCP(s.e)) seq.push({ e: r.e, c: s.c + r.c + far, adj: s.adj.concat([r.n]), rel: true });
            // an -ing clause after the noun (the man sitting on the bench): drawn like the app's reduced-relative shape
            if (!comma(s.e - 1) && cand(s.e, 'V', v => v.forms.has('ing'))) for (const r of IngCP(s.e)) seq.push({ e: r.e, c: s.c + r.c + far + W.ingRel, adj: s.adj.concat([r.n]), rel: true });
          }
          for (const s of seq) res.push({ e: s.e, c: s.c, comp: wc.comp, adj: s.adj });
        }
        return res.map(r => ({ e: r.e, c: r.c, wrap: nb => {
          if (r.comp) nb = addComp(nb, r.comp);
          for (const a of r.adj) nb = nd('N′', [nb, a]);
          return nb;
        } })).concat(out);
      });
    }
    /** Put a complement next to the head N inside the innermost N′. */
    function addComp(nb, comp) {
      const c = JSON.parse(JSON.stringify(nb));
      let x = c;
      while (x.k.length && x.k[x.k.length - 1].L === 'N′') x = x.k[x.k.length - 1];
      x.k.push(comp);
      return c;
    }
    /** A relative clause after a noun. */
    function RelCP(i) {
      return M(`Rel|${i}`, () => {
        const out = [];
        const wh = /^(who|whom|which)$/.test(lw(i)) && whAs(i, 'N');
        if (wh) {
          const L = newLink();
          const whNP = Object.assign(nd('NP', [nd('N′', [hd('N', i)])]), { ante: L });
          if (lw(i) !== 'whom') for (const t of Tbar(i + 1, 'fin', null, null)) out.push({ e: t.e, c: t.c + W.rel, n: nd('CP', [whNP, nd('C′', [empty('C', 'Ø'), nd('TP', [empty('NP', 't', L), t.n])])]) });
          for (const t of TP(i + 1, { kind: 'np', link: L }, false)) if (t.g) out.push({ e: t.e, c: t.c + W.rel, n: nd('CP', [whNP, nd('C′', [empty('C', 'Ø'), t.n])]) });
        }
        // whose: the house whose roof leaks, the girl whose bike we found
        if (lw(i) === 'whose' && whAs(i, 'D')) for (const h of Nhead(i + 1, true)) {
          const L = newLink();
          const whNP = Object.assign(nd('NP', [hd('D', i), h.n]), { ante: L });
          for (const t of Tbar(h.e, 'fin', null, null)) out.push({ e: t.e, c: h.c + t.c + W.rel, n: nd('CP', [whNP, nd('C′', [empty('C', 'Ø'), nd('TP', [empty('NP', 't', L), t.n])])]) });
          for (const t of TP(h.e, { kind: 'np', link: L }, false)) if (t.g) out.push({ e: t.e, c: h.c + t.c + W.rel, n: nd('CP', [whNP, nd('C′', [empty('C', 'Ø'), t.n])]) });
        }
        const th = cand(i, 'C', () => lw(i) === 'that');
        if (th) {
          const L = newLink();
          for (const t of Tbar(i + 1, 'fin', null, null)) out.push({ e: t.e, c: t.c + th.c + W.rel, n: xp('C', null, [hd('C', i), nd('TP', [empty('NP', 't', L), t.n])]) });
          for (const t of TP(i + 1, { kind: 'np', link: L }, false)) if (t.g) out.push({ e: t.e, c: t.c + th.c + W.rel, n: xp('C', null, [hd('C', i), t.n]) });
        }
        // no relative word: the cake Mia baked
        if (cand(i, 'PRON') || cand(i, 'NAME') || cand(i, 'D')) {
          const L = newLink();
          for (const t of TP(i, { kind: 'np', link: L }, false)) if (t.g) out.push({ e: t.e, c: t.c + W.relNone, n: xp('C', null, [empty('C', 'Ø'), t.n]) });
        }
        return out;
      });
    }

    // --- adjectives, adverbs, prepositions
    function AdjP(i, prenominal) {
      return M(`Adj|${i}|${prenominal}`, () => {
        const out = [];
        const specs = [{ e: i, c: 0, spec: null }];
        for (const d of Deg(i)) specs.push({ e: d.e, c: d.c, spec: d.n });
        for (const s of specs) {
          const a0 = cand(s.e, 'ADJ', x => prenominal || !x.prenom);
          if (!a0) continue;
          // be given new books: a participle right after be is the passive verb, not an adjective on the noun
          const a = a0.prenom && s.e === i && i > 0 && BE[lw(i - 1)] ? Object.assign({}, a0, { c: a0.c + W.participleAfterBe }) : a0;
          const j = s.e + 1;
          // was painted by …: a passive verb, not an adjective
          const byPassive = !prenominal && lw(j) === 'by' && cand(s.e, 'V', v => v.forms.has('part')) ? W.passiveAdj : 0;
          out.push({ e: j, c: s.c + a.c + byPassive, n: xp('Adj', s.spec, [hd('Adj', s.e)]) });
          if (prenominal) continue;
          // hard to park: to + a plain verb after an adjective is an infinitive, not a PP
          const toVerb = lw(j) === 'to' && cand(j + 1, 'V', v => v.forms.has('base')) ? W.toAfterAdj : 0;
          if (ADJ_P.has(lw(j))) for (const p of PP(j, null)) out.push({ e: p.e, c: s.c + a.c + p.c + W.adjComp + toVerb, n: xp('Adj', s.spec, [hd('Adj', s.e), p.n]) });
          for (const t of InfCP(j, null)) out.push({ e: t.e, c: s.c + a.c + t.c + W.adjComp, n: xp('Adj', s.spec, [hd('Adj', s.e), t.n]) });
          if (lw(j) === 'that' && cand(j, 'C')) for (const t of TP(j + 1, null, false)) out.push({ e: t.e, c: s.c + a.c + t.c + W.adjThat, n: xp('Adj', s.spec, [hd('Adj', s.e), xp('C', null, [hd('C', j), t.n])]) });
        }
        if (!prenominal) for (const a of out.slice()) if (cand(a.e, 'CONJ')) for (const b of AdjP(a.e + 1, false)) out.push({ e: b.e, c: a.c + b.c + W.coord, n: nd('AdjP', [a.n, hd('Conj', a.e), b.n]) });
        return out;
      });
    }
    /** A degree word (very, quite …) as an AdvP specifier. */
    function Deg(i) {
      const d = cand(i, 'DEG');
      return d ? [{ e: i + 1, c: d.c, n: xp('Adv', null, [hd('Adv', i)]) }] : [];
    }
    function AdvP(i) {
      return M(`Adv|${i}`, () => {
        const out = [];
        const specs = [{ e: i, c: 0, spec: null }].concat(Deg(i).map(d => ({ e: d.e, c: d.c, spec: d.n })));
        for (const s of specs) {
          const a = cand(s.e, 'ADV');
          // next week, last spring: an adjective on a time noun, not an adverb
          if (a) out.push({ e: s.e + 1, c: s.c + a.c + (TIME_D.has(lw(s.e)) && lex().time.has(lw(s.e + 1)) ? W.timeAdv : 0), n: xp('Adv', s.spec, [hd('Adv', s.e)]) });
        }
        for (const a of out.slice()) if (cand(a.e, 'CONJ')) for (const b of AdvP(a.e + 1)) out.push({ e: b.e, c: a.c + b.c + W.coord, n: nd('AdvP', [a.n, hd('Conj', a.e), b.n]) });
        return out;
      });
    }
    function PP(i, G) {
      return M(`PP|${i}|${gk(G)}`, () => {
        const p = cand(i, 'P');
        if (!p) return [];
        const out = [];
        for (const o of NP(i + 1, 'pobj', G)) out.push({ e: o.e, g: o.g, c: p.c + o.c, n: xp('P', null, [hd('P', i), o.n]) });
        out.push({ e: i + 1, g: 0, c: p.c + W.bareP, n: xp('P', null, [hd('P', i)]), bare: true });
        // a preposition before an -ing clause: from playing, after leaving, without asking
        if (!G && lw(i) !== 'to' && cand(i + 1, 'V', v => v.forms.has('ing'))) for (const c of IngCP(i + 1)) out.push({ e: c.e, g: 0, c: p.c + c.c, n: xp('P', null, [hd('P', i), c.n]) });
        for (const a of out.slice()) if (!a.g && cand(a.e, 'CONJ') && cand(a.e + 1, 'P')) for (const b of PP(a.e + 1, null)) out.push({ e: b.e, g: 0, c: a.c + b.c + W.coord, n: nd('PP', [a.n, hd('Conj', a.e), b.n]) });
        return out;
      });
    }

    // --- clauses
    /** A finite TP: (front adjuncts) subject T′, and TP and TP. G: a gap to leave somewhere inside. */
    function TP(i, G, front) {
      return M(`TP|${i}|${gk(G)}|${front}`, () => {
        const out = [];
        for (const a of TPone(i, G, front)) {
          out.push(a);
          if (cand(a.e, 'CONJ') || (comma(a.e - 1) && cand(a.e, 'CONJ'))) for (const b of TP(a.e + 1, rest(G, a), front)) out.push({ e: b.e, g: a.g + b.g, c: a.c + b.c + W.coord, n: nd('TP', [a.n, hd('Conj', a.e), b.n]) });
        }
        return out;
      });
    }
    function TPone(i, G, front) {
      return M(`TP1|${i}|${gk(G)}|${front}`, () => {
        const out = [];
        for (const s of NP(i, 'subj', null)) for (const t of Tbar(s.e, 'fin', G, null)) out.push({ e: t.e, g: t.g, c: s.c + t.c, n: nd('TP', [s.n, t.n]) });
        if (front) for (const f of Front(i)) for (const t of TPone(f.e, G, true)) out.push({ e: t.e, g: t.g, c: f.c + t.c, n: nd('TP', [f.n, t.n]) });
        return out;
      });
    }
    /** Something at the front of a clause, before the subject: Yesterday, After lunch, When the bell rang, Holding the map. */
    function Front(i) {
      return M(`Fr|${i}`, () => {
        const out = [];
        const nc = e => comma(e - 1) ? 0 : W.frontNoComma;
        for (const a of AdvP(i)) out.push({ e: a.e, c: a.c + W.frontAdv + nc(a.e) * 0.5, n: a.n });
        for (const p of PP(i, null)) if (!p.bare) out.push({ e: p.e, c: p.c + W.frontPP + nc(p.e), n: p.n });
        for (const c of AdvCP(i)) out.push({ e: c.e, c: c.c + W.frontCP + nc(c.e), n: c.n });
        for (const c of IngCP(i)) out.push({ e: c.e, c: c.c + W.frontCP + nc(c.e) * 2, n: c.n });
        return out;
      });
    }
    /** because / when / if … + a clause. */
    function AdvCP(i) {
      return M(`ACP|${i}`, () => {
        const c = cand(i, 'C', () => SUBORD.has(lw(i)));
        if (!c) return [];
        return TP(i + 1, null, true).map(t => ({ e: t.e, c: c.c + t.c, n: xp('C', null, [hd('C', i), t.n]) }));
      });
    }
    /** to + a verb phrase, with PRO (or a given subject) in a CP with an empty C. */
    function InfCP(i, G, subj) {
      return M(`Inf|${i}|${gk(G)}|${subj ? subj.key : ''}`, () => Tbar(i, 'inf', G, null).map(t => ({ e: t.e, g: t.g, c: t.c,
        n: xp('C', null, [empty('C', 'Ø'), nd('TP', [subj ? subj.n : empty('NP', 'PRO'), t.n])]) })));
    }
    function IngCP(i) {
      return M(`Ing|${i}`, () => Tbar(i, 'ing', null, null).map(t => ({ e: t.e, c: t.c + 0.3, n: xp('C', null, [empty('C', 'Ø'), nd('TP', [empty('NP', 'PRO'), t.n])]) })));
    }

    /**
     * T′. mode: fin (a finite clause), inf (to …), ing (an -ing clause), imp (an order: the plain verb).
     * moved: the helping verb that went up to C in a question ({link, i}); T then holds its trace.
     */
    function Tbar(i, mode, G, moved) {
      return M(`Tb|${i}|${mode}|${gk(G)}|${moved ? 'm' + moved.i : ''}`, () => {
        const out = [];
        if (mode === 'fin' && moved) {
          const T = empty('T', 't', moved.link);
          const req = moved.req, cop = moved.be ? moved.link2 : null;
          for (const r of Below(i, req, G, true, cop)) out.push({ e: r.e, g: r.g, c: r.c, n: nd('T′', [T, r.n]) });
        } else if (mode === 'fin') {
          // a helping verb in T
          for (const t of ['MOD', 'DO', 'HAVE', 'BE']) for (const h of cands(i, t)) {
            if (t !== 'MOD' && !formOk(h.forms, 'fin')) continue;
            const req = t === 'MOD' || t === 'DO' ? 'base' : t === 'HAVE' ? 'part' : 'ing|part';
            const L2 = t === 'BE' ? { id: 'c' + i } : null;
            const T = hd('T', i);
            if (L2) T.w[0].ante = L2;
            for (const r of Below(i + 1, req, G, true, L2)) out.push({ e: r.e, g: r.g, c: h.c + r.c, n: nd('T′', [T, r.n]) });
          }
          // no helping verb: the verb keeps its tense
          const T = empty('T', 'Ø');
          for (const v of VP(i, 'fin', G)) out.push({ e: v.e, g: v.g, c: v.c, n: nd('T′', [T, v.n]) });
          const ng = cand(i, 'NEG', () => lw(i) === 'never');
          if (ng) for (const v of VP(i + 1, 'fin', G)) out.push({ e: v.e, g: v.g, c: v.c + ng.c, n: nd('T′', [T, xp('Neg', null, [hd('Neg', i), v.n])]) });
        } else if (mode === 'inf') {
          const to = cand(i, 'TO');
          if (to) for (const r of Below(i + 1, 'base', G, false, null)) out.push({ e: r.e, g: r.g, c: to.c + r.c, n: nd('T′', [hd('T', i), r.n]) });
        } else if (mode === 'ing') {
          for (const v of VP(i, 'ing', G)) out.push({ e: v.e, g: v.g, c: v.c, n: nd('T′', [empty('T', 'Ø'), v.n]) });
        } else if (mode === 'imp') {
          for (const v of VP(i, 'base', G)) out.push({ e: v.e, g: v.g, c: v.c, n: nd('T′', [empty('T', 'Ø'), v.n]) });
          // Do not touch it. Don't worry.
          const d = cand(i, 'DO', x => x.forms.has('base'));
          if (d && cand(i + 1, 'NEG')) for (const r of Below(i + 1, 'base', G, true, null)) out.push({ e: r.e, g: r.g, c: d.c + r.c, n: nd('T′', [hd('T', i), r.n]) });
        }
        // two T′s with one subject: sang and danced
        if (!moved && (mode === 'fin' || mode === 'imp')) for (const a of out.slice()) if (cand(a.e, 'CONJ')) {
          for (const b of Tbar(a.e + 1, mode, rest(G, a), null)) out.push({ e: b.e, g: a.g + b.g, c: a.c + b.c + W.coord, n: nd('T′', [a.n, hd('Conj', a.e), b.n]) });
        }
        return out;
      });
    }
    /**
     * Everything under T: (not) (more helping verbs as AuxP) and the VP. req: the form the next verb must have.
     * cop: copula be went up to T (a link): the VP has a trace for V and a predicate.
     */
    function Below(i, req, G, neg, cop) {
      return M(`Bl|${i}|${req}|${gk(G)}|${neg}|${cop ? cop.id : ''}`, () => {
        const out = [];
        // an adverb before another helping verb: should probably have left
        for (const a of AdvP(i)) if (cand(a.e, 'HAVE') || cand(a.e, 'BE')) for (const r of Below(a.e, req, G, false, cop)) if (/P$/.test(r.n.L)) out.push({ e: r.e, g: r.g, c: a.c + r.c + W.preAdv, n: nd(r.n.L, [a.n, r.n]) });
        const ng = neg && cand(i, 'NEG');
        if (ng) for (const r of Below(i + 1, req, G, false, cop)) out.push({ e: r.e, g: r.g, c: ng.c + r.c, n: xp('Neg', null, [hd('Neg', i), r.n]) });
        // another helping verb: have, be, been, being
        for (const t of ['HAVE', 'BE']) for (const h of cands(i, t)) {
          if (!formOk(h.forms, req === 'ing|part' ? 'ing' : req)) continue;
          if (req === 'ing|part' && t === 'HAVE') continue;
          const nreq = t === 'HAVE' ? 'part' : 'ing|part';
          for (const r of Below(i + 1, nreq, G, false, null)) out.push({ e: r.e, g: r.g, c: h.c + r.c + W.auxChain, n: Object.assign(xp('Aux', null, [hd('Aux', i), r.n]), { aux: t }) });
        }
        for (const v of VP(i, req, G)) out.push(v);
        // a shared helping verb and two verb phrases: will wash and dry
        if (req !== 'fin') for (const a of VP(i, req, G)) if (cand(a.e, 'CONJ')) for (const b of VP(a.e + 1, req, rest(G, a))) out.push({ e: b.e, g: a.g + b.g, c: a.c + b.c + W.vpCoord, n: nd('VP', [a.n, hd('Conj', a.e), b.n]) });
        if (cop) for (const v of VP(i, 'cop', G, cop)) out.push(v);
        return out;
      });
    }

    /** VP: (adverbs) V complements adjuncts. req: the verb form; 'cop' builds a copula VP with a trace in V. */
    function VP(i, req, G, cop) {
      return M(`VP|${i}|${req}|${gk(G)}|${cop ? cop.id : ''}`, () => Vbar(i, req, G, cop, true).map(v => ({ e: v.e, g: v.g, c: v.c, n: nd('VP', [v.n]) })));
    }
    function Vbar(i, req, G, cop, pre) {
      return M(`Vb|${i}|${req}|${gk(G)}|${cop ? cop.id : ''}|${pre}`, () => {
        const out = [];
        // an adverb before the verb: often visits
        if (pre) for (const a of AdvP(i)) if (!NOT_PRE.has(lw(a.e - 1))) for (const v of Vbar(a.e, req, G, cop, true)) out.push({ e: v.e, g: v.g, c: a.c + v.c + W.preAdv, n: nd('V′', [a.n, v.n]) });
        const heads = [];
        if (cop) heads.push({ e: i, c: 0, n: empty('V', 't', cop), lemma: 'be' });
        else for (const v of cands(i, 'V')) if (formOk(v.forms, req)) heads.push({ e: i + 1, c: v.c, n: Object.assign(hd('V', i), { lemma: v.lemma }), lemma: v.lemma });
        for (const h of heads) for (const cp of Comps(h.e, h.lemma, G, !!cop || h.lemma === 'be', req === 'ing|part' && toks[i] && /^(been|be|is|am|are|was|were|being)$/.test(lw(i - 1)) && cand(i, 'V', v => v.forms.has('part') && !v.forms.has('ing')))) {
          const core = nd('V′', [h.n].concat(cp.k));
          // distance counts from the verb's last complement, but over a whole clause it counts from the verb itself, so
          // "knows whether the shop will open tomorrow" puts tomorrow with open (late closure)
          for (const a of Adjuncts(cp.e, rest(G, cp), cp.k.some(hasCP) ? h.e : cp.e)) {
            let vb = core;
            for (const x of a.adj) vb = nd('V′', [vb, x]);
            out.push({ e: a.e, g: cp.g + a.g, c: h.c + cp.c + a.c, n: vb });
          }
        }
        return out;
      });
    }
    /** The complements a verb takes here: [{e, g, c, k: [nodes]}]. */
    function Comps(i, lemma, G, isBe, passive) {
      passive = !!passive;
      return M(`Cp|${i}|${lemma}|${gk(G)}|${isBe}|${passive}`, () => {
        const X = lex(), out = [];
        const push = (e, g, c, k) => out.push({ e, g, c, k });
        const sel = (p, afterObj) => {
          const pl = lw(p);
          if ((X.selects.get(lemma) || new Set()).has(pl)) return true;
          if (X.motion.has(lemma) && GOAL_P.has(pl)) return true;
          if (X.put.has(lemma) && afterObj && cand(p, 'P')) return true;
          if (afterObj && X.giveTo.has(lemma) && (pl === 'to' || pl === 'for')) return true;
          return false;
        };
        if (isBe) {
          // copula: an adjective, a noun phrase, a place
          push(i, 0, W.copulaNone, []);
          for (const a of AdjP(i, false)) push(a.e, 0, a.c, [a.n]);
          for (const o of NP(i, 'pred', G)) {
            push(o.e, o.g, o.c, [o.n]);
            for (const p of PP(o.e, rest(G, o))) if (!p.bare) push(p.e, o.g + p.g, o.c + p.c + 0.2, [o.n, p.n]);    // there are cups on the shelf
          }
          for (const p of PP(i, G)) if (!p.bare || PLACE_ADV.has(lw(i))) push(p.e, p.g, p.c, [p.n]);
          for (const a of AdvP(i)) if (PLACE_ADV.has(lw(a.e - 1))) push(a.e, 0, a.c, [a.n]);
          for (const t of InfCP(i, G)) push(t.e, t.g, t.c + 0.8, [t.n]);
          return out;
        }
        const transitiveOnly = !X.intrans.has(lemma);
        push(i, 0, X.intrans.has(lemma) || X.linking.has(lemma) ? 0 : W.missingObj, []);
        // particle or goal with no object: picked up, went outside, came back, walked home
        const parts = X.particles.get(lemma) || new Set();
        const p0 = cand(i, 'P');
        const bareOk = j => parts.has(lw(j)) || (X.motion.has(lemma) && (GOAL_P.has(lw(j)) || GOAL_BARE.has(lw(j))));
        const prt = p0 && bareOk(i) ? xp('P', null, [hd('P', i)]) : null;
        if (prt) push(i + 1, 0, p0.c, [prt]);
        if (X.motion.has(lemma)) for (const a of AdvP(i)) if (GOAL_BARE.has(lw(i))) push(a.e, 0, a.c - 0.1, [a.n]);
        // objects
        for (const o of NP(i, 'obj', G)) {
          const g1 = o.g, G1 = rest(G, o);
          // a passive verb rarely has an object; "this morning" is a time adjunct, not an object
          const tobj = lex().time.has(lw(o.e - 1)) && TIME_D.has(lw(i)) ? W.timeObj : 0;
          push(o.e, g1, o.c + (transitiveOnly ? 0 : W.intransObj) + (passive ? W.passiveObj : 0) + tobj, [o.n]);
          if (prt) { /* particle before the object */ }
          for (const o2 of NP(o.e, 'obj', G1)) if (o2.e > o.e) push(o2.e, g1 + o2.g, o.c + o2.c + (X.ditrans.has(lemma) ? W.secondObj : W.extraObj) + (lex().time.has(lw(o2.e - 1)) ? W.timeObj : 0) + (o.e === i + 1 && lw(i) === 'her' ? W.herTwoObjects : 0), [o.n, o2.n]);   // leave her watch: her is more often D
          // object + selected PP: put the jar on the shelf, gave the key to Ana
          for (const p of PP(o.e, G1)) if (sel(o.e, true)) push(p.e, g1 + p.g, o.c + p.c + W.selPP + (p.bare && !bareOk(o.e) ? 1 : 0), [o.n, p.n]);
          // object + to-clause: asked Leo to wait (the object is the clause's subject)
          if (cand(o.e, 'TO') && !o.g) for (const t of InfCP(o.e, G1, { n: o.n, key: 's' + i + '_' + o.e })) push(t.e, t.g, o.c + t.c + (X.objInf.has(lemma) ? W.objInf : W.objInfOther), [t.n]);
          // object + that-clause or question: told Ana that …, asked Leo where …
          if ((X.ditrans.has(lemma) || X.question.has(lemma)) && !o.g) for (const c of ClauseComp(o.e, lemma, G1)) push(c.e, c.g, o.c + c.c + 0.2, [o.n, c.n]);
          // object + adjective: painted the door red (rare)
        }
        // particle + object: picked up the box
        if (prt && parts.has(lw(i))) for (const o of NP(i + 1, 'obj', G)) push(o.e, o.g, p0.c + o.c - 0.2, [prt, o.n]);
        // a selected PP: rely on, listen to, walked to the shop
        for (const p of PP(i, G)) if (sel(i, false) && !p.bare) push(p.e, p.g, p.c + W.selPP, [p.n]);
        // linking verbs: seems tired, became quiet
        for (const a of AdjP(i, false)) push(a.e, 0, a.c + (X.linking.has(lemma) ? 0 : W.adjOther), [a.n]);
        // clauses
        for (const c of ClauseComp(i, lemma, G)) push(c.e, c.g, c.c, [c.n]);
        // to-infinitive: wants to swim
        for (const t of InfCP(i, G)) push(t.e, t.g, t.c + (X.inf.has(lemma) ? 0 : W.infOther), [t.n]);
        return out;
      });
    }
    /** that-clause, clause with no that, or an embedded question, as a verb's complement. */
    function ClauseComp(i, lemma, G) {
      return M(`CC|${i}|${lemma}|${gk(G)}`, () => {
        const X = lex(), out = [];
        const cl = X.clause.has(lemma);
        const th = cand(i, 'C', () => lw(i) === 'that');
        if (th) for (const t of TP(i + 1, G, true)) out.push({ e: t.e, g: t.g, c: th.c + t.c + (cl ? 0 : W.thatOther), n: xp('C', null, [hd('C', i), t.n]) });
        if (cand(i, 'NAME') || cand(i, 'PRON') || cand(i, 'D') || cand(i, 'N')) for (const t of TP(i, G, false)) out.push({ e: t.e, g: t.g, c: t.c + (cl ? W.nullThat : W.nullThatOther), n: xp('C', null, [empty('C', 'Ø'), t.n]) });
        if (X.question.has(lemma) || cl) {
          const qc = X.question.has(lemma) ? W.embQ : W.embQOther;
          const wq = cand(i, 'C', () => /^(whether|if)$/.test(lw(i)));
          if (wq) for (const t of TP(i + 1, null, false)) out.push({ e: t.e, g: 0, c: wq.c + t.c + qc, n: xp('C', null, [hd('C', i), t.n]) });
          for (const w of WHP(i)) {
            const L = w.link;
            if (w.kind === 'np') for (const t of Tbar(w.e, 'fin', null, null)) out.push({ e: t.e, g: 0, c: w.c + t.c + qc, n: nd('CP', [w.n, nd('C′', [empty('C', 'Ø'), nd('TP', [empty('NP', 't', L), t.n])])]) });
            for (const t of TP(w.e, { kind: w.kind, link: L }, false)) if (t.g) out.push({ e: t.e, g: 0, c: w.c + t.c + qc, n: nd('CP', [w.n, nd('C′', [empty('C', 'Ø'), t.n])]) });
          }
        }
        return out;
      });
    }
    /** Adjuncts after V′, nearest the verb first: [{e, g, c, adj: [nodes]}]. */
    /** at: where the verb and its complements end; an adjunct further from it costs a little more (W.far per word in between). */
    function Adjuncts(i, G, at) {
      return M(`Ad|${i}|${gk(G)}|@${at}`, () => {
        const out = [{ e: i, g: 0, c: 0, adj: [] }];
        if (G && G.kind === 'adv') out.push({ e: i, g: 1, c: 0, adj: [empty('AdvP', 't', G.link)] });
        const one = [];
        for (const a of AdvP(i)) one.push({ e: a.e, g: 0, c: a.c + W.advAdj, n: a.n });
        for (const p of PP(i, G)) one.push({ e: p.e, g: p.g, c: p.c + W.ppAdj, n: p.n });
        for (const o of NPone(i, 'time')) if (TIME_D.has(lw(i)) || lex().time.has(lw(o.e - 1))) one.push({ e: o.e, g: 0, c: o.c + W.timeNP, n: o.n });
        for (const c of AdvCP(i)) one.push({ e: c.e, g: 0, c: c.c + W.cpAdj, n: c.n });
        for (const t of InfCP(i, null)) one.push({ e: t.e, g: 0, c: t.c + W.purpose, n: t.n });
        if (comma(i - 1)) for (const c of IngCP(i)) one.push({ e: c.e, g: 0, c: c.c + 0.5, n: c.n });
        for (const a of one) for (const b of Adjuncts(a.e, a.g ? null : G, at)) out.push({ e: b.e, g: a.g + b.g, c: a.c + b.c + (i - at) * W.far, adj: [a.n].concat(b.adj) });
        return out;
      });
    }
    /** A wh-phrase: what, who, which book, whose coat (NP) or where, when, why, how (AdvP). */
    function WHP(i) {
      return M(`WH|${i}`, () => {
        const w = cand(i, 'WH');
        if (!w) return [];
        const l = lw(i), out = [];
        if (WH_ADV.has(l)) { if (whAs(i, 'Adv')) out.push({ e: i + 1, c: 0, kind: 'adv', n: xp('Adv', null, [hd('Adv', i)]) }); }
        else {
          if (l !== 'whose' && whAs(i, 'N')) out.push({ e: i + 1, c: 0, kind: 'np', n: nd('NP', [nd('N′', [hd('N', i)])]) });
          if (/^(which|whose|what)$/.test(l) && whAs(i, 'D')) for (const h of Nhead(i + 1, true)) out.push({ e: h.e, c: h.c, kind: 'np', n: nd('NP', [hd('D', i), h.n]) });
        }
        return out.map(o => { const L = newLink(); o.n.ante = L; o.link = L; return o; });
      });
    }

    // --- the whole sentence
    const q = /\?\s*$/.test(toks.sentence || '');
    const results = [];
    const top = (c, tp, isQ) => results.push({ c: c + (q && !isQ ? W.questionMark : 0) + (!q && isQ ? W.noQuestionMark : 0), n: tp });
    const cp0 = tp => xp('C', null, [empty('C', 'Ø'), tp]);
    for (const t of TP(0, null, true)) if (t.e === n) top(t.c, cp0(t.n), false);
    for (const t of Tbar(0, 'imp', null, null)) if (t.e === n) top(t.c + W.imperative, cp0(nd('TP', [empty('NP', 'Ø'), t.n])), false);
    // Please close the gate.
    if (lw(0) === 'please') for (const t of Tbar(1, 'imp', null, null)) if (t.e === n) top(t.c + W.imperative, cp0(nd('TP', [xp('Adv', null, [hd('Adv', 0)]), nd('TP', [empty('NP', 'Ø'), t.n])])), false);
    // yes/no question: Will Kim win? Is Lena busy?
    const inverted = (i, G) => {
      const res = [];
      for (const t of ['MOD', 'DO', 'HAVE', 'BE']) for (const h of cands(i, t)) {
        if (t !== 'MOD' && !formOk(h.forms, 'fin')) continue;
        const link = newLink(), link2 = { id: 'q' + i };
        const Cn = hd('C', i);
        Cn.w[0].ante = link;
        const req = t === 'MOD' || t === 'DO' ? 'base' : t === 'HAVE' ? 'part' : 'ing|part';
        for (const s of NP(i + 1, 'subj', null)) for (const r of Tbar(s.e, 'fin', G, { i, link, req, be: t === 'BE', link2 })) {
          // copula: the trace in V points at the trace in T
          res.push({ e: r.e, g: r.g, c: h.c + s.c + r.c, n: nd('C′', [Cn, nd('TP', [s.n, r.n])]), link, link2 });
        }
      }
      return res;
    };
    for (const r of inverted(0, null)) if (r.e === n) top(r.c, fixCopTrace(nd('CP', [r.n]), r), true);
    for (const w of WHP(0)) {
      // subject question: Who broke the cup?
      if (w.kind === 'np') for (const t of Tbar(w.e, 'fin', null, null)) if (t.e === n) top(w.c + t.c, nd('CP', [w.n, nd('C′', [empty('C', 'Ø'), nd('TP', [empty('NP', 't', w.link), t.n])])]), true);
      for (const r of inverted(w.e, { kind: w.kind, link: w.link })) if (r.e === n && r.g) top(w.c + r.c, fixCopTrace(nd('CP', [w.n, r.n]), r), true);
    }
    results.sort((a, b) => a.c - b.c);
    return { best: results[0] || null, C, partial: () => partialParse(TP, n) };
  }
  /** In a copula question the V trace points at the T trace (which points at C). */
  function fixCopTrace(cp, r) {
    let cop = false;
    (function walk(x) { x.w.forEach(w => { if (w.link === r.link2) cop = true; }); x.k.forEach(walk); })(cp);
    if (!cop) return cp;
    (function walk(x) {
      x.w.forEach(w => { if (w.link === r.link && w.x === 't') w.ante = r.link2; });
      x.k.forEach(walk);
    })(cp);
    return cp;
  }
  /** No whole analysis: the longest clause from the start, and the rest of the words as "?". */
  function partialParse(TP, n) {
    let best = null;
    for (const t of TP(0, null, true)) if (!best || t.e > best.e || (t.e === best.e && t.c < best.c)) best = t;
    return best;
  }

  // ------------------------------------------------------------------ drawing the result as bracket text
  function render(root, toks, o) {
    const tagOf = new Map();
    let tn = 0;
    const tag = link => { if (!tagOf.has(link)) tagOf.set(link, 'm' + (++tn)); return tagOf.get(link); };
    const arrows = [];
    const overrides = new Map();    // token index → {text, tag} in the affix style
    if (!o.surface) affixPass(root, toks, overrides, arrows);
    if (o.out) o.out.noDP = root;               // before the DP rewrite: a pronoun is still an N there
    if (o.dp) root = toDP(root, toks);
    if (o.out) o.out.root = root;               // the tree as drawn, for the word labels and the word check
    // links that have something drawn at the far end (a "that" relative has a trace but nothing moved)
    const antes = new Set(), linked = new Set();
    (function walk(n) { if (n.ante) antes.add(n.ante); n.w.forEach(w => { if (w.ante) antes.add(w.ante); if (w.link) linked.add(w.link); }); n.k.forEach(walk); })(root);
    const word = (w, n) => {
      let t;
      if (w.i !== undefined) { const ov = overrides.get(w.i); t = ov ? ov.text : wordText(toks, w.i, n.L); if (ov && ov.tag) t += '@' + ov.tag; }
      else if (w.raw) t = w.raw;
      else t = w.x;
      if (w.ante && w.link && antes.has(w.link)) {
        // a trace that moved on again (copula be: V t → T t → C): one tag, used by both arrows
        t += '@' + tag(w.ante);
        arrows.push(`-> ${tag(w.ante)} ${tag(w.link)} solid`);
      } else if (w.ante && linked.has(w.ante)) t += '@' + tag(w.ante);
      else if (w.link && antes.has(w.link)) { const a = tag(w.link) + 't'; arrows.push(`-> ${a} ${tag(w.link)} solid`); t += '@' + a; }
      return t;
    };
    const out = n => {
      let L = n.L;
      if (n.ante && linked.has(n.ante)) L += '@' + tag(n.ante);
      const ws = n.w.map(w => word(w, n)).join(' ');
      return '[' + L + (ws ? ' ' + ws : '') + (n.k.length ? ' ' + n.k.map(out).join(' ') : '') + ']';
    };
    let text = out(root);
    // a word that is both a trace and moved again (copula be in a question: V t → T t → C) needs two tags; the
    // T trace gets the tag the V-trace arrow points at
    const lines = [text].concat([...new Set(arrows)]);
    return lines.join('\n') + '\ncaption: ' + String(toks.sentence || '').trim().replace(/\s+/g, ' ') + '\n';
  }
  function wordText(toks, i, label) {
    const w = toks[i].w, l = w.toLowerCase(), X = lex();
    // tokens() already lower-cases a first word that is a common small word; do the same for an ordinary word the
    // lists know (Visiting → visiting), but keep names and possessives (Nadia, Omar's)
    const known = X.nouns.has(l) || X.verbs.has(l) || X.adj.has(l) || X.adv.has(l) || verbForms(l).length || nounForm(l);
    if (i === 0 && /^\p{Lu}\p{Ll}*$/u.test(w) && known) return l;
    // a sentence typed in capitals: a word in no list, drawn as a noun, is taken for a name (ANOUK → Anouk)
    if (toks[i].caps && label === 'N' && !known) return w.charAt(0).toUpperCase() + w.slice(1);
    return w;
  }
  /** NP → DP: [DP [D′ [D the] [NP …]]]; pronouns [DP [D′ [D she]]]; empty ones [DP t]. */
  function toDP(n, toks) {
    const kids = n.k.map(k => toDP(k, toks));
    if (n.L !== 'NP') return Object.assign({}, n, { k: kids });
    if (!kids.length) return Object.assign({}, n, { L: 'DP', k: kids });
    if (kids.some(k => k.L === 'Conj')) return Object.assign({}, n, { L: 'DP', k: kids });
    const first = kids[0];
    if (first.L === 'D') return Object.assign({}, n, { L: 'DP', k: [nd('D′', [first, nd('NP', kids.slice(1))])] });
    if (first.L === 'DP') return Object.assign({}, n, { L: 'DP', k: [first, nd('D′', [empty('D', 'Ø'), nd('NP', kids.slice(1))])] });
    const nb = first;
    const isPron = x => x.L === 'N' && x.w.length === 1 && x.w[0].i !== undefined && (PRON.has(toks[x.w[0].i].w.toLowerCase()) || toks[x.w[0].i].w === 'I');
    if (nb.L === 'N′' && nb.k.length === 1 && isPron(nb.k[0])) return Object.assign({}, n, { L: 'DP', k: [nd('D′', [Object.assign({}, nb.k[0], { L: 'D' })])] });
    return Object.assign({}, n, { L: 'DP', k: [nd('D′', [empty('D', 'Ø'), nd('NP', kids)])] });
  }

  /**
   * The app's default style: the tense ending sits in T and lowers onto the verb (-ed … jump), helping verbs below T
   * are PerfP (have +en) and ProgP (be +ing) or AuxP (be +en, passive), and an -ing clause has -ing in T.
   * Copula be and questions keep the words as said.
   */
  function affixPass(root, toks, ov, arrows) {
    let k = 0;
    const tagN = base => base.replace(/[^A-Za-z]/g, '') + (++k);
    (function walk(n) {
      if (n.L === 'T′' && n.k[0] && n.k[0].L === 'T') tbar(n);
      n.k.forEach(walk);
    })(root);
    function mainV(x) {
      // follow the spine down to the main verb head
      while (x) {
        if (x.L === 'NegP' || x.L === 'Neg′') { x = x.k[x.k.length - 1]; continue; }
        if (/^(AuxP|Aux′|VP)$/.test(x.L)) { x = x.k[x.k.length - 1]; continue; }
        if (x.L === 'V′') { const v = x.k.find(c => c.L === 'V'); if (v) return v; x = x.k.find(c => c.L === 'V′') || null; continue; }
        return null;
      }
      return null;
    }
    function tbar(n) {
      const T = n.k[0], below = n.k[1];
      if (!below || below.L === 'Conj') return;
      const tw = T.w[0];
      if (tw && tw.x === 't') return;                       // a question: as said
      const V = mainV(below);
      const vw = V && V.w[0];
      if (!vw || vw.i === undefined) return;                 // copula be in T: as said
      const vtok = toks[vw.i];
      const stem = V.lemma || vtok.w.toLowerCase();
      const chain = [];
      (function collect(x) {
        if (!x) return;
        const bar = x.k.find(k => /′$/.test(k.L));
        if (/P$/.test(x.L) && !bar) return collect(x.k[x.k.length - 1]);          // an adverb adjoined to the phrase
        if (x.L === 'NegP') return collect(bar.k[bar.k.length - 1]);
        if (x.L === 'AuxP') { chain.push(x); return collect(bar.k[bar.k.length - 1]); }
      })(below);
      const tl = tw && tw.i !== undefined ? toks[tw.i].w.toLowerCase() : '';
      let pending = null;   // the affix tag waiting for the next verb
      const tense = w => (/^(is|has|does|am|are|have|do)$/.test(w) ? (/^(is|has|does)$/.test(w) ? '-s' : '') : '-ed');
      if (tw && tw.i !== undefined && (BE[tl] || HAVE[tl])) {
        // T gets the ending; have / be become the top of the chain
        const aff = tense(tl);
        const head = nd('Aux', [], [{ i: tw.i }]);
        const inner = below;
        const wrap = Object.assign(xp('Aux', null, [head, inner]), { aux: BE[tl] ? 'BE' : 'HAVE' });
        T.w = aff ? [{ raw: '' }] : [];
        n.k[1] = wrap;
        chain.unshift(wrap);
        if (aff) { const tt = tagN(aff); T.w = [{ raw: aff + '@' + tt }]; pending = tt; }
      } else if (tw && tw.x === 'Ø' && !chain.length) {
        // no helping verb: the ending lowers onto the verb
        const forms = vtok.cands ? vtok.cands : null; void forms;
        const vl = vtok.w.toLowerCase();
        const ing = /ing$/.test(vl) && V.lemma && vl !== V.lemma;
        const aff = ing ? '-ing' : /ed$/.test(vl) || (V.lemma && vl !== V.lemma && !/s$/.test(vl)) ? '-ed' : /s$/.test(vl) && V.lemma && vl !== V.lemma ? '-s' : '';
        if (aff) { const tt = tagN(aff); T.w = [{ raw: aff + '@' + tt }]; pending = tt; }
      }
      // helping verbs below T, top down
      chain.forEach((a, idx) => {
        const h = a.k.find(k => /′$/.test(k.L)).k[0], hw = h.w[0];
        const l = toks[hw.i].w.toLowerCase();
        const next = idx + 1 < chain.length ? toks[chain[idx + 1].k.find(k => /′$/.test(k.L)).k[0].w[0].i].w.toLowerCase() : vtok.w.toLowerCase();
        const isHave = HAVE[l] !== undefined;
        const cat = isHave ? 'Perf' : /ing$/.test(next) ? 'Prog' : 'Aux';
        const af = isHave ? 'en' : /ing$/.test(next) ? 'ing' : 'en';
        const bt = tagN(isHave ? 'have' : 'be'), at = tagN(af);
        if (pending) arrows.push(`-> ${pending} ${bt}`);
        ov.set(hw.i, { text: (isHave ? 'have' : 'be') + '@' + bt + ' +' + af + '@' + at });
        h.L = cat; a.L = cat + 'P'; a.k.find(k => /′$/.test(k.L)).L = cat + '′';
        pending = at;
      });
      if (pending) {
        const vt = tagN(stem);
        ov.set(vw.i, { text: stem + '@' + vt });
        arrows.push(`-> ${pending} ${vt}`);
      }
    }
  }

  // contractions are two words in the tree: do + n't, they + 'll, it + 's (is)
  const NEG_FULL = dict({ can: 'can', ca: 'can', wo: 'will', sha: 'shall' });
  const CLITIC_FORMS = dict({ "'ll": ['will'], "'d": ['would'], "'ve": ['base', 'pres'], "'re": ['pres'], "'m": ['pres'] });
  const CLITIC = dict({ "'ll": 'MOD', "'d": 'MOD', "'ve": 'HAVE', "'re": 'BE', "'m": 'BE' });
  const S_IS = set("it that there here he she what who where how when why this");
  function splitWords(toks) {
    // A SENTENCE IN CAPITALS: read it in small letters (but keep I)
    // (a word in no list may still be a name: ANOUK → anouk, read as a name and drawn as Anouk)
    if (toks.length && toks.every(t => !/\p{Ll}/u.test(t.raw))) toks.forEach(t => { if (t.w !== 'I') { t.w = t.w.toLowerCase(); t.caps = true; } });
    const out = [];
    const q = /\?\s*$/.test(toks.sentence || '');
    // inverted: a question, and the next word starts the subject (Isn't the shop open? Why didn't you call?)
    const inverted = k => q && k + 1 < toks.length && (DET.has(toks[k + 1].w.toLowerCase()) || PRON.has(toks[k + 1].w.toLowerCase()) || toks[k + 1].w === 'I' || /^\p{Lu}/u.test(toks[k + 1].w));
    for (const [k, t] of toks.entries()) {
      // a first word is lower-cased when it is a pronoun or a wh-word (It's → it 's), not when it is a name (Omar'll)
      const piece = (w, comma) => out.push(Object.assign({}, t, { w: !out.length && w !== 'I' && S_IS.has(w.toLowerCase()) || /^(you|we|they|i)$/i.test(w) && w !== 'I' ? w.toLowerCase() : w, comma: !!comma }));
      let m;
      // Isn't the shop open? Can't you stay? The helper goes up to C with its n't: one word there
      if (inverted(k) && (m = /^(.+)n't$/i.exec(t.w)) && m[1].length > 1) out.push(Object.assign({}, t, { w: t.w.toLowerCase(), negHelper: NEG_FULL[m[1].toLowerCase()] || m[1].toLowerCase() }));
      else if ((m = /^(.+)n't$/i.exec(t.w)) && m[1].length > 1) { piece(NEG_FULL[m[1].toLowerCase()] || m[1]); piece("n't", t.comma); }
      else if ((m = /^(.+)('ll|'d|'ve|'re|'m)$/i.exec(t.w))) { piece(m[1]); piece(m[2].toLowerCase(), t.comma); }
      else if ((m = /^(.+)'s$/i.exec(t.w)) && S_IS.has(m[1].toLowerCase())) { piece(m[1]); piece("'s", t.comma); out[out.length - 1].isBE = true; }
      else out.push(t);
    }
    return out;
  }

  const C_HELPER = /^(will|would|can|could|shall|should|may|might|must|do|does|did|is|are|am|was|were|has|have|had)(n't)?$|n't$/i;

  /** Guess the tree for a sentence. See the top of this file. */
  function guessTree(sentence, opts = {}) {
    const t0 = GT.tokens(sentence);
    t0.sentence = sentence;
    const toks = splitWords(t0);
    toks.sentence = sentence;
    // keep only fixes that name a real word and a known class: guessTree is public, and the role becomes a label
    const fix = {};
    for (const [k, r] of Object.entries(opts.fix || {})) if (/^\d+$/.test(k) && +k < toks.length && GT.GUESS_ROLES.some(x => x.role === r)) fix[k] = r;
    opts = Object.assign({}, opts, { fix: Object.keys(fix).length ? fix : null });
    if (!toks.length) return { text: '', words: [], cost: 0, unsure: true, notes: ['No words.'] };
    const info = GT.analyze ? GT.analyze(toks, sentence) : {};
    if (info.foreign && !(opts.fix && Object.keys(opts.fix).length)) {
      const text = GT.flatTree(toks, sentence, { foreign: true });
      return { text, words: toks.map(t => ({ w: t.w, label: '?', role: '?', fixed: false })), cost: Infinity, unsure: true,
        notes: ['This does not look like English. The guesser only knows English words: pick each word’s class, or build the tree yourself.'] };
    }
    const P = parseAll(toks, opts.fix || null);
    let root, unsure = false;
    const notes = [];
    if (P.best) root = P.best.n;
    else {
      const part = P.partial();
      unsure = true;
      const from = part ? part.e : 0;
      const roleLabel = { Aux: 'T' };
      const left = toks.slice(from).map((t, k) => { const f = opts.fix && opts.fix[from + k]; return nd(f ? roleLabel[f] || f : '?', [], [{ i: from + k }]); });
      root = part ? nd('CP', [nd('C′', [empty('C', 'Ø'), nd('TP', part.n.k.concat(left))])]) : nd('S', left);
      notes.push(part ? 'Some words could not be placed: they are marked “?”. Pick their word class to try again.' : 'No clause was found. Pick the word classes of the words to try again.');
    }
    const drawn = {};
    const text = render(root, toks, { dp: !!opts.dp, surface: !!opts.surface, out: drawn });
    // the label each word ended up with in the drawn tree (Perf for have in the endings style, D for a DP pronoun)
    const lab = new Map(), cls = new Map(), seen = toks.map(() => 0);
    (function walk(n) { n.w.forEach(w => { if (w.i !== undefined) { lab.set(w.i, n.L); seen[w.i]++; } }); n.k.forEach(walk); })(drawn.root);
    (function walk(n) { n.w.forEach(w => { if (w.i !== undefined) cls.set(w.i, n.L); }); n.k.forEach(walk); })(drawn.noDP);
    // every word of the sentence must be in the tree exactly once; if not, say so rather than show a tree that lies
    if (!unsure && seen.some(c => c !== 1)) { unsure = true; notes.push('The guess did not place every word exactly once: check the tree.'); }
    const words = toks.map((t, i) => {
      const L = lab.get(i) || '?';
      // the class behind the label (one of GT.GUESS_ROLES): a helping verb in T, Aux, Perf, Prog or (moved, in a
      // question) C is a helper; a pronoun is a noun even where the DP style draws it as D
      const K = cls.get(i) || L;
      const fixedAs = opts.fix && opts.fix[i];
      const role = K === 'C' && fixedAs && /^(C|Aux)$/.test(fixedAs) ? fixedAs
        : /^(T|Aux|Perf|Prog)$/.test(K) || K === 'C' && C_HELPER.test(t.w) ? 'Aux' : K;
      return { w: t.w, label: L, role, fixed: !!(opts.fix && opts.fix[i]) };
    });
    return { text, words, cost: P.best ? P.best.c : Infinity, unsure, notes };
  }

  /** The classes a word has in the lists, as letters: n noun · v verb · a adjective · r adverb ('' when in none). */
  function wordClass(word) {
    const L = lex(), w = String(word || '').toLowerCase();
    return (L.nouns.has(w) || L.mass.has(w) ? 'n' : '') + (L.verbs.has(w) || L.irregular.has(w) ? 'v' : '') +
      (L.adj.has(w) ? 'a' : '') + (L.adv.has(w) ? 'r' : '');
  }

  Object.assign(GT, { guessTree, wordClass });
})(typeof window !== 'undefined' ? (window.GT = window.GT || {}) : (globalThis.GT = globalThis.GT || {}));
