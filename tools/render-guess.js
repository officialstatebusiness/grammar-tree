// Makes the guesser picture in the README (docs/guess.png): node tools/render-guess.js [out.png]
//
// Opens web/index.html from disk in a headless Chromium, types a sentence into New Tree, lets the app guess the
// whole tree, opens the word-class choices for one word, and saves a picture of that step. Needs Playwright and a
// Chromium it can start (they are not part of the app and are not needed to use it).
'use strict';
const path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright');

const root = path.join(__dirname, '..');
const out = path.resolve(process.argv[2] || path.join(root, 'docs', 'guess.png'));

(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1180, height: 1200 }, deviceScaleFactor: 1.5, colorScheme: 'light' });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(path.join(root, 'web', 'index.html')).href);
    await page.click('#tips [data-cmd="hideTips"]');
    await page.evaluate(() => GT.command('newFromSentence'));
    await page.fill('#sheetInput', 'The boy who found the key opened the gate.');
    await page.click('#sheetBody button[data-v="next"]');
    await page.waitForSelector('#sheetBody .others');            // the guess step is open
    await page.click('#sheetBody [data-gi="3"]');           // "found": show the classes the user can pick
    await page.waitForSelector('#sheetBody [data-cls]');
    await page.evaluate(() => document.fonts.ready);
    if (errors.length) throw new Error('the page reported: ' + errors.join('; '));
    await page.locator('#sheetBody').screenshot({ path: out });
    console.log('wrote ' + out);
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e.message); process.exit(1); });
