/* Grammar Tree — the document model: reading and writing labelled brackets.
 *
 * Text format (all of it is plain text, so a tree can be typed, pasted or kept in notes):
 *
 *   [CP [C′ [C Ø] [TP [NP [D the] [N dog]] [T′ [T -ed@t1] [VP [V′ [V slip@v1]]]]]]]
 *   -> t1 v1                 an arrow from the piece tagged @t1 to the piece tagged @v1
 *   -> t1 v1 solid bend=0.8  options: solid / dashed, how far the curve dips
 *   caption: Surface form: The bird sang.
 *   # a line starting with # is a note and is not drawn
 *
 * Inside brackets
 *   [Label words…]   a head with its word(s) underneath
 *   NP_i  TP_{[-fin]}  subscripts (one character, or everything in braces)
 *   T' or T′         the bar prime (T'' gives a double bar)
 *   \0 or Ø          the empty symbol; \theta \alpha … Greek letters
 *   word@id          tag a word (or a label: [NP@n1 …]) so an arrow can point at it
 *   be +ing          a piece starting with + joins the piece before it with no space
 *   ^the farm cat    a triangle over the words (optional shorthand)
 *   ~word            switch italic off (or on) for one word
 */
(function (GT) {
  'use strict';

  const GREEK = { alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', theta: 'θ', lambda: 'λ', mu: 'μ',
    pi: 'π', sigma: 'σ', tau: 'τ', phi: 'φ', psi: 'ψ', omega: 'ω', Sigma: 'Σ', Phi: 'Φ', Delta: 'Δ', Theta: 'Θ',
    Lambda: 'Λ', Pi: 'Π', Omega: 'Ω', emptyset: 'Ø', null: 'Ø', O: 'Ø', 0: 'Ø', bar: '′' };

  // ------------------------------------------------------------------ inline markup → runs
  /** Turn raw label/word text into runs [{t, sub}] ready to draw. isLabel turns ' into the bar prime. */
  function markup(raw, isLabel) {
    let s = raw.replace(/\\([A-Za-z]+|0)/g, (m, k) => GREEK[k] !== undefined ? GREEK[k] : m);
    if (isLabel) s = s.replace(/''/g, '″').replace(/'/g, '′');
    const runs = [];
    let i = 0, cur = '';
    const push = (t, sub) => { if (!t) return; const last = runs[runs.length - 1]; if (last && last.sub === sub) last.t += t; else runs.push({ t, sub }); };
    while (i < s.length) {
      const c = s[i];
      if (c === '\\' && i + 1 < s.length) { cur += s[i + 1]; i += 2; continue; }
      if (c === '_' && i + 1 < s.length) {
        push(cur, false); cur = '';
        if (s[i + 1] === '{') {
          let depth = 1, j = i + 2, t = '';
          while (j < s.length && depth) { if (s[j] === '{') depth++; else if (s[j] === '}') { depth--; if (!depth) break; } t += s[j]; j++; }
          push(t, true); i = j + 1;
        } else {
          // a plain subscript runs to the end of the letters/digits (NP_i, t_12)
          let j = i + 1, t = '';
          while (j < s.length && /[A-Za-z0-9]/.test(s[j])) { t += s[j]; j++; }
          if (!t) { t = s[i + 1]; j = i + 2; }
          push(t, true); i = j;
        }
        continue;
      }
      cur += c; i++;
    }
    push(cur, false);
    return runs.length ? runs : [{ t: '', sub: false }];
  }
  function plain(raw, isLabel) { return markup(raw, isLabel).map(r => r.t).join(''); }

  const UPRIGHT = new Set(['PRO', 'pro', 'Ø', '∅', 't', 'e', 'ec']);
  /** Whether a word is drawn upright even when words are italic (PRO, Ø, traces). */
  function isUpright(raw) {
    const p = plain(raw.replace(/^~/, ''), false);
    const base = markup(raw.replace(/^~/, ''), false)[0].t;
    return UPRIGHT.has(base) || UPRIGHT.has(p);
  }

  // ------------------------------------------------------------------ tokens
  function splitId(tok) {
    const m = /^(.*[^@])@([A-Za-z0-9_\-]+)$/.exec(tok);
    return m ? { text: m[1], id: m[2] } : { text: tok, id: '' };
  }

  class ParseError extends Error { constructor(msg, pos) { super(msg); this.pos = pos; } }

  /** Read the bracket part. Returns the root node. */
  function parseBrackets(src, offset) {
    let i = 0;
    const n = src.length;
    const ws = () => { while (i < n && /\s/.test(src[i])) i++; };
    const token = () => {
      let t = '', brace = 0;
      while (i < n) {
        const c = src[i];
        if (c === '\\' && i + 1 < n) { t += c + src[i + 1]; i += 2; continue; }
        if (c === '{') brace++;
        else if (c === '}') brace = Math.max(0, brace - 1);
        else if (!brace && (c === '[' || c === ']' || /\s/.test(c))) break;
        t += c; i++;
      }
      return t;
    };
    function node() {
      const start = i;
      i++; // [
      ws();
      if (src[i] === ']' || src[i] === '[' || i >= n) throw new ParseError('A bracket needs a label right after [', offset + start);
      const lab = splitId(token());
      const nd = { label: lab.text, id: lab.id, kids: [], words: [], triangle: false };
      Object.defineProperty(nd, '_s', { value: offset + start, enumerable: false, writable: true });
      const loose = [];
      for (;;) {
        ws();
        if (i >= n) throw new ParseError('This [' + lab.text + ' is never closed with ]', offset + start);
        const c = src[i];
        if (c === ']') { i++; Object.defineProperty(nd, '_e', { value: offset + i, enumerable: false, writable: true }); break; }
        if (c === '[') { flushLoose(nd, loose); nd.kids.push(node()); continue; }
        const tStart = i;
        const t = token();
        if (!t) throw new ParseError('Unexpected character', offset + tStart);
        loose.push(t);
      }
      if (nd.kids.length) flushLoose(nd, loose);
      else setWords(nd, loose);
      return nd;
    }
    ws();
    if (src[i] !== '[') throw new ParseError(i >= n ? 'Type a tree, for example [NP [D the] [N dog]]' : 'A tree starts with [', offset + i);
    const root = node();
    ws();
    if (i < n) throw new ParseError(src[i] === ']' ? 'One ] too many' : 'Only one tree per document: wrap them in one more bracket', offset + i);
    return root;
  }
  function setWords(nd, toks) {
    if (toks.length && toks[0].startsWith('^')) { nd.triangle = true; toks[0] = toks[0].slice(1); if (!toks[0]) toks.shift(); }
    nd.words = toks.map(t => { const s = splitId(t); const join = s.text.startsWith('+') && s.text.length > 1; return { text: s.text, id: s.id, join }; });
  }
  // words mixed in with child brackets become bare word children (no label)
  function flushLoose(nd, loose) {
    if (!loose.length) return;
    for (const t of loose.splice(0)) { const c = { label: '', id: '', kids: [], words: [], triangle: false }; setWords(c, [t]); nd.kids.push(c); }
  }

  /** Read a whole document text: tree + arrow and caption lines. Throws ParseError. */
  function parse(text) {
    const arrows = [];
    let caption = '';
    const lines = text.split('\n');
    let pos = 0;
    const treeParts = [];
    for (const line of lines) {
      const t = line.trim();
      if (t.startsWith('#')) { treeParts.push(' '.repeat(line.length)); }
      else if (t.startsWith('->')) {
        const bits = t.slice(2).trim().split(/\s+/);
        if (bits.length < 2 || !bits[1]) throw new ParseError('An arrow line needs two tags: -> from to', pos);
        const a = { from: bits[0].replace(/^@/, ''), to: bits[1].replace(/^@/, ''), style: 'dashed', bend: 1 };
        for (const b of bits.slice(2)) {
          if (b === 'solid' || b === 'dashed' || b === 'dotted') a.style = b;
          else if (/^bend=/.test(b)) a.bend = Math.max(0, Math.min(4, parseFloat(b.slice(5)) || 0));
          else if (b === 'over') a.over = true;
        }
        arrows.push(a);
        treeParts.push(' '.repeat(line.length));
      } else if (/^caption\s*:/i.test(t)) {
        caption = t.replace(/^caption\s*:\s*/i, '');
        treeParts.push(' '.repeat(line.length));
      } else treeParts.push(line);
      pos += line.length + 1;
    }
    const root = parseBrackets(treeParts.join('\n'), 0);
    const ids = collectIds(root);
    for (const a of arrows) {
      if (!ids.has(a.from)) throw new ParseError('Arrow: no piece is tagged @' + a.from, text.indexOf('-> ' + a.from));
      if (!ids.has(a.to)) throw new ParseError('Arrow: no piece is tagged @' + a.to, text.indexOf(a.to, text.indexOf('->')));
    }
    return { root, arrows, caption };
  }
  function collectIds(root, set = new Set()) {
    if (root.id) set.add(root.id);
    root.words.forEach(w => w.id && set.add(w.id));
    root.kids.forEach(k => collectIds(k, set));
    return set;
  }

  // ------------------------------------------------------------------ writing text back
  /** Make typed text safe inside brackets: [ and ] (and braces that do not pair up) get a backslash, and so does a
   *  backslash at the very end. Text that is already safe comes back unchanged, so this can run on every edit. */
  function escapeText(t) {
    t = String(t || '');
    let out = '', depth = 0, unpaired = false;
    for (let i = 0; i < t.length; i++) {
      if (t[i] === '\\' && i + 1 < t.length) { i++; continue; }
      if (t[i] === '{') depth++; else if (t[i] === '}' && --depth < 0) unpaired = true;
    }
    if (depth) unpaired = true;
    for (let i = 0; i < t.length; i++) {
      const c = t[i];
      if (c === '\\') { out += i + 1 < t.length ? c + t[++i] : '\\\\'; continue; }
      out += c === '[' || c === ']' || (unpaired && (c === '{' || c === '}')) ? '\\' + c : c;
    }
    return out;
  }
  function cleanLabel(s) { return escapeText((s || '').trim().replace(/\s+/g, '-')) || 'X'; }
  function wordsText(nd) {
    return (nd.triangle ? '^' : '') + nd.words.map(w => w.text + (w.id ? '@' + w.id : '')).join(' ');
  }
  function flat(nd) {
    if (!nd.label) return wordsText(nd);
    const head = '[' + nd.label + (nd.id ? '@' + nd.id : '');
    if (!nd.kids.length) return head + (nd.words.length ? ' ' + wordsText(nd) : '') + ']';
    return head + ' ' + nd.kids.map(flat).join(' ') + ']';
  }
  function pretty(nd, ind) {
    const f = flat(nd);
    if (!nd.kids.length || f.length + ind.length <= 64) return ind + f;
    // keep head children (one-line leaves) on the first line, put phrases on their own lines
    const head = '[' + nd.label + (nd.id ? '@' + nd.id : '');
    let out = ind + head;
    let i = 0;
    while (i < nd.kids.length && !nd.kids[i].kids.length && (out.length + flat(nd.kids[i]).length) < 64) out += ' ' + flat(nd.kids[i++]);
    // a word on its own (no label) stays on the line before it, so a word such as #1 or -> is never read as a note or an arrow
    for (; i < nd.kids.length; i++) out += !nd.kids[i].label && !nd.kids[i].kids.length ? ' ' + flat(nd.kids[i]) : '\n' + pretty(nd.kids[i], ind + '  ');
    return out + ']';
  }
  function serialize(doc) {
    let s = pretty(doc.root, '');
    for (const a of doc.arrows) {
      s += '\n-> ' + a.from + ' ' + a.to + (a.style && a.style !== 'dashed' ? ' ' + a.style : '') + (a.bend !== undefined && a.bend !== 1 ? ' bend=' + (+a.bend.toFixed(2)) : '') + (a.over ? ' over' : '');
    }
    if (doc.caption) s += '\ncaption: ' + String(doc.caption).replace(/\s*\n\s*/g, ' ');
    return s + '\n';
  }

  // ------------------------------------------------------------------ tree helpers (paths are lists of child indexes)
  function at(root, path) { let n = root; for (const k of path) { n = n && n.kids[k]; } return n; }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function nextId(doc, prefix) {
    const ids = collectIds(doc.root);
    let k = 1;
    while (ids.has(prefix + k)) k++;
    return prefix + k;
  }

  Object.assign(GT, { markup, plain, isUpright, parse, serialize, flat, cleanLabel, escapeText, ParseError, at, clone, nextId, collectIds, splitId, setWords });
})(typeof window !== 'undefined' ? (window.GT = window.GT || {}) : (globalThis.GT = globalThis.GT || {}));
