/* Grammar Tree — the document model: reading and writing labelled brackets.
 *
 * Text format (all of it is plain text, so a tree can be typed, pasted or kept in notes):
 *
 *   [CP [C′ [C Ø] [TP [NP [D the] [N dog]] [T′ [T -ed@t1] [VP [V′ [V slip@v1]]]]]]]
 *   -> t1 v1                 an arrow from the piece tagged @t1 to the piece tagged @v1
 *   -> t1 v1 solid bend=0.8  options: solid / dashed, how far the curve dips
 *   caption: Surface form: The dog slipped.
 *   # a line starting with # is a note and is not drawn
 *
 * Inside brackets
 *   [Label words…]   a head with its word(s) underneath
 *   NP_i  TP_{[-fin]}  subscripts (one character, or everything in braces)
 *   T' or T′         the bar prime (T'' gives a double bar)
 *   \0 or Ø          the empty symbol; \theta \alpha … Greek letters
 *   word@id          tag a word (or a label: [NP@n1 …]) so an arrow can point at it
 *   be +ing          a piece starting with + joins the piece before it with no space
 *   ^the show dog    a triangle over the words (off by default in this app's style, but available)
 *   ~word            switch italic off (or on) for one word
 *   \b{…} \s{…} \u{…} \sc{…} \box{…}   bold, struck through (a moved copy), underlined, small capitals, a box
 *   \c{red}{…}       colour: red blue green orange purple gray, or #rrggbb
 *   x^{2}            raised text (not at the start of a piece: a leading ^ is the triangle)
 *   T\n[past]        \n starts a second, smaller line under a label (features) or a word (a gloss);
 *   gato\n{the cat}  with braces the second line may have spaces
 */
(function (GT) {
  'use strict';

  const GREEK = { alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', theta: 'θ', lambda: 'λ', mu: 'μ',
    pi: 'π', sigma: 'σ', tau: 'τ', phi: 'φ', psi: 'ψ', omega: 'ω', Sigma: 'Σ', Phi: 'Φ', Delta: 'Δ', Theta: 'Θ',
    Lambda: 'Λ', Pi: 'Π', Omega: 'Ω', emptyset: 'Ø', null: 'Ø', O: 'Ø', 0: 'Ø', bar: '′' };

  // ------------------------------------------------------------------ inline markup → runs
  // Colours come from a file someone else may have made and are written into the drawing: only these get through.
  const PALETTE = { red: '#c62828', blue: '#1558b0', green: '#2e7d32', orange: '#c75b00', purple: '#6a1b9a', gray: '#666666', grey: '#666666' };
  const COLOUR_NAMES = ['red', 'blue', 'green', 'orange', 'purple', 'gray'];
  function colour(name) {
    name = String(name).trim();
    if (Object.prototype.hasOwnProperty.call(PALETTE, name)) return PALETTE[name];
    return /^#[0-9a-fA-F]{6}$/.test(name) ? name.toLowerCase() : '';
  }
  const STYLE_KEYS = ['b', 's', 'u', 'sc', 'sup', 'c', 'box'];
  const WRAP = /^\\(box|sc|b|s|u|c)\{/;
  /** Where the } is that closes the { at s[i] (a backslash hides the next character), or -1. */
  function closing(s, i) {
    let depth = 0;
    for (let j = i; j < s.length; j++) {
      if (s[j] === '\\') { j++; continue; }
      if (s[j] === '{') depth++; else if (s[j] === '}' && !--depth) return j;
    }
    return -1;
  }
  function addRun(out, t, sub, st) {
    if (!t) return;
    if (st.sc) {
      // small capitals: the small letters become capitals drawn smaller
      let i = 0;
      const chars = [...t], rest = Object.assign({}, st, { sc: false });
      while (i < chars.length) {
        const small = ch => ch.toUpperCase() !== ch && ch.toUpperCase().length === ch.length;
        const sm = small(chars[i]);
        let j = i, piece = '';
        while (j < chars.length && small(chars[j]) === sm) piece += sm ? chars[j++].toUpperCase() : chars[j++];
        addPlain(out, piece, sub, sm ? st : rest);
        i = j;
      }
    } else addPlain(out, t, sub, st);
  }
  function addPlain(out, t, sub, st) {
    const r = { t, sub: sub && !st.sup };
    for (const k of STYLE_KEYS) if (st[k]) r[k] = st[k];
    const last = out[out.length - 1];
    if (last && !last.br && last.sub === r.sub && STYLE_KEYS.every(k => last[k] === r[k])) last.t += t; else out.push(r);
  }
  /** Read s into out: runs {t, sub, b, s, u, sc, sup, c, box} (only the styles that are on) and {br} line breaks. */
  function scan(s, st, out, top) {
    let i = 0, cur = '';
    const flush = () => { addRun(out, cur, false, st); cur = ''; };
    while (i < s.length) {
      const c = s[i];
      if (c === '\\' && i + 1 < s.length) {
        const m = WRAP.exec(s.slice(i, i + 5));
        if (m) {
          let open = i + 1 + m[1].length, end = closing(s, open), val = true;
          if (end > 0 && m[1] === 'c') {
            val = colour(s.slice(open + 1, end));
            open = end + 1;
            end = s[open] === '{' ? closing(s, open) : -1;
          }
          if (end > 0) {
            flush();
            scan(s.slice(open + 1, end), val ? Object.assign({}, st, { [m[1]]: val }) : st, out, false);
            i = end + 1; continue;
          }
        }
        if (s[i + 1] === 'n') {
          flush(); out.push({ br: true });
          const end = s[i + 2] === '{' ? closing(s, i + 2) : -1;
          if (end > 0) { scan(s.slice(i + 3, end), st, out, false); i = end + 1; } else i += 2;
          continue;
        }
        cur += s[i + 1]; i += 2; continue;
      }
      if (c === '^' && s[i + 1] === '{' && (i > 0 || !top)) {
        const end = closing(s, i + 1);
        if (end > 0) { flush(); scan(s.slice(i + 2, end), Object.assign({}, st, { sup: true }), out, false); i = end + 1; continue; }
      }
      if (c === '_' && i + 1 < s.length) {
        flush();
        if (s[i + 1] === '{') {
          let depth = 1, j = i + 2, t = '';
          while (j < s.length && depth) { if (s[j] === '{') depth++; else if (s[j] === '}') { depth--; if (!depth) break; } t += s[j]; j++; }
          addRun(out, t, true, st); i = j + 1;
        } else {
          // a plain subscript runs to the end of the letters/digits (NP_i, t_12)
          let j = i + 1, t = '';
          while (j < s.length && /[A-Za-z0-9]/.test(s[j])) { t += s[j]; j++; }
          if (!t) { t = s[i + 1]; j = i + 2; }
          addRun(out, t, true, st); i = j;
        }
        continue;
      }
      cur += c; i++;
    }
    flush();
  }
  /** Turn raw label/word text into lines of runs ready to draw. isLabel turns ' into the bar prime.
   *  The first line is the label or the word; the lines after it (\n) are drawn smaller underneath. */
  function markupLines(raw, isLabel) {
    let s = String(raw).replace(/\\([A-Za-z]+|0)/g, (m, k) => GREEK[k] !== undefined ? GREEK[k] : m);
    if (isLabel) s = s.replace(/''/g, '″').replace(/'/g, '′');
    const out = [];
    scan(s, {}, out, true);
    const lines = [[]];
    for (const r of out) { if (r.br) lines.push([]); else lines[lines.length - 1].push(r); }
    return lines.map(l => l.length ? l : [{ t: '', sub: false }]);
  }
  /** The runs [{t, sub, …}] of the first line. */
  function markup(raw, isLabel) { return markupLines(raw, isLabel)[0]; }
  /** Every line as one row of runs with a space between (the caption has one line only). */
  function markupFlat(raw, isLabel) {
    const out = [];
    markupLines(raw, isLabel).forEach((l, i) => { if (i) addPlain(out, ' ', false, {}); l.forEach(r => { if (r.t) out.push(r); }); });
    return out.length ? out : [{ t: '', sub: false }];
  }

  // ---- changing the style of a label or a word from a menu: the text is wrapped in \b{…} and so on
  /** Where the first line of raw text ends: the place of the first \n outside braces (or the length). */
  function lineEnd(raw) {
    let depth = 0;
    for (let i = 0; i < raw.length; i++) {
      if (raw[i] === '\\') { if (!depth && raw[i + 1] === 'n') return i; i++; continue; }
      if (raw[i] === '{') depth++; else if (raw[i] === '}') depth = Math.max(0, depth - 1);
    }
    return raw.length;
  }
  function peel(text) {
    const wraps = [];
    for (;;) {
      const m = WRAP.exec(text.slice(0, 5)); if (!m) break;
      let open = 1 + m[1].length, end = closing(text, open), v = true;
      if (end > 0 && m[1] === 'c') { v = text.slice(open + 1, end); open = end + 1; end = text[open] === '{' ? closing(text, open) : -1; }
      if (end !== text.length - 1) break;
      wraps.push({ k: m[1], v });
      text = text.slice(open + 1, end);
    }
    return { wraps, core: text };
  }
  function parts(raw, isWord) {
    raw = String(raw || '');
    const pre = isWord ? (/^(~|\+(?=.))/.exec(raw) || [''])[0] : '';
    const end = lineEnd(raw);
    return Object.assign({ pre, tail: raw.slice(end) }, peel(raw.slice(pre.length, end)));
  }
  /** The styles around the first line of a label or a word: {b: true, c: 'red', …}; under: its second line, as typed. */
  function styleOf(raw, isWord) {
    const p = parts(raw, isWord), o = {};
    p.wraps.forEach(w => { o[w.k] = w.v; });
    let under = p.tail.slice(2);
    if (under[0] === '{' && closing(under, 0) === under.length - 1) under = under.slice(1, -1);
    o.under = under;
    return o;
  }
  /** Switch one style of a label or a word: restyle('NP', 'b') → '\b{NP}' and back; restyle(x, 'c', 'red') sets a colour
   *  ('' takes it off); restyle(x, 'under', 'past') sets the line under it ('' takes it off). isWord keeps a leading ~ or + outside. */
  function restyle(raw, key, value, isWord) {
    const p = parts(raw, isWord);
    if (key === 'under') {
      const v = escapeText(String(value || '').trim().replace(/\s+/g, ' '));
      p.tail = v ? '\\n{' + v + '}' : '';
    } else {
      const had = p.wraps.some(w => w.k === key);
      p.wraps = p.wraps.filter(w => w.k !== key);
      if (key === 'c') { if (value && colour(value)) p.wraps.unshift({ k: 'c', v: String(value).trim() }); }
      else if (value === undefined ? !had : value) p.wraps.unshift({ k: key, v: true });
    }
    if (!p.core) return String(raw || '');
    return p.pre + p.wraps.reduceRight((inner, w) => '\\' + w.k + (w.k === 'c' ? '{' + w.v + '}' : '') + '{' + inner + '}', p.core) + p.tail;
  }
  /** Typed words → pieces: split at spaces, but not inside braces (\b{the dog} is one piece). */
  function splitWords(text) {
    text = String(text || '').trim();
    if (!text) return [];
    let depth = 0, paired = true;
    for (let i = 0; i < text.length; i++) {
      if (text[i] === '\\') { i++; continue; }
      if (text[i] === '{') depth++; else if (text[i] === '}' && --depth < 0) paired = false;
    }
    if (depth || !paired) return text.split(/\s+/);
    const out = [];
    let cur = '';
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (c === '\\' && i + 1 < text.length) { cur += c + text[++i]; continue; }
      if (c === '{') depth++; else if (c === '}') depth--;
      if (!depth && /\s/.test(c)) { if (cur) out.push(cur); cur = ''; continue; }
      cur += c;
    }
    if (cur) out.push(cur);
    return out;
  }
  function plain(raw, isLabel) { return markup(raw, isLabel).map(r => r.t).join(''); }

  const UPRIGHT = new Set(['PRO', 'pro', 'Ø', '∅', 't', 'e', 'ec', 'Op', 'OP']);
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

  Object.assign(GT, { markup, markupLines, markupFlat, colour, COLOUR_NAMES, styleOf, restyle, splitWords, plain, isUpright, parse, serialize, flat, cleanLabel, escapeText, ParseError, at, clone, nextId, collectIds, splitId, setWords });
})(typeof window !== 'undefined' ? (window.GT = window.GT || {}) : (globalThis.GT = globalThis.GT || {}));
