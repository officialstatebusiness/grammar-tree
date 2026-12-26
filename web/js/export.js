/* Grammar Tree — trees for other tools.
 *
 *   GT.toForest(doc, style)    the tree as LaTeX code for the forest package (a ready-to-paste snippet)
 *   GT.importBrackets(text)    a tree copied from another tool, as this app's bracket text:
 *                              (S (NP (DT the) (NN dog)) (VP (VBD barked)))   treebank parentheses
 *                              [.S [.NP the dog ] ]                           labels written with a dot
 *                              anything else (this app's own brackets) comes back unchanged
 */
(function (GT) {
  'use strict';

  // ------------------------------------------------------------------ LaTeX
  const TEX_CHAR = { '\\': '\\textbackslash{}', '{': '\\{', '}': '\\}', '&': '\\&', '%': '\\%', '$': '\\$', '#': '\\#', '_': '\\_',
    '~': '\\textasciitilde{}', '^': '\\textasciicircum{}', '<': '\\textless{}', '>': '\\textgreater{}', '|': '\\textbar{}',
    '′': "$'$", '″': "$''$", 'Ø': '$\\emptyset$', '∅': '$\\emptyset$', '−': '$-$', '→': '$\\rightarrow$', '←': '$\\leftarrow$',
    '↑': '$\\uparrow$', '↓': '$\\downarrow$', '≠': '$\\neq$', '≤': '$\\leq$', '≥': '$\\geq$', '·': '$\\cdot$', 'ς': '$\\varsigma$' };
  ('α alpha β beta γ gamma δ delta ε epsilon ζ zeta η eta θ theta ι iota κ kappa λ lambda μ mu ν nu ξ xi π pi ρ rho σ sigma τ tau ' +
    'υ upsilon φ phi χ chi ψ psi ω omega Γ Gamma Δ Delta Θ Theta Λ Lambda Ξ Xi Π Pi Σ Sigma Υ Upsilon Φ Phi Ψ Psi Ω Omega')
    .split(' ').forEach((v, i, a) => { if (i % 2 === 0) TEX_CHAR[v] = '$\\' + a[i + 1] + '$'; });
  const texEscape = s => [...String(s)].map(ch => TEX_CHAR[ch] !== undefined ? TEX_CHAR[ch] : ch).join('');

  /** The tree as code for the LaTeX forest package. style: the tree's style (italic words, lines to words, direction…). */
  GT.toForest = function (doc, styleIn) {
    const st = GT.cleanStyle ? GT.cleanStyle(styleIn) : Object.assign({ italicWords: true }, styleIn);
    const rtl = st.direction === 'rtl';
    const need = { strike: false, colour: false, roof: false };

    // one line of runs → LaTeX
    function tex(runs, italic) {
      let out = '', box = '';
      const one = r => {
        let t = texEscape(r.sc ? r.t.toLowerCase() : r.t);
        if (!t) return '';
        if (r.sc) t = '\\textsc{' + t + '}';
        if (GT.runItalic ? GT.runItalic(r, italic) : italic) t = '\\textit{' + t + '}';
        if (r.b) t = '\\textbf{' + t + '}';
        if (r.u) t = '\\underline{' + t + '}';
        if (r.s) { t = '\\sout{' + t + '}'; need.strike = true; }
        if (r.sub) t = '\\textsubscript{' + t + '}';
        if (r.sup) t = '\\textsuperscript{' + t + '}';
        if (r.c) { t = '\\textcolor[HTML]{' + r.c.slice(1).toUpperCase() + '}{' + t + '}'; need.colour = true; }
        return t;
      };
      for (const r of runs) {
        if (r.box) { box += one(r); continue; }
        if (box) { out += '\\fbox{' + box + '}'; box = ''; }
        out += one(r);
      }
      return out + (box ? '\\fbox{' + box + '}' : '');
    }
    // a node's text: the first line, then the smaller lines under it
    const stack = lines => lines.map((l, i) => i ? '{\\footnotesize ' + l + '}' : l).join('\\\\');
    // forest reads [ ] , = itself, so text with those (or with a line break) goes inside braces
    const content = t => (/[\[\],=]|\\\\/.test(t) || !t ? '{' + t + '}' : t);

    // names for the pieces that arrows point at
    const used = new Set();
    (doc.arrows || []).forEach(a => { used.add(a.from); used.add(a.to); });
    const names = {}, taken = new Set(), order = {};
    let count = 0;
    const nameFor = id => {
      let base = String(id).replace(/[^A-Za-z0-9]/g, '') || 'n', n = base, k = 2;
      if (/^[0-9]/.test(n)) n = base = 'n' + base;
      while (taken.has(n)) n = base + k++;
      taken.add(n);
      return n;
    };

    function wordLeaf(nd) {
      const pieces = nd.words.map(w => {
        let italic = st.italicWords && !GT.isUpright(w.text);
        if (w.text.startsWith('~')) italic = !st.italicWords;
        return { lines: GT.markupLines(w.text.replace(/^~/, ''), false), italic, join: w.join, id: w.id };
      });
      const rows = Math.max(...pieces.map(p => p.lines.length));
      const lines = [];
      for (let li = 0; li < rows; li++) {
        let t = '';
        const seq = rtl ? pieces.slice().reverse() : pieces;
        seq.forEach((p, k) => {
          const piece = p.lines[li] ? tex(p.lines[li], li ? false : p.italic) : '';
          const gap = k && (li || !(rtl ? seq[k - 1].join : p.join)) && piece && t ? ' ' : '';
          t += gap + piece;
        });
        lines.push(t);
      }
      const opts = [];
      let name = '';
      for (const p of pieces) if (p.id && used.has(p.id)) { name = name || nameFor(p.id); names[p.id] = name; order[p.id] = count; }
      count++;
      if (name) opts.push('name=' + name);
      if (nd.label && nd.triangle) { opts.push('roof'); need.roof = true; }
      if (st.alignWords) opts.push('tier=word');
      else if (nd.label && !nd.triangle && !st.wordLines) opts.push('no edge');
      return '[' + [content(stack(lines))].concat(opts).join(', ') + ']';
    }
    function node(nd, ind) {
      if (!nd.label) return ind + wordLeaf(nd);
      const opts = [];
      if (nd.id && used.has(nd.id)) { names[nd.id] = nameFor(nd.id); order[nd.id] = count; opts.push('name=' + names[nd.id]); }
      const head = '[' + [content(stack(GT.markupLines(nd.label, true).map(l => tex(l, false))))].concat(opts).join(', ');
      if (!nd.kids.length) return ind + head + (nd.words.length ? ' ' + wordLeaf(nd) : '') + ']';
      const kids = rtl ? nd.kids.slice().reverse() : nd.kids;
      return ind + head + '\n' + kids.map(k => node(k, ind + '  ')).join('\n') + '\n' + ind + ']';
    }
    const tree = node(doc.root, '');

    const draws = [];
    for (const a of doc.arrows || []) {
      const from = names[a.from], to = names[a.to];
      if (!from || !to) continue;
      const line = a.style === 'solid' ? '' : a.style === 'dotted' ? ',dotted' : ',dashed';
      // as on screen: out from under the first piece, into the side of the second; "over" curves above the words
      const path = a.over ? `(${from}.north) to[out=north,in=north] (${to}.north)`
        : (order[a.to] > order[a.from]) !== rtl ? `(${from}.south) to[out=south,in=west] (${to}.west)`
          : `(${from}) to[out=south west,in=south] (${to})`;
      draws.push(`\\draw[->${line}] ${path};`);
    }

    const out = ['% A syntax tree for LaTeX. Put \\usepackage{forest} in the preamble.'];
    if (need.roof) out.push('% The triangles (roof) need the linguistics part: \\usepackage[linguistics]{forest}');
    if (need.strike) out.push('% Struck-through text needs \\usepackage[normalem]{ulem}');
    if (need.colour) out.push('% Coloured text needs \\usepackage{xcolor}');
    out.push('\\begin{forest}', 'for tree={parent anchor=south, child anchor=north, align=center}', tree, ...draws, '\\end{forest}');
    if (doc.caption) out.push('% Caption: ' + GT.markupFlat(doc.caption, false).map(r => r.t).join('').replace(/\s+/g, ' '));
    return out.join('\n') + '\n';
  };

  // ------------------------------------------------------------------ trees from other tools
  const PAREN_WORDS = { '-LRB-': '(', '-RRB-': ')', '-LSB-': '[', '-RSB-': ']', '-LCB-': '{', '-RCB-': '}' };
  /** Text from another tool, shown as typed: every sign this app reads specially gets a backslash. */
  function literal(t, isLabel) {
    t = PAREN_WORDS[t] || t;
    let out = t.replace(/[\\\[\]{}_]/g, '\\$&');
    if (isLabel) out = out.replace(/'/g, '’');                  // an apostrophe in a label would turn into the bar prime
    else if (/^[\^~]/.test(out) || /^\+./.test(out)) out = '\\' + out;   // a leading ^ ~ + mean triangle, italics, join
    return out;
  }
  function fromParens(s) {
    let i = 0;
    const n = s.length;
    const ws = () => { while (i < n && /\s/.test(s[i])) i++; };
    const atom = () => { let t = ''; while (i < n && !/[\s()]/.test(s[i])) t += s[i++]; return t; };
    function read() {
      const start = i;
      i++; ws();
      const label = s[i] === '(' || s[i] === ')' ? '' : atom();
      const kids = [];
      for (;;) {
        ws();
        if (i >= n) throw new GT.ParseError('This ( is never closed with )', start);
        if (s[i] === ')') { i++; break; }
        kids.push(s[i] === '(' ? read() : atom());
      }
      return { label, kids };
    }
    const tops = [];
    for (ws(); i < n; ws()) {
      if (s[i] === '(') tops.push(read());
      else if (s[i] === ')') throw new GT.ParseError('One ) too many', i);
      else atom();                                              // loose text between trees is left out
    }
    const emit = nd => {
      if (typeof nd === 'string') return literal(nd, false);
      // a pair of parentheses with no label around one tree (a file's outer wrapper) is taken off
      if (!nd.label && nd.kids.length === 1 && typeof nd.kids[0] !== 'string') return emit(nd.kids[0]);
      return '[' + (nd.label ? literal(nd.label, true) : 'ROOT') + (nd.kids.length ? ' ' + nd.kids.map(emit).join(' ') : '') + ']';
    };
    let text = tops.length === 1 ? emit(tops[0]) : '[ROOT ' + tops.map(emit).join(' ') + ']';
    if (text[0] !== '[') text = '[ROOT ' + text + ']';
    try { return GT.serialize(GT.parse(text)); } catch (e) { return text + '\n'; }
  }
  GT.importBrackets = function (text) {
    const src = String(text || '').replace(/^\uFEFF/, ''), t = src.trim();
    if (t[0] === '(') return fromParens(t);
    if (t[0] === '[' && /\[\.[^\s\]]/.test(t)) return src.replace(/\[\.(?=[^\s\]])/g, '[');
    return src;
  };
})(typeof window !== 'undefined' ? (window.GT = window.GT || {}) : (globalThis.GT = globalThis.GT || {}));
