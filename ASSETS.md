# Assets and code used

Everything in this repository was written for Grammar Tree. Nothing third-party is copied into it.

## Pictures and icons

| Item | Where | Source |
|---|---|---|
| Toolbar, sidebar and button icons | inline SVG in `web/index.html` and `web/js/app.js` | drawn by hand for this app |
| App icon | drawn in code by `GrammarTree --make-icon` (`mac/Sources/GrammarTree/main.swift`) for the Mac and, as the same drawing, by `tools/make-icon.py` for Windows and Linux; `build.sh` makes the icon files at build time | drawn in code for this app |
| Example trees | `samples/*.gtree`, `web/js/samples.js` | written for this app (neutral example sentences) |
| Demo picture | `docs/demo.png` | a picture of this app, rendered from it by `tools/render-demo.js` |
| Guesser picture | `docs/guess.png` | a picture of this app, rendered from it by `tools/render-guess.js` |
| Word lists for the sentence guesser | `web/js/lexicon.js` | written for this app (common English words by class, with irregular verb forms); no word list or dictionary file was copied |
| Practice sentences | `web/js/check.js` | written for this app |
| Evaluation sentences and trees | `eval/gold/*.txt`, style guide `eval/GUIDE.md`, `eval/FRESH.md` | written for this app: 200 new everyday sentences with gold trees drawn to a written style guide by AI annotators, and 60 more for a blind check, none taken from a book, a course or a corpus |

The demo and guesser pictures are the only image files in the repository. There are no sound or video files.

## Fonts

No font files are included. The app asks the computer for fonts that are already installed, by name, through
CSS font lists (`web/js/layout.js`, `web/css/app.css`). The Font menu shows generic names (Classic serif, Book
serif, Old-style serif, Sans serif, System). PDF export uses the standard fonts every PDF reader must supply, so
no font is embedded.

## Code libraries

No third-party code is included in this repository. The native shells use these at build or run time; they are
installed separately and are not copied here:

| Used by | What | Where it comes from |
|---|---|---|
| Mac shell | the system's AppKit and WebKit frameworks | part of macOS |
| Windows shell | .NET 9 SDK, Windows Forms, the WebView2 NuGet package and runtime | downloaded by the builder at build time; each comes with its own licence terms, which the person who builds and shares the Windows zip should read. **The built Windows zip contains** the .NET runtime, Windows Forms and the WebView2 library inside `GrammarTree.exe`, and their licence and notice texts in `licences/` |
| Linux shell | Python 3, PyGObject, GTK 3, WebKitGTK | installed from the Linux distribution's packages |
| Self-test | Node.js, Python 3 | installed separately |
| Running the Linux app in CI (`tests/shell_test.py`) | Xvfb, Openbox, xdotool, wmctrl, ImageMagick | installed by the CI job; not part of the app |
| Browser test and picture scripts (`tests/ui.test.js`, `tools/render-demo.js`, `tools/render-guess.js`) | Node.js, Playwright and a Chromium browser, to drive the page | installed by the CI job or on the developer's computer; not part of the app |

## Left out of this public copy

- Build output (`build/`, `mac/.build/`, `windows/bin/`, `windows/obj/`) and the generated `windows/app.ico`.
- Local editor and preview settings.
- The original example sentences and trees, replaced with new neutral ones.
