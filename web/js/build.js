/* Grammar Tree — building trees by tapping instead of typing brackets.
 *
 * Holds no window code, so the self-test can load it:
 *   GT.LABEL_GROUPS, GT.EMPTY_WORDS   the labels and empty words offered in the label picker
 *   GT.labelInfo(label)               a short plain-English meaning of a label ("NP: noun phrase, …")
 *   GT.parseCat(label)                {cat, level}: N → level 0, N′ → 1, NP → 2
 *   GT.suggestLabels(labels, opts)    labels for a new phrase over nodes with these labels (X-bar rules)
 *   GT.tokens(sentence)               the words of a sentence, with a note of which ones end in a comma
 *   GT.analyze(tokens, sentence)      {question, wh, yesno, complex, foreign, warning, starters}
 *   GT.flatTree(tokens, sentence, o)  every word under its own guessed head ("?" when unknown)
 *   GT.TEMPLATES, GT.ROLE_NAMES       the built-in shapes and the parts of the sentence each one needs
 *   GT.guessRoles(tokens, sentence)   which template fits (or 'flat') and which words play which part
 *   GT.buildTemplate(id, tokens, roles, sentence, opts)  → {text, missing}: the finished tree as bracket text
 *   GT.verbParts(word)                {t, v}: the tense ending for T and the verb stem for V (jumped → -ed, jump)
 *
 * Default tree style (see README): NP not DP, every word under its own node, no triangles, every clause a CP
 * over a TP, the -ing clause with its own CP (C Ø, TP [−fin], PRO subject), T holds the tense ending or a modal,
 * ProgP over Prog′ with be+ing under Prog, and dashed arrows for affix lowering.
 * Options (opts): dp: true builds DPs (D heads a DP over the NP); surface: true keeps the words as written
 * (no affixes split off, no lowering arrows).
 */
(function (GT) {
  'use strict';

  GT.LABEL_GROUPS = [
    { name: 'Clause', labels: ['CP', 'C′', 'C', 'TP', 'T′', 'T'] },
    { name: 'Helping verbs and not', labels: ['NegP', 'Neg′', 'Neg', 'PerfP', 'Perf′', 'Perf', 'ProgP', 'Prog′', 'Prog', 'VoiceP', 'Voice′', 'Voice', 'AuxP', 'Aux′', 'Aux'] },
    { name: 'Verb', labels: ['VP', 'V′', 'V'] },
    { name: 'Noun', labels: ['NP', 'N′', 'N', 'DP', 'D′', 'D'] },
    { name: 'Other', labels: ['AdjP', 'Adj′', 'Adj', 'AdvP', 'Adv′', 'Adv', 'PP', 'P′', 'P', 'Conj'] },
  ];
  GT.EMPTY_WORDS = [{ w: 'Ø', name: 'Ø (empty: nothing is said here)' }, { w: 'PRO', name: 'PRO (unspoken subject)' }, { w: 't', name: 't (trace: the place a word moved from)' }];

  // plain-English meanings, B1 level: [phrase, head]
  const MEANING = {
    C: ['clause phrase: a whole sentence or clause', 'a clause word: that, if, whether, or a moved helping verb in a question (Ø when empty)'],
    T: ['tense phrase: the subject and the rest of the clause', 'tense: will, can, to, or the ending -ed / -s'],
    Neg: ['negation phrase: not and what it makes negative', 'not'],
    Perf: ['perfect phrase: have + a past participle (has eaten)', 'perfect: have + -en'],
    Prog: ['progressive phrase: be + an -ing verb (is cooking)', 'progressive: be + -ing'],
    Voice: ['voice phrase: the passive, be + a past participle (was chased)', 'passive voice: be + -en'],
    Aux: ['helping verb phrase: an extra helping verb (be, have, do)', 'a helping verb: be, have, do'],
    V: ['verb phrase: a verb and its words', 'verb: eat, jump, read'],
    N: ['noun phrase: a noun and its words', 'noun: cat, book, Kim'],
    D: ['determiner phrase: a determiner (the, a, my) with its noun phrase', 'determiner: the, a, this, my'],
    Adj: ['adjective phrase: a describing word and its words', 'adjective: small, happy'],
    Adv: ['adverb phrase: an adverb and its words', 'adverb: quickly, very, where, when'],
    P: ['preposition phrase: a preposition and its noun phrase', 'preposition: in, on, with, to'],
    Conj: [null, 'joining word: and, or, but'],
    S: [null, 'sentence (a top label to change later)'],
    '?': [null, 'not decided yet: pick a label'],
  };
  /** A short plain-English meaning: "NP: noun phrase, a noun and its words". */
  function labelInfo(label) {
    const c = parseCat(label);
    if (!c.label) return '';
    const m = MEANING[c.cat];
    if (!m) return c.label + ': a label you typed';
    if (c.level === 2 && m[0]) return c.label + ': ' + m[0];
    if (c.level === 1) return c.label + ': the middle level of ' + c.cat + 'P (between ' + c.cat + 'P and ' + c.cat + ')';
    return c.label + ': ' + m[1];
  }
  GT.labelInfo = labelInfo;

  // ------------------------------------------------------------------ labels
  function baseLabel(label) { return GT.markup(label || '', true).filter(r => !r.sub).map(r => r.t).join(''); }
  function parseCat(label) {
    const b = baseLabel(label);
    if (!b) return { label: '', cat: '', level: -1 };
    if (b === '?') return { label: b, cat: '?', level: -1 };
    const m = /^(.+?)(′|″)$/.exec(b);
    if (m) return { label: b, cat: m[1], level: 1 };
    if (b.length > 1 && /P$/.test(b)) return { label: b, cat: b.slice(0, -1), level: 2 };
    return { label: b, cat: b, level: 0 };
  }
  const ADJUNCT_CATS = new Set(['Adj', 'Adv', 'P', 'C']);
  const NOT_HEADS = new Set(['D', 'Conj', 'S', 'X']);
  /** Suggested labels for a new node over sisters with these labels, best first. opts.dp puts DP/D′ first. */
  function suggestLabels(labels, opts = {}) {
    const cs = labels.map(parseCat), out = [];
    const hasD = cs.some(c => c.cat === 'D' && c.level === 0);
    // D + NP → D′ (then DP): the DP analysis
    if (hasD && cs.length > 1 && cs.every(c => (c.cat === 'D' && c.level === 0) || (c.cat === 'N' && c.level === 2))) {
      out.push('D′', 'DP', 'NP');
      return out;
    }
    if (cs.length === 1 && cs[0].cat === 'D' && cs[0].level === 1) return ['DP'];
    const add = (...ls) => ls.forEach(l => { if (l && !out.includes(l)) out.push(l); });
    const P = c => c + 'P', B = c => c + '′';
    // X and X → X (coordination keeps the label)
    const conj = cs.findIndex((c, i) => c.cat === 'Conj' && i > 0 && i < cs.length - 1);
    if (conj >= 0) add(cs[conj + 1].label || cs[conj - 1].label);
    const heads = cs.filter(c => c.level >= 0 && c.level < 2 && !NOT_HEADS.has(c.cat));
    const h0 = heads.filter(c => c.level === 0), h1 = heads.filter(c => c.level === 1);
    // N N → N (a compound noun such as farm cat)
    if (cs.length > 1 && h0.length === cs.length && h0.every(c => c.cat === h0[0].cat)) add(h0[0].cat);
    if (h0.length) {
      const h = h0[0];
      if (h.cat === 'N' && hasD) { if (opts.dp) add('NP', 'N′'); else add('NP', 'N′', 'DP'); }
      else add(B(h.cat), P(h.cat));
    } else if (h1.length) {
      const h = h1[h1.length - 1], others = cs.filter(c => c !== h);
      const adjunctsOnly = others.length && others.every(c => c.level === 2 && ADJUNCT_CATS.has(c.cat));
      if (adjunctsOnly) add(B(h.cat), P(h.cat)); else add(P(h.cat), B(h.cat));
    } else {
      const ph = cs.filter(c => c.level === 2);
      if (ph.length === 1 && cs.length === 1) {
        const up = { TP: ['C′', 'TP'], VP: ['T′', 'Neg′', 'Perf′', 'Prog′', 'Voice′', 'VP'], ProgP: ['T′', 'Perf′'], PerfP: ['T′', 'Neg′'], NegP: ['T′'], AuxP: ['T′'], VoiceP: ['T′', 'Perf′', 'Prog′'],
          NP: opts.dp ? ['D′', 'NP', 'N′'] : ['NP', 'N′', 'D′'], DP: ['DP', 'V′'], CP: ['CP', 'V′'], PP: ['V′', 'N′'], AdjP: ['N′'], AdvP: ['V′'] };
        add(...(up[ph[0].label] || [ph[0].label]));
      } else if (ph.length) add(ph[ph.length - 1].label);       // a fronted clause on a TP → TP
    }
    if (cs.length && cs.every(c => c.level < 0)) add('N', 'NP', 'V', 'Adj');
    if (hasD) add(opts.dp ? 'DP' : 'NP', opts.dp ? 'NP' : 'DP');
    for (const l of ['NP', 'VP', 'TP', 'CP']) if (out.length < 2) add(l);
    return out.slice(0, 5);
  }

  // ------------------------------------------------------------------ words
  const set = s => new Set(s.split(' '));
  const D = set('the a an this that these those every some no each my your his her its our their any all both');
  const PREP = set('in on at with to of by from for into onto over under about after before through near behind across along around between beside without toward towards against');
  const CONJ = set('and or but nor');
  const MODAL = set('will would can could shall should may might must');
  // word-keyed tables with no prototype, so a word such as "constructor" is not found in them by accident
  const dict = o => Object.assign(Object.create(null), o);
  const BE = dict({ was: '-ed', were: '-ed', is: '-s', are: '-s', am: '-s' });
  const PRON = set('i you he she it we they me him her us them');
  const COMP = set('that if whether');
  const ADJ = set('red blue green yellow black white brown orange purple pink grey gray big small little large huge tiny old new young good bad happy sad tall short long fast slow hot cold warm nice pretty tired hungry angry quick lazy loud quiet early late soft hard strong weak rich poor clean dirty busy cute smart brave shy wild calm');
  const NOT_ING = set('thing king ring sing bring during nothing something anything everything morning evening string spring swing wing ceiling sling sting');
  const NOT_ED = set('need feed bleed seed speed bed red shed weed breed proceed succeed exceed bred fled sled');
  const IRREG = dict({ ran: 'run', ate: 'eat', saw: 'see', went: 'go', came: 'come', took: 'take', gave: 'give', made: 'make', fell: 'fall',
    got: 'get', had: 'have', said: 'say', found: 'find', left: 'leave', thought: 'think', sat: 'sit', stood: 'stand', wrote: 'write',
    bought: 'buy', caught: 'catch', brought: 'bring', began: 'begin', knew: 'know', grew: 'grow', threw: 'throw', drew: 'draw',
    flew: 'fly', drove: 'drive', rode: 'ride', spoke: 'speak', broke: 'break', chose: 'choose', woke: 'wake', wore: 'wear',
    swam: 'swim', sang: 'sing', drank: 'drink', felt: 'feel', kept: 'keep', slept: 'sleep', met: 'meet', led: 'lead', fed: 'feed',
    held: 'hold', told: 'tell', sold: 'sell', heard: 'hear', lost: 'lose', sent: 'send', spent: 'spend', built: 'build',
    taught: 'teach', fought: 'fight', did: 'do', became: 'become', forgot: 'forget', hid: 'hide', bit: 'bite', shook: 'shake',
    stole: 'steal', won: 'win', understood: 'understand' });
  const lc = w => String(w).toLowerCase();
  const isD = w => D.has(lc(w));
  const isP = w => PREP.has(lc(w));
  const NOT_ADJ = set('finish publish punish polish vanish banish establish relish abolish nourish cherish perish flourish diminish astonish furnish replenish');
  const isAdj = w => ADJ.has(lc(w)) || /(ful|ous|ive|able|ible|ish|less|ic)$/.test(lc(w)) && lc(w).length > 5 && !NOT_ADJ.has(lc(w));
  const isIng = w => /^[a-z]+ing$/.test(lc(w)) && lc(w).length > 4 && !NOT_ING.has(lc(w));
  const isModal = w => MODAL.has(lc(w));
  function isFinite(w) {
    const l = lc(w);
    return MODAL.has(l) || BE[l] !== undefined || IRREG[l] !== undefined || /^(do|does|did|has|have)$/.test(l) ||
      (/[a-z]ed$/.test(l) && l.length > 3 && !NOT_ED.has(l) && !isAdj(l));
  }
  /** The stem left when -ed or -ing comes off: stopp → stop, chas → chase, smil → smile. */
  function restoreStem(b) {
    if (/([bdgkmnprtv])\1$/.test(b)) return b.slice(0, -1);
    if (/(?:[cv]|dg|rg)$/.test(b) || /[b-df-hj-np-tv-z](?:at|iz)$/.test(b) && b.length > 4) return b + 'e';
    if (b.length <= 4 && /^[^aeiou]*[aeiou][bdgklmnprstz]$/.test(b)) return b + 'e';
    return b;
  }
  function ingStem(w) { const l = lc(w); return l === 'being' ? 'be' : restoreStem(l.slice(0, -3)); }
  /** A finite verb split for the tree: T gets the tense ending (or nothing), V gets the stem. */
  function verbParts(w) {
    const l = lc(w);
    if (MODAL.has(l)) return { t: l, v: '', modal: true };
    if (BE[l]) return { t: BE[l], v: 'be' };
    if (IRREG[l]) return { t: '-ed', v: IRREG[l] };
    if (/^(does|has)$/.test(l)) return { t: '-s', v: l === 'has' ? 'have' : 'do' };
    if (/[^aeiou]ied$/.test(l)) return { t: '-ed', v: l.slice(0, -3) + 'y' };
    if (/eed$/.test(l) && !NOT_ED.has(l)) return { t: '-ed', v: l.slice(0, -1) };
    if (/[a-z]ed$/.test(l) && l.length > 3 && !NOT_ED.has(l)) return { t: '-ed', v: restoreStem(l.slice(0, -2)) };
    if (isIng(l)) return { t: '', v: ingStem(l), ing: true };
    if (/[^aeiou]ies$/.test(l)) return { t: '-s', v: l.slice(0, -3) + 'y' };
    if (/(ss|sh|ch|x|o)es$/.test(l)) return { t: '-s', v: l.slice(0, -2) };
    if (/[^su]s$/.test(l) && l.length > 3) return { t: '-s', v: l.slice(0, -1) };
    return { t: '', v: l };
  }
  const WH = set('what who whom whose which where when why how');
  const WH_NP = set('what who whom whose which');
  const DO = set('do does did');
  const HAVE = set('have has had');
  const BE_ALL = set('be is am are was were been being');
  const RELWORD = set('who whom whose which that');
  const PART = dict({ eaten: 'eat', gone: 'go', seen: 'see', done: 'do', taken: 'take', given: 'give', written: 'write', spoken: 'speak',
    broken: 'break', chosen: 'choose', known: 'know', been: 'be', driven: 'drive', ridden: 'ride', fallen: 'fall', forgotten: 'forget',
    gotten: 'get', stolen: 'steal', begun: 'begin', drunk: 'drink', sung: 'sing', swum: 'swim', flown: 'fly', grown: 'grow',
    thrown: 'throw', drawn: 'draw', worn: 'wear', woken: 'wake', hidden: 'hide', bitten: 'bite', shaken: 'shake', come: 'come', run: 'run' });
  // common words of other languages that English sentences almost never use, for the "is this English?" check
  const FOREIGN = set('el los las la le les una unos unas del al está esta están estoy es son era fue ha han he hemos ser estar por para pero muy también que qué cómo dónde yo tú él ella nosotros ellos mi tu su sus der die das den dem des und ist sind nicht ein eine einen ich du wir ihr sie mit auf für von zu et est une sont pas ne je tu il elle nous vous ils avec dans pour sur ce cette qui não uma um com também eu você ele ela nós eles não di che il lo gli sono della per con è');
  const isWh = w => WH.has(lc(w));
  const isAuxWord = w => { const l = lc(w).replace(/n't$/, ''); return MODAL.has(l) || DO.has(l) || HAVE.has(l) || BE_ALL.has(l) || /^(ca|wo|sha)$/.test(l); };
  /** "didn't" → ['did', 'not'], "won't" → ['will', 'not'], "can't" → ['can', 'not']. */
  function splitNeg(w) {
    const l = lc(w);
    if (!/n't$/.test(l)) return [l];
    const b = l.slice(0, -3);
    return [{ ca: 'can', wo: 'will', sha: 'shall' }[b] || b, 'not'];
  }
  function partStem(w) { const l = lc(w); return PART[l] || IRREG[l] || verbParts(l).v || l; }

  /** First guess at a word's label, for the flat starting tree. Unknown words get "?", not a guess. */
  function guessLabel(w, prev) {
    const l = lc(w);
    if (isD(l)) return 'D';
    if (CONJ.has(l)) return 'Conj';
    if (isP(l)) return 'P';
    if (l === 'very' || l === 'quite') return 'Adv';
    if (MODAL.has(l)) return 'T';
    if (l === 'not' || l === 'never') return 'Neg';
    if (COMP.has(l)) return 'C';
    if (isAdj(l)) return 'Adj';
    if (/ly$/.test(l) && l.length > 4) return 'Adv';
    if (PRON.has(l)) return 'N';
    if (BE[l] || BE_ALL.has(l) || isFinite(l) || isIng(l) || PART[l]) return 'V';
    if (WH_NP.has(l)) return 'N';
    if (WH.has(l)) return 'Adv';
    // a word after a determiner or an adjective is most likely a noun; a capitalised word (not the first) is a name
    if (prev && (isD(prev) || isAdj(prev))) return 'N';
    if (/^\p{Lu}/u.test(w)) return 'N';
    return learnedLabel(l, lc(prev || ''));
  }

  /** The guesser's word lists (lexicon.js, read through guess.js) for words the small lists above do not have; "?" when they do not know either. */
  function learnedLabel(l, prev) {
    if (!GT.wordClass) return '?';
    if (/^(because|although|though|unless)$/.test(l)) return 'C';
    let c = GT.wordClass(l);
    // reads, runs: the list keeps the plain form
    if (!c && /[a-z]s$/.test(l)) c = GT.wordClass(l.replace(/ies$/, 'y').replace(/s$/, '')) || GT.wordClass(l.replace(/es$/, ''));
    if (!c) return '?';
    if (c.includes('v') && (MODAL.has(prev) || prev === 'to' || prev === 'not')) return 'V';
    return { n: 'N', v: 'V', a: 'Adj', r: 'Adv' }[c[0]] || '?';
  }

  /** Words of a sentence: [{w, raw, comma}], with the first word lower-cased when it is a common word. */
  function tokens(sentence) {
    const raw = String(sentence || '').replace(/[“”"«»¿¡]/g, '').split(/\s+/).filter(Boolean);
    const out = [];
    raw.forEach(r => {
      let w = r.replace(/^[^\p{L}\p{N}'’\-]+|[^\p{L}\p{N}'’\-]+$/gu, '').replace(/[\[\]@{}\\^~]/g, '').replace(/’/g, "'");
      if (!w) return;
      if (!out.length && w !== 'I' && (isD(w) || PRON.has(lc(w)) || isP(w) || CONJ.has(lc(w)) || isIng(w) || /ly$/i.test(w) || COMP.has(lc(w)) || isWh(w) || isAuxWord(w))) w = lc(w);
      out.push({ w, raw: r, comma: /[,;:]\W*$/.test(r) });
    });
    return out;
  }

  /** What kind of sentence this is, so the quick shapes are only offered when they fit. */
  function analyze(toks, sentence) {
    const lw = toks.map(t => lc(t.w)), n = lw.length;
    const out = { question: false, wh: -1, yesno: false, complex: false, foreign: false, warning: '', reasons: [], starters: [] };
    if (!n) return out;
    // not English: letters with accents, or common words of other languages
    const marks = toks.filter(t => /[à-öø-ÿĀ-ž]/i.test(t.w) || FOREIGN.has(lc(t.w))).length;
    if (marks >= 2 || (n >= 2 && marks / n >= 0.3)) out.foreign = true;
    const q = /\?\s*$/.test(String(sentence || ''));
    if (isWh(lw[0])) { out.question = true; out.wh = 0; }
    else if (isAuxWord(lw[0]) && (q || n > 2)) { out.question = q; out.yesno = q; }
    else if (q) out.question = true;
    // a relative clause (the teacher who …), or an embedded clause (said that …): another verb follows
    const finiteAt = i => isFinite(lw[i]) && !isIng(lw[i]) && !(i > 0 && (isD(lw[i - 1]) || isAdj(lw[i - 1])) && /ed$/.test(lw[i]));
    const laterFinite = i => { for (let k = i + 1; k < n; k++) if (finiteAt(k) || /s$/.test(lw[k]) && k === n - 1 && false) return true; return false; };
    lw.forEach((w, i) => {
      if (i === 0 || !RELWORD.has(w)) return;
      if (i === out.wh) return;
      if (laterFinite(i)) { out.complex = true; out.reasons.push(w === 'that' && !isD(lw[i - 1]) && guessLabel(lw[i - 1]) === 'V' ? 'embedded' : 'relative'); }
    });
    // two verb groups with no "and" between them: two clauses
    let groups = 0, inGroup = false, afterConj = false;
    lw.forEach((w, i) => {
      if (CONJ.has(w)) afterConj = true;
      const v = finiteAt(i) || (isAuxWord(w) && !(i === 0 && out.question));
      if (v && !inGroup && !afterConj) groups++;
      inGroup = v || (inGroup && (w === 'not' || w === "n't" || PRON.has(w) && out.question));
    });
    if (groups > 1) { out.complex = true; out.reasons.push('two verbs'); }
    // "wanted to leave": a starter with PRO fits
    const to = lw.findIndex((w, i) => w === 'to' && i > 0 && finiteAt(i - 1) && i + 1 < n && !isD(lw[i + 1]));
    if (to >= 0) out.starters.push('control');
    if (out.question) out.starters.push('wh');
    if (lw.some(isModal) && !out.question) out.starters.push('modal');
    if (out.foreign) out.warning = 'This does not look like English. The quick shapes only know English words, so build it yourself: every word starts as “?” and you pick its label.';
    else if (out.complex) out.warning = 'This sentence is too complex for the quick shapes; build it yourself or start from a starter.';
    return out;
  }

  /* The starting label of each word in "Build it myself" and Practice. When the sentence guesser (guess.js) finds a
   * whole tree, a word starts with the label it has in that tree, so the two never disagree ("to", "that", "were",
   * a fronted "did"). Words it split (don't) and sentences it cannot read use the rules below. */
  const TO_VERB = set('want wants wanted try tries tried hope hopes hoped need needs needed plan plans planned decide decides decided like likes liked love loves loved hate hates hated seem seems seemed begin begins began start starts started forget forgets forgot remember remembers remembered persuade persuades persuaded tell tells told ask asks asked expect expects expected promise promises promised have has had going used able how');
  const AUX = set('be am is are was were been being have has had do does did');
  const DEGREE = set('very quite');
  function guessedLabels(toks, sentence, o) {
    const out = [];
    if (!GT.guessTree) return out;
    let g;
    try { g = GT.guessTree(sentence, { dp: o.dp, surface: true }); } catch (e) { return out; }
    if (!g || g.unsure) return out;
    let k = 0;
    toks.forEach((t, i) => {
      for (let j = k; j < g.words.length; j++) if (lc(g.words[j].w) === lc(t.w)) { if (g.words[j].label !== '?') out[i] = g.words[j].label; k = j + 1; break; }
    });
    return out;
  }
  /* "to" before a verb ("wants to leave") is T; before a noun phrase ("to school") it is P. */
  const ASKS = set('persuade persuades persuaded tell tells told ask asks asked expect expects expected');
  function toIsT(toks, i) {
    const nx = toks[i + 1] ? toks[i + 1].w : '', next = lc(nx), after = toks[i + 2] ? lc(toks[i + 2].w) : '';
    const prev = i ? lc(toks[i - 1].w) : '', cls = x => (GT.wordClass && GT.wordClass(x)) || '';
    const det = x => isD(x) || PRON.has(x);
    if (!next || det(next) || /^\p{Lu}/u.test(nx)) return false;
    const led = TO_VERB.has(prev) || prev === 'not' || cls(prev) === 'a' || toks.slice(0, Math.max(0, i - 1)).some(t => ASKS.has(lc(t.w)));
    const verb = cls(next).includes('v') || BE_ALL.has(next);
    // the word list may only know the noun ("to book a flight"): a determiner after it shows it is used as a verb
    return (verb && (!i || led)) || (TO_VERB.has(prev) && det(after));
  }
  function ruleLabel(toks, i, sentence, o) {
    const w = toks[i].w, l = lc(w), prev = i ? lc(toks[i - 1].w) : '';
    const nx = toks[i + 1] ? toks[i + 1].w : '', next = lc(nx), after = toks[i + 2] ? lc(toks[i + 2].w) : '';
    const det = x => isD(x) || PRON.has(x);
    const cls = x => (GT.wordClass && GT.wordClass(x)) || '';
    if (/n't$/.test(l)) return 'T';
    if (DEGREE.has(l)) return 'Adv';
    if (l === 'to') return toIsT(toks, i) ? 'T' : 'P';
    if (prev === 'to' && toIsT(toks, i - 1)) return 'V';
    if (l === 'that') return next && (det(next) || /^\p{Lu}/u.test(nx) || i && cls(prev).includes('n') && (isFinite(next) || MODAL.has(next))) ? 'C' : 'D';
    const question = /\?\s*$/.test(String(sentence || ''));
    if (question && (AUX.has(l) || MODAL.has(l)) && (!i || i === 1 && isWh(prev) && (det(next) || /^\p{Lu}/u.test(nx)))) return 'C';
    if (AUX.has(l) && (next === 'not' || next === 'been' || next === 'being' || isIng(next) && next !== 'thing' || PART[next] || /[a-z]{2}(ed|en)$/.test(next) && !isAdj(next))) return 'T';
    const g = guessLabel(w, i ? toks[i - 1].w : '');
    return o.dp && (PRON.has(l) || WH_NP.has(l) && !isD(next)) ? 'D' : g;
  }
  function flatTree(toks, sentence, o = {}) {
    if (!toks.length) return null;
    const made = o.foreign ? [] : guessedLabels(toks, sentence, o);
    return '[S ' + toks.map((t, i) => '[' + (o.foreign ? '?' : made[i] || ruleLabel(toks, i, sentence, o)) + ' ' + t.w + ']').join(' ') + ']\ncaption: ' + String(sentence || '').trim().replace(/\s+/g, ' ') + '\n';
  }

  // ------------------------------------------------------------------ templates
  GT.TEMPLATES = [
    { id: 'simple', name: 'Simple sentence', term: 'simple clause', example: 'The bird sang.  Kim will read the book.', roles: ['subject', 'aux', 'verb', 'rest'], need: ['verb'] },
    { id: 'question', name: 'Question', term: 'wh- or yes/no question', example: 'What did Sam eat?  Will Kim read the book?', roles: ['wh', 'aux', 'subject', 'verb', 'rest'], need: [], needOne: ['verb', 'aux'] },
    { id: 'progressive', name: 'was / is + -ing', term: 'progressive', example: 'The cat was watching the bird (and jumped).', roles: ['subject', 'be', 'ing', 'rest', 'second'], need: ['be', 'ing'] },
    { id: 'adjunct', name: '-ing words between commas', term: 'adjunct -ing clause', example: 'The cat, watching the bird, jumped.  Watching the bird, the cat jumped.', roles: ['subject', 'ing', 'ingRest', 'verb', 'rest'], need: ['ing', 'verb'] },
    { id: 'relative', name: '-ing words after a noun', term: 'reduced relative', example: 'The cat watching the bird jumped.', roles: ['subject', 'ing', 'ingRest', 'verb', 'rest'], need: ['ing', 'verb'] },
  ];
  GT.ROLE_NAMES = { subject: 'Subject', aux: 'Helping verb (will, did, has, not)', verb: 'Main verb', rest: 'After the verb', be: 'was / is', ing: '-ing verb',
    ingRest: 'After the -ing verb', second: 'and + second verb', wh: 'Question word (what, who…)' };

  function makeTags() {
    const used = new Set();
    return base => { base = String(base || 'x').replace(/[^A-Za-z0-9]/g, '') || 'x'; let t = base, k = 2; while (used.has(t)) t = base + k++; used.add(t); return t; };
  }
  const withTag = (s, t) => s.replace(/^\[([^\s\]@]+)/, (m, l) => `[${l}@${t}`);
  /** A noun phrase drawn this app's way: [NP [D the] [N′ [AdjP …] [N′ [N [N farm] [N cat]]]]]; with o.dp a DP over it. */
  function np(ws, o = {}) {
    const sNP = o.subNP || '', sN = o.subN || '';
    const X = o.dp ? 'DP' : 'NP';
    if (!ws.length) return '[' + X + sNP + ']';
    if (ws.length === 1 && /^(PRO|t)$/.test(ws[0])) return `[${X}${sNP} ${ws[0]}${sNP}]`;
    let i = 0, d = '';
    if (isD(ws[0]) || (o.whD && ws.length > 1 && WH_NP.has(lc(ws[0])))) { d = ws[0]; i = 1; }
    const rest = ws.slice(i);
    if (o.dp && !rest.length) return `[DP${sNP} [D′ [D ${d}]]]`;
    if (o.dp && rest.length === 1 && (PRON.has(lc(rest[0])) || WH_NP.has(lc(rest[0]))) && !d) return `[DP${sNP} [D′ [D ${rest[0]}]]]`;
    if (!rest.length) return `[NP${sNP} [D ${d}]]`;
    const head = rest[rest.length - 1], pre = rest.slice(0, -1);
    let lastAdj = -1;
    pre.forEach((w, k) => { if (isAdj(w)) lastAdj = k; });
    const adjs = pre.slice(0, lastAdj + 1), nouns = pre.slice(lastAdj + 1);
    const n = nouns.length ? `[N${sN} ${nouns.map(w => `[N ${w}]`).join(' ')} [N ${head}]]` : `[N${sN} ${head}]`;
    let nb = `[N′ ${n}]`;
    for (let k = adjs.length - 1; k >= 0; k--) nb = `[N′ [AdjP [Adj′ [Adj ${adjs[k]}]]] ${nb}]`;
    if (o.ing) nb = `[N′ ${nb} ${o.ing}]`;
    if (o.dp) return `[DP${sNP} [D′ [D ${d || 'Ø'}] [NP ${nb}]]]`;
    return `[NP${sNP} ${d ? `[D ${d}] ` : ''}${nb}]`;
  }
  /** What follows a verb: an NP, then a PP for each preposition. */
  function comp(ws, o = {}) {
    if (!ws.length) return [];
    const segs = [];
    ws.forEach(w => { if (isP(w) || !segs.length) segs.push([w]); else segs[segs.length - 1].push(w); });
    return segs.map(s => isP(s[0]) ? ` [PP [P′ [P ${s[0]}]${s.length > 1 ? ' ' + np(s.slice(1), o) : ''}]]` : ' ' + np(s, o));
  }
  /** V′ over a verb and what follows it, two branches at a time: the first phrase is the sister of V, each later one a sister of V′. */
  function vbarOf(vNode, parts) {
    let s = `[V′ ${vNode}${parts.length ? parts[0] : ''}]`;
    for (const p of parts.slice(1)) s = `[V′ ${s}${p}]`;
    return s;
  }
  /**
   * T′ for a clause: helping verbs (modal, do, have, be, not), the main verb and what follows it.
   * o: {dp, surface, tTrace (T holds a trace; the first helping verb moved to C), gap (the wh trace: 'np' or 'adv'), whTag}
   */
  function clauseTbar(auxWs, verbW, rest, tag, arrows, o = {}) {
    let aux = [], neg = false;
    auxWs.forEach(w => splitNeg(w).forEach(x => { if (x === 'not' || x === 'never') neg = x; else aux.push(x); }));
    const B = o.dp ? { dp: true } : {};
    let parts = comp(rest, B);
    const TLIKE = w => MODAL.has(w) || DO.has(w) || w === 'to';
    if (o.gap === 'np') {
      const t = `[${o.dp ? 'DP' : 'NP'} t@${o.whTag}]`;
      if (rest.length && isP(rest[rest.length - 1])) parts = comp(rest.slice(0, -1), B).concat(` [PP [P′ [P ${rest[rest.length - 1]}] ${t}]]`);
      else if (parts.length && /^ \[PP/.test(parts[0])) parts.unshift(' ' + t);
      else parts.push(' ' + t);
    }
    const vp = (v, vt) => {
      let inner = vbarOf(`[V${v ? ' ' + v + (vt ? '@' + vt : '') : ''}]`, parts);
      return o.gap === 'adv' ? `[VP [V′ ${inner} [AdvP t@${o.whTag}]]]` : `[VP ${inner}]`;
    };
    const wrapNeg = inner => neg ? `[NegP [Neg′ [Neg ${neg}] ${inner}]]` : inner;
    const T = w => `[T${w ? ' ' + w : ''}]`;
    const mainW = verbW ? lc(verbW) : '';
    if (o.surface) {
      // the words as written: the first helping verb in T, other helping verbs as Aux, the main verb in V
      let t = o.tTrace ? 't@' + o.tTrace : aux[0] || '';
      let inner = vp(mainW);
      for (let k = aux.length - 1; k >= 1; k--) inner = `[AuxP [Aux′ [Aux ${aux[k]}] ${inner}]]`;
      if (o.tTrace && !aux.length) t = 't@' + o.tTrace;
      return `[T′ ${T(t)} ${wrapNeg(inner)}]`;
    }
    let tWord = '', chain = aux, firstArrowFrom = null;
    if (o.tTrace) { tWord = 't@' + o.tTrace; if (aux.length && TLIKE(aux[0])) chain = aux.slice(1); }
    else if (aux.length && TLIKE(aux[0])) { tWord = aux[0]; chain = aux.slice(1); }
    else if (aux.length) { const p = verbParts(aux[0]); const tt = tag(p.t.replace(/^-/, '') || 'pres'); tWord = (p.t || 'Ø') + '@' + tt; firstArrowFrom = tt; }
    else if (mainW) {
      // no helping verb: the tense ending lowers onto the main verb
      const p = verbParts(mainW);
      if (p.modal) return `[T′ ${T(p.t)} ${wrapNeg(vp(''))}]`;
      if (!p.t) return `[T′ [T] ${wrapNeg(vp(p.v))}]`;
      const tt = tag(p.t.replace(/^-/, '')), vt = tag(p.v);
      arrows.push([tt, vt]);
      return `[T′ ${T(p.t + '@' + tt)} ${wrapNeg(vp(p.v, vt))}]`;
    } else return `[T′ [T] ${wrapNeg(vp(''))}]`;
    // helping verbs below T, from the top down; each one's affix lowers onto the next verb
    const heads = [];
    let affix = null;            // the affix tag waiting for the next verb
    chain.forEach((w, k) => {
      const next = chain[k + 1] || mainW;
      const moved = o.tTrace && k === 0 && !TLIKE(aux[0]);
      const base = moved ? 't' : HAVE.has(w) ? 'have' : BE_ALL.has(w) ? 'be' : w;
      const bt = tag(moved ? 'tv' : base);
      if (affix) arrows.push([affix, bt]);
      else if (firstArrowFrom) arrows.push([firstArrowFrom, bt]);
      else if (moved) (o.moves || arrows).push([bt, o.tTrace]);
      let cat, af = '';
      if (HAVE.has(w)) { cat = 'Perf'; af = 'en'; }
      else if (BE_ALL.has(w) && next && isIng(next)) { cat = 'Prog'; af = 'ing'; }
      else if (BE_ALL.has(w) && next) { cat = 'Aux'; af = 'en'; }
      else cat = 'Aux';
      const at = af ? tag(af) : null;
      heads.push({ cat, words: `${base}@${bt}${af ? ` +${af}@${at}` : ''}` });
      affix = at;
    });
    let v = mainW, vt = null;
    if (mainW) {
      if (affix === null && !chain.length) v = mainW;
      else if (affix) { const isI = isIng(mainW); v = isI ? ingStem(mainW) : partStem(mainW); vt = tag(v); arrows.push([affix, vt]); }
    }
    if (firstArrowFrom && !chain.length && mainW) { const p = verbParts(mainW); v = p.v; vt = tag(v); arrows.push([firstArrowFrom, vt]); }
    let inner = vp(v, vt);
    for (let k = heads.length - 1; k >= 0; k--) inner = `[${heads[k].cat}P [${heads[k].cat}′ [${heads[k].cat} ${heads[k].words}] ${inner}]]`;
    return `[T′ ${T(tWord)} ${wrapNeg(inner)}]`;
  }
  function tbar(vws, rest, tag, arrows, o = {}) { return clauseTbar([], vws[vws.length - 1], rest, tag, arrows, o); }
  function progTbar(beW, ingW, rest, tag, arrows, o = {}) {
    if (o.surface) return clauseTbar([beW || 'was'], ingW, rest, tag, arrows, o);
    const t = (beW && BE[lc(beW)]) || '-ed';
    const tt = tag(t.replace(/^-/, '')), bt = tag('be'), it = tag('ing'), v = ingStem(ingW), vt = tag(v);
    arrows.push([tt, bt], [it, vt]);
    return `[T′ [T ${t}@${tt}] [ProgP [Prog′ [Prog be@${bt} +ing@${it}] [VP ${vbarOf(`[V ${v}@${vt}]`, comp(rest, o.dp ? { dp: true } : {}))}]]]]`;
  }
  function ingCP(ingW, rest, tag, arrows, o = {}) {
    const B = o.dp ? { dp: true } : {};
    const subj = o.dp ? '[DP PRO_i]' : '[NP PRO_i]';
    if (o.surface) return `[CP [C′ [C Ø] [TP_{[−fin]} ${subj} [T′ [T Ø] [VP ${vbarOf(`[V ${lc(ingW)}]`, comp(rest, B))}]]]]]`;
    const it = tag('ing'), v = ingStem(ingW), vt = tag(v);
    arrows.push([it, vt]);
    return `[CP [C′ [C Ø] [TP_{[−fin]} ${subj} [T′ [T -ing@${it}] [VP ${vbarOf(`[V ${v}@${vt}]`, comp(rest, B))}]]]]]`;
  }

  /** Build the tree for a template. roles: {role: [word indexes]}. opts: {dp, surface}. Returns {text, missing: [role]}. */
  function buildTemplate(id, toks, roles, sentence, opts = {}) {
    const tpl = GT.TEMPLATES.find(t => t.id === id);
    if (!tpl) return { text: '', missing: [] };
    const W = r => (roles[r] || []).slice().sort((a, b) => a - b).map(i => toks[i].w);
    const missing = tpl.need.filter(r => !(roles[r] || []).length);
    if (tpl.needOne && !tpl.needOne.some(r => (roles[r] || []).length)) missing.push(tpl.needOne[0]);
    if (missing.length) return { text: '', missing };
    const tag = makeTags(), arrows = [], moves = [];
    const o = { dp: !!opts.dp, surface: !!opts.surface };
    const NPo = x => Object.assign({ dp: o.dp }, x);
    let body, top = null;
    const S = W('subject');
    if (id === 'simple') {
      const aux = W('aux'), v = W('verb');
      body = `[TP ${np(S, NPo())} ${clauseTbar(aux, v[v.length - 1], W('rest'), tag, arrows, o)}]`;
    } else if (id === 'question') {
      const wh = W('wh'), aux = W('aux'), v = W('verb');
      const whw = wh.length ? lc(wh[0]) : '';
      const whTag = wh.length ? tag('wh') : null;
      const gap = !wh.length ? null : WH_NP.has(whw) ? 'np' : 'adv';
      const whP = !wh.length ? '' : gap === 'adv' ? `[AdvP@${whTag} [Adv′ [Adv ${whw}]]]` : withTag(np(wh.map(lc), NPo({ whD: true })), whTag);
      if (wh.length && !aux.length && !S.length) {
        // the question word is the subject: Who ate the cake?
        const tb = clauseTbar([], v[v.length - 1], W('rest'), tag, arrows, o);
        const st = tag('ts');
        moves.push([st, whTag]);
        top = `[CP ${whP} [C′ [C Ø] [TP [${o.dp ? 'DP' : 'NP'} t@${st}] ${tb}]]]`;
      } else {
        const first = aux.length ? splitNeg(aux[0])[0] : '';
        const tt = tag('tt'), ct = tag('c');
        let mainV = v[v.length - 1];
        if (!mainV) { const vt = tag('tv'); mainV = 't@' + vt; moves.push([vt, tt]); }
        const tb = clauseTbar(v.length ? aux : [], mainV, W('rest'), tag, arrows, Object.assign({}, o, { tTrace: aux.length ? tt : null, gap: wh.length ? gap : null, whTag, moves }));
        if (aux.length) moves.push([tt, ct]);
        if (wh.length) moves.push([whTag + 'g', whTag]);
        let tb2 = tb.replace('t@' + whTag + ']', 't@' + whTag + 'g]');
        const cWord = aux.length ? `${first}@${ct}` : 'Ø';
        top = `[CP ${whP ? whP + ' ' : ''}[C′ [C ${cWord}] [TP ${np(S, NPo())} ${tb2}]]]`;
      }
    } else if (id === 'progressive') {
      let tb = progTbar(W('be')[0], W('ing')[0], W('rest'), tag, arrows, o);
      let sec = W('second');
      if (sec.length) {
        let cj = 'and';
        if (CONJ.has(lc(sec[0]))) { cj = lc(sec[0]); sec = sec.slice(1); }
        tb = `[T′ ${tb} [Conj ${cj}] ${tbar(sec.slice(0, 1), sec.slice(1), tag, arrows, o)}]`;
      }
      body = `[TP ${np(S, NPo())} ${tb}]`;
    } else {
      const cp = ingCP(W('ing')[0], W('ingRest'), tag, arrows, o);
      const tb = tbar(W('verb'), W('rest'), tag, arrows, o);
      const fronted = id === 'adjunct' && (roles.subject || []).length && Math.min(...roles.ing) < Math.min(...roles.subject);
      if (id === 'relative') body = `[TP ${np(S, NPo({ subNP: '_i', ing: cp }))} ${tb}]`;
      else if (fronted) body = `[TP ${cp} [TP ${np(S, NPo({ subNP: '_i' }))} ${tb}]]`;
      else body = `[TP ${np(S, NPo({ subNP: '_i' }))} [T′ ${cp} ${tb}]]`;
    }
    if (o.surface) arrows.length = 0;
    let text = (top || `[CP [C′ [C Ø] ${body}]]`) + '\n' + arrows.map(a => `-> ${a[0]} ${a[1]}`).join('\n') + (arrows.length ? '\n' : '') +
      moves.map(a => `-> ${a[0]} ${a[1]} solid`).join('\n');
    if (sentence) text += '\ncaption: ' + String(sentence).trim().replace(/\s+/g, ' ');
    if (o.surface) text = text.replace(/@[A-Za-z0-9]+(?=[\s\]])/g, m => moves.some(a => '@' + a[0] === m || '@' + a[1] === m) ? m : '');
    return { text: GT.serialize(GT.parse(text)), missing: [] };
  }

  /** Guess the template and which words play which part. Returns {best, roles: {templateId: {role: [i]}}, info}. best is 'flat' when no shape fits. */
  function guessRoles(toks, sentence) {
    const lw = toks.map(t => lc(t.w)), n = lw.length;
    const info = analyze(toks, sentence);
    const range = (a, b) => { const r = []; for (let i = Math.max(0, a); i < Math.min(n, b); i++) r.push(i); return r; };
    const finiteFrom = (a, b = n) => { for (let i = a; i < b; i++) if ((isFinite(lw[i]) || isAuxWord(lw[i])) && !isIng(lw[i]) && !(i > 0 && (isD(lw[i - 1]) || isAdj(lw[i - 1])) && /ed$/.test(lw[i]))) return i; return -1; };
    /** helping verbs from i on (will, have, not, been …): [aux indexes], then the main verb */
    const auxRun = i => {
      const a = [];
      let k = i;
      const isNeg = w => w === 'not' || w === 'never';
      while (k < n - 1) {
        const w = lw[k], nx = lw[k + 1];
        if (isNeg(w) && a.length) { a.push(k++); continue; }
        if (!isAuxWord(w)) break;
        const helps = isAuxWord(nx) || isNeg(nx);
        const l = splitNeg(w)[0];
        if (MODAL.has(l) || DO.has(l)) { if (helps || !(isD(nx) || isP(nx) || PRON.has(nx) || isAdj(nx) && !isFinite(nx))) { a.push(k++); continue; } break; }
        if (HAVE.has(l) || BE_ALL.has(l)) { if (helps || isIng(nx) || PART[nx] || IRREG[nx] || /[a-z]ed$/.test(nx)) { a.push(k++); continue; } break; }
        break;
      }
      return { aux: a, verb: k };
    };
    const out = {};
    // simple
    let f = finiteFrom(1);
    if (f < 0) f = Math.min(n - 1, isD(lw[0]) ? 2 : 1);
    const run = auxRun(f);
    out.simple = { subject: range(0, f), aux: run.aux, verb: [run.verb], rest: range(run.verb + 1, n) };
    // question
    {
      const wh = info.wh === 0 ? [0] : [];
      let i = wh.length;
      if (wh.length && WH_NP.has(lw[0]) && i < n && !isAuxWord(lw[i]) && !isFinite(lw[i])) wh.push(i++);   // which book, whose cat
      const aux = [];
      if (i < n && isAuxWord(lw[i])) { aux.push(i++); if (i < n && /^(not|n't)$/.test(lw[i])) aux.push(i++); }
      let s = i;
      // the subject runs up to the next helping verb or verb
      let k = s;
      if (aux.length) { k = s; while (k < n && !(k > s && (isAuxWord(lw[k]) || isFinite(lw[k]) || isIng(lw[k]) || PART[lw[k]] || (guessLabel(lw[k], lw[k - 1]) === '?' && !isD(lw[k - 1]) && !isAdj(lw[k - 1]))))) k++; }
      let subject = range(s, k);
      const r2 = auxRun(k);
      let verb = k < n ? [r2.verb] : [];
      // no main verb (Was Kim happy?): be itself moved up; the subject is the first noun phrase
      if (!verb.length && aux.length) { k = s + (isD(lw[s]) ? 2 : 1); subject = range(s, Math.min(k, n)); }
      out.question = { wh, aux: aux.concat(r2.aux.filter(x => x !== r2.verb)), subject, verb: verb.filter(x => x < n), rest: verb.length ? range(verb[0] + 1, n) : range(k, n) };
    }
    const ing = lw.findIndex(isIng);
    let best = info.question ? 'question' : 'simple';
    if (ing >= 0 && !info.question) {
      if (ing > 0 && BE[lw[ing - 1]] !== undefined) {
        const andI = lw.findIndex((w, i) => i > ing && CONJ.has(w));
        out.progressive = { subject: range(0, ing - 1), be: [ing - 1], ing: [ing], rest: range(ing + 1, andI < 0 ? n : andI), second: andI < 0 ? [] : range(andI, n) };
        best = 'progressive';
      }
      let adj;
      if (ing === 0) {
        const fin = (() => { const x = finiteFrom(1); return x < 0 ? n - 1 : x; })();
        let end = toks.findIndex((t, i) => i < fin && t.comma);
        if (end < 0) { end = fin - 1; for (let i = fin - 1; i > 0; i--) if (isD(lw[i])) { end = i - 1; break; } }
        adj = { ing: [0], ingRest: range(1, end + 1), subject: range(end + 1, fin), verb: [fin], rest: range(fin + 1, n) };
        if (best === 'simple') best = 'adjunct';
      } else {
        const c = toks.findIndex((t, i) => i >= ing && t.comma);
        let fin = finiteFrom(c >= 0 ? c + 1 : ing + 1);
        if (fin < 0) fin = n - 1;
        adj = { subject: range(0, ing), ing: [ing], ingRest: range(ing + 1, c >= 0 ? c + 1 : fin), verb: [fin], rest: range(fin + 1, n) };
        if (best === 'simple' && !(ing > 0 && isAuxWord(lw[ing - 1]))) best = toks[ing - 1].comma ? 'adjunct' : 'relative';
      }
      out.adjunct = adj;
      out.relative = JSON.parse(JSON.stringify(adj));
    }
    // templates that do not fit get the simple guess as a start
    for (const t of GT.TEMPLATES) if (!out[t.id]) {
      const s = out.simple, r = { subject: s.subject.slice(), rest: s.rest.slice() };
      if (t.roles.includes('verb')) r.verb = s.verb.slice();
      if (t.roles.includes('aux')) r.aux = s.aux.slice();
      if (ing >= 0 && t.roles.includes('ing')) { r.ing = [ing]; for (const k in r) if (k !== 'ing') r[k] = r[k].filter(i => i !== ing); }
      out[t.id] = r;
    }
    if (info.foreign || info.complex) best = 'flat';
    return { best, roles: out, info };
  }

  /** A title from the sentence: every letter kept (María stays María), cut at a word near 60 characters. */
  function titleFrom(sentence) {
    let t = String(sentence).trim().replace(/\s+/g, ' ').replace(/[^\p{L}\p{M}\p{N}\s'’-]/gu, '').trim();
    if (t.length > 60) { t = t.slice(0, 60); t = t.slice(0, Math.max(t.lastIndexOf(' '), 30)).trim() + '…'; }
    return t || 'Untitled';
  }
  /** A file name that every system accepts, with accents and other letters kept. */
  function safeFile(name) {
    return String(name).normalize('NFC').replace(/[\/\\:*?"<>|\u0000-\u001f…]/g, '').replace(/^[.\s]+|[.\s]+$/g, '').slice(0, 80) || 'Untitled';
  }

  Object.assign(GT, { titleFrom, safeFile, parseCat, suggestLabels, tokens, analyze, flatTree, ruleLabel, guessLabel, guessRoles, buildTemplate, verbParts, isIng });
})(typeof window !== 'undefined' ? (window.GT = window.GT || {}) : (globalThis.GT = globalThis.GT || {}));
