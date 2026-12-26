// Draw by Hand: the page module loads, keeps only good items from storage, and passes other commands through.
//   node tests/pad_test.js
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
let fails = 0;
const ok = (c, msg) => { if (!c) { fails++; console.log('FAIL', msg); } };
const seen = [];
const ctx = { console, localStorage: { getItem: () => '[null,{"t":"text"},{"t":"pen","p":[]}]', setItem: () => {} }, addEventListener: () => {} };
ctx.window = ctx; ctx.globalThis = ctx;
ctx.GT = { command: (n, a) => seen.push([n, a]), openDocument: n => seen.push(['open', n]) };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../web/js/pad.js'), 'utf8'), ctx);
ctx.GT.command('undo'); ctx.GT.command('zoomIn', 1); ctx.GT.openDocument('a');
ok(JSON.stringify(seen) === '[["undo",null],["zoomIn",1],["open","a"]]', 'a closed page leaves commands to the tree: ' + JSON.stringify(seen));
const html = fs.readFileSync(path.join(__dirname, '../web/index.html'), 'utf8');
ok(html.indexOf('js/pad.js') > html.indexOf('js/app.js'), 'pad.js is loaded after app.js');
console.log(fails ? fails + ' failed' : 'pad: all passed');
process.exit(fails ? 1 : 0);
