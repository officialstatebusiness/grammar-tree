// The guess step in a real browser: node tests/ui.test.js
// Needs Playwright with a Chromium it can start. Without it the test says so and passes, unless UI_TEST=required
// (the CI job that installs Playwright sets that, so there a missing browser is a failure).
'use strict';
const path = require('path');
const { pathToFileURL } = require('url');

let chromium;
try { ({ chromium } = require('playwright')); } catch (e) {
  if (process.env.UI_TEST === 'required') { console.log('FAIL Playwright is not installed'); process.exit(1); }
  console.log('skipped: Playwright is not installed (npm install playwright, then npx playwright install chromium)');
  process.exit(0);
}

const page0 = pathToFileURL(path.join(__dirname, '..', 'web', 'index.html')).href;
let fails = 0, count = 0;
const ok = (c, msg) => { count++; if (!c) { fails++; console.log('FAIL', msg); } };

(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(page0);
    const body = '#sheetBody';
    const focused = () => page.evaluate(() => document.activeElement && document.activeElement.textContent.trim());
    const chips = () => page.$$eval(`${body} .wchip small`, a => a.map(x => x.textContent.trim()).join(' '));

    // New Tree → sentence → the guess step, with the tree in view and Make Tree ready for Enter
    await page.click('#toolbar [data-cmd="newFromSentence"]');
    await page.fill('#sheetInput', 'I forgot my keys at the office.');
    await page.keyboard.press('Enter');
    await page.waitForSelector(`${body} .others`);
    ok(await chips() === 'N V D N P D N', 'word chips show each word\'s class: ' + await chips());
    ok(await focused() === 'Make Tree', 'focus starts on Make Tree: ' + await focused());
    const box = await page.$eval(`${body} .preview svg`, e => e.getBoundingClientRect().bottom);
    ok(box < 860, 'the tree preview is on screen without scrolling');

    // a class that leaves no whole tree is refused, and the last guess stays
    await page.click(`${body} [data-gi="1"]`);
    await page.click(`${body} [data-cls="N"]`);
    ok(/No whole tree has “forgot” as a noun/.test(await page.textContent(`${body} .warn`).catch(() => '')), 'an impossible class is refused with a reason');
    ok(await chips() === 'N V D N P D N', 'the last good guess stays');

    // a class that works is used: "keys" as a verb is impossible, but "office" stays a noun; fix "at" as a P (no change)
    await page.click(`${body} [data-gi="4"]`);
    await page.click(`${body} [data-cls="P"]`);
    ok(/P ✓/.test(await chips()), 'a chosen class is marked on its chip: ' + await chips());
    // and can be taken back
    await page.click(`${body} [data-gi="4"]`);
    await page.click(`${body} [data-cls=""]`);
    ok(!/✓/.test(await chips()) && !(await page.$(`${body} .warn`)), '"Let the app choose" takes a choice back');

    // Escape closes the class list first, then the dialog
    await page.click(`${body} [data-gi="0"]`);
    await page.keyboard.press('Escape');
    ok(await page.isVisible('#sheet') && !(await page.$(`${body} [data-cls]`)), 'Escape closes only the class list');

    // a quick shape and back to the guess
    await page.click(`${body} .others [data-tpl="simple"]`);
    await page.click(`${body} [data-tpl="guess"]`);
    ok(await page.isVisible(`${body} .others`) && await focused() === 'Make Tree', 'back from a shape to the guess, focus on Make Tree');

    // Make Tree, then Guess Again from the editor, then Back to step 1 with the sentence kept
    await page.click(`${body} button[data-v="make"]`);
    ok(!(await page.isVisible('#sheet')), 'Make Tree closes the dialog');
    ok(/I forgot my keys/.test(await page.textContent('#docTitle')), 'the new tree is named after the sentence');
    await page.evaluate(() => GT.command('guessAgain'));
    await page.waitForSelector(`${body} .others`);
    ok(true, 'Guess Again reopens the guess step');
    await page.click(`${body} button[data-v="back"]`);
    ok(await page.inputValue('#sheetInput').catch(() => '') === 'I forgot my keys at the office.', 'Back from Guess Again goes to step 1 with the sentence');
    await page.keyboard.press('Escape');

    // right-click a word in the tree: Guess the Tree Again is on the menu and opens the guess step
    await page.click('[aria-label="Word keys"].hit-target', { button: 'right' });
    const item = page.locator('#menu [role="menuitem"]', { hasText: 'Guess the Tree Again' });
    ok(await item.count() === 1, 'right-clicking a word offers Guess the Tree Again');
    if (await item.count()) {
      await item.click();
      await page.waitForSelector(`${body} .others`);
      ok(/I forgot my keys/.test(await page.textContent(`${body} h2`)), 'it reopens the guess step for the sentence');
      await page.keyboard.press('Escape');
    }

    // the keyboard alone: Tab to a word, Enter opens its classes with the current one focused, Enter on another
    // class rebuilds the tree and puts focus back on the word
    await page.click('#toolbar [data-cmd="newFromSentence"]');
    await page.fill('#sheetInput', 'She sent her cousin a long letter.');
    await page.keyboard.press('Enter');
    await page.waitForSelector(`${body} .others`);
    ok(await chips() === 'N V D N D Adj N', 'possessive "her" is a determiner, "she" a noun: ' + await chips());
    await page.focus(`${body} [data-gi="5"]`);
    await page.keyboard.press('Enter');
    ok(await page.evaluate(() => document.activeElement.matches('[data-cls].on')), 'Enter on a word opens its classes, focus on the current class');
    await page.focus(`${body} [data-cls="N"]`);
    await page.keyboard.press('Enter');
    ok(await page.evaluate(() => document.activeElement.matches('[data-gi="5"]')), 'Enter on a class puts focus back on the word');
    ok(/N ✓/.test(await chips()), '"long" fixed as a noun: ' + await chips());
    await page.keyboard.press('Escape');

    // capitals: a name in a sentence typed in capitals is still a name
    await page.click('#toolbar [data-cmd="newFromSentence"]');
    await page.fill('#sheetInput', 'THE KITE ARJUN BUILT FLEW ACROSS THE FIELD.');
    await page.keyboard.press('Enter');
    await page.waitForSelector(`${body} .others`);
    ok(await chips() === 'D N N V V P D N', 'a sentence in capitals: ' + await chips());
    await page.keyboard.press('Escape');

    // a word that is also a JavaScript property name does not break the dialog
    await page.click('#toolbar [data-cmd="newFromSentence"]');
    await page.fill('#sheetInput', 'The constructor built a bridge.');
    await page.keyboard.press('Enter');
    await page.waitForSelector(`${body} .others`);
    ok(await chips() === 'D N V D N', '"constructor" is an ordinary noun: ' + await chips());
    await page.keyboard.press('Escape');

    ok(!errors.length, 'no errors in the page: ' + errors.join('; '));
  } finally {
    await browser.close();
  }
  console.log(fails ? `${fails} of ${count} FAILED` : `all ${count} passed`);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
