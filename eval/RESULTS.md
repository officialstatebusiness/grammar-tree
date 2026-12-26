# How well the sentence → tree guesser does

This file is written by `node tools/eval.js --write`. Do not edit it by hand: edit `eval/RESULTS.head.md` (this
introduction) or the gold trees, then run the script again. CI fails when this file is out of date.

## The test

- **200 new English sentences** in `eval/gold/`, written for this project: everyday topics, 4 to 16 words, none
  taken from a book, a course or a well-known linguistics example. They come in ten groups of 20 (simple clauses,
  helping verbs, prepositions, predicates, questions, clauses inside clauses, relative clauses, coordination,
  adjuncts, mixed everyday sentences).
- **A gold tree for each sentence**, drawn to the rules in [`GUIDE.md`](GUIDE.md) by AI annotators and then checked a
  second time, tree by tree, by a different AI reviewer. No human linguist has reviewed them yet. The gold trees use the "words as you say them" notation with
  NP (not DP).
- **Two halves.** The 100 *dev* sentences were used while the rules were written and tuned. The 100 *test*
  sentences were held out: nobody looked at them while writing the rules, and they were scored once, at commit
  `896810d`. That first run is recorded below and is the fair number.
- The guesser is hand-written rules and word lists (`web/js/guess.js`, `web/js/lexicon.js`). No pretrained or
  borrowed model is used, and nothing is learned from the test sentences.

## Which reader the app uses

Before version 1.4.1 there was a second sentence reader, which took its word classes from counts learned from
public-domain and CC0 text. Both were scored on all 200 sentences with this scorer, in the "words as you say them"
notation with NP. Its labels needed no renaming for these sentences (its own names for helping-verb phrases would
have counted as AuxP).

| Reader | Word labels % | Phrases F1 | All nodes F1 | Exact trees | Held-out test half |
|---|---:|---:|---:|---:|---:|
| This guesser | 99.4 | 98.6 | 98.6 | 182 of 200 | 87 of 100 |
| The second reader | 68.1 | 73.6 | 73.4 | 77 of 200 | 39 of 100 |

The second reader declined 37 of the sentences, and it follows a somewhat different drawing style, which costs it
some exact trees. The comparison therefore favours the reader the guide was written beside, but the gap is far
larger than the style differences, so only this guesser is in the app.

## The scores

- **Word labels:** the share of words whose own label (N, V, D, T, Adj …) is the gold one.
- **Phrases F1:** labelled bracket F1 over the phrases (XP nodes). A phrase counts as right when its label and its
  exact span of words are both right. F1 is the balance of precision (guessed phrases that are right) and recall
  (gold phrases that were found).
- **All nodes F1:** the same over every node, the X′ and X levels too, so it also checks complement vs adjunct.
- **Exact trees:** the whole tree is right: every node, with the same label over the same words.

Empty elements (Ø, PRO, t) and arrows are not scored.

## First run on the held-out test half (commit 896810d)

| Group | Sentences | Word labels % | Phrases F1 | All nodes F1 | Exact trees |
|---|---:|---:|---:|---:|---:|
| A-basic | 10 | 100.0 | 100.0 | 100.0 | 10 (100.0%) |
| B-helpers | 10 | 100.0 | 100.0 | 100.0 | 10 (100.0%) |
| C-prepositions | 10 | 100.0 | 94.5 | 96.5 | 7 (70.0%) |
| D-predicates | 10 | 98.6 | 99.4 | 98.8 | 9 (90.0%) |
| E-questions | 10 | 97.4 | 98.6 | 97.4 | 8 (80.0%) |
| F-embedded | 10 | 96.5 | 96.6 | 95.7 | 8 (80.0%) |
| G-relatives | 10 | 100.0 | 100.0 | 100.0 | 10 (100.0%) |
| H-coordination | 10 | 98.9 | 96.0 | 96.5 | 9 (90.0%) |
| I-adjuncts | 10 | 98.7 | 94.5 | 94.6 | 7 (70.0%) |
| J-mixed | 10 | 99.0 | 99.5 | 99.1 | 9 (90.0%) |
| **All** | 100 | 98.9 | 97.9 | 97.8 | 87 (87.0%) |

## What these numbers do and do not say

- The sentences are written to the guide, so they stay inside what the guide covers: one-clause and two-clause
  sentences, no contractions, no *how many*, no lists of three. Real student sentences will be messier, and the
  guesser will do worse on them.
- One annotation team drew the gold trees, and a second pass checked them. Where the guide leaves a choice open
  (which PPs a verb selects, where an adjective goes next to a PP), the guide picks one answer, and both the gold
  trees and the guesser follow that answer.
- The most common mistakes are below: a PP put on the verb when it belongs to the noun (*the leak under the sink*),
  a noun used as a modifier read as an adjective (*the swimming pool*, *the shed door*), and a word that can be a
  noun or a verb read the wrong way (*starts work*, *hides*).

- **A second, blind check** on 60 fresh sentences (written and saved before the guesser was run on them, then judged
  against the guide by a separate AI reviewer that had not seen the gold trees): **51 of 60 trees right**. Every sentence and
  verdict is in [FRESH.md](FRESH.md). It agrees with the held-out test: about 85–87% of whole trees right on new
  sentences inside the guide's coverage.

## Current scores, both halves

### Dev split (used while writing the rules)

| Group | Sentences | Word labels % | Phrases F1 | All nodes F1 | Exact trees |
|---|---:|---:|---:|---:|---:|
| A-basic | 10 | 100.0 | 100.0 | 99.8 | 9 (90.0%) |
| B-helpers | 10 | 100.0 | 100.0 | 100.0 | 10 (100.0%) |
| C-prepositions | 10 | 100.0 | 98.9 | 99.3 | 9 (90.0%) |
| D-predicates | 10 | 100.0 | 100.0 | 100.0 | 10 (100.0%) |
| E-questions | 10 | 100.0 | 100.0 | 100.0 | 10 (100.0%) |
| F-embedded | 10 | 100.0 | 100.0 | 100.0 | 10 (100.0%) |
| G-relatives | 10 | 100.0 | 100.0 | 100.0 | 10 (100.0%) |
| H-coordination | 10 | 100.0 | 100.0 | 100.0 | 10 (100.0%) |
| I-adjuncts | 10 | 100.0 | 100.0 | 100.0 | 10 (100.0%) |
| J-mixed | 10 | 96.8 | 93.3 | 94.2 | 7 (70.0%) |
| **All** | 100 | 99.6 | 99.1 | 99.2 | 95 (95.0%) |

### Test split (held out)

| Group | Sentences | Word labels % | Phrases F1 | All nodes F1 | Exact trees |
|---|---:|---:|---:|---:|---:|
| A-basic | 10 | 100.0 | 100.0 | 100.0 | 10 (100.0%) |
| B-helpers | 10 | 100.0 | 100.0 | 100.0 | 10 (100.0%) |
| C-prepositions | 10 | 100.0 | 94.5 | 96.5 | 7 (70.0%) |
| D-predicates | 10 | 98.6 | 99.4 | 98.8 | 9 (90.0%) |
| E-questions | 10 | 97.4 | 98.6 | 97.4 | 8 (80.0%) |
| F-embedded | 10 | 98.8 | 97.6 | 97.7 | 8 (80.0%) |
| G-relatives | 10 | 100.0 | 100.0 | 100.0 | 10 (100.0%) |
| H-coordination | 10 | 98.9 | 96.0 | 96.5 | 9 (90.0%) |
| I-adjuncts | 10 | 98.7 | 94.5 | 94.6 | 7 (70.0%) |
| J-mixed | 10 | 99.0 | 99.5 | 99.1 | 9 (90.0%) |
| **All** | 100 | 99.2 | 98.0 | 98.1 | 87 (87.0%) |


## Every sentence the guesser gets wrong

Phrases F1 is for that sentence alone. *missed* lists gold phrases the guess does not have; *wrong* lists phrases in the guess that are not in the gold tree.

| Id | Split | Sentence | Phrases F1 | What went wrong |
|---|---|---|---:|---|
| A05 | dev | Those noisy ducks followed us home. | 100.0 | bar levels (X′) differ |
| C12 | test | The twins hid their boots under the bed in the spare room. | 80.0 | missed: NP "the bed in the spare room"; PP "under the bed in the spare room"<br>wrong: NP "the bed"; PP "under the bed" |
| C17 | dev | We ate soup from wooden bowls at the market on Sunday. | 91.7 | missed: NP "soup"<br>wrong: NP "soup from wooden bowls" |
| C18 | test | Elif lent her spare key to the tenant on the upper floor. | 81.8 | missed: NP "the tenant on the upper floor"; PP "to the tenant on the upper floor"<br>wrong: NP "the tenant"; PP "to the tenant" |
| C20 | test | Diego fixed the leak under the sink with a roll of tape. | 90.9 | missed: NP "the leak under the sink"<br>wrong: NP "the leak" |
| D02 | test | Farid was a baker for many years. | 93.3 | word labels: many: Adj (gold D)<br>wrong: AdjP "many" |
| E14 | test | Which bus goes to the swimming pool? | 92.3 | word labels: swimming: Adj (gold N)<br>wrong: AdjP "swimming" |
| E20 | test | Did Yusuf not lock the shed door? | 92.3 | word labels: shed: Adj (gold N)<br>wrong: AdjP "shed" |
| F02 | test | I think that our bus is running late. | 88.9 | word labels: late: Adj (gold Adv)<br>missed: AdvP "late"<br>wrong: AdjP "late" |
| F08 | test | Kofi wants to paint the garden fence on Saturday. | 85.7 | missed: NP "the garden fence"<br>wrong: NP "the garden"; NP "fence" |
| H20 | test | Our dog barks at strangers but hides from balloons. | 63.2 | word labels: hides: N (gold V)<br>missed: PP "at strangers"; VP "barks at strangers"; VP "hides from balloons"<br>wrong: NP "hides from balloons"; NP "strangers but hides from balloons"; PP "at strangers but hides from balloons"; VP "barks at strangers but hides from balloons" |
| I16 | test | Mateo always sweeps his stall before the market opens. | 100.0 | bar levels (X′) differ |
| I18 | test | Last week our team lost two matches. | 47.1 | word labels: last: V (gold Adj)<br>missed: AdjP "last"; NP "last week"; VP "lost two matches"; TP "our team lost two matches"<br>wrong: VP "lost"; TP "our team lost"; CP "our team lost"; NP "week our team lost"; VP "last week our team lost two matches" |
| I20 | test | In the evenings, my grandfather usually reads in the kitchen after dinner. | 100.0 | bar levels (X′) differ |
| J03 | dev | Put the wet towels in the basket under the sink. | 77.8 | missed: NP "the basket under the sink"; PP "in the basket under the sink"<br>wrong: NP "the basket"; PP "in the basket" |
| J05 | dev | Her plans change daily. | 54.5 | word labels: her: N (gold D); plans: V (gold N); change: N (gold V)<br>missed: NP "her plans"; VP "change daily"<br>wrong: NP "her"; NP "change"; VP "plans change daily" |
| J13 | dev | Hang your coat on the hook behind the kitchen door. | 75.0 | missed: NP "the hook behind the kitchen door"; PP "on the hook behind the kitchen door"<br>wrong: NP "the hook"; PP "on the hook" |
| J18 | test | Everyone thinks that Priya will win the baking contest on Saturday. | 95.7 | word labels: baking: Adj (gold N)<br>wrong: AdjP "baking" |
