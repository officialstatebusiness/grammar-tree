// Picture and PDF export details: node tests/export_test.js
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), zlib = require('zlib');
let fails = 0;
const ok = (c, msg) => { if (!c) { fails++; console.log('FAIL', msg); } };

// a real 1×1 PNG stands in for what a canvas would give back
const PIXEL = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const noop = () => {};
const canvas = () => ({ width: 0, height: 0, toDataURL: () => 'data:image/png;base64,' + PIXEL,
  getContext: () => new Proxy({ measureText: t => ({ width: t.length * 6 }) }, { get: (o, k) => k in o ? o[k] : noop, set: () => true }) });
const ctx = { console, btoa: s => Buffer.from(s, 'latin1').toString('base64'), atob: s => Buffer.from(s, 'base64').toString('latin1'),
  unescape, encodeURIComponent, document: { createElement: canvas }, Path2D: class {} };
ctx.globalThis = ctx;
vm.createContext(ctx);
ctx.GT = { measureText: (t, size) => [...t].length * size * 0.5 };
for (const f of ['core.js', 'layout.js', 'render.js', 'samples.js', 'build.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '../web/js', f), 'utf8'), ctx, { filename: f });
const GT = ctx.GT;
const L = GT.layout(GT.parse('[NP [D the] [N dog]]'), {});

// the resolution is written into the PNG, in a well-formed block
for (const dpi of [300, 600]) {
  const png = Buffer.from(GT.toPNG(L, dpi), 'base64');
  const chunks = [];
  for (let at = 8; at < png.length;) {
    const n = png.readUInt32BE(at), body = png.subarray(at + 4, at + 8 + n);
    ok(zlib.crc32 === undefined || zlib.crc32(body) === png.readUInt32BE(at + 8 + n), 'check sum of a PNG block');
    chunks.push({ type: body.toString('latin1', 0, 4), data: body.subarray(4) });
    at += 12 + n;
  }
  ok(chunks.map(c => c.type).join() === 'IHDR,pHYs,IDAT,IEND', 'PNG blocks: ' + chunks.map(c => c.type));
  const phys = chunks[1].data;
  ok(phys.readUInt32BE(0) === Math.round(dpi / 0.0254) && phys.readUInt32BE(4) === phys.readUInt32BE(0) && phys[8] === 1, dpi + ' dpi');
}

// brackets and backslashes in words must not break the PDF, and letters it has no font for are reported
const pdf = GT.toPDF(GT.layout(GT.parse('[N a(b)c\\\\d 語]'), {}), { title: 'x (y)' });
ok(pdf.data.includes('a\\(b\\)c'), 'brackets are escaped in the PDF');
ok(pdf.missing.includes('語'), 'a missing letter is named: ' + pdf.missing);
ok(GT.toSVG(GT.layout(GT.parse('[N <b>&"]'), {})).includes('&lt;b&gt;&amp;'), 'text cannot become markup in the SVG');

// file names
ok(GT.safeFile('a/b\\c:d*e?f"g<h>i|j') === 'abcdefghij', 'characters no system accepts are dropped');
ok(GT.safeFile(' ..hidden.. ') === 'hidden' && GT.safeFile('...') === 'Untitled' && GT.safeFile('') === 'Untitled', 'no hidden or empty names');
ok(GT.safeFile('x'.repeat(200)).length === 80, 'long names are cut');

console.log(fails ? fails + ' FAILED' : 'all passed');
process.exit(fails ? 1 : 0);
