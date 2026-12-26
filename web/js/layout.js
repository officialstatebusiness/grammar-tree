/* Grammar Tree — placing the nodes.
 *
 * A "tidy" layout written for this app: every subtree keeps its outline (the leftmost and rightmost point it
 * uses on each row), and neighbouring subtrees slide together until their outlines are one gap apart. Rows come
 * in halves: row 2d holds the labels at depth d, row 2d+1 holds the words hanging under a head and the middle of
 * every branch line, so a line never cuts through a word. Parents sit centred over their first and last child.
 */
(function (GT) {
  'use strict';

  GT.FONTS = {
    'Times New Roman': '"Times New Roman", Tinos, "Liberation Serif", Times, serif',
    'Georgia': 'Georgia, "DejaVu Serif", serif',
    'Palatino': 'Palatino, "Palatino Linotype", "TeX Gyre Pagella", serif',
    'Helvetica': 'Helvetica, Arial, "Liberation Sans", sans-serif',
    'System': '-apple-system, BlinkMacSystemFont, "Segoe UI", Ubuntu, sans-serif',
  };
  // what the Font menu shows; the keys above stay as they are because saved .gtree files store them
  GT.FONT_NAMES = { 'Times New Roman': 'Classic serif', 'Georgia': 'Book serif', 'Palatino': 'Old-style serif', 'Helvetica': 'Sans serif', 'System': 'System' };
  GT.DEFAULT_STYLE = {
    font: 'Times New Roman', size: 15, levelGap: 44, wordGap: 22, siblingGap: 18,
    italicWords: true, wordLines: false, lineWidth: 0.9, margin: 24, showCaption: true, spacing: 'even',
    alignWords: false, direction: 'ltr',
  };
  GT.SUB = 0.7;
  GT.LINE2 = 0.8;      // the lines under a label or a word (features, a gloss) are this much smaller

  // A style can come from a file someone else made, and its values are written into the drawing,
  // so only known settings with sensible values get through; anything else becomes the default.
  const RANGES = { size: [4, 96], levelGap: [10, 300], wordGap: [0, 200], siblingGap: [0, 200], lineWidth: [0, 10], margin: [0, 200] };
  GT.cleanStyle = function (styleIn) {
    const st = Object.assign({}, GT.DEFAULT_STYLE), given = styleIn || {};
    for (const [key, [low, high]] of Object.entries(RANGES)) {
      const v = Number(given[key]);
      if (given[key] !== undefined && given[key] !== null && given[key] !== '' && Number.isFinite(v)) st[key] = Math.max(low, Math.min(high, v));
    }
    for (const key of ['italicWords', 'wordLines', 'showCaption', 'alignWords']) if (typeof given[key] === 'boolean') st[key] = given[key];
    if (Object.prototype.hasOwnProperty.call(GT.FONTS, given.font)) st.font = given.font;
    if (given.spacing === 'even' || given.spacing === 'tidy') st.spacing = given.spacing;
    if (given.direction === 'ltr' || given.direction === 'rtl') st.direction = given.direction;
    return st;
  };

  let ctx = null;
  /** Text width in layout units (points). Can be replaced (the tests use a stand-in). */
  GT.measureText = GT.measureText || function (text, size, italic, font, bold) {
    if (!ctx) ctx = document.createElement('canvas').getContext('2d');
    ctx.font = (italic ? 'italic ' : '') + (bold ? 'bold ' : '') + size + 'px ' + (GT.FONTS[font] || GT.FONTS['Times New Roman']);
    return ctx.measureText(text).width;
  };
  /** A one-letter index (NPi, PROi) is italic, as in print. */
  GT.runItalic = (r, italic) => italic || (!!r.sub && /^[a-z]$/.test(r.t));
  /** The type size of one run: subscripts and raised text are smaller, and so are small capitals. */
  GT.runSize = (r, size) => (r.sub || r.sup ? size * GT.SUB : size) * (r.sc ? 0.8 : 1);
  function runsWidth(runs, size, italic, font) {
    let w = 0;
    for (const r of runs) w += GT.measureText(r.t, GT.runSize(r, size), GT.runItalic(r, italic), font, !!r.b);
    return w;
  }
  GT.runsWidth = runsWidth;

  /** Lay out a parsed document with a style. Returns everything a renderer needs, in points. */
  GT.layout = function (doc, styleIn) {
    const st = GT.cleanStyle(styleIn);
    // bigger type needs taller levels and wider gaps (for handouts): spacing grows with the size above 15 pt
    const scale = Math.max(1, st.size / 15);
    const S = st.size, LH = st.levelGap * scale, GAP = st.siblingGap * scale, WG = st.wordGap * scale;
    const space = S * 0.28;
    const S2 = S * GT.LINE2, STEP = S * 0.95;      // second lines: their type size, and how far apart the lines are
    const rtl = st.direction === 'rtl';
    const WROW = 1e9;                              // the row all words share when they sit on one line at the bottom
    let maxD = 0, maxLab = 0;
    const linesOf = (raw, isLabel, italic) => {
      const lines = GT.markupLines(raw, isLabel);
      const ws = lines.map((l, i) => i ? runsWidth(l, S2, false, st.font) : runsWidth(l, S, italic, st.font));
      return { lines, ws, w: ws.length > 1 ? Math.max(...ws) : ws[0], extra: (lines.length - 1) * STEP };
    };

    // ---- measure every node
    function measure(nd, depth, path) {
      nd._d = depth; nd._path = path;
      if (depth > maxD) maxD = depth;
      if (nd.label && depth > maxLab) maxLab = depth;
      nd._labL = nd.label ? linesOf(nd.label, true, false) : null;
      nd._lab = nd._labL ? nd._labL.lines[0] : null;
      nd._labW = nd._labL ? nd._labL.w : 0;
      nd._labX = nd._labL ? nd._labL.extra : 0;      // room for the lines under the label
      nd._pieces = nd.words.map(w => {
        const raw = w.text.replace(/^~/, '');
        let italic = st.italicWords && !GT.isUpright(w.text);
        if (w.text.startsWith('~')) italic = !st.italicWords;
        const l = linesOf(raw, false, italic);
        return { runs: l.lines[0], lines: l.lines, ws: l.ws, extra: l.extra, italic, w: l.w, id: w.id, join: w.join };
      });
      let ww = 0;
      nd._pieces.forEach((p, i) => { ww += p.w + (i && !p.join ? space : 0); });
      nd._wordsW = ww;
      // which half-row the words sit on
      nd._wslot = !nd.label ? 2 * depth : (nd.triangle || st.wordLines ? 2 * depth + 2 : 2 * depth + 1);
      nd.kids.forEach((k, i) => measure(k, depth + 1, path.concat(i)));
    }

    // ---- outlines: Map slot -> [left, right], relative to the subtree's root
    function put(c, slot, l, r) {
      const o = c.get(slot);
      if (o) { o[0] = Math.min(o[0], l); o[1] = Math.max(o[1], r); } else c.set(slot, [l, r]);
    }
    function lay(nd) {
      const c = new Map();
      if (nd.kids.length) {
        const ks = rtl ? nd.kids.slice().reverse() : nd.kids;     // right to left: the first child is drawn on the right
        const kids = ks.map(lay);
        const off = [0];
        const acc = new Map();
        for (const [s, v] of kids[0]) acc.set(s, v.slice());
        for (let i = 1; i < kids.length; i++) {
          let shift = -Infinity;
          if (st.spacing === 'even') {
            // every subtree keeps its own column, like a row of words on a page: arrows always have room
            let r = -Infinity, l = Infinity;
            for (const v of acc.values()) r = Math.max(r, v[1]);
            for (const v of kids[i].values()) l = Math.min(l, v[0]);
            shift = r - l + GAP;
          } else for (const [s, v] of kids[i]) { const a = acc.get(s); if (a) shift = Math.max(shift, a[1] - v[0] + GAP); }
          if (shift === -Infinity) shift = off[i - 1] + GAP;
          off.push(shift);
          for (const [s, v] of kids[i]) put(acc, s, v[0] + shift, v[1] + shift);
        }
        const px = (off[0] + off[off.length - 1]) / 2;
        ks.forEach((k, i) => { k._dx = off[i] - px; });
        for (const [s, v] of acc) put(c, s, v[0] - px, v[1] - px);
        // the middle of each branch line
        nd.kids.forEach(k => { const m = k._dx / 2; put(c, 2 * nd._d + 1, m - 1, m + 1); });
      }
      if (nd.label) put(c, 2 * nd._d, -nd._labW / 2, nd._labW / 2);
      if (nd.words.length && st.alignWords) {
        // the words sit on the bottom row; the line down to them needs a clear path through the rows between
        put(c, WROW, -nd._wordsW / 2, nd._wordsW / 2);
        for (let s = 2 * nd._d + (nd.label ? 1 : 0); s <= 2 * maxD + 3; s++) put(c, s, -1.5, 1.5);
      } else if (nd.words.length) put(c, nd._wslot, -nd._wordsW / 2, nd._wordsW / 2);
      return c;
    }

    const root = doc.root;
    measure(root, 0, []);
    lay(root);

    // ---- rows grow where a label or a word has more lines under it; with none, every row is levelGap apart as before
    const labX = new Array(maxD + 3).fill(0), wordX = new Array(maxD + 3).fill(0);
    (function rows(nd) {
      const d = nd._d;
      if (nd.label) labX[d] = Math.max(labX[d], nd._labX);
      const wx = nd._pieces.reduce((m, p) => Math.max(m, p.extra), 0);
      if (st.alignWords) { /* the words have left their rows for the bottom line */ }
      else if (nd._wslot === 2 * d) labX[d] = Math.max(labX[d], wx);
      else if (nd._wslot === 2 * d + 1) wordX[d] = Math.max(wordX[d], wx);
      else labX[d + 1] = Math.max(labX[d + 1], wx);
      nd.kids.forEach(rows);
    })(root);
    const cum = [0];
    for (let d = 0; d < maxD + 2; d++) cum.push(cum[d] + labX[d] + wordX[d]);
    const wordRowY = maxLab * LH + cum[maxLab] + labX[maxLab] + LH;

    // ---- absolute positions and the drawing list
    const texts = [], lines = [], tris = [], hits = [], anchors = {};
    const asc = S * 0.36, half = S * 0.62;   // label centre → baseline; half height of a label box
    function place(nd, x) {
      nd._x = x;
      const d = nd._d;
      const y = d * LH + cum[d];           // centre line of the label row
      if (nd.label) {
        const lx = x - nd._labW / 2;
        nd._labL.lines.forEach((runs, i) => {
          if (!i) texts.push({ x: x - nd._labL.ws[0] / 2, y: y + asc, runs, italic: false, kind: 'label', path: nd._path });
          else texts.push({ x: x - nd._labL.ws[i] / 2, y: y + asc + i * STEP, runs, italic: false, kind: 'label', path: nd._path, size: S2, line: i });
        });
        const box = { x: lx - 3, y: y - half, w: nd._labW + 6, h: half * 2 + nd._labX, kind: 'label', path: nd._path };
        if (nd._labX) box.h0 = half * 2;
        hits.push(box);
        if (nd.id) anchors[nd.id] = box;
      }
      // labels that reach below the line of capitals (a subscript, the j of Adj) push their branches down a little
      let drop = 0;
      for (const r of (nd._labL ? nd._labL.lines[nd._labL.lines.length - 1] : [])) {
        if (r.sub) drop = Math.max(drop, S * (/[\[\](){}gjpqy]/.test(r.t) ? 0.27 : 0.1));
        else if (/[gjpqy]/.test(r.t)) drop = Math.max(drop, S * 0.13);
        if (r.box) drop = Math.max(drop, S * 0.12);
      }
      if (nd.words.length) {
        const wy = st.alignWords ? wordRowY
          : nd._wslot === 2 * d ? y : nd._wslot === 2 * d + 1 ? y + labX[d] + WG : y + LH + (cum[d + 1] - cum[d]);
        let cx = x - nd._wordsW / 2;
        const n = nd._pieces.length;
        for (let k = 0; k < n; k++) {
          // right to left: the pieces of one head run from the right too
          const i = rtl ? n - 1 - k : k, p = nd._pieces[i];
          if (!rtl && i && !p.join) cx += space;
          p.lines.forEach((runs, li) => {
            if (!li) texts.push({ x: cx + (p.w - p.ws[0]) / 2, y: wy + asc, runs, italic: p.italic, kind: 'word', path: nd._path, wi: i });
            else texts.push({ x: cx + (p.w - p.ws[li]) / 2, y: wy + asc + li * STEP, runs, italic: false, kind: 'word', path: nd._path, wi: i, size: S2, line: li });
          });
          const box = { x: cx - 2, y: wy - half, w: p.w + 4, h: half * 2 + p.extra, kind: 'word', path: nd._path, wi: i };
          if (p.extra) box.h0 = half * 2;      // an arrow points at the word itself, not at the gloss under it
          hits.push(box);
          if (p.id) anchors[p.id] = box;
          cx += p.w;
          if (rtl && i && !p.join) cx += space;
        }
        const from = y + half - 1 + nd._labX;
        if (nd.label && nd.triangle) {
          const l = x - nd._wordsW / 2 - 3, r = x + nd._wordsW / 2 + 3;
          tris.push([[x, from], [l, wy - half + 1], [r, wy - half + 1]]);
        } else if (st.alignWords) {
          // a thin line from the head (or from where a word with no label would have been) down to the word
          const top = nd.label ? from + drop : y;
          if (wy - half + 1 > top + 1) lines.push({ x1: x, y1: top, x2: x, y2: wy - half + 1, thin: true });
        } else if (nd.label && st.wordLines) {
          lines.push({ x1: x, y1: from, x2: x, y2: wy - half + 1 });
        }
      }
      for (const k of nd.kids) {
        const kx = x + k._dx;
        const ky = k._d * LH + cum[k._d];
        const down = st.alignWords && !k.label && k.words.length && wordRowY - half > ky;   // its word is on the bottom row
        lines.push({ x1: x, y1: y + half - 1 + drop + nd._labX, x2: kx, y2: down ? ky : ky - (k.label ? half - 1 : half - 2) });
        place(k, kx);
      }
    }
    place(root, 0);

    // ---- arrows: dashed curves from under the first piece into the side of the second (as hand-drawn trees do)
    const arrows = [];
    const problems = [];
    /** One arrow's curve for a bend and side; the curve leaves from under (or over) A and ends at the side of B. */
    function curve(A, B, bendIn, over) {
      const sx = A.x + A.w / 2, sy = over ? A.y - 1 : A.y + A.h + 1;
      const right = B.x + B.w / 2 >= sx;
      const ex = right ? B.x - 1 : B.x + B.w + 1, ey = B.y + (B.h0 || B.h) / 2 + 1;
      const bend = bendIn * 0.5;
      const dx = ex - sx, dy = ey - sy;
      // bend sideways from the straight line, on the lower side (upper side for "over")
      let px = -dy, py = dx;
      if ((py < 0) !== over) { px = -px; py = -py; }
      if (Math.abs(dx) + Math.abs(dy) < 1) { px = 0; py = over ? -20 : 20; }
      const q = [(sx + ex) / 2 + bend * px, (sy + ey) / 2 + bend * py];
      // the tip's direction is the curve's last direction; the curve stops at the base of the head
      let ux = ex - q[0], uy = ey - q[1];
      const ul = Math.hypot(ux, uy) || 1; ux /= ul; uy /= ul;
      const hl = 6.5, hw = 3.1;
      const head = [[ex, ey], [ex - ux * hl - uy * hw, ey - uy * hl + ux * hw], [ex - ux * hl + uy * hw, ey - uy * hl - ux * hw]];
      const x1 = ex - ux * hl * 0.8, y1 = ey - uy * hl * 0.8;
      const c1 = [sx + 2 / 3 * (q[0] - sx), sy + 2 / 3 * (q[1] - sy)], c2 = [x1 + 2 / 3 * (q[0] - x1), y1 + 2 / 3 * (q[1] - y1)];
      return { x0: sx, y0: sy, c1, c2, x1, y1, head, ey };
    }
    /** How many words and labels (other than its own two ends) a curve runs through. */
    function crossings(c, A, B) {
      let n = 0;
      for (const h of hits) {
        if (h === A || h === B || (h.path.join() === A.path.join() && h.kind === A.kind) || (h.path.join() === B.path.join() && h.kind === B.kind)) continue;
        for (let t = 0.04; t < 0.97; t += 0.03) {
          const p = bez(c, t);
          if (p[0] > h.x - 2 && p[0] < h.x + h.w + 2 && p[1] > h.y - 2 && p[1] < h.y + h.h + 2) { n++; break; }
        }
      }
      return n;
    }
    (doc.arrows || []).forEach((a, index) => {
      const A = anchors[a.from], B = anchors[a.to];
      if (!A || !B) { problems.push('arrow ' + a.from + ' → ' + a.to); return; }
      const bend0 = a.bend === undefined ? 1 : a.bend, over0 = !!a.over;
      // the curve as asked for; when it runs over a word or a label, a deeper curve or the other side is used instead
      let best = curve(A, B, bend0, over0), bestN = crossings(best, A, B);
      if (bestN) {
        for (const [bd, ov] of [[bend0 * 1.5, over0], [bend0 * 2.2, over0], [bend0 * 0.6, over0], [bend0, !over0], [bend0 * 1.6, !over0], [bend0 * 3, over0], [bend0 * 0.3, over0], [bend0 * 2.4, !over0]]) {
          const c = curve(A, B, Math.max(0.3, bd), ov), k = crossings(c, A, B);
          if (k < bestN) { best = c; bestN = k; }
          if (!k) break;
        }
      }
      arrows.push(Object.assign(best, { style: a.style || 'dashed', index }));
    });

    // ---- bounds
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    const grow = (x, y) => { if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; };
    for (const h of hits) { grow(h.x, h.y); grow(h.x + h.w, h.y + h.h); }
    for (const l of lines) { grow(l.x1, l.y1); grow(l.x2, l.y2); }
    for (const a of arrows) {
      for (let t = 0; t <= 1; t += 0.1) { const p = bez(a, t); grow(p[0] - 2, p[1] - 2); grow(p[0] + 2, p[1] + 2); }
    }
    let caption = null;
    if (st.showCaption && doc.caption) {
      const runs = GT.markupFlat(doc.caption, false);
      const cs = S - 1, w = runsWidth(runs, cs, false, st.font);
      const cy = maxY + S * 1.5;
      caption = { x: (minX + maxX) / 2 - w / 2, y: cy + cs * 0.36, runs, w, size: cs };
      grow(caption.x, cy - cs * 0.6); grow(caption.x + w, cy + cs * 0.6);
    }
    const m = st.margin, dx = m - minX, dy = m - minY;
    const sh = (o, keys) => keys.forEach(([kx, ky]) => { o[kx] += dx; o[ky] += dy; });
    texts.forEach(t => sh(t, [['x', 'y']]));
    hits.forEach(h => sh(h, [['x', 'y']]));
    lines.forEach(l => sh(l, [['x1', 'y1'], ['x2', 'y2']]));
    tris.forEach(t => t.forEach(p => { p[0] += dx; p[1] += dy; }));
    arrows.forEach(a => {
      a.x0 += dx; a.y0 += dy; a.x1 += dx; a.y1 += dy; a.ey += dy;
      a.c1 = [a.c1[0] + dx, a.c1[1] + dy]; a.c2 = [a.c2[0] + dx, a.c2[1] + dy];
      a.head.forEach(p => { p[0] += dx; p[1] += dy; });
    });
    if (caption) { caption.x += dx; caption.y += dy; }
    return {
      width: Math.ceil(maxX - minX + 2 * m), height: Math.ceil(maxY - minY + 2 * m),
      texts, lines, tris, arrows, hits, caption, style: st, problems,
    };
  };

  function bez(a, t) {
    const u = 1 - t;
    return [u * u * u * a.x0 + 3 * u * u * t * a.c1[0] + 3 * u * t * t * a.c2[0] + t * t * t * a.x1,
      u * u * u * a.y0 + 3 * u * u * t * a.c1[1] + 3 * u * t * t * a.c2[1] + t * t * t * a.y1];
  }
  GT.bez = bez;
})(typeof window !== 'undefined' ? (window.GT = window.GT || {}) : (globalThis.GT = globalThis.GT || {}));
