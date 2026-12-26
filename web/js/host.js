/* Grammar Tree — talking to the desktop shell around the page.
 *
 * One small message protocol for every platform:
 *   Mac and Linux (the system web view): window.webkit.messageHandlers.gt.postMessage(msg)
 *   Windows (WebView2):                     window.chrome.webview.postMessage(msg)
 *   plain browser:                          no shell; downloads and a file picker instead
 * The shell answers by calling GT.hostReply(id, result) and sends menu commands with GT.command(name).
 *
 * Messages (all have cmd, and id when they expect an answer):
 *   open                       → {name, path, text} or null       show an Open panel and read the file
 *   save   {path, name, text}  → {name, path} or null              save (asks where when path is empty)
 *   export {name, ext, base64} → {path} or null                    show a Save panel and write the bytes
 *   copyImage {base64}         → true                              put a PNG on the clipboard
 *   title {name, edited}                                           window title and the "edited" dot
 *   dragRects {rects}                                              toolbar areas that are buttons (Mac)
 *   ready                                                          the page has loaded
 */
(function (GT) {
  'use strict';
  const H = window.GT_HOST || {};
  const wk = window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.gt;
  const wv = window.chrome && window.chrome.webview;
  const kind = wk ? 'webkit' : wv ? 'webview2' : 'browser';
  const platform = H.platform || (/Mac/.test(navigator.platform) ? 'mac' : /Win/.test(navigator.platform) ? 'windows' : 'linux');
  document.documentElement.classList.add('platform-' + platform, 'host-' + kind);

  let seq = 0;
  const waiting = new Map();
  function post(msg) {
    if (wk) wk.postMessage(msg);
    else if (wv) wv.postMessage(msg);
  }
  function ask(msg) {
    return new Promise(res => { const id = ++seq; waiting.set(id, res); post(Object.assign({ id }, msg)); });
  }
  GT.hostReply = function (id, result) { const r = waiting.get(id); if (r) { waiting.delete(id); r(result); } };
  if (wv) wv.addEventListener('message', e => { const d = e.data; if (d && d.reply) GT.hostReply(d.reply, d.result); else if (d && d.command) GT.command(d.command, d.arg); });

  // ---- plain browser stand-ins
  function download(name, mime, base64) {
    const a = document.createElement('a');
    a.href = 'data:' + mime + ';base64,' + base64;
    a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
  }
  function pickFile() {
    return new Promise(res => {
      const inp = document.getElementById('fileInput');
      inp.value = '';
      inp.onchange = () => {
        const f = inp.files[0];
        if (!f) return res(null);
        const fr = new FileReader();
        fr.onload = () => res({ name: f.name, path: '', text: fr.result });
        fr.readAsText(f);
      };
      inp.click();
    });
  }
  const MIME = { png: 'image/png', svg: 'image/svg+xml', pdf: 'application/pdf', gtree: 'application/json', txt: 'text/plain', tex: 'text/x-tex' };

  GT.host = {
    kind, platform,
    native: kind !== 'browser',
    open: () => kind === 'browser' ? pickFile() : ask({ cmd: 'open' }),
    save: (path, name, text) => kind === 'browser'
      ? (download(name, MIME.gtree, GT.textToBase64(text)), Promise.resolve({ name, path: '' }))
      : ask({ cmd: 'save', path: path || '', name, text }),
    export: (name, ext, base64) => kind === 'browser'
      ? (download(name, MIME[ext] || 'application/octet-stream', base64), Promise.resolve({ path: name }))
      : ask({ cmd: 'export', name, ext, base64 }),
    copyImage: async (base64) => {
      if (kind === 'webkit' || kind === 'webview2') return ask({ cmd: 'copyImage', base64 });
      const bin = atob(base64), u8 = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': new Blob([u8], { type: 'image/png' }) })]);
      return true;
    },
    title: (name, edited) => { document.title = (edited ? '• ' : '') + name + ' — Grammar Tree'; post({ cmd: 'title', name, edited }); },
    dragRects: (rects, band) => post({ cmd: 'dragRects', rects, band }),
    ready: () => post({ cmd: 'ready' }),
  };
})(window.GT = window.GT || {});
