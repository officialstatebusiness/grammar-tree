/* Grammar Tree — building trees by tapping instead of typing brackets.
 *
 * Holds no window code, so the self-test can load it:
 *   GT.LABEL_GROUPS, GT.EMPTY_WORDS   the labels and empty words offered in the label picker
 *   GT.parseCat(label)                {cat, level}: N → level 0, N′ → 1, NP → 2
 *   GT.suggestLabels(labels)          labels for a new phrase over nodes with these labels (X-bar rules)
 *   GT.tokens(sentence)               the words of a sentence, with a note of which ones end in a comma
 *   GT.flatTree(tokens, sentence)     every word under its own guessed head, ready to be grouped by tapping
 *   GT.TEMPLATES, GT.ROLE_NAMES       the four built-in shapes and the parts of the sentence each one needs
 *   GT.guessRoles(tokens)             which template fits and which words play which part
 *   GT.buildTemplate(id, tokens, roles, sentence)  → {text, missing}: the finished tree as bracket text
 *   GT.verbParts(word)                {t, v}: the tense ending for T and the verb stem for V (jumped → -ed, jump)
 *
 * Tree style followed (see README): NP not DP, every word under its own node, no triangles, every clause a CP
 * over a TP, the -ing clause with its own CP (C Ø, TP [−fin], PRO subject), T holds the tense ending or a modal,
 * ProgP over Prog′ with be+ing under Prog, and dashed arrows for affix lowering.
 */
(function (GT) {
  'use strict';

  GT.LABEL_GROUPS = [
    { name: 'Clause', labels: ['CP', 'C′', 'C', 'TP', 'T′', 'T'] },
    { name: 'Progressive', labels: ['ProgP', 'Prog′', 'Prog'] },
    { name: 'Verb', labels: ['VP', 'V′', 'V'] },
    { name: 'Noun', labels: ['NP', 'N′', 'N', 'D'] },
    { name: 'Other', labels: ['AdjP', 'Adj′', 'Adj', 'AdvP', 'Adv′', 'Adv', 'PP', 'P′', 'P', 'Conj'] },
  ];
  GT.EMPTY_WORDS = [{ w: 'Ø', name: 'Ø (empty)' }, { w: 'PRO', name: 'PRO' }, { w: 't', name: 't (trace)' }];

  // ------------------------------------------------------------------ labels
  function baseLabel(label) { return GT.markup(label || '', true).filter(r => !r.sub).map(r => r.t).join(''); }
  function parseCat(label) {
    const b = baseLabel(label);
    if (!b) return { label: '', cat: '', level: -1 };
    const m = /^(.+?)(′|″)$/.exec(b);
    if (m) return { label: b, cat: m[1], level: 1 };
    if (b.length > 1 && /P$/.test(b)) return { label: b, cat: b.slice(0, -1), level: 2 };
    return { label: b, cat: b, level: 0 };
  }
  const ADJUNCT_CATS = new Set(['Adj', 'Adv', 'P', 'C']);
  const NOT_HEADS = new Set(['D', 'Conj', 'S', 'X']);
  /** Suggested labels for a new node over sisters with these labels, best first. */
  function suggestLabels(labels) {
    const cs = labels.map(parseCat), out = [];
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
      if (h.cat === 'N' && cs.some(c => c.cat === 'D')) add('NP', 'N′');
      else add(B(h.cat), P(h.cat));
    } else if (h1.length) {
      const h = h1[h1.length - 1], others = cs.filter(c => c !== h);
      const adjunctsOnly = others.length && others.every(c => c.level === 2 && ADJUNCT_CATS.has(c.cat));
      if (adjunctsOnly) add(B(h.cat), P(h.cat)); else add(P(h.cat), B(h.cat));
    } else {
      const ph = cs.filter(c => c.level === 2);
      if (ph.length === 1 && cs.length === 1) {
        const up = { TP: ['C′', 'TP'], VP: ['T′', 'VP'], ProgP: ['T′'], NP: ['NP', 'N′'], CP: ['CP', 'V′'], PP: ['V′', 'N′'], AdjP: ['N′'], AdvP: ['V′'] };
        add(...(up[ph[0].label] || [ph[0].label]));
      } else if (ph.length) add(ph[ph.length - 1].label);       // a fronted clause on a TP → TP
    }
    if (cs.length && cs.every(c => c.level < 0)) add('N', 'NP', 'V', 'Adj');
    for (const l of ['NP', 'VP', 'TP', 'CP']) if (out.length < 2) add(l);
    return out.slice(0, 5);
  }

  // ------------------------------------------------------------------ words
  const set = s => new Set(s.split(' '));
  const D = set('the a an this that these those every some no each my your his her its our their any all both');
  const PREP = set('in on at with to of by from for into onto over under about after before through near behind across along around between beside without toward towards against');
  const CONJ = set('and or but nor');
  const MODAL = set('will would can could shall should may might must');
  const BE = { was: '-ed', were: '-ed', is: '-s', are: '-s', am: '-s' };
  const PRON = set('i you he she it we they me him her us them');
  const COMP = set('that if whether');
  const ADJ = set('red blue green yellow black white brown orange purple pink grey gray big small little large huge tiny old new young good bad happy sad tall short long fast slow hot cold warm nice pretty tired hungry angry quick lazy loud quiet early late soft hard strong weak rich poor clean dirty busy cute smart brave shy wild calm');
  const NOT_ING = set('thing king ring sing bring during nothing something anything everything morning evening string spring swing wing ceiling sling sting');
  const NOT_ED = set('need feed bleed seed speed bed red shed weed breed proceed succeed exceed bred fled sled');
  const IRREG = { ran: 'run', ate: 'eat', saw: 'see', went: 'go', came: 'come', took: 'take', gave: 'give', made: 'make', fell: 'fall',
    got: 'get', had: 'have', said: 'say', found: 'find', left: 'leave', thought: 'think', sat: 'sit', stood: 'stand', wrote: 'write',
    bought: 'buy', caught: 'catch', brought: 'bring', began: 'begin', knew: 'know', grew: 'grow', threw: 'throw', drew: 'draw',
    flew: 'fly', drove: 'drive', rode: 'ride', spoke: 'speak', broke: 'break', chose: 'choose', woke: 'wake', wore: 'wear',
    swam: 'swim', sang: 'sing', drank: 'drink', felt: 'feel', kept: 'keep', slept: 'sleep', met: 'meet', led: 'lead', fed: 'feed',
    held: 'hold', told: 'tell', sold: 'sell', heard: 'hear', lost: 'lose', sent: 'send', spent: 'spend', built: 'build',
    taught: 'teach', fought: 'fight', did: 'do', became: 'become', forgot: 'forget', hid: 'hide', bit: 'bite', shook: 'shake',
    stole: 'steal', won: 'win', understood: 'understand' };
  const lc = w => String(w).toLowerCase();
  const isD = w => D.has(lc(w));
  const isP = w => PREP.has(lc(w));
  const isAdj = w => ADJ.has(lc(w)) || /(ful|ous|ive|able|ible|ish|less|ic)$/.test(lc(w)) && lc(w).length > 5;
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
    if (/(?:[cv]|dg|rg)$/.test(b)) return b + 'e';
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
  /** First guess at a word's label, for the flat starting tree. */
  function guessLabel(w) {
    const l = lc(w);
    if (isD(l)) return 'D';
    if (CONJ.has(l)) return 'Conj';
    if (isP(l)) return 'P';
    if (MODAL.has(l)) return 'T';
    if (COMP.has(l)) return 'C';
    if (isAdj(l)) return 'Adj';
    if (/ly$/.test(l) && l.length > 4) return 'Adv';
    if (PRON.has(l)) return 'N';
    if (BE[l] || isFinite(l) || isIng(l)) return 'V';
    return 'N';
  }

  /** Words of a sentence: [{w, raw, comma}], with the first word lower-cased when it is a common word. */
  function tokens(sentence) {
    const raw = String(sentence || '').replace(/[“”"]/g, '').split(/\s+/).filter(Boolean);
    const out = [];
    raw.forEach(r => {
      let w = r.replace(/^[^\w'’\-]+|[^\w'’\-]+$/g, '').replace(/[\[\]@{}\\^~]/g, '');
      if (!w) return;
      if (!out.length && w !== 'I' && (isD(w) || PRON.has(lc(w)) || isP(w) || CONJ.has(lc(w)) || isIng(w) || /ly$/i.test(w) || COMP.has(lc(w)))) w = lc(w);
      out.push({ w, raw: r, comma: /[,;:]\W*$/.test(r) });
    });
    return out;
  }
  function flatTree(toks, sentence) {
    if (!toks.length) return null;
    return '[S ' + toks.map(t => '[' + guessLabel(t.w) + ' ' + t.w + ']').join(' ') + ']\ncaption: Surface form:  ' + String(sentence || '').trim().replace(/\s+/g, ' ') + '\n';
  }

  // ------------------------------------------------------------------ templates
  GT.TEMPLATES = [
    { id: 'simple', name: 'Simple clause', example: 'The bird sang.  Kim will read the book.', roles: ['subject', 'verb', 'rest'], need: ['verb'] },
    { id: 'progressive', name: 'Progressive', example: 'The cat was watching the bird (and jumped).', roles: ['subject', 'be', 'ing', 'rest', 'second'], need: ['be', 'ing'] },
    { id: 'adjunct', name: '-ing clause (commas)', example: 'The cat, watching the bird, jumped.  Watching the bird, the cat jumped.', roles: ['subject', 'ing', 'ingRest', 'verb', 'rest'], need: ['ing', 'verb'] },
    { id: 'relative', name: 'Reduced relative', example: 'The cat watching the bird jumped.', roles: ['subject', 'ing', 'ingRest', 'verb', 'rest'], need: ['ing', 'verb'] },
  ];
  GT.ROLE_NAMES = { subject: 'Subject', verb: 'Main verb', rest: 'After the verb', be: 'was / is', ing: '-ing verb',
    ingRest: 'After the -ing verb', second: 'and + second verb' };

  function makeTags() {
    const used = new Set();
    return base => { base = String(base || 'x').replace(/[^A-Za-z0-9]/g, '') || 'x'; let t = base, k = 2; while (used.has(t)) t = base + k++; used.add(t); return t; };
  }
  /** A noun phrase drawn this app's way: [NP [D the] [N′ [AdjP …] [N′ [N [N farm] [N cat]]]]]. */
  function np(ws, o = {}) {
    const sNP = o.subNP || '', sN = o.subN || '';
    if (!ws.length) return '[NP' + sNP + ']';
    if (ws.length === 1 && /^PRO$/i.test(ws[0])) return `[NP${sNP} PRO${sNP}]`;
    let i = 0, d = '';
    if (isD(ws[0])) { d = `[D ${ws[0]}] `; i = 1; }
    const rest = ws.slice(i);
    if (!rest.length) return `[NP${sNP} ${d.trim()}]`;
    const head = rest[rest.length - 1], pre = rest.slice(0, -1);
    let lastAdj = -1;
    pre.forEach((w, k) => { if (isAdj(w)) lastAdj = k; });
    const adjs = pre.slice(0, lastAdj + 1), nouns = pre.slice(lastAdj + 1);
    const n = nouns.length ? `[N${sN} ${nouns.map(w => `[N ${w}]`).join(' ')} [N ${head}]]` : `[N${sN} ${head}]`;
    let nb = `[N′ ${n}]`;
    for (let k = adjs.length - 1; k >= 0; k--) nb = `[N′ [AdjP [Adj′ [Adj ${adjs[k]}]]] ${nb}]`;
    if (o.ing) nb = `[N′ ${nb} ${o.ing}]`;
    return `[NP${sNP} ${d}${nb}]`;
  }
  /** What follows a verb: an NP, then a PP for each preposition. */
  function comp(ws) {
    if (!ws.length) return '';
    const segs = [];
    ws.forEach(w => { if (isP(w) || !segs.length) segs.push([w]); else segs[segs.length - 1].push(w); });
    return segs.map(s => isP(s[0]) ? ` [PP [P′ [P ${s[0]}]${s.length > 1 ? ' ' + np(s.slice(1)) : ''}]]` : ' ' + np(s)).join('');
  }
  function tbar(vws, rest, tag, arrows) {
    if (!vws.length) return `[T′ [T] [VP [V′ [V]${comp(rest)}]]]`;
    if (vws.length > 1 && isModal(vws[0])) {
      const v = vws.slice(1).map(lc).join(' ');
      return `[T′ [T ${lc(vws[0])}] [VP [V′ [V ${v}]${comp(rest)}]]]`;
    }
    const p = verbParts(vws[vws.length - 1]);
    if (p.modal) return `[T′ [T ${p.t}] [VP [V′ [V]${comp(rest)}]]]`;
    if (!p.t) return `[T′ [T] [VP [V′ [V ${p.v}]${comp(rest)}]]]`;
    const tt = tag(p.t.replace(/^-/, '')), vt = tag(p.v);
    arrows.push([tt, vt]);
    return `[T′ [T ${p.t}@${tt}] [VP [V′ [V ${p.v}@${vt}]${comp(rest)}]]]`;
  }
  function progTbar(beW, ingW, rest, tag, arrows) {
    const t = (beW && BE[lc(beW)]) || '-ed';
    const tt = tag(t.replace(/^-/, '')), bt = tag('be'), it = tag('ing'), v = ingStem(ingW), vt = tag(v);
    arrows.push([tt, bt], [it, vt]);
    return `[T′ [T ${t}@${tt}] [ProgP [Prog′ [Prog be@${bt} +ing@${it}] [VP [V′ [V ${v}@${vt}]${comp(rest)}]]]]]`;
  }
  function ingCP(ingW, rest, tag, arrows) {
    const it = tag('ing'), v = ingStem(ingW), vt = tag(v);
    arrows.push([it, vt]);
    return `[CP [C′ [C Ø] [TP_{[−fin]} [NP PRO_i] [T′ [T -ing@${it}] [VP [V′ [V ${v}@${vt}]${comp(rest)}]]]]]]`;
  }

  /** Build the tree for a template. roles: {role: [word indexes]}. Returns {text, missing: [role]}. */
  function buildTemplate(id, toks, roles, sentence) {
    const tpl = GT.TEMPLATES.find(t => t.id === id);
    if (!tpl) return { text: '', missing: [] };
    const W = r => (roles[r] || []).slice().sort((a, b) => a - b).map(i => toks[i].w);
    const missing = tpl.need.filter(r => !(roles[r] || []).length);
    if (missing.length) return { text: '', missing };
    const tag = makeTags(), arrows = [];
    let body;
    const S = W('subject');
    if (id === 'simple') body = `[TP ${np(S)} ${tbar(W('verb'), W('rest'), tag, arrows)}]`;
    else if (id === 'progressive') {
      let tb = progTbar(W('be')[0], W('ing')[0], W('rest'), tag, arrows);
      let sec = W('second');
      if (sec.length) {
        let cj = 'and';
        if (CONJ.has(lc(sec[0]))) { cj = lc(sec[0]); sec = sec.slice(1); }
        tb = `[T′ ${tb} [Conj ${cj}] ${tbar(sec.slice(0, 1), sec.slice(1), tag, arrows)}]`;
      }
      body = `[TP ${np(S)} ${tb}]`;
    } else {
      const cp = ingCP(W('ing')[0], W('ingRest'), tag, arrows);
      const tb = tbar(W('verb'), W('rest'), tag, arrows);
      const fronted = id === 'adjunct' && (roles.subject || []).length && Math.min(...roles.ing) < Math.min(...roles.subject);
      if (id === 'relative') body = `[TP ${np(S, { subN: '_i', ing: cp })} ${tb}]`;
      else if (fronted) body = `[TP ${cp} [TP ${np(S, { subNP: '_i' })} ${tb}]]`;
      else body = `[TP ${np(S, { subNP: '_i' })} [T′ ${cp} ${tb}]]`;
    }
    let text = `[CP [C′ [C Ø] ${body}]]\n` + arrows.map(a => `-> ${a[0]} ${a[1]}`).join('\n');
    if (sentence) text += '\ncaption: Surface form:  ' + String(sentence).trim().replace(/\s+/g, ' ');
    return { text: GT.serialize(GT.parse(text)), missing: [] };
  }

  /** Guess the template and which words play which part. Returns {best, roles: {templateId: {role: [i]}}}. */
  function guessRoles(toks) {
    const lw = toks.map(t => lc(t.w)), n = lw.length;
    const range = (a, b) => { const r = []; for (let i = Math.max(0, a); i < Math.min(n, b); i++) r.push(i); return r; };
    const finiteFrom = (a, b = n) => { for (let i = a; i < b; i++) if (isFinite(lw[i]) && !isIng(lw[i])) return i; return -1; };
    const verbAt = i => (isModal(lw[i]) && i + 1 < n ? [i, i + 1] : [i]);
    const out = {};
    // simple
    let f = finiteFrom(1);
    if (f < 0) f = Math.min(n - 1, isD(lw[0]) ? 2 : 1);
    const sv = verbAt(f);
    out.simple = { subject: range(0, f), verb: sv, rest: range(sv[sv.length - 1] + 1, n) };
    const ing = lw.findIndex(isIng);
    let best = 'simple';
    if (ing >= 0) {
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
        const v = verbAt(fin);
        adj = { ing: [0], ingRest: range(1, end + 1), subject: range(end + 1, fin), verb: v, rest: range(v[v.length - 1] + 1, n) };
        if (best === 'simple') best = 'adjunct';
      } else {
        const c = toks.findIndex((t, i) => i >= ing && t.comma);
        let fin = finiteFrom(c >= 0 ? c + 1 : ing + 1);
        if (fin < 0) fin = n - 1;
        const v = verbAt(fin);
        adj = { subject: range(0, ing), ing: [ing], ingRest: range(ing + 1, c >= 0 ? c + 1 : fin), verb: v, rest: range(v[v.length - 1] + 1, n) };
        if (best === 'simple') best = toks[ing - 1].comma ? 'adjunct' : 'relative';
      }
      out.adjunct = adj;
      out.relative = JSON.parse(JSON.stringify(adj));
    }
    // templates that do not fit get the simple guess as a start
    for (const t of GT.TEMPLATES) if (!out[t.id]) {
      const s = out.simple, r = { subject: s.subject.slice(), rest: s.rest.slice() };
      if (t.roles.includes('verb')) r.verb = s.verb.slice();
      if (ing >= 0 && t.roles.includes('ing')) { r.ing = [ing]; for (const k in r) if (k !== 'ing') r[k] = r[k].filter(i => i !== ing); }
      out[t.id] = r;
    }
    return { best, roles: out };
  }

  Object.assign(GT, { parseCat, suggestLabels, tokens, flatTree, guessLabel, guessRoles, buildTemplate, verbParts, isIng });
})(typeof window !== 'undefined' ? (window.GT = window.GT || {}) : (globalThis.GT = globalThis.GT || {}));
