# Grammar Tree

A desktop app for drawing X-bar syntax trees. Type a sentence once, then build the tree by tapping words and
picking labels from a list. No bracket code is needed (it is still there, under **Advanced**, for people who like
typing). Export a clean PNG, SVG or PDF. Version 1.1.0.

The tree style it follows by default: NP (not DP), every word under its own node, no triangles, every clause a CP
over a TP, an -ing clause with its own CP, PRO and Ø drawn upright, words in italics, and dashed arrows for affix
lowering. Four example trees are in the sidebar and in `samples/`.

## How to make a tree

1. **New Tree** (⌘N / Ctrl+N). Type or paste the sentence, press **Next**.
2. **Pick a shape.** The app suggests one of four shapes and fills it in from your words: *Simple clause*,
   *Progressive* (was …-ing, with an optional "and + second verb"), *-ing clause with commas* (in the middle or at
   the front) and *Reduced relative*. Coloured chips show which words are the subject, the verb and so on: tap a
   colour, then tap words to fix a wrong guess. A live preview shows the tree. Press **Make Tree**.
3. **Or "Build it myself".** Every word gets a first-guess label. Tap the words of a phrase (for example *the* and
   *cat*), then **Make Phrase** and pick the label. The picker suggests labels that follow X-bar rules
   (D + N → NP, NP + T′ → TP, C + TP → C′, Prog + VP → Prog′ …).
4. **Change anything.** Select a node, then use the buttons under the tree: **Change Label**, **Make Phrase**,
   **Add** (a node under, a sister, a phrase above, or the empty words Ø, PRO, t), **Arrow**, **Delete**.
   Right-click (or press and hold) a node for every action, including splitting a past-tense verb into T *-ed*
   and V (the affix-lowering arrow is added too). Double-click a label or a word to edit it.
5. **Arrows.** Tap **Arrow**, tap where it starts, tap where it ends. Right-click an arrow for dashed, solid or
   dotted lines and the curve.
6. **Undo.** Every change can be undone (⌘Z / Ctrl+Z).

## What else it does

- **Advanced** (⌥⌘B): the labelled-bracket text with a live preview, for typing trees by hand. Errors show the
  line, and the last good tree stays. Tap edits rewrite the text, so the two always match.
- **Inspector**: the selected node's label, its words, Ø/PRO/t buttons, and move/remove buttons.
- **Keyboard:** Return changes the label, Tab adds a node under, ⇧Return adds a sister, ⌫ deletes, arrow keys
  move around, ⌥←/⌥→ move a node, ⇧→ extends the selection, G makes a phrase, A starts an arrow.
- **Drag** a label onto a sister to reorder, or onto another node to move it under that node.
- **Files:** `.gtree` project files (JSON: bracket text + style). Plain `.txt` bracket files open too.
- **Export:** PNG at 150, 300 or 600 dpi (the dpi is written into the file, so word processors size it right),
  SVG, and vector PDF. Copy as Picture puts the tree on the clipboard.
- **Paper styling:** serif or sans-serif fonts, size, level height, spacing, italics on/off, optional lines from
  heads to words, optional caption.
- **Two spacings:** *Even columns* gives every subtree its own column, so arrows have room. *Compact* slides
  subtrees together for big trees.

The word guesses (subject, verb stems such as *watched → watch*, adjectives, compound nouns) come from small word
lists and spelling rules in `web/js/build.js`, so an unusual word can be guessed wrong: tap it to fix it.

## Bracket notation

| Type | Meaning |
|---|---|
| `[NP [D the] [N cat]]` | a node is `[Label …]`; words go right after a head's label |
| `T'` or `T′` | bar level (`T''` gives ″) |
| `NP_i`, `TP_{[-fin]}` | subscripts: one letter or number after `_`, or anything in `{ }` |
| `Ø`, `\0`, `PRO`, `t` | empty element, PRO, trace (drawn upright) |
| `[T -ed@t1]` | `@` tags a word (or a label, `[NP@n1 …]`) so an arrow can point at it |
| `-> t1 v1` | on its own line: dashed arrow from `@t1` to `@v1`; options `solid`, `dotted`, `bend=1.5`, `over` |
| `[Prog be +ing]` | a piece starting with `+` joins the piece before it: *be+ing* |
| `[NP ^the farm cat]` | triangle over several words (optional shorthand) |
| `~word` | switch italics off (or on) for one word |
| `caption: …` | caption under the tree |
| `# …` | a note line, not drawn |

## How it is made

The editor is plain HTML, CSS and JavaScript in `web/` with no third-party code. Each platform gets a small native
shell that shows the editor in the system's own web view and adds menus, file dialogs and the clipboard:

- **Mac:** Swift (`mac/`).
- **Windows:** C# (`windows/`).
- **Linux:** Python with GTK 3 (`linux/`).

The tree layout and the PDF writer are this app's own code, so every platform draws exactly the same tree.

## Building

### Mac
```bash
./build.sh            # → build/Grammar Tree.app
./build.sh run        # build and open
./build.sh check      # self-test + export the four example trees (PNG/PDF/SVG) to build/check
./build.sh install    # copy to ~/Applications
./build.sh render samples/example-2.gtree out.png --dpi 600   # export with no window
./build.sh web        # the editor in a browser at http://localhost:8766
```
Needs the Xcode command line tools (Swift 5.9 or newer) and macOS 13 or newer. `node tests/test.js` runs the
self-test alone (needs Node.js).

### Windows (never tested on real hardware)
1. **Cross-build on a Mac:** `./build.sh windows` → `build/GrammarTree-Windows.zip` (needs the .NET 9 SDK, or
   `DOTNET=/path/to/dotnet`). On the PC: unzip anywhere and run `GrammarTree.exe`. Needs Windows 10 or 11 with the
   WebView2 runtime (built into Windows 11 and current Windows 10).
2. **Build on the PC:** install the .NET 9 SDK, then in `windows\`:
   `dotnet publish GrammarTree.csproj -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true -o out`
   and copy the `web` folder next to `GrammarTree.exe` in `out`.

The Windows build has been compiled but never run on a real Windows PC.

### Linux (never tested on real hardware)
`./build.sh linux` → `build/GrammarTree-Linux.tar.gz`. On the PC:
```bash
tar -xzf GrammarTree-Linux.tar.gz && cd grammar-tree && ./install.sh
```
`install.sh` installs for the current user only (`~/.local/share/grammar-tree`, a menu entry and a `grammar-tree`
command). It needs GTK 3 and WebKitGTK for Python:
- Debian/Ubuntu: `sudo apt install python3-gi gir1.2-gtk-3.0 gir1.2-webkit2-4.1`
- Fedora: `sudo dnf install python3-gobject gtk3 webkit2gtk4.1`
- Arch: `sudo pacman -S python-gobject gtk3 webkit2gtk-4.1`

Or run it without installing: `python3 grammartree.py`. The Linux shell has been syntax-checked but never run on
a real Linux PC.

### Anywhere, no install
Open `web/index.html` in a browser. Save and export then download files instead of using save dialogs.

## Command line (Mac)

```bash
"build/Grammar Tree.app/Contents/MacOS/GrammarTree" --render tree.txt tree.png --dpi 300
echo '[TP [NP she] [T′ [T will] [VP [V leave]]]]' | "build/Grammar Tree.app/Contents/MacOS/GrammarTree" --render - out.pdf
```
The output type comes from the extension (.png, .svg, .pdf). Input is bracket text or a `.gtree` file.

## Files

- `web/js/core.js` reading and writing labelled brackets · `layout.js` placing nodes · `render.js` SVG,
  canvas/PNG and PDF · `build.js` label list, label suggestions, word guesses and the four shapes · `app.js` the
  window · `host.js` the message protocol to the shells · `samples.js` starting trees
- `mac/`, `windows/`, `linux/` the native shells · `tests/test.js` self-test · `samples/` the four example trees
- `ASSETS.md` fonts, icons, pictures and code used, with sources

## Licence

No licence file has been chosen yet.
