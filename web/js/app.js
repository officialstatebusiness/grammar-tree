/* Grammar Tree — the window: text editor, live tree, visual editing, undo, files and export. */
(function (GT) {
  'use strict';
  const $ = id => document.getElementById(id);
  const src = $('src'), paper = $('paper'), stage = $('stage'), statusEl = $('status');
  const PX = 4 / 3;                          // points → CSS pixels at 100 %
  const BLANK = '[CP [C′ [C Ø] [TP [NP] [T′ [T] [VP]]]]]\n';
  const MOD_MAC = GT.host.platform === 'mac';

  const S = {
    text: '', doc: null, L: null, style: loadStyle(), sel: null, zoom: 1, fit: true,
    file: { name: 'Untitled', path: '' }, saved: '', hist: [], hi: -1, recordTimer: 0, parseTimer: 0,
    arrowMode: false, arrowFrom: null, error: null, multi: [],
    pickMany: false, selFromAction: false, empty: false,
    prefs: loadPrefs(), treeId: '', keep: false, fitKey: '',
  };

  // ------------------------------------------------------------------ notation choices (they shape new trees, not the drawing)
  function loadPrefs() {
    const d = { dp: false, surface: false };
    if (window.GT_HOST && window.GT_HOST.headless) return d;
    try { return Object.assign(d, JSON.parse(localStorage.getItem('gt.prefs') || '{}')); } catch (e) { return d; }
  }
  const buildOpts = () => ({ dp: !!S.prefs.dp, surface: !!S.prefs.surface });

  // ------------------------------------------------------------------ My trees: every tree you make is kept in this list
  const newId = () => 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  function readTrees() { try { const a = JSON.parse(localStorage.getItem('gt.trees') || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function writeTrees(list) { try { localStorage.setItem('gt.trees', JSON.stringify(list)); return true; } catch (e) { hint('No room left to keep more trees: remove some from My trees'); return false; } }
  function keepTree() {
    if (S.empty || !S.text.trim() || !S.treeId || (window.GT_HOST && window.GT_HOST.headless)) return;
    if (!S.keep && !isDirty()) return;
    S.keep = true;
    const list = readTrees().filter(t => t.id !== S.treeId);
    list.unshift({ id: S.treeId, name: S.file.name, file: S.file, text: S.text, style: S.style, saved: S.saved, updated: Date.now() });
    writeTrees(list);
    renderTrees();
  }

  // ------------------------------------------------------------------ settings kept between launches
  function loadStyle() {
    if (window.GT_HOST && window.GT_HOST.headless) return Object.assign({}, GT.DEFAULT_STYLE);
    try { return Object.assign({}, GT.DEFAULT_STYLE, JSON.parse(localStorage.getItem('gt.style') || '{}')); } catch (e) { return Object.assign({}, GT.DEFAULT_STYLE); }
  }
  function keepUI() {
    localStorage.setItem('gt.style', JSON.stringify(S.style));
    localStorage.setItem('gt.ui', JSON.stringify({ sidebar: !document.documentElement.classList.contains('no-sidebar'),
      inspector: !document.documentElement.classList.contains('no-inspector'), split: $('editorPane').offsetHeight || undefined,
      advanced: document.documentElement.classList.contains('advanced') }));
    localStorage.setItem('gt.prefs', JSON.stringify(S.prefs));
    localStorage.setItem('gt.last', JSON.stringify({ text: S.text, file: S.file, saved: S.saved, style: S.style, id: S.treeId, keep: S.keep }));
    keepTree();
  }
  let keepTimer = 0;
  const keepSoon = () => { clearTimeout(keepTimer); keepTimer = setTimeout(keepUI, 400); };

  // ------------------------------------------------------------------ text → tree
  // the two newer settings are left out while they are off, so a tree saved before they existed still counts as unchanged
  const slimStyle = st => { const o = Object.assign({}, st); if (!o.alignWords) delete o.alignWords; if (o.direction !== 'rtl') delete o.direction; return o; };
  const snapshot = () => JSON.stringify({ t: S.text, s: slimStyle(S.style) });
  function setText(text, how = 'now') {
    S.text = text;
    if (src.value !== text) {
      const keep = document.activeElement === src ? [src.selectionStart, src.selectionEnd] : null;
      src.value = text;
      if (keep) src.setSelectionRange(Math.min(keep[0], text.length), Math.min(keep[1], text.length));
    }
    reparse();
    if (how === 'now') record(); else if (how === 'later') recordLater();
    changed();
  }
  function reparse() {
    try {
      S.doc = GT.parse(S.text);
      S.error = null;
      src.classList.remove('bad');
    } catch (e) {
      if (!(e instanceof GT.ParseError)) throw e;
      S.error = e;
      src.classList.add('bad');
    }
    if (S.sel && S.sel.type === 'node' && (!S.doc || !GT.at(S.doc.root, S.sel.path))) S.sel = null;
    if (S.sel && S.sel.type === 'arrow' && (!S.doc || !S.doc.arrows[S.sel.index])) S.sel = null;
    render();
  }
  function setStatus() {
    if (S.error) {
      const line = S.text.slice(0, S.error.pos).split('\n').length;
      statusEl.textContent = 'Line ' + line + ': ' + S.error.message + ' (showing the last good tree)';
      statusEl.className = 'err';
    } else if (S.doc) {
      let nodes = 0, words = 0;
      (function walk(n) { if (n.label) nodes++; words += n.words.length; n.kids.forEach(walk); })(S.doc.root);
      statusEl.textContent = nodes + ' nodes · ' + words + ' words' + (S.doc.arrows.length ? ' · ' + S.doc.arrows.length + ' arrows' : '');
      statusEl.className = 'ok';
    }
  }

  // ------------------------------------------------------------------ undo / redo (text and style together)
  function record() {
    clearTimeout(S.recordTimer); S.recordTimer = 0;
    const snap = snapshot();
    if (S.hist[S.hi] === snap) return;
    S.hist = S.hist.slice(0, S.hi + 1);
    S.hist.push(snap);
    if (S.hist.length > 400) S.hist.shift();
    S.hi = S.hist.length - 1;
    updateButtons();
  }
  function recordLater() { clearTimeout(S.recordTimer); S.recordTimer = setTimeout(record, 650); }
  function flushRecord() { if (S.recordTimer) record(); }
  function restore(snap) {
    const o = JSON.parse(snap);
    S.style = Object.assign({}, GT.DEFAULT_STYLE, o.s); syncStyleFields();
    setText(o.t, 'none');
  }
  function undo() { flushRecord(); if (S.hi > 0) { S.hi--; restore(S.hist[S.hi]); updateButtons(); } }
  function redo() { flushRecord(); if (S.hi < S.hist.length - 1) { S.hi++; restore(S.hist[S.hi]); updateButtons(); } }
  function updateButtons() {
    document.querySelectorAll('[data-cmd=undo]').forEach(b => { b.disabled = S.hi <= 0 && !S.recordTimer; });
    document.querySelectorAll('[data-cmd=redo]').forEach(b => { b.disabled = S.hi >= S.hist.length - 1; });
    const nodeSel = S.sel && S.sel.type === 'node';
    ['rename', 'group', 'addMenu', 'delete'].forEach(c => document.querySelectorAll('#toolbar [data-cmd=' + c + ']').forEach(b => { b.disabled = !nodeSel && !(c === 'delete' && S.sel && S.sel.type === 'arrow'); }));
  }

  // ------------------------------------------------------------------ edits made on the tree itself
  /** Change a copy of the tree, write it back as text and keep it for undo. fn may return the new selection. */
  function edit(fn, how = 'now') {
    if (!S.doc) { hint('Fix the bracket text first: ' + (S.error ? S.error.message : '')); return false; }
    flushRecord();
    const doc = GT.clone(S.doc);
    const r = fn(doc);
    if (r === false) return false;
    if (r !== undefined) { S.sel = r; S.selFromAction = false; }
    pruneArrows(doc);
    setText(GT.serialize(doc), how);
    return true;
  }
  function pruneArrows(doc) {
    const ids = GT.collectIds(doc.root);
    doc.arrows = doc.arrows.filter(a => ids.has(a.from) && ids.has(a.to));
  }
  const parentOf = (doc, path) => path.length ? GT.at(doc.root, path.slice(0, -1)) : null;
  function findPath(root, target, path = []) {
    if (root === target) return path;
    for (let i = 0; i < root.kids.length; i++) { const p = findPath(root.kids[i], target, path.concat(i)); if (p) return p; }
    return null;
  }
  // X-bar guesses for a new child: XP → X′, X′ → X
  function childLabel(label) {
    const base = GT.plain(label || '', true).replace(/[_].*$/, '');
    let m = /^(.*)P$/.exec(base); if (m && m[1]) return m[1] + '′';
    m = /^(.*)′$/.exec(base); if (m && m[1]) return m[1];
    return 'XP';
  }
  const newNode = label => ({ label, id: '', kids: [], words: [], triangle: false });
  /** New word text for a node; arrow tags stay on the words in the same places, so arrows keep working. */
  function setWordsKeepTags(n, text) {
    const old = n.words, tri = n.triangle;
    GT.setWords(n, GT.splitWords(text).map(GT.escapeText));
    n.words.forEach((w, i) => { if (!w.id && old[i] && old[i].id) w.id = old[i].id; });
    if (tri) n.triangle = true;
  }
  const selPath = () => S.sel && S.sel.type === 'node' ? S.sel.path : null;

  /** Where a node sits on screen, for placing the label picker or a menu next to it. */
  function nodeRect(path) {
    const svg = paper.querySelector('svg'); if (!svg || !S.L || !path) return null;
    const k0 = path.join();
    const h = S.L.hits.find(x => x.kind === 'label' && x.path.join() === k0) || S.L.hits.find(x => x.path.join() === k0);
    if (!h) return null;
    const r = svg.getBoundingClientRect(), k = r.width / S.L.width;
    return { left: r.left + h.x * k, top: r.top + h.y * k, right: r.left + (h.x + h.w) * k, bottom: r.top + (h.y + h.h) * k };
  }
  const nameOf = n => n ? (n.label ? GT.plain(n.label, true) : '“' + n.words.map(w => GT.plain(w.text.replace(/^~/, ''), false)).join(' ') + '”') : '';
  const wordsUnder = n => { const out = []; (function walk(m) { m.words.forEach(w => out.push(GT.plain(w.text.replace(/^~/, ''), false))); m.kids.forEach(walk); })(n); return out.join(' '); };
  const EMPTY_SET = new Set(['Ø', 'PRO', 't', 'e']);
  /** Ø, PRO and t are offered for a node with no children whose words (if any) are empty items themselves. */
  const takesEmpty = n => !!n.label && !n.kids.length && n.words.every(w => EMPTY_SET.has(GT.markup(w.text, false)[0].t));
  const bareWord = text => ({ label: '', id: '', kids: [], words: [{ text, id: '', join: false }], triangle: false });

  const ops = {
    async addChild() {
      const p = selPath(); if (!p) return hint('Tap a node first');
      const n = GT.at(S.doc.root, p);
      if (!n.label) return hint('A word has nothing under it. Tap a label instead.');
      const r = await pickLabel({ title: 'Add a node under ' + nameOf(n), suggestions: [childLabel(n.label)], anchor: nodeRect(p), emptyWords: takesEmpty(n) });
      if (!r) return;
      if (r.word) return setEmptyWord(p, r.word);
      if (edit(doc => {
        const nd = GT.at(doc.root, p);
        const c = newNode(GT.cleanLabel(r.label));
        if (nd.words.length) { c.words = nd.words; c.triangle = nd.triangle; nd.words = []; nd.triangle = false; }
        nd.kids.push(c);
        return { type: 'node', path: p.concat(nd.kids.length - 1) };
      })) done('Added ' + GT.plain(r.label, true) + ' under ' + nameOf(n));
    },
    async addSibling() {
      const p = selPath(); if (!p) return hint('Tap a node first');
      if (!p.length) return hint('The top node has no sister. Use Make Phrase Above first.');
      const par = GT.at(S.doc.root, p.slice(0, -1));
      const r = await pickLabel({ title: 'Add a sister to the right', suggestions: [childLabel(par.label), 'NP', 'PP'], anchor: nodeRect(p), emptyWords: true });
      if (!r) return;
      if (edit(doc => {
        const pr = parentOf(doc, p), i = p[p.length - 1];
        pr.kids.splice(i + 1, 0, r.word ? bareWord(r.word) : newNode(GT.cleanLabel(r.label)));
        return { type: 'node', path: p.slice(0, -1).concat(i + 1) };
      })) done('Added ' + (r.word || GT.plain(r.label, true)));
    },
    wrap() {
      const p = selPath(); if (!p) return hint('Tap a node first');
      return makePhrase([p]);
    },
    delete() {
      if (S.sel && S.sel.type === 'arrow') return ops.deleteArrow();
      const p = selPath(); if (!p) return hint('Tap a node first');
      if (!p.length) return hint('The top node cannot be deleted. Start a New Tree instead.');
      const what = nameOf(GT.at(S.doc.root, p));
      if (edit(doc => {
        const par = parentOf(doc, p);
        par.kids.splice(p[p.length - 1], 1);
        return par.kids.length ? { type: 'node', path: p.slice(0, -1).concat(Math.min(p[p.length - 1], par.kids.length - 1)) } : { type: 'node', path: p.slice(0, -1) };
      })) { S.multi = []; done('Deleted ' + what); }
    },
    lift() {
      const p = selPath(); if (!p) return hint('Tap a node first');
      const what = nameOf(GT.at(S.doc.root, p));
      if (edit(doc => {
        const nd = GT.at(doc.root, p);
        let repl = nd.kids.slice();
        if (nd.words.length) repl = repl.concat(nd.words.map(w => ({ label: '', id: '', kids: [], words: [w], triangle: false })));
        if (!p.length) { if (repl.length !== 1 || !repl[0].label) { hint('The top node can only be removed when it has one child'); return false; } doc.root = repl[0]; return { type: 'node', path: [] }; }
        const par = parentOf(doc, p);
        par.kids.splice(p[p.length - 1], 1, ...repl);
        return { type: 'node', path: p.slice(0, -1) };
      })) done('Removed ' + what + ', kept what was under it');
    },
    moveLeft() { move(-1); }, moveRight() { move(1); },
    async rename() {
      const p = selPath(); if (!p) return hint('Tap a node first');
      const n = GT.at(S.doc.root, p);
      if (!n.label) return startInline({ type: 'node', path: p }, 'word');      // a bare word: edit its text
      const bare = GT.plain(n.label, true);
      const placeholder = /^(XP?|S|\?)$/.test(bare);
      let sug = n.kids.length ? GT.suggestLabels(n.kids.map(k => k.label), buildOpts()) : n.words.length && placeholder ? [GT.guessLabel(GT.plain(n.words[0].text, false))] : [];
      if (bare === '?' || sug[0] === '?') sug = ['N', 'V', 'Adj', 'Adv', 'D', 'P'];
      // a subject or object NP: offer the DP analysis too
      if (!n.kids.length || GT.parseCat(n.label).cat === 'N' && GT.parseCat(n.label).level === 2) { if (n.kids.some(k => GT.parseCat(k.label).cat === 'D') && !sug.includes('DP')) sug.push('DP'); }
      const r = await pickLabel({ title: 'Change the label of ' + nameOf(n), current: n.label, suggestions: sug, anchor: nodeRect(p), emptyWords: takesEmpty(n) });
      if (!r) return;
      if (r.word) return setEmptyWord(p, r.word);
      const lab = GT.cleanLabel(r.label);
      if (lab === n.label) return;
      if (edit(doc => { GT.at(doc.root, p).label = lab; })) done(nameOf(n) + ' is now ' + GT.plain(lab, true));
    },
    group() {
      const p = selPath(); if (!p) return hint('Tap the words of a phrase first (turn on Select Several)');
      return makePhrase([p, ...S.multi]);
    },
    deleteArrow() {
      if (!S.sel || S.sel.type !== 'arrow') return;
      const i = S.sel.index;
      if (edit(doc => { doc.arrows.splice(i, 1); return null; })) done('Arrow deleted');
    },
  };

  /** Put Ø, PRO or t under a node (as its word), or beside a word. */
  function setEmptyWord(p, w) {
    const n = GT.at(S.doc.root, p);
    if (edit(doc => {
      const nd = GT.at(doc.root, p);
      const word = { text: w, id: '', join: false };
      if (!nd.label) nd.words = [word];
      else if (nd.kids.length) nd.kids.push(bareWord(w));
      else { nd.words = [word]; nd.triangle = false; }
    })) done('Put ' + GT.plain(w, false) + ' under ' + nameOf(n));
  }

  /** The sisters a new phrase goes over: all the selected nodes, lifted to the level where they share a parent. */
  function phraseTarget(paths) {
    let lca = paths[0].slice(0, -1);
    for (const p of paths) { let k = 0; while (k < lca.length && k < p.length && lca[k] === p[k]) k++; lca = lca.slice(0, k); }
    while (paths.some(p => p.length <= lca.length)) { if (!lca.length) return null; lca = lca.slice(0, -1); }
    const idx = paths.map(p => p[lca.length]);
    return { parent: lca, from: Math.min(...idx), to: Math.max(...idx) };
  }
  async function makePhrase(paths) {
    if (!S.doc) return;
    let r, apply;
    if (paths.length === 1 && !paths[0].length) {
      // a new top node over the whole tree
      r = await pickLabel({ title: 'Make a phrase above ' + nameOf(S.doc.root), suggestions: GT.suggestLabels([S.doc.root.label], buildOpts()), anchor: nodeRect([]) });
      apply = lab => doc => { const w = newNode(lab); w.kids = [doc.root]; doc.root = w; return { type: 'node', path: [] }; };
    } else {
      const t = phraseTarget(paths);
      if (!t) return hint('Pick words or nodes under the top node');
      const parent = GT.at(S.doc.root, t.parent), kids = parent.kids.slice(t.from, t.to + 1);
      // the S that tops a tree made from a sentence is only a placeholder: when everything is grouped, it is relabelled
      const relabel = !t.parent.length && t.from === 0 && t.to === parent.kids.length - 1 && GT.plain(parent.label, true) === 'S';
      const words = kids.map(k => wordsUnder(k) || nameOf(k)).join(' + ');
      r = await pickLabel({ title: 'New phrase over ' + (words.length > 40 ? words.slice(0, 38) + '…' : words), suggestions: GT.suggestLabels(kids.map(k => k.label), buildOpts()), anchor: nodeRect(paths[0]) });
      apply = lab => doc => {
        const par = GT.at(doc.root, t.parent);
        if (relabel) { par.label = lab; return { type: 'node', path: [] }; }
        const g = newNode(lab);
        g.kids = par.kids.slice(t.from, t.to + 1);
        par.kids.splice(t.from, t.to - t.from + 1, g);
        return { type: 'node', path: t.parent.concat(t.from) };
      };
    }
    if (!r || !r.label) return;
    const lab = GT.cleanLabel(r.label);
    S.multi = [];
    hint('');
    if (edit(apply(lab))) { S.selFromAction = true; done('Made ' + GT.plain(lab, true)); render(); }
  }

  // ------------------------------------------------------------------ the label picker
  let closePicker = null;
  function pickLabel(o) {
    if (closePicker) closePicker(null);
    closeMenu();
    return new Promise(res => {
      const box = $('picker');
      const cur = o.current || '';
      const runs = GT.markup(cur, true), base = runs.filter(r => !r.sub).map(r => r.t).join(''), sub = runs.filter(r => r.sub).map(r => r.t).join(' ');
      let optI = /(^|[^a-z])i($|[^a-z])/.test(sub), optFin = /fin/.test(sub);
      const sugs = [...new Set((o.suggestions || []).filter(Boolean))];
      const chip = (l, cls) => `<button class="chip ${cls}" data-l="${esc(l)}" aria-label="${esc(GT.labelInfo(l) || 'Label ' + l)}" title="${esc(GT.labelInfo(l))}">${esc(l)}</button>`;
      let html = `<div class="pk-title"><span>${esc(o.title || 'Pick a label')}</span><button data-pk="close" aria-label="Close" title="Close (Esc)">×</button></div>`;
      if (sugs.length) html += '<div class="pk-sec">Suggested</div><div class="pk-chips">' + sugs.map((l, i) => chip(l, 'sug' + (i ? '' : ' first'))).join('') + '</div>';
      html += `<div class="pk-info" id="pkInfo" aria-live="polite">${esc(GT.labelInfo(sugs[0] || base) || 'Point at a label to see what it means.')}</div>`;
      for (const g of GT.LABEL_GROUPS) html += `<div class="pk-sec">${esc(g.name)}</div><div class="pk-chips">` + g.labels.map(l => chip(l, l === base ? 'cur' : '')).join('') + '</div>';
      if (o.emptyWords) html += '<div class="pk-sec">Empty word under this node</div><div class="pk-chips">' + GT.EMPTY_WORDS.map(e => `<button class="chip" data-w="${esc(e.w)}" aria-label="Empty word ${esc(e.w)}" title="${esc(e.name)}">${esc(e.w)}</button>`).join('') + '</div>';
      html += `<div class="pk-opts"><button class="tog${optI ? ' on' : ''}" data-tog="i" aria-pressed="${optI}" aria-label="Same person or thing: add index i" title="Mark the same person or thing as another node (NPᵢ, PROᵢ)">Index ᵢ (same one)</button><button class="tog${optFin ? ' on' : ''}" data-tog="fin" aria-pressed="${optFin}" aria-label="No tense: add minus finite" title="Mark a TP with no tense, as in an -ing or to clause">[−fin] (no tense)</button></div>`;
      html += '<div class="pk-type"><input id="pkInput" aria-label="Type a label" placeholder="…or type a label, then Return" autocomplete="off" autocapitalize="off" spellcheck="false"><button data-pk="type" aria-label="Use typed label">Use</button></div>';
      box.innerHTML = html;
      box.hidden = false;
      placeBox(box, o.anchor);
      const showInfo = e => { const c = e.target.closest && e.target.closest('[data-l]'); if (c) $('pkInfo').textContent = GT.labelInfo(c.dataset.l); };
      box.onpointerover = showInfo; box.onfocusin = showInfo;
      const subbed = l => { const s = [optI ? 'i' : '', optFin ? '[−fin]' : ''].filter(Boolean); return !s.length ? l : s.length === 1 && s[0] === 'i' ? l + '_i' : l + '_{' + s.join(' ') + '}'; };
      const inp = $('pkInput');
      const finish = v => {
        if (box.hidden) return;
        box.hidden = true; closePicker = null;
        document.removeEventListener('pointerdown', outside, true);
        stage.focus({ preventScroll: true });
        res(v);
      };
      closePicker = finish;
      const outside = e => { if (!box.contains(e.target)) finish(null); };
      setTimeout(() => document.addEventListener('pointerdown', outside, true), 0);
      const typed = () => { const v = inp.value.trim(); if (v) finish({ label: v }); else if (sugs.length) finish({ label: subbed(sugs[0]) }); else inp.focus(); };
      box.onclick = e => {
        const c = e.target.closest('[data-l]'); if (c) return finish({ label: subbed(c.dataset.l) });
        const w = e.target.closest('[data-w]'); if (w) return finish({ word: w.dataset.w === 'Ø' || !optI ? w.dataset.w : w.dataset.w + '_i' });
        const t = e.target.closest('[data-tog]');
        if (t) { if (t.dataset.tog === 'i') optI = !optI; else optFin = !optFin; const on = t.dataset.tog === 'i' ? optI : optFin; t.classList.toggle('on', on); t.setAttribute('aria-pressed', on); inp.focus(); return; }
        const b = e.target.closest('[data-pk]'); if (b) { if (b.dataset.pk === 'close') finish(null); else typed(); }
      };
      inp.addEventListener('keydown', e => {
        e.stopPropagation();
        if (e.key === 'Enter') { e.preventDefault(); typed(); }
        else if (e.key === 'Escape') { e.preventDefault(); finish(null); }
      });
      box.onkeydown = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(null); } };
      inp.focus();
    });
  }
  function placeBox(box, a) {
    const W = box.offsetWidth, H = box.offsetHeight, vw = window.innerWidth, vh = window.innerHeight;
    let x = vw / 2 - W / 2, y = 70;
    if (a) {
      x = (a.left + a.right) / 2 - W / 2; y = a.bottom + 10;
      if (y + H > vh - 8) y = a.top - H - 10;
      if (y < 8) { y = Math.max(8, vh - H - 8); x = a.right + 14 + W < vw ? a.right + 14 : a.left - W - 14; }
    }
    box.style.left = Math.max(8, Math.min(vw - W - 8, x)) + 'px';
    box.style.top = Math.max(8, Math.min(vh - H - 8, y)) + 'px';
  }

  // ------------------------------------------------------------------ "Done — Undo" message after each change
  // It is shown in the bar under the tree (never over the tree or the buttons) and goes away after a few seconds.
  let toastTimer = 0;
  function done(msg, canUndo = true) {
    undoRemove = null;
    $('hint').classList.remove('farm');
    $('toastMsg').textContent = msg;
    $('toastUndo').hidden = !canUndo;
    $('toast').hidden = false;
    $('abMsg').hidden = true;
    clearTimeout(toastTimer); clearTimeout(hintTimer);
    toastTimer = setTimeout(hideToast, 5000);
  }
  function hideToast() { clearTimeout(toastTimer); $('toast').hidden = true; $('abMsg').hidden = false; }
  $('toastUndo').addEventListener('click', () => { hideToast(); if (undoRemove) { const u = undoRemove; undoRemove = null; u(); return; } undo(); hint('Undone'); });

  // ------------------------------------------------------------------ right-click / press-and-hold menu
  let lastButton = null, press = null, swallowClick = false;
  function startLongPress(e, h) {
    clearTimeout(press && press.timer);
    const x = e.clientX, y = e.clientY;
    press = { x, y, timer: setTimeout(() => { press = null; drag = null; swallowClick = true; openContext(x, y, h, e.target); }, 550) };
  }
  window.addEventListener('pointermove', e => { if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 8) { clearTimeout(press.timer); press = null; } }, true);
  window.addEventListener('pointerup', () => { if (press) { clearTimeout(press.timer); press = null; } }, true);
  paper.addEventListener('click', e => { if (swallowClick) { swallowClick = false; e.stopPropagation(); } }, true);
  stage.addEventListener('contextmenu', e => {
    e.preventDefault();
    if (press) { clearTimeout(press.timer); press = null; }
    const h = paper.contains(e.target) ? hitAt(toTree(e)) : null;
    if (h && !(S.sel && S.sel.type === 'node' && [S.sel.path, ...S.multi].some(p => p.join() === h.path.join()))) { S.multi = []; S.sel = { type: 'node', path: h.path }; S.selFromAction = false; render(); }
    openContext(e.clientX, e.clientY, h, e.target);
  });
  function openContext(x, y, h, target) {
    if (S.empty) return;
    const at = { left: x, top: y };
    if (target && target.dataset && target.dataset.arrow !== undefined) { S.sel = { type: 'arrow', index: +target.dataset.arrow }; render(); return openMenuAt(at, arrowItems()); }
    if (h && S.doc) return openMenuAt(at, nodeItems(h.path, h));
    openMenuAt(at, [{ head: 'Tree' },
      { label: 'New Tree from a Sentence…', run: () => GT.command('newFromSentence') },
      { label: S.pickMany ? 'Turn Off Select Several' : 'Select Several', run: () => GT.command('selectSeveral') },
      { label: 'Draw an Arrow', run: () => setArrowMode(true) },
      { label: 'Zoom to Fit', run: () => GT.command('zoomFit') },
      '-', { label: document.documentElement.classList.contains('advanced') ? 'Hide Advanced (Bracket Text)' : 'Show Advanced (Bracket Text)', run: () => GT.command('toggleAdvanced') }]);
  }
  function nodeItems(p, h) {
    const n = GT.at(S.doc.root, p); if (!n) return [];
    const items = [{ head: n.label ? 'Node ' + GT.plain(n.label, true) : 'Word ' + nameOf(n) }];
    if (S.multi.length) items.push({ label: 'Make Phrase from the ' + (S.multi.length + 1) + ' Selected…', key: 'G', run: ops.group });
    if (n.label) items.push({ label: 'Change Label…', key: 'Return', run: ops.rename });
    items.push({ label: 'Make Phrase Above…', run: ops.wrap });
    if (n.label) items.push({ label: 'Add Node Under…', key: 'U', run: ops.addChild });
    if (p.length) items.push({ label: 'Add Sister…', run: ops.addSibling });
    if (takesEmpty(n)) items.push('-', ...GT.EMPTY_WORDS.map(e => ({ label: 'Put ' + e.w + ' Under It', run: () => setEmptyWord(p, e.w) })));
    items.push('-');
    if (n.words.length) items.push({ label: 'Edit the Word…', run: () => startInline({ type: 'node', path: p }, 'word') });
    if (n.words.length && S.doc.caption) items.push({ label: 'Guess the Tree Again (fix a word)…', run: () => GT.command('guessAgain') });
    const sp = splitInfo(p);
    if (sp) items.push({ label: 'Split into T ' + sp.t + ' and V ' + sp.v, run: () => splitTense(p) });
    items.push({ label: 'Start an Arrow Here', key: 'A', run: () => arrowFrom(p) });
    items.push('-', ...styleItems(styleTarget(p, h)));
    if (p.length) items.push('-', { label: 'Move Left', key: '⌥←', run: ops.moveLeft }, { label: 'Move Right', key: '⌥→', run: ops.moveRight });
    if (p.length) items.push('-', { label: 'Remove Node, Keep What Is Under It', run: ops.lift }, { label: 'Delete', key: '⌫', run: ops.delete });
    return items;
  }
  // ---- text styles: bold, struck through, colour, a box, and a second line under a label or a word
  /** What a style change is for: the word that was tapped, or else the label of the node. */
  function styleTarget(p, h) {
    const n = S.doc && p && GT.at(S.doc.root, p); if (!n) return null;
    const wi = h && h.kind === 'word' ? h.wi : !h && S.sel && S.sel.type === 'node' && S.sel.path.join() === p.join() ? S.sel.wi : undefined;
    if (n.label && wi === undefined) return { p, word: false, raw: n.label };
    if (!n.words.length) return null;
    const i = Math.min(wi || 0, n.words.length - 1);
    return { p, word: true, wi: i, raw: n.words[i].text };
  }
  function setStyle(t, key, value, msg) {
    if (!t) return hint('Tap a label or a word first');
    if (edit(doc => {
      const nd = GT.at(doc.root, t.p);
      if (t.word) nd.words[t.wi].text = GT.restyle(nd.words[t.wi].text, key, value, true);
      else nd.label = GT.restyle(nd.label, key, value, false);
    })) done(msg);
  }
  function styleItems(t) {
    if (!t) return [];
    const cur = GT.styleOf(t.raw, t.word), what = t.word ? 'Word' : 'Label', mark = on => on ? '✓ ' : '';
    return [{ head: 'Style of the ' + what.toLowerCase() },
      { label: mark(cur.b) + 'Bold', run: () => setStyle(t, 'b', !cur.b, cur.b ? 'Bold is off' : what + ' is now bold') },
      { label: mark(cur.s) + 'Strike Through (a moved copy)', run: () => setStyle(t, 's', !cur.s, cur.s ? 'Strike-through is off' : what + ' is now struck through') },
      { label: 'Colour ▸', run: () => openMenuAt(menuAt.r, colourItems(t), menuAt.how) },
      { label: mark(cur.box) + 'Box Around the ' + what, run: () => setStyle(t, 'box', !cur.box, cur.box ? 'Box removed' : 'Box added') },
      { label: (cur.under ? 'Change the Line Under It' : 'Add a Line Under It') + ' (feature or gloss)…', run: () => lineUnder(t) }];
  }
  function colourItems(t) {
    const cur = GT.styleOf(t.raw, t.word).c || '';
    return [{ head: 'Colour of the ' + (t.word ? 'word' : 'label') },
      ...GT.COLOUR_NAMES.map(c => ({ label: (cur === c ? '✓ ' : '') + c[0].toUpperCase() + c.slice(1), run: () => setStyle(t, 'c', c, 'Colour: ' + c) })),
      '-', { label: (cur ? '' : '✓ ') + 'None (black)', run: () => setStyle(t, 'c', '', 'Colour removed') }];
  }
  async function lineUnder(t) {
    if (!t) return hint('Tap a label or a word first');
    const cur = GT.styleOf(t.raw, t.word).under.replace(/\\([\[\]])/g, '$1');
    const r = await sheet(`<h2>${t.word ? 'A line under the word (a gloss)' : 'A line under the label (features)'}</h2>
      <input class="big" id="sheetInput" aria-label="Line under it" placeholder="${t.word ? 'the meaning, for example: cat' : 'for example: [past]'}" value="${esc(cur)}" autocomplete="off" autocapitalize="off" spellcheck="false">
      <p class="muted">It is drawn smaller, under the ${t.word ? 'word' : 'label'}. Leave it empty to take the line away.</p>`,
    [['cancel', 'Cancel'], ['ok', 'OK', true]], 'sheetInput');
    if (r.v !== 'ok') return;
    setStyle(t, 'under', r.input, r.input.trim() ? 'Line added under it' : 'Line under it removed');
  }
  /** The same choices for the selected label or word, from the All Actions list. */
  const styleCmd = fn => () => { const t = styleTarget(selPath()); if (!t) return hint('Tap a label or a word first'); fn(t, GT.styleOf(t.raw, t.word)); };

  function arrowItems() {
    const a = S.doc && S.sel && S.sel.type === 'arrow' && S.doc.arrows[S.sel.index]; if (!a) return [];
    const i = S.sel.index;
    const set = (fn, msg) => () => { if (edit(doc => { fn(doc.arrows[i]); return { type: 'arrow', index: i }; })) done(msg); };
    const mark = on => on ? '✓ ' : '';
    return [{ head: 'Arrow' },
      { label: mark((a.style || 'dashed') === 'dashed') + 'Dashed Line', run: set(x => { x.style = 'dashed'; }, 'Arrow: dashed') },
      { label: mark(a.style === 'solid') + 'Solid Line', run: set(x => { x.style = 'solid'; }, 'Arrow: solid') },
      { label: mark(a.style === 'dotted') + 'Dotted Line', run: set(x => { x.style = 'dotted'; }, 'Arrow: dotted') },
      '-', { label: mark(a.over) + 'Curve Above the Words', run: set(x => { x.over = !x.over; }, 'Arrow curve moved') },
      { label: 'Deeper Curve', run: set(x => { x.bend = Math.min(3, (x.bend === undefined ? 1 : x.bend) + 0.4); }, 'Curve deeper') },
      { label: 'Flatter Curve', run: set(x => { x.bend = Math.max(0, (x.bend === undefined ? 1 : x.bend) - 0.4); }, 'Curve flatter') },
      '-', { label: 'Delete Arrow', key: '⌫', run: ops.deleteArrow }];
  }
  function arrowStyleMenu() { if (S.sel && S.sel.type === 'arrow') openMenu(lastButton || $('arrowTool'), arrowItems()); }
  function addMenu() {
    const p = selPath(); if (!p) return hint('Tap a node first');
    const n = GT.at(S.doc.root, p);
    const items = [{ head: 'Add' }];
    if (n.label) items.push({ label: 'A Node Under ' + nameOf(n) + '…', key: 'U', run: ops.addChild });
    if (p.length) items.push({ label: 'A Sister to the Right…', key: '⇧Return', run: ops.addSibling });
    items.push({ label: 'A Phrase Above ' + nameOf(n) + '…', run: ops.wrap });
    if (takesEmpty(n)) items.push('-', { head: 'Empty word under ' + nameOf(n) }, ...GT.EMPTY_WORDS.map(e => ({ label: e.name, run: () => setEmptyWord(p, e.w) })));
    openMenu(lastButton || $('addBtn'), items);
  }
  function examplesMenu() {
    openMenu(lastButton || $('docTitle'), [{ head: 'Example trees' }, ...GT.SAMPLES.map((s, i) => ({ label: niceName(s), run: () => openSample(i) }))]);
  }
  function arrowFrom(p) {
    if (!S.L) return;
    const k = p.join(), h = S.L.hits.find(x => x.kind === 'label' && x.path.join() === k) || S.L.hits.find(x => x.path.join() === k);
    setArrowMode(true);
    if (h) { S.arrowFrom = h; hint('Arrow: now tap where it ends (Esc to stop)'); render(); }
  }
  function arrowFromSel() {
    const p = selPath(); if (!p) return setArrowMode(true);
    const n = GT.at(S.doc.root, p);
    // from a head, start at its word: tense endings and be/ing are what move
    if (n.label && n.words.length && !n.kids.length) {
      const h = S.L.hits.find(x => x.kind === 'word' && x.path.join() === p.join());
      setArrowMode(true);
      if (h) { S.arrowFrom = h; hint('Arrow: now tap where it ends (Esc to stop)'); render(); }
      return;
    }
    arrowFrom(p);
  }
  /** A finite verb in a tree made from a sentence can be split into T (tense ending) + V (stem), with the arrow. */
  function splitInfo(p) {
    if (!p.length) return null;
    const n = GT.at(S.doc.root, p), par = GT.at(S.doc.root, p.slice(0, -1));
    if (!n || n.kids.length || n.words.length !== 1 || GT.parseCat(n.label).cat !== 'V') return null;
    if (par.kids.some(k => GT.parseCat(k.label).cat === 'T')) return null;
    const v = GT.verbParts(GT.plain(n.words[0].text, false));
    return v.t && !v.modal && v.v ? v : null;
  }
  function splitTense(p) {
    const sp = splitInfo(p); if (!sp) return;
    if (edit(doc => {
      const par = parentOf(doc, p), i = p[p.length - 1];
      const tt = GT.nextId(doc, sp.t.replace(/^-/, '') || 't'), T = newNode('T');
      T.words = [{ text: sp.t, id: tt, join: false }];
      const V = par.kids[i];
      const vt = GT.nextId(doc, sp.v.replace(/[^A-Za-z]/g, '') || 'v');
      V.words = [{ text: sp.v, id: vt, join: false }];
      par.kids.splice(i, 0, T);
      doc.arrows.push({ from: tt, to: vt, style: 'dashed', bend: 1 });
      return { type: 'node', path: p.slice(0, -1).concat(i + 1) };
    })) done('Split into T ' + sp.t + ' and V ' + sp.v + ', with the arrow');
  }

  // ------------------------------------------------------------------ the action bar under the tree
  const IC = {
    label: '<path d="M4 15.5h3l8-8-3-3-8 8z"/><path d="M11 5.5l3 3"/>',
    phrase: '<circle cx="10" cy="4.5" r="1.8"/><path d="M10 6.3 5 11M10 6.3l5 4.7"/><path d="M3 13.5v3h14v-3"/>',
    add: '<circle cx="10" cy="10" r="7"/><line x1="10" y1="6.5" x2="10" y2="13.5"/><line x1="6.5" y1="10" x2="13.5" y2="10"/>',
    arrow: '<path d="M4 7c0 9 12 9 12 1" stroke-dasharray="2.2 2"/><path d="M13.5 10 16 7.5l2.3 2.6"/>',
    del: '<path d="M4.5 6h11M8 6V4h4v2M6 6l.8 10.5h6.4L14 6"/>',
    several: '<rect x="2.5" y="5" width="6" height="6" rx="1.5"/><rect x="11.5" y="5" width="6" height="6" rx="1.5"/><path d="M4 14.5l1.5 1.5 3-3M13 14.5l1.5 1.5 3-3"/>',
    cancel: '<path d="M5.5 5.5l9 9M14.5 5.5l-9 9"/>',
    new: '<path d="M3 4.5h9M3 8h6"/><circle cx="14.5" cy="10" r="1.6"/><path d="M14.5 11.6 11.5 15.5M14.5 11.6l3 3.9"/>',
    undo: '<path d="M7 5 3.5 8.5 7 12"/><path d="M3.8 8.5H12a4.5 4.5 0 0 1 0 9H8"/>',
  };
  const abtn = (cmd, label, icon, cls) => `<button class="abtn ${cls || ''}" data-cmd="${cmd}" aria-label="${esc(label)}"${cls === 'on' ? ' aria-pressed="true"' : ''}><svg viewBox="0 0 20 20" aria-hidden="true">${IC[icon]}</svg>${esc(label)}</button>`;
  function renderActionBar() {
    const msg = $('abMsg'), box = $('abBtns');
    let m = '', b = [];
    const sev = abtn('selectSeveral', 'Select Several', 'several', S.pickMany ? 'on' : '');
    const node = S.doc && S.sel && S.sel.type === 'node' && GT.at(S.doc.root, S.sel.path);
    if (S.empty || !S.doc) { m = S.empty ? '' : 'Fix the bracket text (Advanced) to see the tree again.'; }
    else if (S.arrowMode) {
      m = S.arrowFrom ? '<b>Arrow:</b> now tap the word or label where it ends.' : '<b>Arrow:</b> tap the word or label where it starts.';
      b = [abtn('arrowTool', 'Cancel Arrow', 'cancel')];
    } else if (S.sel && S.sel.type === 'arrow') {
      m = '<b>Arrow selected.</b> Change its line or delete it.';
      b = [abtn('arrowStyleMenu', 'Line Style', 'arrow'), abtn('delete', 'Delete', 'del', 'danger')];
    } else if (node) {
      const k = S.multi.length + 1;
      if (k > 1) {
        m = `<b>${k} selected.</b> Make Phrase puts them under one new node.`;
        b = [abtn('group', 'Make Phrase', 'phrase', 'primary'), abtn('deselect', 'Clear', 'cancel'), sev];
      } else {
        m = `<b>${esc(nameOf(node))}</b> selected. ` + (S.selFromAction ? 'Make Phrase again to go one level up, or tap the words of the next phrase.' : S.pickMany ? 'Tap more words to add them to the phrase.' : 'Turn on Select Several to pick more.');
        b = [abtn('rename', node.label ? 'Change Label' : 'Edit Word', 'label'), abtn('group', 'Make Phrase', 'phrase'), abtn('addMenu', 'Add', 'add'),
          abtn('arrowFromSel', 'Arrow', 'arrow'), abtn('delete', 'Delete', 'del', 'danger'), sev];
      }
    } else {
      m = S.pickMany ? 'Tap the words of one phrase (for example <i>the</i> and <i>dog</i>), then <b>Make Phrase</b>.' : 'Tap a word or a label to select it. Right-click (or press and hold) for more.';
      b = [sev, abtn('newFromSentence', 'New Tree', 'new')];
    }
    msg.innerHTML = m;
    box.innerHTML = b.join('');
  }
  function leaveEmpty() {
    S.empty = false;
    $('welcome').hidden = true;
  }
  /** Quick tips sit at the top of the sidebar on the first run, so they never cover the tree. */
  function firstRunTips() {
    if (localStorage.getItem('gt.tips') || (window.GT_HOST && window.GT_HOST.headless)) return;
    $('tips').hidden = false;
  }

  /** Add the next sister to the right (or left) to the selection, for Group without Shift-clicking. */
  function extend(dir) {
    const p = selPath(); if (!p || !p.length) return hint('Click a node first');
    const par = GT.at(S.doc.root, p.slice(0, -1)), base = p.slice(0, -1);
    const idx = [p, ...S.multi].filter(q => q.slice(0, -1).join() === base.join()).map(q => q[q.length - 1]);
    const j = dir > 0 ? Math.max(...idx) + 1 : Math.min(...idx) - 1;
    if (j < 0 || j >= par.kids.length) return hint('No more sisters on that side');
    S.multi.push(base.concat(j));
    hint((S.multi.length + 1) + ' nodes selected — Group (G) puts them under one new node');
    render();
  }
  function move(dir) {
    const p = selPath(); if (!p || !p.length) return;
    edit(doc => {
      const par = parentOf(doc, p), i = p[p.length - 1], j = i + dir;
      if (j < 0 || j >= par.kids.length) return false;
      [par.kids[i], par.kids[j]] = [par.kids[j], par.kids[i]];
      return { type: 'node', path: p.slice(0, -1).concat(j) };
    });
  }
  /** Drag and drop: put the node at srcPath before/after a sister, or under another node. */
  function dropNode(srcPath, tgtPath, mode) {
    edit(doc => {
      const node = GT.at(doc.root, srcPath), tgt = GT.at(doc.root, tgtPath);
      if (!node || !tgt || findPath(node, tgt)) return false;          // not into itself
      const par = parentOf(doc, srcPath);
      par.kids.splice(srcPath[srcPath.length - 1], 1);
      if (mode === 'child') {
        if (tgt.words.length && !tgt.kids.length) { tgt.words.forEach(w => tgt.kids.push({ label: '', id: '', kids: [], words: [w], triangle: false })); tgt.words = []; }
        tgt.kids.push(node);
      } else {
        const tp = findPath(doc.root, tgt), tpar = parentOf(doc, tp);
        tpar.kids.splice(tp[tp.length - 1] + (mode === 'after' ? 1 : 0), 0, node);
      }
      return { type: 'node', path: findPath(doc.root, node) };
    });
  }
  function tagFor(doc, hit) {
    const nd = GT.at(doc.root, hit.path);
    if (hit.kind === 'word') {
      const w = nd.words[hit.wi];
      if (!w.id) {
        const base = GT.plain(w.text.replace(/^[~+\-]+/, ''), false).replace(/[^A-Za-z0-9]/g, '').slice(0, 8) || 'w';
        const ids = GT.collectIds(doc.root);
        w.id = ids.has(base) ? GT.nextId(doc, base) : base;
      }
      return w.id;
    }
    if (!nd.id) nd.id = GT.nextId(doc, (GT.plain(nd.label, true).replace(/[^A-Za-z]/g, '').toLowerCase() || 'n'));
    return nd.id;
  }
  /** Arrows drawn by hand are solid (movement), like the starters' arrows; one that starts at an affix
   *  (-ed, -s, +ing, +en) is dashed, like the lowering arrows in the shapes. */
  function makeArrow(a, b) {
    let style = 'solid';
    if (edit(doc => {
      if (a.kind === 'word') { const w = GT.at(doc.root, a.path).words[a.wi]; if (w && /^[-+]/.test(GT.plain(w.text, false))) style = 'dashed'; }
      const from = tagFor(doc, a), to = tagFor(doc, b);
      if (from === to) return false;
      doc.arrows.push({ from, to, style, bend: 1 });
      return { type: 'arrow', index: doc.arrows.length - 1 };
    })) done((style === 'dashed' ? 'Dashed arrow added (an ending moving down).' : 'Arrow added.') + ' Right-click it to change the line.');
  }

  // ------------------------------------------------------------------ drawing the stage
  function render() {
    setStatus();
    $('welcome').hidden = !S.empty;
    $('main').classList.toggle('narrow', $('main').clientWidth < 820);
    renderActionBar();
    if (!S.doc || S.empty) { paper.innerHTML = ''; return; }
    S.L = GT.layout(S.doc, S.style);
    const L = S.L;
    // fit to the window only when the tree's size or the window changes: never because the bar under the tree
    // or a panel's content changed (that made the tree jump under the pointer)
    if (S.fit) {
      const key = L.width + 'x' + L.height + '|' + window.innerWidth + 'x' + window.innerHeight + '|' + document.documentElement.className;
      if (key !== S.fitKey) { S.fitKey = key; S.zoom = fitZoom(S.readable); }
    }
    const k = S.zoom * PX;
    let svg = GT.toSVG(L, { background: null });
    svg = svg.replace(/^<svg ([^>]*?)width="[^"]*" height="[^"]*"/, `<svg $1width="${Math.round(L.width * k)}" height="${Math.round(L.height * k)}"`);
    const over = [];
    // invisible, named targets for every label and word, so screen readers and computer use can find them
    for (const h of L.hits) {
      const n = GT.at(S.doc.root, h.path);
      const name = h.kind === 'label' ? 'Node ' + GT.plain(n.label, true) : 'Word ' + GT.plain(n.words[h.wi].text.replace(/^~/, ''), false);
      const tip = h.kind === 'label' ? GT.labelInfo(n.label) || name : wordTip(n.words[h.wi].text) || name;
      over.push(`<rect class="hit-target" role="button" aria-label="${esc(name)}" x="${h.x}" y="${h.y}" width="${h.w}" height="${h.h}"><title>${esc(tip)}</title></rect>`);
    }
    for (const a of L.arrows) {
      const d = `M${a.x0} ${a.y0} C${a.c1[0]} ${a.c1[1]} ${a.c2[0]} ${a.c2[1]} ${a.x1} ${a.y1}`;
      if (S.sel && S.sel.type === 'arrow' && S.sel.index === a.index) over.push(`<path class="arrow-sel" d="${d}"/>`);
      over.push(`<path class="arrow-hit" data-arrow="${a.index}" d="${d}"/>`);
    }
    const box = (h, cls) => over.push(`<rect class="${cls}" x="${h.x}" y="${h.y}" width="${h.w}" height="${h.h}" rx="3"/>`);
    if (S.sel && S.sel.type === 'node') {
      const ps = S.sel.path.join();
      const mine = L.hits.filter(h => h.path.join() === ps);
      const lab = mine.find(h => h.kind === 'label');
      (lab ? [lab] : mine).forEach(h => box(h, 'sel-box'));
      if (lab && S.sel.wi === undefined) mine.filter(h => h.kind === 'word').forEach(h => box(h, 'hover-box'));
    }
    for (const mp of S.multi) { const h = L.hits.find(x => x.kind === 'label' && x.path.join() === mp.join()) || L.hits.find(x => x.path.join() === mp.join()); if (h) box(h, 'multi-box'); }
    if (S.arrowFrom) box(S.arrowFrom, 'from-box');
    if (drag && drag.target) box(drag.target, 'drop-box');
    svg = svg.replace('<svg ', '<svg role="group" aria-label="Syntax tree" ');
    svg = svg.replace('</svg>', '<g id="overlay">' + over.join('') + '</g></svg>');
    paper.innerHTML = svg;
    $('zoomLabel').textContent = Math.round(S.zoom * 100) + '%';
    paper.classList.toggle('arrow-mode', S.arrowMode);
    renderOutline();
    renderInspector();
    updateButtons();
  }
  /** Zoom that fits the tree in the window. readable: not below 75 % (a big tree then scrolls instead). */
  function fitZoom(readable) {
    const L = S.L, w = stage.clientWidth - 48, h = stage.clientHeight - 48;
    if (!L || w <= 0 || h <= 0) return 1;
    return Math.max(readable ? 0.75 : 0.25, Math.min(1.5, w / (L.width * PX), h / (L.height * PX)));
  }
  /** What the special words in a tree mean, for the pointer tip. */
  function wordTip(text) {
    const w = GT.plain(String(text).replace(/^~/, ''), false);
    const base = w.replace(/[_ᵢ].*$/, '');
    const tips = { 'Ø': 'Ø: empty, nothing is said here', PRO: 'PRO: the unspoken subject of an -ing or to clause', t: 't: trace, the place a word moved from',
      '-ed': '-ed: past tense ending (it moves down onto the verb)', '-s': '-s: present tense ending (it moves down onto the verb)',
      '-ing': '-ing: the -ing ending (it moves down onto the verb)', '+ing': '+ing: the -ing ending of be + -ing', '+en': '+en: the past participle ending of have + -en' };
    return tips[base] || '';
  }
  function setZoom(z) { S.fit = false; S.readable = false; S.zoom = Math.max(0.25, Math.min(4, z)); render(); }

  // ------------------------------------------------------------------ sidebar
  function renderSamples() {
    const box = $('sampleList');
    let html = '', group = '';
    GT.SAMPLES.forEach((s, i) => {
      if (s.group !== group) { group = s.group; html += `<div class="sb-sub">${esc(group)}</div>`; }
      html += `<div class="row" role="button" tabindex="0" aria-label="Open example ${esc(s.name)}" title="${esc(s.name)}" data-sample="${i}"><svg class="ic" viewBox="0 0 16 16"><circle cx="8" cy="3" r="1.6"/><path d="M8 4.6 4 10M8 4.6l4 5.4"/><circle cx="4" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/></svg>${esc(s.name)}</div>`;
    });
    box.innerHTML = html;
  }
  function renderTrees() {
    const box = $('treeList'); if (!box) return;
    let list = readTrees();
    $('backupTrees').hidden = list.length < 2;
    // with many trees, a box to find one by its name or its words
    const find = $('treeFind');
    find.hidden = list.length < 7;
    const want = find.hidden ? '' : find.value.trim().toLocaleLowerCase();
    if (want) list = list.filter(t => (t.name + ' ' + t.text).toLocaleLowerCase().includes(want));
    if (want && !list.length) { box.innerHTML = '<div class="sb-empty">No tree matches.</div>'; return; }
    if (!list.length) { box.innerHTML = '<div class="sb-empty">Trees you make are kept here.</div>'; return; }
    box.innerHTML = list.map(t => `<div class="row tree${t.id === S.treeId ? ' sel' : ''}" role="button" tabindex="0" data-tree="${esc(t.id)}" aria-label="Open my tree ${esc(t.name)}" title="${esc(t.name)}"><svg class="ic" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="3" r="1.6"/><path d="M8 4.6 4 10M8 4.6l4 5.4"/><circle cx="4" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/></svg><span class="nm">${esc(t.name)}</span><button class="rm" data-cptree="${esc(t.id)}" aria-label="Make a copy of ${esc(t.name)}" title="Make a copy">⧉</button><button class="rm" data-rmtree="${esc(t.id)}" aria-label="Remove ${esc(t.name)} from My trees" title="Remove from My trees">×</button></div>`).join('');
  }
  $('treeFind').addEventListener('input', renderTrees);
  $('treeFind').addEventListener('keydown', e => {      // Escape empties the box; pressed again it goes back to the tree
    if (e.key === 'Escape' && e.target.value) { e.preventDefault(); e.stopPropagation(); e.target.value = ''; renderTrees(); }
  });
  async function openTree(id) {
    if (id === S.treeId) return;
    const t = readTrees().find(x => x.id === id); if (!t) return;
    if (!(await confirmDiscard('opening another tree'))) return;
    loadDocument(t.name, (t.file && t.file.path) || '', t.text, { id: t.id, keep: true, style: t.style, saved: t.saved });
  }
  function removeTree(id) {
    const list = readTrees(), i = list.findIndex(x => x.id === id); if (i < 0) return;
    const [gone] = list.splice(i, 1);
    writeTrees(list);
    if (id === S.treeId) S.keep = false;
    renderTrees();
    // the Undo here puts it back in the list
    $('toastMsg').textContent = 'Removed “' + gone.name + '” from My trees';
    $('toastUndo').hidden = false; $('toast').hidden = false; $('abMsg').hidden = true;
    clearTimeout(toastTimer); toastTimer = setTimeout(hideToast, 6000);
    undoRemove = () => { const l = readTrees(); l.splice(Math.min(i, l.length), 0, gone); writeTrees(l); if (id === S.treeId) S.keep = true; renderTrees(); };
  }
  let undoRemove = null;
  /** A second tree with the same words, to try another analysis without losing the first. */
  function copyTree(id) {
    if (id === S.treeId) keepTree();         // the copy starts from what is on screen now
    const list = readTrees(), i = list.findIndex(x => x.id === id); if (i < 0) return;
    const { file, ...rest } = list[i];       // the copy has no file yet, so saving it cannot overwrite the first one
    let name = rest.name + ' copy', n = 2;
    while (list.some(t => t.name === name)) name = rest.name + ' copy ' + n++;
    list.splice(i + 1, 0, { ...rest, id: newId(), name, saved: '', updated: Date.now() });
    const kept = writeTrees(list);
    renderTrees();
    if (kept) hint('Made “' + name + '”');   // otherwise the “No room” message stays up
  }
  // My trees live inside the app, so they can be saved to one file and brought back from it
  async function backupTrees() {
    keepTree();
    const trees = readTrees().map(t => ({ name: t.name, text: t.text, style: t.style }));
    if (!trees.length) return;
    const r = await GT.host.save('', 'My trees.gtree', JSON.stringify({ format: 'grammar-tree-collection', trees }, null, 1));
    if (r) hint('Saved ' + trees.length + ' trees. Open that file to get them back.');
  }
  /** Adds the trees from such a file to the list, leaving out any that are already there. */
  function restoreTrees(trees) {
    const list = readTrees(), have = new Set(list.map(t => JSON.stringify([t.name, t.text])));
    let added = 0;
    for (const t of trees) {
      if (!t || typeof t.name !== 'string' || typeof t.text !== 'string' || have.has(JSON.stringify([t.name, t.text]))) continue;
      have.add(JSON.stringify([t.name, t.text]));
      list.push({ id: newId(), name: t.name, text: t.text, style: t.style, saved: '', updated: Date.now() });
      added++;
    }
    const kept = writeTrees(list);
    renderTrees();
    if (kept) hint(added ? 'Added ' + added + (added === 1 ? ' tree' : ' trees') + ' to My trees' : 'Those trees are already in My trees');
  }
  function renderOutline() {
    const box = $('outline');
    if (!S.doc) return;
    const ps = S.sel && S.sel.type === 'node' ? S.sel.path.join() : null;
    let html = '';
    const at = box.contains(document.activeElement) ? document.activeElement.dataset.path : null;
    (function walk(n, depth) {
      const words = n.words.map(w => GT.plain(w.text.replace(/^~/, ''), false)).join(' ');
      const lab = n.label ? GT.markup(n.label, true).map(r => r.sub ? `<sub>${esc(r.t)}</sub>` : esc(r.t)).join('') : '';
      const wordsH = n.words.map(w => GT.markup(w.text.replace(/^~/, ''), false).map(r => r.sub ? `<sub>${esc(r.t)}</sub>` : esc(r.t)).join('')).join(' ');
      html += `<div class="row${n._path.join() === ps ? ' sel' : ''}" role="button" tabindex="0" aria-current="${n._path.join() === ps}" aria-label="Select ${n.label ? 'node ' + esc(GT.plain(n.label, true)) : 'word'}${words ? ' ' + esc(words) : ''}" data-path="${n._path.join('.')}" title="${esc(n.label ? GT.labelInfo(n.label) : '')}" style="padding-left:${8 + depth * 12}px">${lab}${words ? ' <i>' + wordsH + '</i>' : ''}</div>`;
      n.kids.forEach(k => walk(k, depth + 1));
    })(S.doc.root, 0);
    box.innerHTML = html;
    // the list is redrawn after every choice: keep the keyboard where it was
    if (at !== null) { const row = box.querySelector(`[data-path="${at}"]`); if (row) row.focus(); }
  }
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // ------------------------------------------------------------------ inspector
  function renderInspector() {
    const nodeSel = S.sel && S.sel.type === 'node' && S.doc && GT.at(S.doc.root, S.sel.path);
    $('nodeEmpty').hidden = !!nodeSel;
    $('nodeFields').hidden = !nodeSel;
    if (nodeSel) {
      const n = nodeSel;
      setField('fLabel', n.label);
      $('fLabelBtn').textContent = n.label ? GT.plain(n.label, true) : 'a word (no label)';
      $('fLabelBtn').disabled = !n.label;
      document.querySelectorAll('.emptyrow button').forEach(b => { b.disabled = !takesEmpty(n); });
      setField('fWords', n.words.map(w => w.text).join(' '));
      setField('fTag', n.id);
      $('fTriangle').checked = n.triangle;
      $('fLabel').disabled = !n.label && !!n.words.length;
    }
    const arrowSel = S.sel && S.sel.type === 'arrow' && S.doc && S.doc.arrows[S.sel.index];
    $('arrowSection').hidden = !arrowSel;
    if (arrowSel) {
      const what = id => { let t = id; (function walk(n) { if (n.id === id) t = GT.plain(n.label, true); n.words.forEach(w => { if (w.id === id) t = GT.plain(w.text, false); }); n.kids.forEach(walk); })(S.doc.root); return t; };
      $('arrowWhat').textContent = 'From “' + what(arrowSel.from) + '” to “' + what(arrowSel.to) + '”';
      $('aStyle').value = arrowSel.style || 'dashed';
      $('aBend').value = arrowSel.bend === undefined ? 1 : arrowSel.bend;
      $('aOver').checked = !!arrowSel.over;
    }
    if (S.doc) setField('fCaption', S.doc.caption);
  }
  function setField(id, v) { const el = $(id); if (document.activeElement !== el) el.value = v || ''; }
  function syncStyleFields() {
    const st = S.style;
    $('sFont').value = st.font; $('sSpacing').value = st.spacing || 'even'; $('sSize').value = st.size; $('sLevel').value = st.levelGap; $('sGap').value = st.siblingGap;
    $('sWord').value = st.wordGap; $('sItalic').checked = st.italicWords; $('sLines').checked = st.wordLines; $('sCaption').checked = st.showCaption;
    $('sAlign').checked = !!st.alignWords; $('sDir').value = st.direction === 'rtl' ? 'rtl' : 'ltr';
    $('pDP').value = String(!!S.prefs.dp); $('pSurface').value = String(!!S.prefs.surface);
    $('vSize').textContent = st.size + ' pt'; $('vLevel').textContent = st.levelGap; $('vGap').textContent = st.siblingGap; $('vWord').textContent = st.wordGap;
  }
  function bindInspector() {
    $('sFont').innerHTML = Object.keys(GT.FONTS).map(f => `<option value="${f}">${(GT.FONT_NAMES && GT.FONT_NAMES[f]) || f}</option>`).join('');
    const styleField = (id, key, conv) => $(id).addEventListener('input', () => {
      S.style = Object.assign({}, S.style, { [key]: conv($(id)) });
      syncStyleFields(); render(); recordLater(); changed();
    });
    styleField('sFont', 'font', e => e.value);
    styleField('sSpacing', 'spacing', e => e.value);
    styleField('sSize', 'size', e => +e.value);
    styleField('sLevel', 'levelGap', e => +e.value);
    styleField('sGap', 'siblingGap', e => +e.value);
    styleField('sWord', 'wordGap', e => +e.value);
    styleField('sItalic', 'italicWords', e => e.checked);
    styleField('sLines', 'wordLines', e => e.checked);
    styleField('sCaption', 'showCaption', e => e.checked);
    styleField('sAlign', 'alignWords', e => e.checked);
    styleField('sDir', 'direction', e => e.value);
    $('pDP').addEventListener('change', () => GT.command('setPref', 'dp=' + $('pDP').value));
    $('pSurface').addEventListener('change', () => GT.command('setPref', 'surface=' + $('pSurface').value));
    const nodeField = (id, fn) => $(id).addEventListener('input', () => {
      const p = selPath(); if (!p) return;
      edit(doc => { fn(GT.at(doc.root, p), $(id)); }, 'later');
    });
    nodeField('fLabel', (n, el) => { if (n.label || !n.words.length) n.label = GT.cleanLabel(el.value); });
    nodeField('fWords', (n, el) => { setWordsKeepTags(n, el.value); });
    nodeField('fTag', (n, el) => { n.id = el.value.trim().replace(/[^A-Za-z0-9_\-]/g, ''); });
    $('fTriangle').addEventListener('change', () => { const p = selPath(); if (p) edit(doc => { GT.at(doc.root, p).triangle = $('fTriangle').checked; }); });
    const arrowField = (id, fn) => $(id).addEventListener('input', () => {
      if (!S.sel || S.sel.type !== 'arrow') return;
      const i = S.sel.index;
      edit(doc => { fn(doc.arrows[i], $(id)); }, 'later');
    });
    arrowField('aStyle', (a, el) => { a.style = el.value; });
    arrowField('aBend', (a, el) => { a.bend = +el.value; });
    arrowField('aOver', (a, el) => { a.over = el.checked; });
    $('fCaption').addEventListener('input', () => edit(doc => { doc.caption = $('fCaption').value.replace(/\n/g, ' '); }, 'later'));
    syncStyleFields();
  }

  // ------------------------------------------------------------------ pointer on the tree
  let drag = null;
  function toTree(e) {
    const svg = paper.querySelector('svg'); if (!svg || !S.L) return null;
    const r = svg.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width * S.L.width, y: (e.clientY - r.top) / r.height * S.L.height };
  }
  function hitAt(pt, kind) {
    if (!pt || !S.L) return null;
    let best = null;
    for (const h of S.L.hits) {
      if (kind && h.kind !== kind) continue;
      if (pt.x >= h.x - 2 && pt.x <= h.x + h.w + 2 && pt.y >= h.y - 2 && pt.y <= h.y + h.h + 2) { if (!best || h.kind === 'word') best = h; }
    }
    return best;
  }
  function selectHit(h, add) {
    if (add && h && S.sel && S.sel.type === 'node') {
      // Shift/⌘/Ctrl-click, or any tap while Select Several is on: collect several nodes (for Make Phrase)
      const k = h.path.join();
      if (S.sel.path.join() === k) S.sel = S.multi.length ? { type: 'node', path: S.multi.shift() } : null;
      else if (S.multi.some(p => p.join() === k)) S.multi = S.multi.filter(p => p.join() !== k);
      else S.multi.push(h.path);
      render(); return;
    }
    S.multi = [];
    S.sel = h ? { type: 'node', path: h.path, wi: h.kind === 'word' && GT.at(S.doc.root, h.path).label ? h.wi : undefined } : null;
    showInText();
    render();
  }
  function showInText() {
    if (!S.sel || S.sel.type !== 'node' || !S.doc || document.activeElement === src) return;
    const n = GT.at(S.doc.root, S.sel.path);
    if (n && n._s !== undefined) {
      src.setSelectionRange(n._s, n._e);
      const line = S.text.slice(0, n._s).split('\n').length - 1;
      const lh = parseFloat(getComputedStyle(src).lineHeight) || 19;
      if (line * lh < src.scrollTop || line * lh > src.scrollTop + src.clientHeight - lh * 2) src.scrollTop = Math.max(0, line * lh - lh * 2);
    }
  }
  paper.addEventListener('pointerdown', e => {
    if (e.button !== 0 || (MOD_MAC && e.ctrlKey)) return;      // Control-click on a Mac is a right-click

    stage.focus({ preventScroll: true });
    closeMenu();
    const t = e.target;
    if (t.dataset && t.dataset.arrow !== undefined && !S.arrowMode) { S.sel = { type: 'arrow', index: +t.dataset.arrow }; S.multi = []; render(); startLongPress(e, null); return; }
    const pt = toTree(e), h = hitAt(pt);
    if (S.arrowMode) {
      if (!h) { hint('Tap a word or a label'); return; }
      if (!S.arrowFrom) { S.arrowFrom = h; hint('Arrow: now tap where it ends (Esc to stop)'); render(); }
      else { const a = S.arrowFrom; S.arrowFrom = null; setArrowMode(false); makeArrow(a, h); }
      return;
    }
    const add = e.shiftKey || (MOD_MAC ? e.metaKey : e.ctrlKey) || (S.pickMany && !S.selFromAction);
    S.selFromAction = false;
    startLongPress(e, h);
    selectHit(h, add);
    if (add) return;
    if (h && h.path.length) drag = { from: h, x: e.clientX, y: e.clientY, moving: false, target: null };
  });
  window.addEventListener('pointermove', e => {
    if (!drag) return;
    if (!drag.moving && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 5) { drag.moving = true; hint('Drop on a sister to reorder, or on another node to put it underneath'); }
    if (!drag.moving) return;
    const h = hitAt(toTree(e), 'label');
    const src0 = drag.from.path.join();
    const ok = h && h.path.join() !== src0 && !(h.path.join() + ',').startsWith(src0 + ',') && h.path.slice(0, drag.from.path.length).join() !== src0;
    const nt = ok ? h : null;
    if ((nt && nt.path.join()) !== (drag.target && drag.target.path.join())) { drag.target = nt; render(); }
  });
  window.addEventListener('pointerup', e => {
    if (!drag) return;
    const d = drag; drag = null;
    if (d.moving && d.target) {
      const a = d.from.path, b = d.target.path;
      const sisters = a.length === b.length && a.slice(0, -1).join() === b.slice(0, -1).join();
      const pt = toTree(e);
      dropNode(a, b, sisters ? (pt.x < d.target.x + d.target.w / 2 ? 'before' : 'after') : 'child');
      hint('');
    } else if (d.moving) { hint(''); render(); }
  });
  paper.addEventListener('dblclick', e => {
    const h = hitAt(toTree(e));
    if (!h || S.arrowMode) return;
    S.multi = [];
    if (h.kind === 'label') { S.sel = { type: 'node', path: h.path }; render(); ops.rename(); }
    else startInline({ type: 'node', path: h.path, wi: h.wi }, 'word');
  });

  // ------------------------------------------------------------------ typing a label straight onto the tree
  function startInline(sel, kind) {
    if (!S.L || !S.doc) return;
    const n = GT.at(S.doc.root, sel.path); if (!n) return;
    const words = kind === 'word' || !n.label;
    const h = S.L.hits.find(x => x.path.join() === sel.path.join() && (words ? x.kind === 'word' : x.kind === 'label'));
    if (!h) return;
    S.sel = { type: 'node', path: sel.path }; render();
    const k = S.zoom * PX;
    const inp = document.createElement('input');
    inp.className = 'inline-edit';
    inp.value = words ? n.words.map(w => w.text).join(' ') : n.label;
    const wordBoxes = S.L.hits.filter(x => x.path.join() === sel.path.join() && x.kind === 'word');
    const bx = words && wordBoxes.length ? { x: Math.min(...wordBoxes.map(b => b.x)), w: Math.max(...wordBoxes.map(b => b.x + b.w)) - Math.min(...wordBoxes.map(b => b.x)) } : h;
    const w = Math.max(70, bx.w * k + 30);
    inp.style.left = (bx.x * k + bx.w * k / 2 - w / 2) + 'px';
    inp.style.top = (h.y * k - 3) + 'px';
    inp.style.width = w + 'px';
    inp.style.fontSize = (S.style.size * k) + 'px';
    inp.style.fontStyle = words && S.style.italicWords ? 'italic' : 'normal';
    paper.appendChild(inp);
    inp.focus(); inp.select();
    let done = false;
    const finish = ok => {
      if (done) return; done = true;
      const v = inp.value.trim();
      inp.remove();
      stage.focus({ preventScroll: true });
      if (!ok) return render();
      edit(doc => {
        const m = GT.at(doc.root, sel.path);
        if (words) setWordsKeepTags(m, v);
        else m.label = GT.cleanLabel(v);
      });
    };
    inp.addEventListener('keydown', e => {
      e.stopPropagation();
      if (e.key === 'Enter') { e.preventDefault(); finish(true); }
      else if (e.key === 'Escape') { e.preventDefault(); finish(false); }
      else if (e.key === 'Tab') { e.preventDefault(); finish(true); }
    });
    inp.addEventListener('blur', () => finish(true));
  }

  // ------------------------------------------------------------------ keyboard
  document.addEventListener('keydown', e => {
    const mod = MOD_MAC ? e.metaKey : e.ctrlKey;
    const typing = e.target === src || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName);
    // the Windows app has no menu bar: close from here (the Linux app catches these keys itself)
    if (e.ctrlKey && !e.altKey && GT.host.kind === 'webview2' && /^[wq]$/i.test(e.key)) { e.preventDefault(); window.close(); return; }
    // on the Mac app the menu bar owns the ⌘ shortcuts
    if (mod && !(GT.host.kind === 'webkit' && MOD_MAC)) {
      const k = e.key.toLowerCase();
      const map = { z: e.shiftKey ? 'redo' : 'undo', y: 'redo', s: e.shiftKey ? 'saveAs' : 'save', o: 'open', n: 'newFromSentence',
        e: e.shiftKey ? 'exportPDF' : 'exportPNG', '=': 'zoomIn', '+': 'zoomIn', '-': 'zoomOut', '0': 'zoomFit', g: 'group', k: 'checkTree' };
      if (map[k] && !(typing && e.target !== src && (k === 'z' || k === 'y'))) { e.preventDefault(); GT.command(map[k]); return; }
    }
    if (mod && e.target === src && (e.key === 'z' || e.key === 'Z')) { e.preventDefault(); return; }
    // Escape anywhere outside the tree (toolbar, side panels, a field) goes back to the tree
    const onCanvas = e.target === stage || e.target === document.body || paper.contains(e.target);
    if (e.key === 'Escape' && !onCanvas && $('sheet').hidden && $('picker').hidden && !(e.target.classList && e.target.classList.contains('inline-edit'))) {
      if (!$('menu').hidden) { closeMenu(); return; }
      e.preventDefault(); stage.focus({ preventScroll: true }); return;
    }
    if (typing || !onCanvas) return;              // Tab, Return and the letter keys keep their usual jobs off the tree
    if (e.key === 'Escape') { if (S.arrowMode) setArrowMode(false); else { S.sel = null; S.multi = []; render(); } closeMenu(); hideToast(); return; }
    if (mod || e.ctrlKey || e.metaKey) return;
    const p = selPath();
    switch (e.key) {
      case 'Tab': break;                         // Tab / Shift+Tab move to the toolbar and the side panel
      case 'u': case 'U': case 'Insert': e.preventDefault(); if (p) ops.addChild(); break;
      case 'Enter': e.preventDefault(); if (p) (e.shiftKey ? ops.addSibling() : ops.rename()); break;
      case 'Backspace': case 'Delete': e.preventDefault(); ops.delete(); break;
      case 'a': case 'A': e.preventDefault(); if (S.arrowMode) setArrowMode(false); else arrowFromSel(); break;
      case '?': e.preventDefault(); help(); break;
      case 'g': case 'G': e.preventDefault(); ops.group(); break;
      case 'F2': e.preventDefault(); ops.rename(); break;
      case 'F1': e.preventDefault(); help(); break;
      case 'ArrowUp': e.preventDefault(); if (p && p.length) selectPath(p.slice(0, -1)); else if (!p && S.doc) selectPath([]); break;
      case 'ArrowDown': e.preventDefault(); if (p) { const n = GT.at(S.doc.root, p); if (n.kids.length) selectPath(p.concat(0)); } else if (S.doc) selectPath([]); break;
      case 'ArrowLeft': case 'ArrowRight': {
        e.preventDefault();
        if (!p || !p.length) break;
        const d = e.key === 'ArrowLeft' ? -1 : 1;
        if (e.altKey) { move(d); break; }
        if (e.shiftKey) { extend(d); break; }
        const par = GT.at(S.doc.root, p.slice(0, -1)), j = p[p.length - 1] + d;
        if (j >= 0 && j < par.kids.length) selectPath(p.slice(0, -1).concat(j));
        break;
      }
    }
  });
  function selectPath(p) { S.sel = { type: 'node', path: p }; showInText(); render(); }
  function setArrowMode(on) {
    S.arrowMode = on; S.arrowFrom = null;
    $('arrowTool').classList.toggle('on', on);
    hint(on ? 'Arrow: tap the word or label where it starts (Esc to stop)' : '');
    render();
  }
  let hintTimer = 0;
  /** A short note. With a tree on screen it goes in the bar under the tree; otherwise it floats near the top. */
  function hint(msg) {
    const h = $('hint');
    clearTimeout(hintTimer);
    if (!S.empty && $('sheet').hidden) {
      h.classList.remove('farm');
      if (!msg) { if ($('toastUndo').hidden) hideToast(); return; }
      if (S.arrowMode) return;                       // the bar already says what to tap
      clearTimeout(toastTimer);
      $('toastMsg').textContent = msg; $('toastUndo').hidden = true; $('toast').hidden = false; $('abMsg').hidden = true;
      if (!drag) toastTimer = setTimeout(hideToast, 3200);
      return;
    }
    h.textContent = msg; h.classList.toggle('farm', !!msg);
    if (msg && !drag) hintTimer = setTimeout(() => h.classList.remove('farm'), 3200);
  }

  // ------------------------------------------------------------------ the text editor
  src.addEventListener('input', () => {
    S.text = src.value;
    clearTimeout(S.parseTimer);
    S.parseTimer = setTimeout(() => { reparse(); changed(); }, 90);
    recordLater(); updateButtons();
  });
  src.addEventListener('keydown', e => {
    if (e.key === 'Tab') { e.preventDefault(); document.execCommand('insertText', false, '  '); }
    else if (e.key === '[' && !e.altKey && !e.metaKey && !e.ctrlKey) {
      // type [ and get the closing ] too, when nothing is selected
      if (src.selectionStart === src.selectionEnd) { e.preventDefault(); document.execCommand('insertText', false, '[]'); src.setSelectionRange(src.selectionStart - 1, src.selectionStart - 1); }
    } else if (e.key === ']' && src.value[src.selectionStart] === ']' && src.selectionStart === src.selectionEnd) {
      e.preventDefault(); src.setSelectionRange(src.selectionStart + 1, src.selectionStart + 1);
    }
  });
  const caretSelect = () => {
    if (!S.doc || S.error) return;
    const pos = src.selectionStart;
    let best = null;
    (function walk(n) { if (n._s !== undefined && n._s <= pos && pos < n._e) { best = n; n.kids.forEach(walk); } })(S.doc.root);
    if (best && (!S.sel || S.sel.type !== 'node' || S.sel.path.join() !== best._path.join())) { S.sel = { type: 'node', path: best._path }; render(); }
  };
  src.addEventListener('click', caretSelect);
  src.addEventListener('keyup', e => { if (/^Arrow|Home|End|Page/.test(e.key)) caretSelect(); });
  function insertText(t) {
    if (document.activeElement && document.activeElement.classList.contains('inline-edit')) { document.execCommand('insertText', false, t); return; }
    const f = document.activeElement;
    if (f && f.tagName === 'INPUT' && f.closest('#inspector')) { document.execCommand('insertText', false, t); return; }
    src.focus(); document.execCommand('insertText', false, t);
  }

  // ------------------------------------------------------------------ files
  function changed() {
    const dirty = isDirty();
    const nm = $('docName');
    nm.innerHTML = esc(S.file.name) + (dirty ? ' <span class="dot">— Edited</span>' : '');
    $('docSub').textContent = S.file.path ? S.file.path.replace(/^.*[\\/]/, '').replace(/\.[^.]*$/, '') === S.file.name ? shortPath(S.file.path) : S.file.path : 'Grammar Tree';
    GT.host.title(S.file.name, dirty);
    keepSoon();
  }
  const shortPath = p => p.replace(/^\/Users\/[^/]+/, '~').replace(/[\\/][^\\/]*$/, '');
  const safeFile = n => GT.safeFile(n);
  function isDirty() { return snapshot() !== S.saved; }
  function projectText() { return JSON.stringify({ format: 'grammar-tree', version: 1, text: S.text, style: S.style }, null, 2) + '\n'; }
  /** Open a tree. o.keep: put it in My trees straight away (made by you); o.id: an entry of My trees. */
  function loadDocument(name, path, text, o = {}) {
    try {
      const many = JSON.parse(text);
      if (many && many.format === 'grammar-tree-collection' && Array.isArray(many.trees)) return restoreTrees(many.trees);
    } catch (e) { /* one tree */ }
    keepTree();                                   // the tree on screen stays in My trees
    S.practice = null;
    let body = text, style = null;
    try {
      const j = JSON.parse(text);
      if (j && j.format === 'grammar-tree') { body = j.text; style = j.style; }
    } catch (e) { /* plain bracket text */ }
    // a tree from another tool, written with parentheses: (S (NP the dog) (VP barked))
    if (/^\s*\(/.test(body)) { try { body = GT.importBrackets(body); } catch (e) { /* the text box will show what is wrong */ } }
    // a tree without its own style gets the default style, not the last tree's
    S.style = Object.assign({}, GT.DEFAULT_STYLE, style || o.style || {});
    syncStyleFields();
    S.file = { name: (name || 'Untitled').replace(/\.(gtree|txt|json)$/i, ''), path: path || '' };
    S.sel = null; S.multi = []; S.fit = true; S.readable = true; S.fitKey = ''; S.hist = []; S.hi = -1; S.pickMany = false;
    S.treeId = o.id || newId(); S.keep = !!o.keep; S.guessed = null;
    leaveEmpty();
    setText(body, 'now');
    S.saved = o.saved !== undefined ? o.saved : snapshot();
    changed();
    renderTrees();
  }
  async function confirmDiscard(what) {
    if (!isDirty()) return true;
    // the tree is kept in My trees, so nothing is lost; only a tree saved as a file is asked about
    if (!S.file.path) { keepTree(); if (S.keep) { done('“' + S.file.name + '” is kept in My trees (in the sidebar)', false); return true; } }
    const r = await sheet(`<h2>Save changes to “${esc(S.file.name)}” before ${what}?</h2><p class="muted">Your changes are lost if you don’t save them.</p>`,
      [['cancel', 'Cancel'], ['discard', 'Don’t Save'], ['save', 'Save', true]]);
    if (r === 'save') return await save(false);
    return r === 'discard';
  }
  async function save(as) {
    flushRecord();
    const r = await GT.host.save(as ? '' : S.file.path, safeFile(S.file.name) + '.gtree', projectText());
    if (!r) return false;
    S.file = { name: (r.name || S.file.name).replace(/\.(gtree|txt|json)$/i, ''), path: r.path || '' };
    S.saved = snapshot();
    changed();
    hint(GT.host.native ? 'Saved' : 'Downloaded ' + safeFile(S.file.name) + '.gtree');
    return true;
  }
  async function exportAs(ext, dpi, clear) {
    if (!S.L) return hint('Nothing to export yet');
    let b64;
    if (ext === 'png') b64 = GT.toPNG(S.L, dpi || 300, clear ? null : '#ffffff');
    else if (ext === 'tex') b64 = GT.textToBase64(GT.toForest(S.doc, S.style));
    else if (ext === 'svg') b64 = GT.textToBase64('<?xml version="1.0" encoding="UTF-8"?>\n' + GT.toSVG(S.L));
    else if (ext === 'pdf') {
      const p = GT.toPDF(S.L, { title: S.file.name.replace(/…$/, '') });
      if (p.missing.length) hint('The PDF fonts have no ' + p.missing.join(' ') + ' — use SVG or PNG for those');
      b64 = GT.binToBase64(p.data);
    }
    const r = await GT.host.export(safeFile(S.file.name) + (ext === 'png' && dpi && dpi !== 300 ? '-' + dpi + 'dpi' : '') + (clear ? '-clear' : '') + '.' + ext, ext, b64);
    if (r && GT.host.native) hint('Exported ' + (r.path || '').replace(/^.*[\\/]/, ''));
  }

  // ------------------------------------------------------------------ menus and sheets
  function openMenu(anchor, items) { openMenuAt(anchor.getBoundingClientRect(), items, 'below'); }
  let menuAt = null;                       // where the open menu is, for a second menu in the same place (Colour ▸)
  function openMenuAt(r, items, how) {
    const m = $('menu');
    menuAt = { r, how };
    m.innerHTML = items.map((it, i) => it === '-' ? '<div class="sep"></div>' : it.head ? `<div class="mh">${esc(it.head)}</div>` : `<div class="mi" role="menuitem" tabindex="-1" aria-label="${esc(it.label)}" data-i="${i}"><span>${esc(it.label)}</span><span class="k">${esc(it.key || '')}</span></div>`).join('');
    m.hidden = false;
    if (how === 'below') {
      m.style.top = Math.max(8, Math.min(window.innerHeight - m.offsetHeight - 8, r.bottom + 6)) + 'px';
      if (r.bottom + 6 + m.offsetHeight > window.innerHeight - 8 && r.top - m.offsetHeight - 6 > 8) m.style.top = (r.top - m.offsetHeight - 6) + 'px';
      m.style.left = Math.max(8, Math.min(window.innerWidth - m.offsetWidth - 8, r.right - m.offsetWidth + 10)) + 'px';
    } else {
      m.style.top = Math.max(8, Math.min(window.innerHeight - m.offsetHeight - 8, r.top)) + 'px';
      m.style.left = Math.max(8, Math.min(window.innerWidth - m.offsetWidth - 8, r.left)) + 'px';
    }
    m.onclick = e => { const el = e.target.closest('.mi'); if (!el) return; closeMenu(); items[+el.dataset.i].run(); };
  }
  function closeMenu() { $('menu').hidden = true; }
  document.addEventListener('pointerdown', e => { if (!e.target.closest('#menu') && !e.target.closest('[data-cmd$=Menu]')) closeMenu(); }, true);
  const K = MOD_MAC ? '⌘' : 'Ctrl+';
  function exportMenu() {
    openMenu($('exportBtn'), [
      { head: 'Save' },
      { label: 'Save the tree (a file you can open again)…', key: K + 'S', run: () => save(false) },
      '-', { head: 'Export — for a teacher: PDF' },
      { label: 'Save as PDF (for a teacher, prints sharp)', key: K + '⇧E', run: () => exportAs('pdf') },
      { label: 'Save as picture (PNG) for papers and documents', key: K + 'E', run: () => exportAs('png', 300) },
      { label: 'Save as picture (PNG) for slides', run: () => exportAs('png', 150) },
      { label: 'Save as picture (PNG), extra sharp for print', run: () => exportAs('png', 600) },
      { label: 'Save as picture (PNG), clear background', run: () => exportAs('png', 300, true) },
      { label: 'Save as drawing (SVG) for drawing programs', run: () => exportAs('svg') },
      { label: 'Save as LaTeX file (.tex)…', run: () => exportAs('tex') },
      '-',
      { label: 'Copy as picture (paste into a document)', run: copyImage },
      { label: 'Copy as LaTeX code', run: copyLaTeX },
      { label: 'Copy the bracket text (Advanced)', run: () => { navigator.clipboard.writeText(S.text).then(() => hint('Bracket text copied')); } },
      '-',
      { label: 'Paste a tree from another tool (brackets or parentheses)', run: pasteTree },
    ]);
  }
  function copyLaTeX() {
    if (!S.doc) return hint('Nothing to copy yet');
    navigator.clipboard.writeText(GT.toForest(S.doc, S.style)).then(() => hint('LaTeX code copied — paste it into your LaTeX file'), () => hint('Copying is not allowed here: use Save as LaTeX file instead'));
  }
  /** A tree copied from another tool (labelled brackets or parentheses): taken from the clipboard, or pasted into a box. */
  async function pasteTree() {
    let text = '';
    try { text = await navigator.clipboard.readText(); } catch (e) { /* not allowed here: ask for the text */ }
    if (!/^\s*[(\[]/.test(text || '')) {
      const r = await sheet(`<h2>Paste a tree from another tool</h2>
        <textarea class="big" id="sheetInput" rows="6" aria-label="Tree as text" placeholder="[S [NP the dog] [VP barked]]   or   (S (NP the dog) (VP barked))" autocapitalize="off" spellcheck="false"></textarea>
        <p class="muted">Paste labelled brackets or parentheses here, then press Open.</p>`,
      [['cancel', 'Cancel'], ['ok', 'Open', true]], 'sheetInput');
      if (r.v !== 'ok') return;
      text = r.input;
    }
    let body;
    try { body = GT.importBrackets(text); GT.parse(body); } catch (e) { return hint('That text is not a tree: ' + e.message); }
    if (!(await confirmDiscard('opening the pasted tree'))) return;
    loadDocument('Pasted tree', '', body, { keep: true });
    done('Pasted tree opened', false);
  }
  async function copyImage() {
    if (!S.L) return;
    try { await GT.host.copyImage(GT.toPNG(S.L, 300)); hint('Picture copied — paste it into your document'); }
    catch (e) { hint('Copying pictures is not allowed here: use Export instead'); }
  }
  function sheet(html, buttons, inputId) {
    return new Promise(res0 => {
      const res = v => res0(inputId ? { v, input: (document.getElementById(inputId) || {}).value || '' } : v);
      const back = $('sheet'), body = $('sheetBody');
      body.classList.remove('wide');
      body.innerHTML = html + '<div class="btnrow">' + buttons.map(([v, l, primary]) => `<button data-v="${v}"${primary ? ' class="primary"' : ''}>${esc(l)}</button>`).join('') + '</div>';
      back.hidden = false;
      const done = v => { back.hidden = true; document.removeEventListener('keydown', key, true); res(v); };
      const key = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(buttons[0][0]); } else if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); done(buttons.find(b => b[2])[0]); } };
      document.addEventListener('keydown', key, true);
      body.onclick = e => { const b = e.target.closest('button[data-v]'); if (b) done(b.dataset.v); };
      const p = body.querySelector('button.primary');
      if (inputId) document.getElementById(inputId).focus(); else if (p) p.focus({ preventScroll: true });
      body.scrollTop = 0;
    });
  }
  function help() {
    const tr = rows => '<table>' + rows.map(r => `<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td></tr>`).join('') + '</table>';
    const labels = [['CP', 'C′', 'C'], ['TP', 'T′', 'T'], ['NegP', 'Neg'], ['PerfP', 'Perf'], ['ProgP', 'Prog'], ['AuxP', 'Aux'], ['VP', 'V′', 'V'],
      ['DP', 'D'], ['NP', 'N′', 'N'], ['AdjP', 'Adj'], ['AdvP', 'Adv'], ['PP', 'P'], ['Conj'], ['?']];
    const meaning = l => GT.labelInfo(l).replace(/^[^:]*:\s*/, '');
    const words = [['Ø', 'Empty: nothing is said here (for example the C of a normal sentence).'],
      ['PRO', 'The unspoken subject of an -ing or to clause (Kim wants PRO to leave).'],
      ['t', 'Trace: the place a word moved away from (in questions).'],
      ['-ed, -s', 'The tense ending. It sits in T and moves down onto the verb (dashed arrow).'],
      ['be+ing, have+en', 'A helping verb and the ending it puts on the next verb.'],
      ['Xᵢ  (small i)', 'Index: two places that are the same person or thing.']];
    const keys = [['Click', 'Select a label or a word.'], ['Double-click or Return', 'Change the label (or edit the word).'], ['U', 'Add a node under the selected one.'],
      ['⇧Return', 'Add a sister to the right.'], ['G', 'Make a phrase from the selected words.'], ['⇧← / ⇧→', 'Select the next word too.'],
      ['⌫', 'Delete it (and what is under it).'], ['Arrow keys', 'Move around the tree.'], ['⌥← / ⌥→', 'Move it left or right.'],
      ['A', 'Draw an arrow from the selected word.'], ['Tab / ⇧Tab', 'Go to the toolbar and the side panel.'], ['Esc', 'Back to the tree.'],
      ['Drag a label', 'Onto a sister to reorder; onto another node to move it under that node.']];
    const notation = [
      ['[NP [D the] [N dog]]', 'A node is [Label …]. Words go right after the label of a head.'],
      ["T' or T′", 'Bar level: an apostrophe after a label becomes the prime ′ (T\'\' gives ″).'],
      ['NP_i   TP_{[-fin]}', 'Subscripts: one letter or number after _, or anything inside { }.'],
      ['Ø   \\0   PRO   t', 'Empty C, the unspoken subject, a trace. They stay upright.'],
      ['[T -ed@t1]  [V slip@v1]', 'A tag after @ names a word (or a label, [NP@n1 …]) for arrows.'],
      ['-> t1 v1', 'On its own line: a dashed arrow from @t1 to @v1 (affix lowering).'],
      ['-> a b solid bend=1.5 over', 'Arrow options: solid / dashed / dotted, curve depth, curve above.'],
      ['[Prog be +ing]', 'A piece starting with + joins the piece before it: be+ing.'],
      ['[NP ^the farm cat]', 'A triangle over several words (for courses that allow it).'],
      ['~word', 'Switch italics off (or on) for one word.'],
      ['\\b{dog}   \\s{dog}   \\u{dog}', 'Bold, struck through (a copy that moved away), underlined.'],
      ['\\sc{past}   \\box{NP}   x^{2}', 'Small capitals, a box around it, raised text.'],
      ['\\c{red}{dog}', 'Colour: red, blue, green, orange, purple, gray, or a code such as #aa3300.'],
      ['T\\n{[past]}   gato\\ncat', 'A second, smaller line: features under a label, or a gloss (meaning) under a word. Use { } when it has spaces or brackets.'],
      ['caption: …', 'On its own line: words under the tree (the caption).'],
      ['# note', 'A line starting with # is a note and is not drawn.'],
    ];
    sheet('<h2>What the labels mean</h2><p class="muted">A label ending in P is a whole phrase. A label with ′ (bar) is the middle level. A label with no mark is the head: one word.</p>' +
      tr(labels.map(g => [g.join('  '), meaning(g[0])])) +
      '<h2 class="sp">Special words in the tree</h2>' + tr(words.concat([['Op', 'The unspoken who or which of a relative clause (the book Op that Kim read).']])) +
      '<h2 class="sp">Help from the app</h2>' + tr([['Guess the whole tree', 'In New Tree, the app works out every word’s class and the phrases. Tap a word to fix its class and the tree is worked out again. A word it cannot place is marked “?”.'],
        ['Check', 'Reads your tree and lists what breaks a rule (Fix), what is unusual (Look) and how this app draws it (Tip). Tap a line to go to that place.'],
        ['Compare with the app’s tree', 'Shows which phrases of your tree match the tree the app would draw for the same sentence.'],
        ['Practice', 'Sentences from easy to hard. You build, the app checks and compares.']]) +
      '<h2 class="sp">Choices in the Style panel</h2>' + tr([['Noun phrases: NP or DP', 'NP: the, a… sit inside the noun phrase. DP: the determiner heads its own phrase over the NP. Both are used in syntax books; ask which one your course uses.'],
        ['Verbs: endings or surface words', 'Endings: -ed, -s, be+ing sit in T and Prog, with arrows (affix hopping). Surface words: the words as you say them (is cooking).'],
        ['All words on one line at the bottom', 'Every word drops to one line under the tree, with a thin line up to its label.'],
        ['Reading direction', 'Right to left draws the tree mirrored, for languages such as Arabic and Hebrew.']]) +
      '<h2 class="sp">Using the keyboard</h2>' + tr(keys) +
      '<h2 class="sp">Advanced: typing trees as bracket text</h2>' + tr(notation),
    [['ok', 'Done', true]]);
  }

  // ------------------------------------------------------------------ a new tree: type the sentence, then pick a shape or build it by tapping
  const titleFrom = s => GT.titleFrom(s);
  async function newFromSentence() {
    if (!(await confirmDiscard('starting a new tree'))) return;
    await sentenceStep('');
  }
  /** Step 1: the sentence (filled in with `sentence`), then step 2; Back in step 2 comes back here. */
  async function sentenceStep(sentence) {
    for (;;) {
      const kept = !S.empty && (S.keep || isDirty()) ? ' The tree you have now stays in <b>My trees</b> in the sidebar.' : '';
      const r = await sheet(`<div class="steps">Step 1 of 2</div><h2>New tree: type or paste the sentence</h2>
        <input class="big" id="sheetInput" aria-label="Sentence" placeholder="Type a sentence" value="${esc(sentence)}" autocomplete="off" spellcheck="false">
        <p class="muted">Next the app draws the tree for it: check it and fix any word, or pick a quick shape or build it yourself.${kept}</p>`,
      [['cancel', 'Cancel'], ['blank', 'Empty tree (skeleton)'], ['next', 'Next', true]], 'sheetInput');
      if (r.v === 'blank') return loadDocument('Untitled', '', BLANK, { keep: true });
      if (r.v !== 'next') return;
      sentence = r.input.trim().replace(/\s+/g, ' ');
      if (!GT.tokens(sentence).length) { hint('Type a sentence first'); continue; }
      if ((await shapeStep(sentence)) !== 'back') return;
    }
  }
  const ROLE_COL = { subject: '#0a7aff', aux: '#d6409f', verb: '#e5484d', rest: '#30a46c', be: '#f76b15', ing: '#8e4ec6', ingRest: '#12a594', second: '#a18072', wh: '#b08800' };
  const STARTER_FOR = { wh: 'wh', control: 'control', modal: 'modal' };
  // word classes in the guess step: one colour each
  const CLASS_COL = { N: '#0a7aff', V: '#e5484d', Aux: '#d6409f', D: '#30a46c', Adj: '#f76b15', Adv: '#8e4ec6', P: '#12a594', C: '#b08800', Conj: '#a18072', Neg: '#6e56cf' };
  const guessNow = (sentence, fix) => { try { return GT.guessTree(sentence, Object.assign({ fix }, buildOpts())); } catch (e) { console.error(e); return null; } };
  function shapeStep(sentence, start = {}) {
    return new Promise(res => {
      const toks = GT.tokens(sentence), guess = GT.guessRoles(toks, sentence), roles = guess.roles, info = guess.info;
      // the whole-tree guess, rebuilt each time the user fixes a word's class
      const fix = Object.assign({}, start.fix || {});
      let g = guessNow(sentence, fix), wordAt = null, kept = '';   // kept: why the last choice was not used
      const guessOK = !!(g && g.text && !g.unsure);
      // the guess is the suggestion when it found a whole tree; otherwise a shape, or "Build it myself" when none fits
      let tpl = (start.guess || guessOK) ? 'guess' : guess.best === 'flat' ? (info.question ? 'question' : 'simple') : guess.best, active = null, text = '';
      const starters = info.starters.map(k => GT.SAMPLES.findIndex(x => x.key === STARTER_FOR[k])).filter(i => i >= 0);
      const back = $('sheet'), body = $('sheetBody');
      body.classList.add('wide');
      let picked = false;
      const guessCard = () => `<button class="tplcard${tpl === 'guess' ? ' on' : ''}" data-tpl="guess" aria-label="Let the app guess the whole tree"><b>Guess the whole tree</b><em>any sentence</em>${guessOK ? '<span class="star">★ Suggested for this sentence</span>' : ''}<span>The app works out every word's class and the phrases. You check it and fix any word.</span></button>`;
      const svgOf = t => { const L = GT.layout(GT.parse(t), GT.DEFAULT_STYLE); return GT.toSVG(L).replace(/ width="[^"]*" height="[^"]*"/, ` width="${L.width}" height="${L.height}" preserveAspectRatio="xMidYMid meet"`); };
      const drawGuess = () => {
        // the guess first; the quick shapes and "build it myself" stay one tap away, as a short row
        let html = `<div class="steps">Step 2 of 2</div><h2>The app’s tree for “${esc(sentence)}”</h2>` +
          '<div class="others"><span class="muted">Or instead:</span> ' + GT.TEMPLATES.map(t => `<button class="link" data-tpl="${t.id}" aria-label="Use the shape ${esc(t.name)} (${esc(t.term)})">${esc(t.name)}</button>`).join(' · ') +
          ' · <button class="link" data-tpl="flat">Build it myself</button></div>';
        if (kept) html += `<div class="warn" role="alert">${esc(kept)}</div>`;
        if (!g || !g.text) html += '<div class="warn" role="alert">The app could not read these words. Try a shape, or build it yourself.</div>';
        else if (g.unsure) html += '<div class="warn" role="alert">The app found no whole tree for these words, so the words it could not place are under “?”. Fix a word below, or pick a shape.</div>';
        html += '<p class="muted">Each word shows the class the app gave it. If one is wrong, tap it and pick the right class: the tree is guessed again around your choice.</p><div class="words">' +
          (g ? g.words : []).map((w, i) => { const c = CLASS_COL[w.role]; return `<button class="wchip${wordAt === i ? ' on' : ''}${w.fixed ? ' fixed' : ''}" data-gi="${i}" aria-label="Word ${esc(w.w)}, ${esc(w.label)}${w.fixed ? ', chosen by you' : ''}" aria-expanded="${wordAt === i}" style="${c ? `border-color:${c};background:${c}22` : 'opacity:.6'}">${esc(w.w)}<small>${esc(w.label)}${w.fixed ? ' ✓' : ''}</small></button>`; }).join('') + '</div>';
        if (wordAt !== null && g && g.words[wordAt]) {
          const w = g.words[wordAt];
          html += `<div class="classes" role="group" aria-label="Class of ${esc(w.w)}"><span class="muted">“${esc(w.w)}” is a:</span> ` +
            `<button class="role${fix[wordAt] ? '' : ' on'}" data-cls="">Let the app choose</button>` +
            GT.GUESS_ROLES.map(r => `<button class="role${fix[wordAt] === r.role ? ' on' : ''}" data-cls="${r.role}"><i style="background:${CLASS_COL[r.role]}"></i>${esc(r.name)}</button>`).join('') + '</div>';
        }
        text = g && g.text ? g.text : '';
        let prev = '<div class="muted">No tree yet.</div>';
        if (text) { try { prev = svgOf(text); } catch (e) { text = ''; } }
        html += `<div class="preview" aria-label="Preview of the tree">${prev}</div>
          <div class="btnrow"><button data-v="back">Back</button><span class="spacer"></span><button data-v="cancel">Cancel</button><button data-v="make" class="primary"${text ? '' : ' disabled'}>Make Tree</button></div>`;
        body.innerHTML = html;
      };
      // in the guess step, focus goes to Make Tree (so Enter makes the tree), or to the other choices when there is none
      const guessFocus = () => body.querySelector('button.primary:not(:disabled)') || body.querySelector('.others button');
      const draw = () => {
        if (tpl === 'guess') return drawGuess();
        const noFit = guess.best === 'flat' && !picked;      // nothing fits: Return builds it by tapping
        const T = GT.TEMPLATES.find(t => t.id === tpl), R = roles[tpl];
        if (!active || !T.roles.includes(active)) active = T.roles[0];
        const roleOf = i => T.roles.find(r => (R[r] || []).includes(i));
        let html = `<div class="steps">Step 2 of 2</div><h2>Pick a shape for “${esc(sentence)}”</h2>`;
        if (info.warning) html += `<div class="warn" role="alert">${esc(info.warning)}</div>`;
        html += '<div class="tplcards">' + guessCard() +
          GT.TEMPLATES.map(t => `<button class="tplcard${t.id === tpl ? ' on' : ''}" data-tpl="${t.id}" aria-label="Shape ${esc(t.name)} (${esc(t.term)})"><b>${esc(t.name)}</b><em>${esc(t.term)}</em>${t.id === guess.best && !guessOK ? '<span class="star">★ Suggested for this sentence</span>' : ''}<span>${esc(t.example)}</span></button>`).join('') +
          `<button class="tplcard${guess.best === 'flat' && !guessOK ? ' sugg' : ''}" data-tpl="flat" aria-label="Build it myself"><b>Build it myself</b>${guess.best === 'flat' && !guessOK ? '<span class="star">★ Suggested for this sentence</span>' : ''}<span>Every word gets a label (“?” when the app does not know it). Tap words to group them into phrases.</span></button></div>`;
        if (starters.length) html += '<div class="starters"><span class="muted">Or start from a starter tree that may fit:</span> ' + starters.map(i => `<button class="link" data-starter="${i}">${esc(GT.SAMPLES[i].name)}</button>`).join(' · ') + '</div>';
        html += '<p class="muted">Check which words are which: tap a colour, then tap the words that belong to it.</p><div class="roles">' +
          T.roles.map(r => `<button class="role${r === active ? ' on' : ''}" data-role="${r}" aria-label="Part ${esc(GT.ROLE_NAMES[r])}"><i style="background:${ROLE_COL[r]}"></i>${esc(GT.ROLE_NAMES[r])}</button>`).join('') +
          '</div><div class="words">' +
          toks.map((t, i) => { const r = roleOf(i); return `<button class="wchip" data-wi="${i}" aria-label="Word ${esc(t.w)}" style="${r ? `border-color:${ROLE_COL[r]};background:${ROLE_COL[r]}22` : 'opacity:.6'}">${esc(t.w)}<small>${r ? esc(GT.ROLE_NAMES[r]) : 'not in tree'}</small></button>`; }).join('') + '</div>';
        // a shape that cannot take these words (an odd word read as an -ing verb) shows a message, not a broken dialog
        let b;
        try { b = GT.buildTemplate(tpl, toks, R, sentence, buildOpts()); } catch (e) { console.error(e); b = { text: '', missing: [] }; }
        text = b.text;
        let prev;
        if (b.missing.length) prev = `<div class="muted">Tap a word for: ${b.missing.map(r => esc(GT.ROLE_NAMES[r])).join(', ')}</div>`;
        else {
          // the whole tree, scaled down to fit the box
          try { const L = GT.layout(GT.parse(text), GT.DEFAULT_STYLE); prev = GT.toSVG(L).replace(/ width="[^"]*" height="[^"]*"/, ` width="${L.width}" height="${L.height}" preserveAspectRatio="xMidYMid meet"`); }
          catch (e) { text = ''; prev = '<div class="muted">These words do not fit this shape yet.</div>'; }
        }
        html += `<div class="preview" aria-label="Preview of the tree">${prev}</div>
`;
        html += `
          <div class="btnrow"><button data-v="back">Back</button><span class="spacer"></span><button data-v="cancel">Cancel</button>${noFit ? `<button data-v="make"${text ? '' : ' disabled'}>Make Tree with this shape</button><button data-v="flat" class="primary">Build it myself</button>` : `<button data-v="make" class="primary"${text ? '' : ' disabled'}>Make Tree</button>`}</div>`;
        body.innerHTML = html;
      };
      const key = e => {
        if (e.key === 'Escape' && tpl === 'guess' && wordAt !== null) {     // Escape closes the class list first
          e.preventDefault(); e.stopPropagation(); const i = wordAt; wordAt = null; draw();
          const el = body.querySelector(`[data-gi="${i}"]`); if (el) el.focus({ preventScroll: true });
        } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish('cancel'); }
        else if (e.key === 'Enter' && !(e.target && e.target.tagName === 'BUTTON' && !e.target.closest('.btnrow'))) { e.preventDefault(); e.stopPropagation(); finish(tpl !== 'guess' && guess.best === 'flat' && !picked ? 'flat' : 'make'); }
      };
      const finish = (v, arg) => {
        if (v === 'make' && !text) return;
        back.hidden = true; body.classList.remove('wide'); body.onclick = null;
        document.removeEventListener('keydown', key, true);
        if (v === 'make' && tpl === 'guess') {
          loadDocument(titleFrom(sentence), '', text, { keep: true });
          S.guessed = { sentence, fix: Object.assign({}, fix) };   // for Guess Again
          done('The app guessed this tree: check it. Tap any label to change it, or All Actions › Guess the Tree Again to fix a word’s class.', false);
        } else if (v === 'make') {
          loadDocument(titleFrom(sentence), '', text, { keep: true });
          {
            const T = GT.TEMPLATES.find(t => t.id === tpl);
            done('Tree made from the “' + T.name + '” shape. Tap any label to change it.', false);
          }
        } else if (v === 'flat') startFlat(sentence, info);
        else if (v === 'starter') {
          const st = GT.SAMPLES[arg];
          loadDocument(titleFrom(sentence), '', st.text.replace(/\ncaption:[^\n]*/, '') + 'caption: ' + sentence + '\n', { keep: true });
          done('Starter “' + st.name + '” opened. Double-click a word to put in your own words.', false);
        }
        res(v);
      };
      body.onclick = e => {
        const t = e.target.closest('[data-tpl]');
        const again = sel => { draw(); const el = sel ? body.querySelector(sel) : guessFocus(); if (el) el.focus({ preventScroll: true }); };
        if (t) { if (t.dataset.tpl === 'flat') finish('flat'); else { tpl = t.dataset.tpl; picked = true; again(tpl === 'guess' ? null : `[data-tpl="${tpl}"]`); } return; }
        const st = e.target.closest('[data-starter]'); if (st) { finish('starter', +st.dataset.starter); return; }
        const gw = e.target.closest('[data-gi]');
        if (gw) { const i = +gw.dataset.gi; wordAt = wordAt === i ? null : i; again(wordAt === null ? `[data-gi="${i}"]` : '[data-cls].on'); return; }
        const cl = e.target.closest('[data-cls]');
        if (cl) {
          const i = wordAt, before = g, had = fix[i];
          if (cl.dataset.cls) fix[i] = cl.dataset.cls; else delete fix[i];
          g = guessNow(sentence, fix); wordAt = null; kept = '';
          // a class that leaves no whole tree: keep the last good guess rather than a row of "?"
          if (cl.dataset.cls && (!g || g.unsure) && before && !before.unsure) {
            if (had) fix[i] = had; else delete fix[i];
            const name = (GT.GUESS_ROLES.find(r => r.role === cl.dataset.cls) || { name: '' }).name.replace(/\s*\(.*$/, '').toLowerCase();
            kept = `No whole tree has “${before.words[i].w}” as a ${name}, so the app kept its last guess.`;
            g = before;
          }
          again(`[data-gi="${i}"]`); return;
        }
        const r = e.target.closest('[data-role]'); if (r) { active = r.dataset.role; again(`[data-role="${active}"]`); return; }
        const w = e.target.closest('[data-wi]');
        if (w) {
          const i = +w.dataset.wi, R = roles[tpl], had = (R[active] || []).includes(i);
          for (const k in R) R[k] = (R[k] || []).filter(x => x !== i);
          if (!had) (R[active] = R[active] || []).push(i);
          again(`[data-wi="${i}"]`); return;
        }
        const b = e.target.closest('button[data-v]'); if (b && !b.disabled) finish(b.dataset.v);
      };
      document.addEventListener('keydown', key, true);
      back.hidden = false;
      draw();
      body.scrollTop = 0;
      const first = tpl === 'guess' ? guessFocus() : body.querySelector(guess.best === 'flat' ? '.tplcard.sugg' : '.tplcard.on');
      if (first) first.focus({ preventScroll: true });
    });
  }
  /** Step 2 again, in guess mode, for the sentence of the tree that is open (its caption), keeping the word classes fixed so far. */
  async function guessAgain() {
    const sentence = (S.doc && S.doc.caption || '').replace(/^surface form:\s*/i, '').trim() || (S.guessed ? S.guessed.sentence : '');
    if (!sentence || !GT.tokens(sentence).length) return hint('This tree has no sentence under it to guess from: use New Tree from a Sentence');
    const fix = S.guessed && S.guessed.sentence === sentence ? S.guessed.fix : {};
    if (!(await confirmDiscard('guessing the tree again'))) return;
    if ((await shapeStep(sentence, { guess: true, fix })) === 'back') await sentenceStep(sentence);
  }
  function startFlat(sentence, info) {
    loadDocument(titleFrom(sentence), '', GT.flatTree(GT.tokens(sentence), sentence, Object.assign({}, info, buildOpts())), { keep: true });
    S.pickMany = true; S.sel = null; render();
    hint('Tap the words of one phrase, then Make Phrase');
  }
  // ------------------------------------------------------------------ Check My Tree, Compare, Practice
  const LEVEL_WORD = { error: 'Fix', warn: 'Look', tip: 'Tip' };
  async function checkTree() {
    if (S.empty) return hint('Make or open a tree first');
    if (!S.doc) return hint('The bracket text has a mistake: fix that first (see Advanced)');
    let f = [];
    try { f = GT.checkTree(S.doc, buildOpts()); } catch (e) { return hint('The check could not read this tree'); }
    const sum = GT.checkSummary(f);
    const order = { error: 0, warn: 1, tip: 2 };
    f = f.map((x, i) => Object.assign({ i }, x)).sort((a, b) => order[a.level] - order[b.level] || a.i - b.i);
    let html = '<h2>Check My Tree</h2>';
    html += f.length ? `<p><b>${esc(sum.text)}</b> Tap a line to go to that place in the tree.</p>` : '<p><b>Nothing to fix.</b> The tree follows the rules this app knows. It cannot tell whether it is the tree your course wants.</p>';
    html += '<div class="findings">' + f.map((x, k) => `<button class="finding ${x.level}" data-v="f${k}"><i>${LEVEL_WORD[x.level]}</i><span>${esc(x.msg)}</span></button>`).join('') + '</div>';
    html += '<p class="muted">Fix: breaks a rule of tree drawing. Look: unusual, may be right. Tip: how this app draws it. Set NP or DP and the verb style in the Style panel; the check follows them.</p>';
    const r = await sheet(html, [['close', 'Close'], ['compare', 'Compare with the app’s tree'], ['ok', 'Done', true]]);
    if (typeof r === 'string' && r[0] === 'f') { const x = f[+r.slice(1)]; if (x && Array.isArray(x.path) && GT.at(S.doc.root, x.path)) selectPath(x.path); hint(x.msg); }
    else if (r === 'compare') compareTree();
  }
  async function compareTree() {
    if (S.empty || !S.doc) return hint('Make or open a tree first');
    const sentence = (S.practice && S.practice.sentence) || S.doc.caption || '';
    if (!sentence) return hint('This tree has no sentence under it (a caption), so the app cannot work out its own tree to compare');
    const said = sentence.replace(/^surface form:\s*/i, '').trim();
    const ans = guessNow(said, S.guessed && S.guessed.sentence === said ? S.guessed.fix : {});
    if (!ans || !ans.text || ans.unsure) return hint('The app cannot find a whole tree for this sentence, so there is nothing to compare with');
    const r = GT.compareTrees(S.doc, GT.parse(ans.text));
    const piece = x => `<b>${esc(x.label)}</b> over ${x.words ? '“' + esc(x.words) + '”' : 'an empty place'}`;
    let html = `<h2>Your tree and the app’s tree</h2><p><b>${r.score}% the same.</b> ${r.score === 100 ? 'Every phrase matches.' : 'The lists show where they differ.'}</p>`;
    if (!r.sameWords) html += '<div class="warn">The two trees do not have the same words, so the match is rough. Check the verb style in the Style panel (endings or surface words).</div>';
    if (r.missing.length) html += '<h2 class="sp">In the app’s tree, not in yours</h2><ul class="cmp">' + r.missing.slice(0, 30).map(x => `<li>${piece(x)}</li>`).join('') + '</ul>';
    if (r.extra.length) html += '<h2 class="sp">In your tree, not in the app’s (tap to go there)</h2><div class="findings">' + r.extra.slice(0, 30).map((x, k) => `<button class="finding tip" data-v="x${k}"><span>${piece(x)}</span></button>`).join('') + '</div>';
    html += '<p class="muted">The app’s tree is one good answer, not the only one. Where the two differ, follow your course.</p>';
    const v = await sheet(html, [['close', 'Close'], ['open', 'Open the app’s tree'], ['ok', 'Done', true]]);
    if (typeof v === 'string' && v[0] === 'x') { const x = r.extra[+v.slice(1)]; if (x && Array.isArray(x.path) && GT.at(S.doc.root, x.path)) selectPath(x.path); }
    else if (v === 'open') {
      loadDocument(titleFrom(sentence) + ' (app)', '', ans.text, { keep: true });
      done('This is the app’s tree. Yours is kept in My trees in the sidebar.', false);
    }
  }
  async function practice() {
    if (!(await confirmDiscard('starting practice'))) return;
    const html = '<h2>Practice</h2><p class="muted">Pick a sentence. You build the tree yourself by tapping words. When you are done, press <b>Check</b>, then <b>Compare with the app’s tree</b>.</p>' +
      GT.PRACTICE.map((g, a) => `<h2 class="sp">${a + 1}. ${esc(g.name)}</h2><div class="findings">` + g.list.map((s, b) => `<button class="finding plain" data-v="p${a}.${b}"><span>${esc(s)}</span></button>`).join('') + '</div>').join('');
    const v = await sheet(html, [['close', 'Close', true]]);
    if (typeof v !== 'string' || v[0] !== 'p') return;
    const [a, b] = v.slice(1).split('.').map(Number), sentence = GT.PRACTICE[a].list[b];
    startFlat(sentence, GT.guessRoles(GT.tokens(sentence), sentence).info);
    S.practice = { sentence };
    hint('Practice: tap the words of one phrase, then Make Phrase. Press Check when you are done.');
  }
  function actionsMenu() {
    const it = (label, cmd, key) => ({ label, key, run: () => GT.command(cmd) });
    openMenu($('actionsBtn'), [
      { head: 'Help' }, it('Help: what the labels mean', 'help', 'F1'), it('Show Quick Tips', 'showTips'),
      '-', { head: 'Learn' }, it('Check My Tree', 'checkTree', K + 'K'), it('Compare with the App’s Tree', 'compareTree'), it('Practice…', 'practice'),
      '-', { head: 'File' }, it('New Tree from a Sentence…', 'newFromSentence', K + 'N'), it('Guess the Tree Again (fix a word)…', 'guessAgain'), it('New Empty Tree (skeleton)', 'newBlank'), it('Open a File…', 'open', K + 'O'),
      it('Save the Tree…', 'save', K + 'S'), it('Save As…', 'saveAs', K + '⇧S'), it('Save as PDF (for a teacher)…', 'exportPDF', K + '⇧E'),
      it('Save as Picture (PNG)…', 'exportPNG', K + 'E'), it('Save as Picture (PNG), extra sharp…', 'exportPNG600'), it('Save as Drawing (SVG)…', 'exportSVG'), it('Copy as Picture', 'copyImage'),
      it('Save as Picture (PNG), clear background…', 'exportPNGClear'), it('Save as LaTeX File (.tex)…', 'exportTeX'), it('Copy as LaTeX Code', 'copyLaTeX'), it('Paste a Tree from Another Tool…', 'pasteTree'),
      '-', { head: 'Tree' }, it('Change Label…', 'rename', 'Return'), it('Make Phrase from Selection…', 'group', 'G'), it('Select Several (on/off)', 'selectSeveral'), it('Select the Next Word Too', 'extendRight', '⇧→'), it('Select the Word Before Too', 'extendLeft', '⇧←'), it('Add Node Under…', 'addChild', 'U'),
      it('Add Sister…', 'addSibling', '⇧Return'), it('Make Phrase Above…', 'wrap'), it('Move Left', 'moveLeft', '⌥←'), it('Move Right', 'moveRight', '⌥→'),
      it('Delete Node', 'delete', 'Delete'), it('Remove This Label, Keep What Is Under It', 'lift'), it('Draw an Arrow', 'arrowTool', 'A'), it('Tidy the Bracket Text (Advanced)', 'tidyText'),
      '-', { head: 'Style of the selected label or word' }, it('Bold (on/off)', 'styleBold'), it('Strike Through, a moved copy (on/off)', 'styleStrike'), it('Colour…', 'styleColour'),
      it('Box Around It (on/off)', 'styleBox'), it('Add a Line Under It (feature or gloss)…', 'styleLine'),
      '-', { head: 'Edit' }, it('Undo', 'undo', K + 'Z'), it('Redo', 'redo', MOD_MAC ? '⇧⌘Z' : 'Ctrl+Y'),
      '-', { head: 'View' }, it('Zoom In', 'zoomIn', K + '+'), it('Zoom Out', 'zoomOut', K + '−'), it('Zoom to Fit', 'zoomFit', K + '0'),
      it('Show/Hide Sidebar', 'toggleSidebar'), it('Show/Hide Side Panel (inspector)', 'toggleInspector'), it('Show/Hide Advanced (Bracket Text)', 'toggleAdvanced'),
    ]);
  }

  // ------------------------------------------------------------------ commands (toolbar, menu bar, keys)
  const commands = {
    new: () => newFromSentence(),
    open: async () => { if (!(await confirmDiscard('opening another file'))) return; const r = await GT.host.open(); if (r) loadDocument(r.name, r.path, r.text, { keep: true }); },
    save: () => save(false), saveAs: () => save(true),
    exportMenu, exportPNG: () => exportAs('png', 300), exportPNG600: () => exportAs('png', 600), exportSVG: () => exportAs('svg'), exportPDF: () => exportAs('pdf'),
    copyImage, undo, redo, help, checkTree, compareTree, practice,
    exportPNGClear: () => exportAs('png', 300, true), exportTeX: () => exportAs('tex'), copyLaTeX, pasteTree,
    styleBold: styleCmd((t, cur) => setStyle(t, 'b', !cur.b, cur.b ? 'Bold is off' : 'Now bold')),
    styleStrike: styleCmd((t, cur) => setStyle(t, 's', !cur.s, cur.s ? 'Strike-through is off' : 'Now struck through')),
    styleBox: styleCmd((t, cur) => setStyle(t, 'box', !cur.box, cur.box ? 'Box removed' : 'Box added')),
    styleColour: styleCmd(t => openMenu($('actionsBtn'), colourItems(t))), styleLine: styleCmd(t => lineUnder(t)),
    backupTrees,
    zoomIn: () => setZoom(S.zoom * 1.2), zoomOut: () => setZoom(S.zoom / 1.2), zoomFit: () => { S.fit = true; S.readable = false; S.fitKey = ''; render(); }, zoomActual: () => setZoom(1),
    toggleSidebar: () => { document.documentElement.classList.toggle('no-sidebar'); if (S.fit) render(); keepSoon(); sendDragRects(); },
    toggleInspector: () => { document.documentElement.classList.toggle('no-inspector'); if (S.fit) render(); keepSoon(); sendDragRects(); },
    arrowTool: () => { if (S.arrowMode) setArrowMode(false); else arrowFromSel(); },
    tidyText: () => { if (S.doc) setText(GT.serialize(S.doc)); },
    resetStyle: () => { S.style = Object.assign({}, GT.DEFAULT_STYLE); syncStyleFields(); render(); record(); changed(); },
    fullscreen: on => { document.documentElement.classList.toggle('fullscreen', !!on); sendDragRects(); },
    addChild: ops.addChild, addSibling: ops.addSibling, wrap: ops.wrap, delete: ops.delete, lift: ops.lift,
    extendRight: () => extend(1), extendLeft: () => extend(-1),
    moveLeft: ops.moveLeft, moveRight: ops.moveRight, deleteArrow: ops.deleteArrow, rename: ops.rename, group: ops.group,
    newFromSentence, guessAgain, actionsMenu, newBlank: async () => { if (await confirmDiscard('starting a new tree')) loadDocument('Untitled', '', BLANK, { keep: true }); },
    sample: n => openSample(+n - 1), insert: t => insertText(t), selectAll: () => { if (S.doc) { S.sel = { type: 'node', path: [] }; render(); } },
    deselect: () => { S.sel = null; S.multi = []; setArrowMode(false); },
    toggleAdvanced: () => { const on = document.documentElement.classList.toggle('advanced'); $('advBtn').classList.toggle('on', on); if (S.fit) render(); keepSoon(); sendDragRects(); if (on) hint('Advanced: type labelled brackets below. Notation help explains the signs.'); },
    selectSeveral: () => { S.pickMany = !S.pickMany; S.selFromAction = false; if (!S.pickMany) S.multi = []; hint(S.pickMany ? 'Select Several is on: each tap adds a word or node' : 'Select Several is off'); render(); },
    addMenu, examplesMenu, arrowFromSel, arrowStyleMenu,
    hideTips: () => { $('tips').hidden = true; localStorage.setItem('gt.tips', '1'); stage.focus({ preventScroll: true }); },
    showTips: () => { $('tips').hidden = false; if (document.documentElement.classList.contains('no-sidebar')) GT.command('toggleSidebar'); },
    setPref: arg => { const [k, v] = String(arg).split('='); S.prefs[k] = v === 'true'; keepSoon(); syncStyleFields(); hint(k === 'dp' ? (S.prefs.dp ? 'New trees will use DP' : 'New trees will use NP') : (S.prefs.surface ? 'New trees will show the words as you say them' : 'New trees will show endings (-ed, be+ing) in T')); },
  };
  GT.command = (name, arg) => {
    if (arg === undefined && typeof name === 'string' && name.includes(':')) { const i = name.indexOf(':'); arg = name.slice(i + 1); name = name.slice(0, i); }
    const c = commands[name]; if (c) c(arg);
  };
  GT.isDirty = isDirty;
  GT.openDocument = (name, path, text) => loadDocument(name, path, text);
  GT.saveThen = async () => save(false);
  /** For the shell's command-line export: render a document text to base64 bytes. */
  GT.renderFile = (text, ext, dpi) => {
    let body = text, style = S.style;
    try { const j = JSON.parse(text); if (j.format === 'grammar-tree') { body = j.text; style = Object.assign({}, GT.DEFAULT_STYLE, j.style); } } catch (e) { /* brackets */ }
    if (/^\s*\(/.test(body)) body = GT.importBrackets(body);
    if (ext === 'tex') return GT.textToBase64(GT.toForest(GT.parse(body), style));
    const L = GT.layout(GT.parse(body), style);
    if (ext === 'png') return GT.toPNG(L, dpi || 300);
    if (ext === 'svg') return GT.textToBase64('<?xml version="1.0" encoding="UTF-8"?>\n' + GT.toSVG(L));
    return GT.binToBase64(GT.toPDF(L).data);
  };
  GT.state = S;

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-cmd]');
    if (b && !b.disabled) { lastButton = b; GT.command(b.dataset.cmd); lastButton = null; return; }
    const ew = e.target.closest('[data-word]');
    if (ew && !ew.disabled) { const p = selPath(); if (p) setEmptyWord(p, ew.dataset.word); return; }
    const ins = e.target.closest('[data-ins]');
    if (ins) { insertText(ins.dataset.ins); return; }
    const cp = e.target.closest('[data-cptree]');
    if (cp) { e.stopPropagation(); copyTree(cp.dataset.cptree); return; }
    const rm = e.target.closest('[data-rmtree]');
    if (rm) { e.stopPropagation(); removeTree(rm.dataset.rmtree); return; }
    const tr = e.target.closest('[data-tree]');
    if (tr) { openTree(tr.dataset.tree); return; }
    const row = e.target.closest('[data-sample]');
    if (row) { openSample(+row.dataset.sample); return; }
    const o = e.target.closest('#outline [data-path]');
    if (o) selectPath(o.dataset.path === '' ? [] : o.dataset.path.split('.').map(Number));
  });
  // a focus ring on the tree only when the keyboard is in use
  document.addEventListener('keydown', e => { if (e.key === 'Tab') document.documentElement.classList.add('kbd'); }, true);
  document.addEventListener('pointerdown', () => document.documentElement.classList.remove('kbd'), true);
  // sidebar rows work from the keyboard too
  document.addEventListener('keydown', e => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('.row[role=button]')) { e.preventDefault(); e.target.click(); }
  });
  // toolbar buttons keep focus where it was (so Ø / PRO go into the field being typed in)
  document.querySelectorAll('#toolbar button').forEach(b => b.addEventListener('mousedown', e => e.preventDefault()));
  const niceName = s => s.name.replace(/^(\d+)\s+/, 'Tree $1 – ');
  async function openSample(i) {
    const s = GT.SAMPLES[i];
    if (!(await confirmDiscard('opening the example'))) return;
    loadDocument(niceName(s), '', s.text);
  }

  // ------------------------------------------------------------------ a file dropped on the window
  // Left alone, the web view would show the dropped file in place of the app.
  const hasFiles = e => !!e.dataTransfer && [...e.dataTransfer.types].includes('Files');
  window.addEventListener('dragover', e => { if (hasFiles(e)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } });
  window.addEventListener('drop', async e => {
    if (!hasFiles(e)) return;                     // dragged text still drops into the text box
    e.preventDefault();
    const f = e.dataTransfer.files[0];
    if (!f) return;
    if (!/\.(gtree|txt|json)$/i.test(f.name) || f.size > 2e6) return hint('Drop a .gtree or .txt tree file');
    if (!$('sheet').hidden) return;               // a question is open: answer it first
    const text = (await f.text()).replace(/^\uFEFF/, '');
    if (!(await confirmDiscard('opening ' + f.name))) return;
    loadDocument(f.name, '', text, { keep: true });
  });

  // Ctrl or ⌘ with the scroll wheel zooms the tree (a trackpad pinch arrives the same way)
  stage.addEventListener('wheel', e => {
    if (!(e.ctrlKey || e.metaKey) || S.empty) return;
    e.preventDefault();
    const step = Math.max(-50, Math.min(50, e.deltaMode ? e.deltaY * 16 : e.deltaY));
    // keep the part of the tree under the pointer where it is
    const before = paper.getBoundingClientRect(), was = S.zoom;
    setZoom(S.zoom * Math.exp(-step / 200));
    const after = paper.getBoundingClientRect(), k = S.zoom / was;
    stage.scrollLeft += after.left + (e.clientX - before.left) * k - e.clientX;
    stage.scrollTop += after.top + (e.clientY - before.top) * k - e.clientY;
  }, { passive: false });

  // ------------------------------------------------------------------ split between tree and text
  (function () {
    const sp = $('splitter'), pane = $('editorPane');
    let y0 = 0, h0 = 0;
    sp.addEventListener('pointerdown', e => { y0 = e.clientY; h0 = pane.offsetHeight; sp.setPointerCapture(e.pointerId); });
    sp.addEventListener('pointermove', e => {
      if (!sp.hasPointerCapture(e.pointerId)) return;
      pane.style.height = Math.max(90, Math.min(window.innerHeight - 160, h0 - (e.clientY - y0))) + 'px';
      if (S.fit) render();
    });
    sp.addEventListener('pointerup', () => keepSoon());
  })();

  // The Mac window has no title bar: tell the shell which toolbar areas are buttons, so the rest drags the window.
  function sendDragRects() {
    const tb = $('toolbar');
    tb.classList.remove('compact');
    if (tb.scrollWidth > tb.clientWidth + 1) tb.classList.add('compact');   // not enough room: icons only
    const rects = [...document.querySelectorAll('#toolbar .nodrag')].map(el => { const r = el.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; });
    GT.host.dragRects(rects, tb.offsetHeight);
  }
  window.addEventListener('resize', () => { if (S.fit) render(); sendDragRects(); });

  // ------------------------------------------------------------------ start
  function start() {
    try {
      const ui = JSON.parse(localStorage.getItem('gt.ui') || '{}');
      if (ui.sidebar === false) document.documentElement.classList.add('no-sidebar');
      if (ui.inspector === false) document.documentElement.classList.add('no-inspector');
      if (ui.split) $('editorPane').style.height = ui.split + 'px';
      if (ui.advanced) { document.documentElement.classList.add('advanced'); $('advBtn').classList.add('on'); }
    } catch (e) { /* first launch */ }
    renderSamples();
    bindInspector();
    let last = null;
    try { last = JSON.parse(localStorage.getItem('gt.last') || 'null'); } catch (e) { /* none */ }
    if (window.GT_HOST && window.GT_HOST.headless) last = null;
    if (last && typeof last.text === 'string' && last.text.trim()) {
      if (last.style) { S.style = Object.assign({}, GT.DEFAULT_STYLE, last.style); syncStyleFields(); }
      S.file = last.file || S.file;
      S.treeId = last.id || newId(); S.keep = !!last.keep; S.readable = true;
      setText(last.text, 'now');
      S.saved = last.saved || '';
      changed();
      leaveEmpty();
    } else if (window.GT_HOST && window.GT_HOST.headless) loadDocument(niceName(GT.SAMPLES[0]), '', GT.SAMPLES[0].text);
    else { S.empty = true; S.text = ''; S.saved = snapshot(); render(); changed(); }
    renderTrees();
    firstRunTips();
    sendDragRects();
    GT.host.ready();
  }
  start();
})(window.GT);
