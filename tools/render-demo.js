// Makes the picture in the README (docs/demo.png): node tools/render-demo.js [out.png]
//
// Opens web/index.html from disk in a headless Chromium, opens example tree 1 by clicking it in the
// sidebar, and saves a picture of the window. Needs Playwright and a Chromium it can start, both already
// installed on this computer (they are not part of the app and are not needed to use it).
'use strict';
const path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright');

const root = path.join(__dirname, '..');
const out = path.resolve(process.argv[2] || path.join(root, 'docs', 'demo.png'));

(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1360, height: 850 }, deviceScaleFactor: 1.5, colorScheme: 'light' });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(path.join(root, 'web', 'index.html')).href);
    await page.click('#tips [data-cmd="hideTips"]');
    await page.click('#sampleList [data-sample="0"]');
    await page.waitForSelector('#paper svg');
    await page.evaluate(() => document.fonts.ready);
    await page.mouse.move(0, 849);
    await page.waitForTimeout(3500); // let short messages under the tree go away
    if (errors.length) throw new Error('the page reported: ' + errors.join('; '));
    await page.screenshot({ path: out });
    console.log('wrote ' + out);
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e.message); process.exit(1); });
