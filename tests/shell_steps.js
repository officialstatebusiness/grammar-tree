// Run inside the real desktop app by tests/shell_test.py (the app's --self-test mode loads it once the page is up).
// It uses the same commands as the menus; the shell answers its own dialogs. The result goes back as testDone.
(async () => {
  'use strict';
  const checks = {}, S = GT.state;
  const webview2 = !!(window.chrome && window.chrome.webview);
  const post = m => (webview2 ? window.chrome.webview : window.webkit.messageHandlers.gt).postMessage(m);
  const check = (what, ok) => { checks[what] = !!ok; };
  const until = async (what, f) => {
    for (const end = Date.now() + 15000; Date.now() < end; await new Promise(r => setTimeout(r, 50))) if (f()) return check(what, true);
    check(what, false);
    throw new Error('waited in vain: ' + what);
  };
  const edit = (from, to) => { const src = document.getElementById('src'); src.value = src.value.replace(from, to); src.dispatchEvent(new Event('input')); };
  const drawn = () => document.getElementById('paper').textContent;
  let error = '';
  try {
    check('the page knows its shell', GT.host.native && GT.host.platform === (webview2 ? 'windows' : 'linux'));
    check('the toolbar is there', document.querySelectorAll('#toolbar button').length > 5);

    GT.command('open');
    await until('Open shows the file', () => S.file.name === 'open-me' && /open-me\.gtree$/.test(S.file.path));
    await until('the tree is drawn', () => drawn().includes('farm') && drawn().includes('bird'));
    check('a file just opened has no changes', !GT.isDirty());
    const first = S.file.path;

    edit('bird', 'mouse');
    await until('an edit is drawn', () => drawn().includes('mouse') && GT.isDirty());
    GT.command('save');
    await until('Save clears the changes', () => !GT.isDirty());
    check('Save goes back to the same file without asking', S.file.path === first);

    GT.command('saveAs');
    await until('Save As goes where the dialog says', () => /saved[\\/]open-me\.gtree$/.test(S.file.path));

    const done = [], real = { export: GT.host.export, copyImage: GT.host.copyImage };
    for (const k of Object.keys(real)) GT.host[k] = async (...a) => { const r = await real[k](...a); done.push(r); return r; };
    for (const c of ['exportPNG', 'exportPDF', 'exportSVG', 'exportTeX', 'copyImage']) {
      const n = done.length;
      GT.command(c);
      await until(c + ' is answered', () => done.length > n);
      check(c + ' works', done[n]);
    }

    // the page may not choose a place by itself: the dialog is shown, and its answer counts
    const r = await GT.host.save(first.replace('open-me', 'not-chosen'), 'not-chosen.gtree', 'x');
    check('a file nobody chose is asked about', r && /saved[\\/]not-chosen\.gtree$/.test(r.path));

    edit('mouse', 'frog');
    await until('a second edit is unsaved', () => drawn().includes('frog') && GT.isDirty());
  } catch (e) { error = String(e && e.stack || e); }
  post({ cmd: 'testDone', report: { ok: !error && Object.values(checks).every(Boolean), checks, error } });
  if (webview2) window.close();          // what Ctrl+W does; the Linux shell closes its window after testDone
})();
