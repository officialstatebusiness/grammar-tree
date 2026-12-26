# Grammar Tree: the manual

The [README](../README.md) shows what the app is and how to start. This page has the rest: making and changing
trees in detail, every feature, the keys and the bracket notation.

## The tree style

The tree style it follows by default: NP (not DP), every word under its own node, no triangles, every clause a CP
over a TP, an -ing clause with its own CP, PRO and Ø drawn upright, words in italics, and dashed arrows for affix
lowering (-ed, -s and be+ing sit in T and Prog). Two choices in the side panel change how new trees are built:
**Noun phrases: NP or DP** (DP puts the determiner at the head of a DP over the NP) and **Verbs: show endings or the
words as you say them** (surface words: *is cooking* with no affixes or lowering arrows). Four example trees are in
the sidebar and in `samples/`; example 4 is marked Advanced.

## Making a tree, step by step

1. **New Tree** (⌘N / Ctrl+N). Type or paste the sentence, press **Next**.
2. **Guess the whole tree, or pick a shape.** *Guess the whole tree* (see [the sentence guesser](../README.md#the-sentence-guesser))
   draws the full tree for most plain sentences: relative clauses, *that* clauses, questions, joined verbs, adverbs
   and prepositions included. Each word shows the class the app gave it; tap a wrong one and pick its class, and the
   tree is guessed again around your choice. Later, **All Actions › Guess the Tree Again** (or right-click a word)
   opens it again with your choices kept. Or pick one of five quick shapes, which the app fills in from your words: *Simple sentence*
   (helping verbs such as *will*, *did*, *has* and *not* go to T, Perf and Neg, never to "Main verb"), *Question*
   (wh- or yes/no: the question word moves to the CP, the helping verb to C, with solid movement arrows),
   *was / is + -ing* (progressive, with an optional "and + second verb"), *-ing words between commas* (in the middle
   or at the front) and *-ing words after a noun* (reduced relative). Coloured chips show which words are the
   subject, the verb and so on: tap a colour, then tap words to fix a wrong guess. A live preview shows the whole
   tree. Press **Make Tree**. When a sentence is too complex for the quick shapes (a relative clause such as *the
   teacher who …*, an embedded clause such as *said that …*, two verbs) or does not look like English, no shape is
   starred: a warning says so and *Build it myself* is suggested. A starter tree that may fit (question, modal,
   *want to …*) is offered from the sentence too.
3. **Or "Build it myself".** Every word gets a first-guess label, or **?** when the app does not know the word (in
   a sentence that is not English, every word starts as ?). Tap the words of a phrase (for example *the* and *cat*),
   then **Make Phrase** and pick the label. The picker suggests labels that follow X-bar rules
   (D + N → NP, D + NP → D′ → DP, NP + T′ → TP, C + TP → C′, Prog + VP → Prog′, Neg + VP → Neg′ …), and shows a
   short meaning for every label (point at a label, in the picker or on the tree).
4. **Change anything.** Select a node, then use the buttons under the tree: **Change Label**, **Make Phrase**,
   **Add** (a node under, a sister, a phrase above, or the empty words Ø, PRO, t), **Arrow**, **Delete**.
   Right-click (or press and hold) a node for every action, including splitting a past-tense verb into T *-ed*
   and V (the affix-lowering arrow is added too). Double-click a label or a word to edit it.
5. **Arrows.** Select a node and tap **Arrow** (or press A), then tap where it ends. Arrows drawn by hand are solid
   (movement); one that starts at an ending such as *-ed* or *+ing* is dashed (lowering). Arrows curve around words
   and labels. Right-click an arrow for dashed, solid or dotted lines and the curve.
6. **Undo.** Every change can be undone (⌘Z / Ctrl+Z).
7. **My trees.** Every tree you make is kept in the sidebar under **My trees**, so **New Tree** never loses work.
   Tap one to open it again; × removes it from the list (Undo brings it back). The list lives in the app's own
   storage on this computer; use **Save** to keep a tree as a file.

## What else it does

- **Advanced** (⌥⌘B): the labelled-bracket text with a live preview, for typing trees by hand. Errors show the
  line, and the last good tree stays. Tap edits rewrite the text, so the two always match.
- **Help** (the ? button, F1): what each label means in plain words first, then the special words (Ø, PRO, t,
  -ed, be+ing), the keys, and last the bracket notation.
- **Side panel (inspector)**: the selected node's label, its words, Ø/PRO/t buttons, and move/remove buttons; the
  words under the tree (caption); how new trees are built (NP/DP, endings/surface words); and the style.
- **Keyboard:** Tab and ⇧Tab move between the tree, the toolbar and the side panel; Esc goes back to the tree. On
  the tree: Return changes the label, U adds a node under, ⇧Return adds a sister, ⌫ deletes, arrow keys move
  around, ⌥←/⌥→ move a node, ⇧→ extends the selection, G makes a phrase, A starts an arrow, ? opens Help.
- **Drag** a label onto a sister to reorder, or onto another node to move it under that node.
- **Files:** `.gtree` project files (JSON: bracket text + style). Plain `.txt` bracket files open too.
- **Save / Export:** Save the tree as a `.gtree` file; PDF (best for a teacher); PNG pictures for documents
  (300 dpi), slides (150 dpi) or print (600 dpi; the dpi is written into the file, so word processors size it
  right); SVG for drawing programs. Copy as Picture puts the tree on the clipboard. File names keep every letter
  (*María* stays *María*); only characters that file systems refuse are left out.
- **Paper styling:** serif or sans-serif fonts, size, level height, spacing, italics on/off, optional lines from
  heads to words, optional caption (the words under the tree). Bigger type makes the levels taller and the gaps
  wider too, so handouts stay clear. New trees start with the default style.
- **Two spacings:** *Even columns* gives every subtree its own column, so arrows have room. *Compact* slides
  subtrees together for big trees.

The word guesses (subject, helping verbs, verb stems such as *watched → watch*, adjectives, compound nouns) come
from small English word lists and spelling rules in `web/js/build.js`, so an unusual word can be guessed wrong: tap
it to fix it. The interface is in English.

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
