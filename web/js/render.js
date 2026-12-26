/* Grammar Tree — drawing a laid-out tree as SVG, on a canvas (screen and PNG) and as a PDF.
 * All three read the same list made by GT.layout, so what is on screen is what gets exported.
 * The PDF writer is this app's own: vector lines and the standard PDF fonts (Times, Helvetica, Symbol), so the
 * file is small, prints sharp at any size and needs no fonts packed inside.
 */
(function (GT) {
  'use strict';

  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const f2 = n => (Math.round(n * 100) / 100).toString();

  /** One line of text as the things to draw: pieces of text, rules (struck through, underlined) and boxes.
   *  All three outputs use it, so a style looks the same on screen, in a picture and in a PDF. */
  GT.textParts = function (t, size, textItalic, font) {
    const out = { texts: [], rules: [], boxes: [] };
    let x = t.x, box = null;
    for (const r of t.runs) {
      const italic = GT.runItalic(r, textItalic), rs = GT.runSize(r, size), color = r.c || '';
      const y = t.y + (r.sub ? size * 0.26 : r.sup ? -size * 0.36 : 0);
      const w = GT.measureText(r.t, rs, italic, font, !!r.b);
      out.texts.push({ x, y, size: rs, italic, bold: !!r.b, color, t: r.t });
      if (r.s) out.rules.push({ x1: x - 0.5, x2: x + w + 0.5, y: y - rs * 0.25, w: Math.max(0.5, rs * 0.055), color });
      if (r.u) out.rules.push({ x1: x, x2: x + w, y: y + rs * 0.14, w: Math.max(0.4, rs * 0.045), color });
      if (r.box && box && box.color === color) box.w = x + w + 2 - box.x;
      else if (r.box) { box = { x: x - 2, y: t.y - size * 0.9, w: w + 4, h: size * 1.18, color }; out.boxes.push(box); }
      else box = null;
      x += w;
    }
    return out;
  };
  const BOX_LINE = 0.6;
  const thinWidth = st => Math.round(st.lineWidth * 60) / 100;      // the line down to a word on the bottom row

  // ------------------------------------------------------------------ SVG
  GT.toSVG = function (L, opt = {}) {
    const st = L.style, S = st.size, fam = GT.FONTS[st.font] || GT.FONTS['Times New Roman'];
    const ink = opt.ink || '#000', bg = opt.background === undefined ? '#fff' : opt.background;
    const out = [];
    out.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${L.width}pt" height="${L.height}pt" viewBox="0 0 ${L.width} ${L.height}" font-family="${esc(fam)}">`);
    if (bg) out.push(`<rect width="100%" height="100%" fill="${bg}"/>`);
    out.push(`<g stroke="${ink}" stroke-width="${st.lineWidth}" stroke-linecap="round" fill="none">`);
    for (const l of L.lines) out.push(`<line x1="${f2(l.x1)}" y1="${f2(l.y1)}" x2="${f2(l.x2)}" y2="${f2(l.y2)}"${l.thin ? ` stroke-width="${thinWidth(st)}"` : ''}/>`);
    for (const t of L.tris) out.push(`<polygon points="${t.map(p => f2(p[0]) + ',' + f2(p[1])).join(' ')}" stroke-linejoin="round"/>`);
    for (const a of L.arrows) {
      const dash = a.style === 'dashed' ? ' stroke-dasharray="4 3"' : a.style === 'dotted' ? ' stroke-dasharray="1 2.5"' : '';
      out.push(`<path d="M${f2(a.x0)} ${f2(a.y0)} C${f2(a.c1[0])} ${f2(a.c1[1])} ${f2(a.c2[0])} ${f2(a.c2[1])} ${f2(a.x1)} ${f2(a.y1)}"${dash} data-arrow="${a.index}"/>`);
    }
    out.push('</g>');
    out.push(`<g fill="${ink}" stroke="none">`);
    for (const a of L.arrows) out.push(`<polygon points="${a.head.map(p => f2(p[0]) + ',' + f2(p[1])).join(' ')}"/>`);
    out.push('</g>');
    const text = (t, size, textItalic) => {
      const p = GT.textParts(t, size, textItalic, st.font);
      for (const r of p.texts) out.push(`<text x="${f2(r.x)}" y="${f2(r.y)}" font-size="${f2(r.size)}"${r.italic ? ' font-style="italic"' : ''}${r.bold ? ' font-weight="bold"' : ''} fill="${esc(r.color || ink)}" xml:space="preserve">${esc(r.t)}</text>`);
      for (const r of p.rules) out.push(`<line x1="${f2(r.x1)}" y1="${f2(r.y)}" x2="${f2(r.x2)}" y2="${f2(r.y)}" stroke="${esc(r.color || ink)}" stroke-width="${f2(r.w)}"/>`);
      for (const b of p.boxes) out.push(`<rect x="${f2(b.x)}" y="${f2(b.y)}" width="${f2(b.w)}" height="${f2(b.h)}" fill="none" stroke="${esc(b.color || ink)}" stroke-width="${BOX_LINE}"/>`);
    };
    for (const t of L.texts) text(t, t.size || S, t.italic);
    if (L.caption) text(L.caption, L.caption.size, false);
    out.push('</svg>');
    return out.join('\n');
  };

  // ------------------------------------------------------------------ canvas
  GT.drawCanvas = function (c, L, scale, opt = {}) {
    const st = L.style, S = st.size, fam = GT.FONTS[st.font] || GT.FONTS['Times New Roman'];
    const ink = opt.ink || '#000';
    c.save();
    c.scale(scale, scale);
    if (opt.background) { c.fillStyle = opt.background; c.fillRect(0, 0, L.width, L.height); }
    c.strokeStyle = ink; c.fillStyle = ink; c.lineWidth = st.lineWidth; c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath();
    for (const l of L.lines) { if (!l.thin) { c.moveTo(l.x1, l.y1); c.lineTo(l.x2, l.y2); } }
    for (const t of L.tris) { c.moveTo(t[0][0], t[0][1]); c.lineTo(t[1][0], t[1][1]); c.lineTo(t[2][0], t[2][1]); c.closePath(); }
    c.stroke();
    if (L.lines.some(l => l.thin)) {
      c.lineWidth = thinWidth(st);
      c.beginPath();
      for (const l of L.lines) { if (l.thin) { c.moveTo(l.x1, l.y1); c.lineTo(l.x2, l.y2); } }
      c.stroke();
      c.lineWidth = st.lineWidth;
    }
    for (const a of L.arrows) {
      c.setLineDash(a.style === 'dashed' ? [4, 3] : a.style === 'dotted' ? [1, 2.5] : []);
      c.strokeStyle = opt.arrowInk && opt.arrowInk(a.index) || ink;
      c.beginPath(); c.moveTo(a.x0, a.y0); c.bezierCurveTo(a.c1[0], a.c1[1], a.c2[0], a.c2[1], a.x1, a.y1); c.stroke();
      c.setLineDash([]);
      c.fillStyle = c.strokeStyle;
      c.beginPath(); c.moveTo(a.head[0][0], a.head[0][1]); c.lineTo(a.head[1][0], a.head[1][1]); c.lineTo(a.head[2][0], a.head[2][1]); c.closePath(); c.fill();
    }
    c.fillStyle = ink; c.textBaseline = 'alphabetic';
    const text = (t, size, textItalic) => {
      const p = GT.textParts(t, size, textItalic, st.font);
      for (const r of p.texts) {
        c.font = (r.italic ? 'italic ' : '') + (r.bold ? 'bold ' : '') + r.size + 'px ' + fam;
        c.fillStyle = r.color || ink;
        c.fillText(r.t, r.x, r.y);
      }
      c.setLineDash([]);
      for (const r of p.rules) { c.strokeStyle = r.color || ink; c.lineWidth = r.w; c.beginPath(); c.moveTo(r.x1, r.y); c.lineTo(r.x2, r.y); c.stroke(); }
      for (const b of p.boxes) { c.strokeStyle = b.color || ink; c.lineWidth = BOX_LINE; c.strokeRect(b.x, b.y, b.w, b.h); }
    };
    for (const t of L.texts) text(t, t.size || S, t.italic);
    if (L.caption) text(L.caption, L.caption.size, false);
    c.restore();
  };

  /** PNG as base64 (no data: prefix). dpi 300 by default: the layout's units are points (1/72 inch).
   *  background null leaves the picture clear (see-through) behind the tree. */
  GT.toPNG = function (L, dpi = 300, background = '#ffffff') {
    const scale = dpi / 72;
    const cv = document.createElement('canvas');
    cv.width = Math.ceil(L.width * scale); cv.height = Math.ceil(L.height * scale);
    GT.drawCanvas(cv.getContext('2d'), L, scale, { background });
    const url = cv.toDataURL('image/png');
    return setPngDpi(url.slice(url.indexOf(',') + 1), dpi);
  };

  // Write the resolution into the PNG (a pHYs block) so word processors place it at the right size.
  function setPngDpi(b64, dpi) {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const ppm = Math.round(dpi / 0.0254);
    const data = new Uint8Array([0x70, 0x48, 0x59, 0x73, ppm >>> 24, (ppm >>> 16) & 255, (ppm >>> 8) & 255, ppm & 255,
      ppm >>> 24, (ppm >>> 16) & 255, (ppm >>> 8) & 255, ppm & 255, 1]);
    const crc = crc32(data);
    const chunk = new Uint8Array(4 + data.length + 4);
    chunk.set([0, 0, 0, 9]); chunk.set(data, 4);
    chunk.set([crc >>> 24, (crc >>> 16) & 255, (crc >>> 8) & 255, crc & 255], 4 + data.length);
    // after the IHDR chunk: 8 signature + 25 IHDR bytes
    const out = new Uint8Array(bytes.length + chunk.length);
    out.set(bytes.subarray(0, 33)); out.set(chunk, 33); out.set(bytes.subarray(33), 33 + chunk.length);
    let s = '';
    for (let i = 0; i < out.length; i += 0x8000) s += String.fromCharCode.apply(null, out.subarray(i, i + 0x8000));
    return btoa(s);
  }
  let CRC;
  function crc32(u8) {
    if (!CRC) { CRC = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; CRC[n] = c >>> 0; } }
    let c = 0xFFFFFFFF;
    for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 255] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  // ------------------------------------------------------------------ PDF
  const WIN = { '€': 128, '‚': 130, 'ƒ': 131, '„': 132, '…': 133, '†': 134, '‡': 135, 'ˆ': 136, '‰': 137, 'Š': 138, '‹': 139,
    'Œ': 140, 'Ž': 142, '‘': 145, '’': 146, '“': 147, '”': 148, '•': 149, '–': 150, '—': 151, '˜': 152, '™': 153, 'š': 154,
    '›': 155, 'œ': 156, 'ž': 158, 'Ÿ': 159 };
  const SYM = { '′': 0xA2, '−': 0x2d, '″': 0xB2, '∅': 0xC6, '→': 0xAE, '←': 0xAC, '↑': 0xAD, '↓': 0xAF, '∧': 0xD9, '∨': 0xDA,
    '∈': 0xCE, '⊂': 0xCC, '∀': 0x22, '∃': 0x24, '⇒': 0xDE, '≠': 0xB9, '≤': 0xA3, '≥': 0xB3, '·': 0xD7 };
  'αa βb γg δd εe ζz ηh θq ιi κk λl μm νn ξx οo πp ρr σs τt υu φf χc ψy ωw ΑA ΒB ΓG ΔD ΕE ΖZ ΗH ΘQ ΙI ΚK ΛL ΜM ΝN ΞX ΟO ΠP ΡR ΣS ΤT ΥU ΦF ΧC ΨY ΩW'
    .split(' ').forEach(p => { SYM[p[0]] = p.charCodeAt(1); });

  function pdfCode(ch) {
    const c = ch.charCodeAt(0);
    if ((c >= 32 && c < 127) || (c >= 160 && c <= 255)) return { font: 'T', code: c };
    if (WIN[ch]) return { font: 'T', code: WIN[ch] };
    if (SYM[ch]) return { font: 'S', code: SYM[ch] };
    return { font: 'T', code: 63, missing: ch };
  }
  const pdfStr = codes => '(' + codes.map(c => c === 40 || c === 41 || c === 92 ? '\\' + String.fromCharCode(c) : c < 32 || c > 126 ? '\\' + c.toString(8).padStart(3, '0') : String.fromCharCode(c)).join('') + ')';

  /** PDF bytes as a binary string (each char one byte), plus a list of characters the standard fonts lack. */
  GT.toPDF = function (L, opt = {}) {
    const st = L.style, S = st.size, H = L.height;
    const sans = st.font === 'Helvetica' || st.font === 'System';
    const missing = new Set();
    const ops = [];
    const Y = y => f2(H - y);
    if (opt.background !== null) ops.push('1 g 0 0 ' + L.width + ' ' + H + ' re f');
    ops.push('0 G 0 g ' + st.lineWidth + ' w 1 J 1 j');
    for (const l of L.lines) ops.push(l.thin ? `${thinWidth(st)} w ${f2(l.x1)} ${Y(l.y1)} m ${f2(l.x2)} ${Y(l.y2)} l S ${st.lineWidth} w` : `${f2(l.x1)} ${Y(l.y1)} m ${f2(l.x2)} ${Y(l.y2)} l S`);
    for (const t of L.tris) ops.push(`${f2(t[0][0])} ${Y(t[0][1])} m ${f2(t[1][0])} ${Y(t[1][1])} l ${f2(t[2][0])} ${Y(t[2][1])} l h S`);
    for (const a of L.arrows) {
      ops.push(a.style === 'dashed' ? '[4 3] 0 d' : a.style === 'dotted' ? '[1 2.5] 0 d' : '[] 0 d');
      ops.push(`${f2(a.x0)} ${Y(a.y0)} m ${f2(a.c1[0])} ${Y(a.c1[1])} ${f2(a.c2[0])} ${Y(a.c2[1])} ${f2(a.x1)} ${Y(a.y1)} c S`);
      ops.push('[] 0 d');
      ops.push(`${f2(a.head[0][0])} ${Y(a.head[0][1])} m ${f2(a.head[1][0])} ${Y(a.head[1][1])} l ${f2(a.head[2][0])} ${Y(a.head[2][1])} l h f`);
    }
    // a colour #rrggbb as the three numbers a PDF wants
    const rgb = hex => [1, 3, 5].map(i => f2(parseInt(hex.slice(i, i + 2), 16) / 255)).join(' ');
    const text = (t, size, textItalic) => {
      const parts = GT.textParts(t, size, textItalic, st.font);
      let x = t.x;
      for (const r of parts.texts) {
        const italic = r.italic, rs = r.size, y = r.y;
        // split the run where the font changes (Symbol for primes and Greek)
        let seg = [], segFont = null, segText = '';
        const flush = () => {
          if (!seg.length) return;
          const fname = segFont === 'S' ? '/F3' : r.bold ? (italic ? '/F5' : '/F4') : italic ? '/F2' : '/F1';
          ops.push(`BT ${fname} ${f2(rs)} Tf 1 0 0 1 ${f2(x)} ${Y(y)} Tm ${pdfStr(seg)} Tj ET`);
          x += GT.measureText(segText, rs, italic, st.font, r.bold);
          seg = []; segText = '';
        };
        if (r.color) ops.push(rgb(r.color) + ' rg');
        for (const ch of r.t) {
          const p = pdfCode(ch);
          if (p.missing) missing.add(p.missing);
          if (segFont !== null && p.font !== segFont) flush();
          segFont = p.font; seg.push(p.code); segText += ch;
        }
        flush();
        if (r.color) ops.push('0 g');
      }
      for (const r of parts.rules) ops.push(`q ${r.color ? rgb(r.color) + ' RG ' : ''}${f2(r.w)} w 0 J ${f2(r.x1)} ${Y(r.y)} m ${f2(r.x2)} ${Y(r.y)} l S Q`);
      for (const b of parts.boxes) ops.push(`q ${b.color ? rgb(b.color) + ' RG ' : ''}${BOX_LINE} w ${f2(b.x)} ${Y(b.y + b.h)} ${f2(b.w)} ${f2(b.h)} re S Q`);
    };
    for (const t of L.texts) text(t, t.size || S, t.italic);
    if (L.caption) text(L.caption, L.caption.size, false);
    const content = ops.join('\n');

    const fontObj = name => `<< /Type /Font /Subtype /Type1 /BaseFont /${name}${name === 'Symbol' ? '' : ' /Encoding /WinAnsiEncoding'} >>`;
    const objs = [
      '<< /Type /Catalog /Pages 2 0 R >>',
      '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${L.width} ${H}] /Resources << /Font << /F1 4 0 R /F2 5 0 R /F3 6 0 R /F4 9 0 R /F5 10 0 R >> >> /Contents 7 0 R >>`,
      fontObj(sans ? 'Helvetica' : 'Times-Roman'),
      fontObj(sans ? 'Helvetica-Oblique' : 'Times-Italic'),
      fontObj('Symbol'),
      `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
      `<< /Producer (Grammar Tree) /Title ${pdfStr([...(opt.title || 'Syntax tree')].map(ch => pdfCode(ch).code))} >>`,
      fontObj(sans ? 'Helvetica-Bold' : 'Times-Bold'),                 // bold and bold italic (\b{…}) come last, so the
      fontObj(sans ? 'Helvetica-BoldOblique' : 'Times-BoldItalic'),    // other objects keep their numbers
    ];
    let pdf = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n';
    const offs = [];
    objs.forEach((o, i) => { offs.push(pdf.length); pdf += `${i + 1} 0 obj\n${o}\nendobj\n`; });
    const xref = pdf.length;
    pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offs.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('');
    pdf += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R /Info 8 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
    return { data: pdf, missing: [...missing] };
  };
  // btoa works on slices whose length is a multiple of 3
  GT.binToBase64 = function (s) {
    const CH = 0x7FFE; // multiple of 3
    let out = '';
    for (let i = 0; i < s.length; i += CH) out += btoa(s.slice(i, i + CH));
    return out;
  };
  GT.textToBase64 = s => GT.binToBase64(unescape(encodeURIComponent(s)));
})(typeof window !== 'undefined' ? (window.GT = window.GT || {}) : (globalThis.GT = globalThis.GT || {}));
