# Grammar Tree

[![CI](https://github.com/officialstatebusiness/grammar-tree/actions/workflows/ci.yml/badge.svg)](https://github.com/officialstatebusiness/grammar-tree/actions/workflows/ci.yml)

**Type an English sentence and get its X-bar syntax tree, ready to correct.** If the app reads a word wrong, tap it
and pick the right word class: the whole tree is worked out again around your choice. Then change anything by
tapping, check your own tree against the rules, practise, and export a clean PNG, SVG, PDF or LaTeX file. Version 1.4.1.
For syntax students and teachers. Runs in a browser, and as a Mac,
Windows and Linux app.

- **Its own parser, no AI model.** A hand-written English grammar and word lists, searched exactly for the cheapest
  analysis in a few milliseconds. It draws traces and movement arrows, *that* clauses, relative clauses, PRO and
  affix lowering.
- **Measured honestly.** 87 of 100 held-out sentences come out exactly right, and so do 51 of 60 in a separate
  blind check. Every failure is listed.
- **No third-party code here.** The layout, the PDF writer and the parser are all this repository's own. The built
  Windows download also carries the .NET runtime and the WebView2 library, with their licences ([ASSETS.md](ASSETS.md)).

![Step 2 of New Tree for "The boy who found the key opened the gate.": each word shows the class the app gave it, the classes a user can pick for "found" are open, and below is the guessed tree with the relative clause, its trace and the dashed -ed lowering arrows.](docs/guess.png)

## Try it

- **In a browser:** https://officialstatebusiness.github.io/grammar-tree/ (the [Web version workflow](.github/workflows/pages.yml)
  publishes `web/` from `main`; save and export download files there).
- **From this repository:** clone or download it and open `web/index.html` in any modern browser. No build step.
- **Windows and Linux apps:** download version 1.4.1 for [Windows](https://github.com/officialstatebusiness/grammar-tree/releases/download/windows-linux-1.4.1/GrammarTree-Windows.zip) or
  [Linux](https://github.com/officialstatebusiness/grammar-tree/releases/download/windows-linux-1.4.1/GrammarTree-Linux.tar.gz), unpack it and read START HERE.txt. The Windows app isn't signed, so Windows
  may warn you: if you trust it, choose **More info**, then **Run anyway**.
- **Mac app:** no download has been published yet; build it with `./build.sh install`. See
  [docs/BUILDING.md](docs/BUILDING.md), which covers Windows and Linux too.

| Desktop app | Needs |
|---|---|
| Mac | macOS 13 or newer |
| Windows | 64-bit Windows 10 or 11 with the WebView2 runtime (part of Windows 11 and current Windows 10) |
| Linux | Python 3, PyGObject, GTK 3 and WebKitGTK 4.1 or 4.0, from your distribution's packages |

The Windows and Linux apps say which part is missing and how to get it.

Then: **New Tree** (⌘N / Ctrl+N) → type a sentence → **Next**. The app's tree is shown with each word's class.
Tap a wrong word and pick its class, or press **Make Tree**. Later, **All Actions › Guess the Tree Again** (or
right-click a word) reopens that step with your choices kept.

Five quick shapes (simple sentence, question, progressive, two kinds of -ing clause) and *Build it myself*
(group the words into phrases by tapping) are one tap away in the same step. Every tree can be changed by tapping:
labels, phrases, the empty words Ø, PRO and t, and arrows. The [manual](docs/MANUAL.md) covers every feature, the
keys and the bracket notation.

![The editor: a sidebar of examples on the left, an X-bar tree of "The farm cat was watching the small bird and jumped." with dashed affix-lowering arrows in the middle, and the style settings on the right.](docs/demo.png)

## Check, practise, draw

- **Check My Tree** (⌘K / Ctrl+K) lists what breaks an X-bar rule (**Fix**), what is unusual (**Look**) and how
  this app would draw it (**Tip**). Tap a line to go to that place.
- **Compare with the app's tree** shows which phrases of your tree match the guesser's tree for the same sentence.
- **Practice**: 24 sentences in four steps. You build each tree by tapping, then check and compare it.
- **Draw by Hand** (⌘D on the Mac): a blank page with a pen, straight lines, typed text and ready-made labels; saves
  a picture.
- **Label styling** (bold, struck through, underlined, small capitals, raised text, colour, a box, a second line),
  all words on one line at the bottom, and right-to-left drawing.
- **In and out**: PNG with a clear background, LaTeX (for the `forest` package), and pasting a tree written in
  brackets or parentheses by another tool.
- **Saving**: the desktop apps write a file only where you chose it, in a Save or Open panel.

Check cannot tell whether a tree is the one your course wants, and Compare only measures against the guesser, which
can be wrong. The LaTeX output has not been compiled here, and its arrows are approximate. Right-to-left only mirrors
the drawing, and PDF export has no Arabic or Hebrew letters. In the endings notation, a tree built by tapping keeps
whole words (*slipped*), so Compare reports different words until you split them or switch the Verbs setting.

## The sentence guesser

`web/js/guess.js` is a small English grammar written as functions, with a cost on each rarer choice. Examples of
rarer choices are a PP on a noun rather than on the verb, or a clause with no *that*. Every word gets a few
possible classes from the word lists in `web/js/lexicon.js` (*watch*: noun or verb). The parser looks for the
cheapest analysis of the whole sentence, choosing word classes and the tree together. Each grammar function keeps
only its cheapest result for each place a phrase could end, so the search is exact and quick (memoised dynamic
programming).

When you fix a word's class, only analyses with that class are tried. The tree style follows one written guide,
[eval/GUIDE.md](eval/GUIDE.md). No model was trained and no outside data was used: the rules, the costs and the
word lists were written for this app.

**How well it does.** 200 new everyday sentences were written for this project, none from a book or course. A
tree for each was drawn to the guide by AI annotators and then checked tree by tree in a second AI pass; no human
linguist has reviewed them yet. The guesser was built against 100 of them. The other 100 were held back and scored
once, at the end:

| Word classes right | Phrases right (F1) | All labels right (F1) | Whole tree exactly right |
|---:|---:|---:|---:|
| 98.9% | 97.9 | 97.8 | 87 of 100 |

Later fixes, driven by other sentences, left that at 87 of 100 ([eval/RESULTS.md](eval/RESULTS.md) shows both
runs).

A second check used 60 more sentences, which a separate AI reviewer wrote and saved before running the guesser.
It then judged each tree against the guide: **51 of 60** were right ([eval/FRESH.md](eval/FRESH.md)). Both files
list every wrong tree. The common failures:
- which word a PP belongs to (*the leak under the sink with a roll of tape*, *pay with cash or card at the counter*);
- a noun before a noun read as an adjective (*the swimming pool*);
- a word that can be two classes read the wrong way (*the old radio still works*).

**Limits.**
- **Questions of taste:** where two trees are both reasonable (which word a PP belongs to), it picks one and does not
  say that there was another.
- **Inside the guide:** roughly 85% of whole trees are right, so check every tree. It is a first draft for a
  person to correct, not an answer key.
- **Outside the guide:** *how many* questions, *more … than*, fragments (*Thanks for your help!*), *let's*,
  ellipsis and most idioms are not covered. These either get the **?** fallback, which marks words the app could
  not place, or a confident but wrong tree (a comma list such as *milk, eggs and bread*).
- **Unknown words:** a word not in the lists is guessed from its ending.
- **One style:** the guesser follows a single textbook style. A course that draws trees differently (VP-internal
  subjects, different adjunct heights) will disagree on purpose.

## Tests

```bash
node tests/test.js             # example trees: read, write back, layout without overlaps, SVG and PDF export
node tests/guess.test.js       # the guesser, see below
node tools/eval.js             # accuracy tables; --show C12 puts one guess beside its gold tree
node tests/properties.test.js  # rules every guess must keep, on all 200 sentences (16,600 fixed-word guesses)
node tests/eval.test.js        # the scorer itself, on trees worked out by hand
node tests/ui.test.js          # the guess step in a real browser (needs Playwright; skipped without it)
node tests/docs.test.js        # every link and picture in the Markdown files resolves
node tests/check_test.js       # Check My Tree and Compare
node tests/draw_test.js        # styling, right-to-left, LaTeX, pasted trees, and unchanged drawing of plain trees
node tests/export_test.js      # PNG, PDF and SVG details
node tests/practice_test.js    # every practice sentence has a whole tree that passes Check
node tests/pad_test.js         # Draw by Hand
node tests/tree_test.js        # reading and writing trees
python3 tests/test_safefile.py # the Linux shell saves safely, and only where you chose (no GTK needed)
python3 tests/test_linux_shell.py  # the Linux shell's open, save and close decisions, and install.sh (no GTK needed)
python3 tests/shell_test.py    # starts a built Windows or Linux app and uses it (on that system only)
```

`guess.test.js` checks analyses of sentences written for the tests (questions, relatives, contractions, passives
and more), both verb notations and DP, and fixing a word's class. It also draws all 200 evaluation sentences in
four notations with no errors, each in under 400 ms, keeps `eval/RESULTS.md` in step with the code, and fails if
the scores drop. It also builds 256 long sentences from parts and checks that a guess marked as sure contains
every word of the sentence exactly once, in order. `properties.test.js` checks rules that must hold for every
sentence: the same guess every time; fixing a word to the class it already has changes nothing; a missing full stop
or a sentence in capitals changes nothing; and fixing any word to any class gives that word that class. Each of these
found a real bug when it was written. `eval.test.js` checks the scorer on small trees counted by hand, so the
accuracy table can be trusted.

[CI](.github/workflows/ci.yml) runs everything on every push and pull request (the browser test in its own job,
with Playwright), and checks that the Mac and Windows shells compile and that their write rules hold. Two more jobs
build the Windows and Linux downloads, start the unpacked apps on GitHub's Windows and Ubuntu machines, open, edit,
save, export and close a tree, and keep a screenshot and the download. The app answers its own file dialogs there, so
the dialogs themselves still need a person. Node 18 or newer; the app and every test
but the browser test need no packages.

## How it is made

The editor is plain HTML, CSS and JavaScript in `web/` with no dependencies. Each platform gets a small native
shell that shows the editor in the system's web view and adds menus, file dialogs and the clipboard: Swift on the
Mac (`mac/`), C# on Windows (`windows/`), Python on Linux (`linux/`). The Windows
and Linux shells have not been tried by a person on a real PC yet; the CI run shows whether they start and work on
GitHub's machines.

- `web/js/core.js` bracket notation · `layout.js` node and arrow placement · `render.js` SVG, PNG and PDF ·
  `build.js` labels, suggestions and the quick shapes · `check.js` Check, Compare
  and the practice list · `export.js` LaTeX out, other tools' trees in · `pad.js` Draw by Hand · `guess.js` the sentence guesser · `lexicon.js` its word
  lists · `app.js` the window · `host.js` the bridge to the native shells (or plain-browser stand-ins) ·
  `samples.js` starting trees
- `eval/` the style guide, the 200 evaluation trees, the results and the blind check · `tools/eval.js` scores the
  guesser
- `tests/` the tests · `samples/` example trees · `tools/render-demo.js` and `tools/render-guess.js` make the two
  pictures above
- `ASSETS.md` every picture, word list and dataset, with where it came from

## Licence

MIT licence: see the LICENSE file.
