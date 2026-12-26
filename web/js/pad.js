/* Grammar Tree — Draw by Hand: a blank page for drawing a tree yourself.
 * Pen (free line), straight line, typed text anywhere, ready-made labels to click or drag on, move and
 * retype, fonts, eraser, undo/redo, save as a picture.
 * The page is kept on this computer. It does not touch the tree in the editor.
 * Loaded after app.js: it wraps GT.command so menu shortcuts go to the drawing while it is open.
 */
(function (GT) {
  'use strict';
  const W = 1600, H = 1100, KEY = 'gt.pad';
  const COLOURS = [['#111111', 'Black'], ['#0a5bd3', 'Blue'], ['#c8102e', 'Red'], ['#1f7a3a', 'Green']];
  const SIZES = [[2, 18, 'Thin'], [4, 24, 'Medium'], [8, 34, 'Thick']];      // line width, text size, name
  const FONT = '"Times New Roman", Times, serif';

  let items = load(), past = [], future = [];
  let tool = 'pen', colour = COLOURS[0][0], size = SIZES[0], font = 'Times New Roman';
  let sel = null, armed = '';        // the picked item; a label waiting for a click on the page
  let under = null, frame = 0;       // while dragging: everything that is not moving, drawn once
  const boxes = new WeakMap();       // items never change once kept, so their outline is worked out once
  const family = f => (GT.FONTS && Object.prototype.hasOwnProperty.call(GT.FONTS, f) && GT.FONTS[f]) || FONT;
  const fontOf = i => i.size + 'px ' + family(i.f);
  let drag = null, entry = null, el = null, cv = null, cx = null, note = null;

  function load() {
    try { const a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a.filter(valid) : []; } catch (e) { return []; }
  }
  function valid(i) {
    const n = Number.isFinite;
    if (!i || typeof i !== 'object') return false;
    if (i.t === 'pen') return Array.isArray(i.p) && i.p.length > 0 && i.p.every(q => Array.isArray(q) && n(q[0]) && n(q[1]));
    if (i.t === 'line') return n(i.x1) && n(i.y1) && n(i.x2) && n(i.y2);
    return i.t === 'text' && n(i.x) && n(i.y) && n(i.size) && typeof i.s === 'string';
  }
  function store() {
    try { localStorage.setItem(KEY, JSON.stringify(items)); }
    catch (e) { say('No room left to keep this drawing: save it as a picture before you close the app'); }
  }
  function say(t) { if (note) note.textContent = t; }

  // items are never changed in place, so a shallow copy of the list is enough for undo
  function change(next) {
    past.push(items); if (past.length > 200) past.shift();
    future = []; items = next; if (sel && !items.includes(sel)) sel = null; store(); paint();
  }
  function undo() { commit(); if (!past.length) return; future.push(items); items = past.pop(); sel = null; store(); paint(); }
  function redo() { commit(); if (!future.length) return; past.push(items); items = future.pop(); sel = null; store(); paint(); }

  // ------------------------------------------------------------ drawing
  function draw(g, i) {
    g.strokeStyle = g.fillStyle = i.c; g.lineCap = g.lineJoin = 'round';
    if (i.t === 'text') { g.font = fontOf(i); g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText(i.s, i.x, i.y); return; }
    g.lineWidth = i.w; g.beginPath();
    if (i.t === 'line') { g.moveTo(i.x1, i.y1); g.lineTo(i.x2, i.y2); }
    else {
      g.moveTo(i.p[0][0], i.p[0][1]);
      for (let k = 1; k < i.p.length; k++) g.lineTo(i.p[k][0], i.p[k][1]);
      if (i.p.length === 1) g.lineTo(i.p[0][0] + 0.1, i.p[0][1]);     // a single tap leaves a dot
    }
    g.stroke();
  }
  function paint() {
    if (!cx) return;
    cx.clearRect(0, 0, W, H);
    if (under) { cx.save(); cx.setTransform(1, 0, 0, 1, 0, 0); cx.drawImage(under, 0, 0); cx.restore(); }
    else items.forEach(i => draw(cx, i));
    if (drag && drag.item) draw(cx, drag.item);
    const s = drag && drag.moving ? drag.item : sel;
    if (s) {
      const r = box(s);
      cx.save(); cx.strokeStyle = '#0a7aff'; cx.lineWidth = 1; cx.setLineDash([4, 3]);
      cx.strokeRect(r[0] - 3, r[1] - 3, r[2] - r[0] + 6, r[3] - r[1] + 6); cx.restore();
    }
  }
  function soon() { if (!frame) frame = requestAnimationFrame(() => { frame = 0; paint(); }); }
  function freeze(without) {
    under = document.createElement('canvas'); under.width = cv.width; under.height = cv.height;
    const g = under.getContext('2d');
    g.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
    items.forEach(i => { if (i !== without) draw(g, i); });
  }
  function thaw() { if (under) { under.width = under.height = 0; under = null; } if (frame) { cancelAnimationFrame(frame); frame = 0; } }
  function box(i) {
    let r = boxes.get(i);
    if (!r) { r = measure(i); boxes.set(i, r); }
    return r;
  }
  function measure(i) {
    if (i.t === 'text') { cx.font = fontOf(i); return [i.x, i.y - i.size / 2, i.x + cx.measureText(i.s).width, i.y + i.size / 2]; }
    const p = i.t === 'line' ? [[i.x1, i.y1], [i.x2, i.y2]] : i.p;
    let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
    for (const [x, y] of p) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); }
    return [a - i.w / 2, b - i.w / 2, c + i.w / 2, d + i.w / 2];
  }
  const r1 = v => Math.round(v * 10) / 10;
  function moved(i, dx, dy) {
    if (i.t === 'text') return Object.assign({}, i, { x: r1(i.x + dx), y: r1(i.y + dy) });
    if (i.t === 'line') return Object.assign({}, i, { x1: r1(i.x1 + dx), y1: r1(i.y1 + dy), x2: r1(i.x2 + dx), y2: r1(i.y2 + dy) });
    return Object.assign({}, i, { p: i.p.map(q => [r1(q[0] + dx), r1(q[1] + dy)]) });
  }
  function topAt(x, y, textOnly) {
    for (let k = items.length - 1; k >= 0; k--) if ((!textOnly || items[k].t === 'text') && hit(items[k], x, y, 4)) return items[k];
    return null;
  }
  // a ready-made label lands centred on the spot
  function place(label, x, y) {
    const item = { t: 'text', x, y, size: size[1], c: colour, f: font, s: label };
    const r = measure(item);
    item.x = Math.round((x - (r[2] - r[0]) / 2) * 10) / 10;
    change(items.concat(item));
    armed = ''; tool = 'select'; sel = item; marks(); paint();
    say(label + ' is on the page. Click it to retype it, drag it to move it, or pick another font.');
  }
  function segDist(x, y, x1, y1, x2, y2) {
    const dx = x2 - x1, dy = y2 - y1, l = dx * dx + dy * dy;
    const k = l ? Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / l)) : 0;
    return Math.hypot(x - x1 - k * dx, y - y1 - k * dy);
  }
  function hit(i, x, y, r) {
    const b = box(i);
    if (x < b[0] - r || x > b[2] + r || y < b[1] - r || y > b[3] + r) return false;     // quick no
    if (i.t === 'text') { return true; }
    const p = i.t === 'line' ? [[i.x1, i.y1], [i.x2, i.y2]] : i.p;
    const reach = r + i.w / 2;
    if (p.length === 1) return Math.hypot(x - p[0][0], y - p[0][1]) <= reach;
    for (let k = 1; k < p.length; k++) if (segDist(x, y, p[k - 1][0], p[k - 1][1], p[k][0], p[k][1]) <= reach) return true;
    return false;
  }

  // ------------------------------------------------------------ pointer
  function at(e) {
    const r = cv.getBoundingClientRect();
    return [Math.round((e.clientX - r.left) * W / r.width * 10) / 10, Math.round((e.clientY - r.top) * H / r.height * 10) / 10];
  }
  // Shift keeps a straight line flat, upright or at 45 degrees
  function snapped(x1, y1, x, y, on) {
    if (!on) return [x, y];
    const a = Math.round(Math.atan2(y - y1, x - x1) / (Math.PI / 4)) * (Math.PI / 4), l = Math.hypot(x - x1, y - y1);
    return [x1 + l * Math.cos(a), y1 + l * Math.sin(a)];
  }
  function erase(x, y) {
    const keep = items.filter(i => !hit(i, x, y, 8));
    if (keep.length === items.length) return;
    if (!drag.saved) { past.push(items); future = []; drag.saved = true; }   // one undo step for one wipe
    items = keep; paint();
  }
  function down(e) {
    if (e.button !== 0 || drag) return;
    e.preventDefault();
    const [x, y] = at(e);
    if (armed) { commit(); place(armed, x, y); return; }
    if (tool === 'text') {
      if (entry) { commit(); return; }
      type(x, y, topAt(x, y, true));
      return;
    }
    commit();
    if (tool === 'select') {
      sel = topAt(x, y, false);
      if (sel) { cv.setPointerCapture(e.pointerId); drag = { id: e.pointerId, moving: true, from: [x, y], was: sel, item: sel }; freeze(sel); }
      paint();
      return;
    }
    sel = null;
    cv.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId };
    if (tool === 'pen') drag.item = { t: 'pen', c: colour, w: size[0], p: [[x, y]] };
    else if (tool === 'line') { drag.item = { t: 'line', c: colour, w: size[0], x1: x, y1: y, x2: x, y2: y }; freeze(null); }
    else erase(x, y);
    paint();
  }
  function move(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const [x, y] = at(e), i = drag.item;
    if (!i) return erase(x, y);
    if (drag.moving) {
      const dx = x - drag.from[0], dy = y - drag.from[1];
      if (drag.item === drag.was && Math.hypot(dx, dy) < 3) return;       // a click, not a drag
      drag.item = moved(drag.was, dx, dy); soon(); return;
    }
    if (i.t === 'line') { [i.x2, i.y2] = snapped(i.x1, i.y1, x, y, e.shiftKey); soon(); return; }
    const last = i.p[i.p.length - 1];
    if (Math.hypot(x - last[0], y - last[1]) < 1.5) return;
    i.p.push([x, y]);
    cx.strokeStyle = i.c; cx.lineWidth = i.w; cx.lineCap = cx.lineJoin = 'round';
    cx.beginPath(); cx.moveTo(last[0], last[1]); cx.lineTo(x, y); cx.stroke();    // only the new bit
  }
  function up(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag, i = d.item;
    drag = null; thaw();
    if (d.moving) {
      if (i !== d.was) { sel = i; change(items.map(k => (k === d.was ? i : k))); }
      else if (i.t === 'text' && e.type === 'pointerup') type(i.x, i.y, i);
      else paint();
    } else if (i) { if (i.t !== 'line' || Math.hypot(i.x2 - i.x1, i.y2 - i.y1) > 3) change(items.concat(i)); else paint(); }
    else if (d.saved) store();
  }

  // ------------------------------------------------------------ the list of ready-made labels
  let carry = null;       // a label being dragged from the list
  function ghostAt(e) { carry.ghost.style.left = e.clientX + 'px'; carry.ghost.style.top = e.clientY + 'px'; }
  function pickUp(e) {
    const b = e.target.closest('[data-label]');
    if (!b || e.button !== 0) return;
    e.preventDefault(); commit();
    b.setPointerCapture(e.pointerId);
    carry = { id: e.pointerId, label: b.dataset.label, from: [e.clientX, e.clientY], ghost: null };
  }
  function carryOn(e) {
    if (!carry || e.pointerId !== carry.id) return;
    if (!carry.ghost) {
      if (Math.hypot(e.clientX - carry.from[0], e.clientY - carry.from[1]) < 5) return;
      carry.ghost = document.createElement('div'); carry.ghost.className = 'pad-ghost'; carry.ghost.textContent = carry.label;
      el.appendChild(carry.ghost);
    }
    ghostAt(e);
  }
  function putDown(e) {
    if (!carry || e.pointerId !== carry.id) return;
    const c = carry; carry = null;
    if (c.ghost) {
      c.ghost.remove();
      const over = document.elementFromPoint(e.clientX, e.clientY);
      if (e.type === 'pointerup' && over === cv) place(c.label, ...at(e));
    } else if (e.type === 'pointerup') arm(c.label);
  }
  function arm(label) {
    commit(); armed = label; sel = null; marks(); paint();
    say('Now click on the page where ' + label + ' should go.');
  }
  function labelList() {
    const row = (l, name) => `<button data-label="${l}" title="${name}" aria-label="${l}, ${name}"><b>${l}</b><span>${name}</span></button>`;
    const nameOf = l => {
      const s = (GT.labelInfo ? GT.labelInfo(l) : l).slice(l.length + 2).split(/[:,(]/)[0].trim();
      return /^the middle level/.test(s) ? 'middle level' : s;
    };
    return (GT.LABEL_GROUPS || []).map(g => `<h3>${g.name}</h3>${g.labels.map(l => row(l, nameOf(l))).join('')}`).join('') +
      '<h3>Empty words</h3>' + [['Ø', 'nothing is said'], ['PRO', 'unspoken subject'], ['t', 'trace']].map(([l, n]) => row(l, n)).join('');
  }

  // ------------------------------------------------------------ typing
  function type(x, y, old) {
    const inp = document.createElement('input');
    inp.className = 'pad-entry'; inp.setAttribute('aria-label', 'Text to put on the drawing');
    inp.value = old ? old.s : ''; inp.maxLength = 200;
    const px = old ? old.x : x, py = old ? old.y : y, s = old ? old.size : size[1];
    inp.style.left = (px - 3) + 'px'; inp.style.top = (py - s * 0.7) + 'px';
    const f = old ? old.f : font;
    inp.style.font = s + 'px ' + family(f); inp.style.color = old ? old.c : colour;
    cv.parentNode.appendChild(inp);
    entry = { inp, old, x: px, y: py, size: s, c: old ? old.c : colour, f };
    inp.addEventListener('blur', () => commit());
    inp.focus();
    if (old) inp.select();             // typing replaces the old words; arrows keep them
  }
  function commit(cancel) {
    if (!entry) return;
    const { inp, old, x, y, size: s, c, f } = entry;
    entry = null;
    const text = inp.value.trim();
    inp.remove();
    if (cancel || (old && old.s === text) || (!old && !text)) return;
    const item = { t: 'text', x, y, size: s, c, f, s: text };
    sel = text ? item : null;
    if (!old) change(items.concat(item));
    else change(text ? items.map(i => (i === old ? item : i)) : items.filter(i => i !== old));
  }

  // ------------------------------------------------------------ save
  async function savePicture() {
    commit();
    if (!items.length) return say('The page is empty: draw or type something first');
    let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
    for (const i of items) { const r = box(i); a = Math.min(a, r[0]); b = Math.min(b, r[1]); c = Math.max(c, r[2]); d = Math.max(d, r[3]); }
    const m = 30, out = document.createElement('canvas');
    out.width = Math.ceil((c - a + 2 * m) * 2); out.height = Math.ceil((d - b + 2 * m) * 2);
    const g = out.getContext('2d');
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, out.width, out.height);
    g.scale(2, 2); g.translate(m - a, m - b);
    items.forEach(i => draw(g, i));
    const base64 = out.toDataURL('image/png').split(',')[1];
    out.width = out.height = 0;                      // give the memory back now
    const done = await GT.host.export('My drawing.png', 'png', base64);
    if (done) say('Saved as a picture');
  }

  // ------------------------------------------------------------ the page
  const button = (attr, value, label, title) => `<button data-${attr}="${value}" title="${title || label}" aria-label="${label}">${label}</button>`;
  function build() {
    el = document.createElement('div');
    el.id = 'pad'; el.hidden = true;
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Draw by hand');
    el.innerHTML = `<div class="pad-bar">
      <div class="pad-group">${button('tool', 'select', 'Move', 'Move: drag anything; click words to retype them (V)')}${button('tool', 'pen', 'Pen', 'Pen: draw freely (P)')}${button('tool', 'line', 'Line', 'Straight line: drag from one end to the other; hold Shift for flat or upright (L)')}${button('tool', 'text', 'Text', 'Text: click anywhere and type; click text to change it (T)')}${button('tool', 'eraser', 'Eraser', 'Eraser: touch a line or word to remove it (E)')}</div>
      <div class="pad-group">${COLOURS.map(([v, n]) => `<button class="pad-dot" data-colour="${v}" title="${n}" aria-label="${n}" style="--dot:${v}"></button>`).join('')}</div>
      <div class="pad-group">${SIZES.map((s, k) => button('size', k, s[2])).join('')}</div>
      <div class="pad-group"><select class="pad-font" aria-label="Font" title="Font for the words">${Object.keys(GT.FONTS || {}).map(f => `<option value="${f}">${(GT.FONT_NAMES && GT.FONT_NAMES[f]) || f}</option>`).join('')}</select></div>
      <div class="pad-group">${button('act', 'undo', 'Undo')}${button('act', 'redo', 'Redo')}${button('act', 'clear', 'Clear', 'Empty the page (Undo brings it back)')}</div>
      <div class="pad-group">${button('act', 'save', 'Save picture')}${button('act', 'done', 'Done', 'Back to your tree. The drawing is kept.')}</div>
    </div>
    <div class="pad-mid"><div class="pad-labels" aria-label="Ready-made labels: click one then click the page, or drag it on">${labelList()}</div><div class="pad-scroll"><div class="pad-page"><canvas aria-label="Drawing page"></canvas></div></div></div>
    <div class="pad-note" aria-live="polite"></div>`;
    document.body.appendChild(el);
    cv = el.querySelector('canvas'); cx = cv.getContext('2d'); note = el.querySelector('.pad-note');
    el.querySelector('.pad-page').style.width = W + 'px';
    el.querySelector('.pad-page').style.height = H + 'px';
    el.querySelector('.pad-bar').addEventListener('mousedown', e => { if (e.target.tagName !== 'SELECT') e.preventDefault(); });
    el.querySelector('.pad-font').addEventListener('change', e => { commit(); font = e.target.value; restyle({ f: font }); });
    const list = el.querySelector('.pad-labels');
    list.addEventListener('pointerdown', pickUp);
    list.addEventListener('pointermove', carryOn);
    list.addEventListener('pointerup', putDown);
    list.addEventListener('pointercancel', putDown);
    list.addEventListener('keydown', e => { const b = e.target.closest('[data-label]'); if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); arm(b.dataset.label); } });
    el.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      const d = b.dataset;
      if (d.tool) pickTool(d.tool);
      else if (d.colour) { commit(); colour = d.colour; restyle({ c: colour }); marks(); }
      else if (d.size) { commit(); size = SIZES[+d.size]; restyle(sel && sel.t === 'text' ? { size: size[1] } : { w: size[0] }); marks(); }
      else if (d.act === 'undo') undo();
      else if (d.act === 'redo') redo();
      else if (d.act === 'clear') { commit(); if (items.length) { change([]); say('Page cleared. Undo brings it back'); } }
      else if (d.act === 'save') savePicture();
      else if (d.act === 'done') close();
    });
    cv.addEventListener('pointerdown', down);
    cv.addEventListener('pointermove', move);
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);
  }
  // a colour, size or font pick also changes the thing that is picked
  function restyle(what) {
    if (!sel || ('f' in what && sel.t !== 'text')) return;
    const old = sel, item = Object.assign({}, old, what);
    sel = item; change(items.map(i => (i === old ? item : i)));
  }
  const HELP = {
    select: 'Drag anything to move it. Click words to retype them. Delete removes what is picked.',
    pen: 'Drag to draw.', line: 'Drag to draw a straight line. Hold Shift to keep it flat, upright or at 45°.',
    text: 'Click where the words go, type, then press Return. Click words to change them.', eraser: 'Drag over a line or word to remove it.',
  };
  function pickTool(t) { commit(); tool = t; armed = ''; if (t !== 'select') sel = null; marks(); paint(); say(HELP[t]); }
  function marks() {
    el.querySelectorAll('[data-tool]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tool === tool));
    el.querySelectorAll('[data-colour]').forEach(b => b.setAttribute('aria-pressed', b.dataset.colour === colour));
    el.querySelectorAll('[data-size]').forEach(b => b.setAttribute('aria-pressed', SIZES[+b.dataset.size] === size));
    el.querySelectorAll('[data-label]').forEach(b => b.setAttribute('aria-pressed', b.dataset.label === armed));
    cv.style.cursor = armed ? 'copy' : tool === 'text' ? 'text' : tool === 'select' ? 'move' : 'crosshair';
  }
  // the Mac window has no title bar: the shell must know these buttons are buttons, or a click drags the window
  function dragRects() {
    if (!el || el.hidden) return;
    const bar = el.querySelector('.pad-bar');
    GT.host.dragRects([...bar.querySelectorAll('.pad-group')].map(g => { const r = g.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }), bar.offsetHeight);
  }

  let back = null;
  function open() {
    if (!el) build();
    if (!el.hidden) return;
    back = document.activeElement;
    el.hidden = false;
    const k = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = W * k; cv.height = H * k; cv.style.width = W + 'px'; cv.style.height = H + 'px';
    cx.setTransform(k, 0, 0, k, 0, 0);
    document.getElementById('app').inert = true;
    pickTool(tool); paint(); dragRects();
  }
  function close() {
    if (!el || el.hidden) return;
    commit(); drag = null; thaw(); armed = ''; sel = null;
    if (carry && carry.ghost) carry.ghost.remove();
    carry = null;
    el.hidden = true;
    cv.width = cv.height = 0;                        // a closed page holds no picture memory
    document.getElementById('app').inert = false;
    if (back && back.focus) back.focus({ preventScroll: true });
    window.dispatchEvent(new Event('resize'));       // the editor sends its own button areas again
  }
  window.addEventListener('resize', dragRects);

  // keys stay with the drawing while it is open (a question sheet on top still gets its own)
  window.addEventListener('keydown', e => {
    if (!el || el.hidden) return;
    e.stopPropagation();
    if (entry && e.target === entry.inp) {
      if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); commit(); }
      else if (e.key === 'Escape') { e.preventDefault(); commit(true); }
      return;
    }
    const k = e.key.toLowerCase(), mod = e.metaKey || e.ctrlKey;
    if (e.target.tagName === 'SELECT' && !mod && e.key !== 'Escape') return;
    if ((e.key === 'Delete' || e.key === 'Backspace') && sel) { e.preventDefault(); change(items.filter(i => i !== sel)); return; }
    if (mod && (k === 'z' || k === 'y')) { e.preventDefault(); if (k === 'y' || e.shiftKey) redo(); else undo(); }
    else if (mod && k === 's') { e.preventDefault(); savePicture(); }
    else if (!mod && !e.altKey && { v: 1, p: 1, l: 1, t: 1, e: 1 }[k] === 1) { e.preventDefault(); pickTool({ v: 'select', p: 'pen', l: 'line', t: 'text', e: 'eraser' }[k]); }
    else if (e.key === 'Escape') { e.preventDefault(); if (armed || sel) { armed = ''; sel = null; marks(); paint(); } else close(); }
  }, true);

  const command = GT.command;
  GT.command = (name, arg) => {
    if (name === 'drawPad') return open();
    if (el && !el.hidden) {
      const n = String(name).split(':')[0];
      if (entry && (n === 'undo' || n === 'redo')) return document.execCommand(n);    // undo the typing, not the drawing
      if (n === 'undo') return undo();
      if (n === 'redo') return redo();
      if (n === 'save' || n === 'saveAs' || n === 'exportPNG') return savePicture();
      if (n !== 'fullscreen') close();               // any other menu command belongs to the tree
    }
    command(name, arg);
  };
  const openDocument = GT.openDocument;
  GT.openDocument = (name, path, text) => { close(); return openDocument(name, path, text); };
})(window.GT = window.GT || {});
