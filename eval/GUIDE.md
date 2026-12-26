# How the gold trees are drawn

The evaluation sentences in `eval/gold/` each come with a hand-drawn **gold tree**: the tree a careful student of
X-bar syntax would draw. The guesser is scored against these trees. This guide fixes every choice that two careful
people could make differently, so that the gold trees are consistent with each other.

The gold trees use the app's **"words as you say them"** notation with **NP** (not DP): every word stays as it is
written (*was singing*, not *be + -ing*), and the determiner sits inside the NP. The guesser can also draw the
affix-lowering style; it is scored in this one notation only.

## File format

One file per group of constructions, `eval/gold/<letter>-<name>.txt`. Each item is a header line, then the tree on
one or more lines, then a blank line. Lines starting with `#` are notes.

```
A01 dev  The old farmer fixed the gate.
[CP [C′ [C Ø] [TP [NP [D the] [N′ [AdjP [Adj′ [Adj old]]] [N′ [N farmer]]]]
  [T′ [T Ø] [VP [V′ [V fixed] [NP [D the] [N′ [N gate]]]]]]]]]
```

- The header is: id (group letter and a two-digit number), split (`dev` or `test`), two spaces, the sentence.
- Every word of the sentence appears exactly once, in order, as written. Punctuation is left out. A capital at the
  start of the sentence may be lower case in the tree (*The* → *the*); names keep their capitals.
- Empty elements are `Ø` (nothing said here), `PRO` (the unspoken subject of a *to* clause) and `t` (a trace: the
  place a word moved from). They are part of the drawing but are **not scored**.
- `'` may be typed for `′`. Arrows (`-> a b`) may be added but are not scored.
- Run `node tools/eval.js --check` to check every file: it reports parse errors, word mismatches, unknown labels and
  X-bar shape problems.

## Labels

Only these labels are used: `CP C′ C  TP T′ T  NegP Neg′ Neg  AuxP Aux′ Aux  VP V′ V  NP N′ N  AdjP Adj′ Adj
AdvP Adv′ Adv  PP P′ P  D  Conj`. (No DP, ProgP or PerfP in the gold trees.)

Every phrase has all three levels: `[NP [N′ [N Kim]]]`, never `[NP Kim]` or `[NP [N Kim]]` (except a phrase whose only
word is an empty element: `[NP t]`, `[NP PRO]`, `[NP Ø]`, `[AdvP t]`).

## Clauses

1. **Every clause is a CP over a TP.** A plain statement: `[CP [C′ [C Ø] [TP …]]]`.
2. **TP** = subject NP + T′: `[TP [NP …] [T′ [T …] …]]`.
3. **What goes in T** — the first helping word, if there is one:
   - a modal: *will would can could shall should may might must*;
   - a form of *do* (*do does did*);
   - *have / has / had* when a past participle follows (*has eaten*);
   - *is am are was were* when another verb follows (*was singing*, *was broken*);
   - *to* in an infinitive clause.
   With no helping word, T is empty: `[T Ø]`, and the verb stays in V (*Kim slept*: `[T Ø] [VP [V′ [V slept]]]`).
4. **Copula *be* when it is the only verb** (*is happy*, *was a nurse*, *are in the garden*) moves up to T and
   leaves a trace in V: `[T′ [T is] [VP [V′ [V t] [AdjP …]]]]`. When another helping word comes first
   (*has been sick*, *will be happy*), *be* stays in V: `[T has] [VP [V′ [V been] [AdjP …]]]`.
   Main-verb *have* (*has a bike*) always stays in V.
5. **More helping verbs** each get an AuxP, top-down, under T:
   *will have been sleeping* → `[T will] [AuxP [Aux′ [Aux have] [AuxP [Aux′ [Aux been] [VP [V′ [V sleeping]]]]]]]`.
6. **not / never**: a NegP right under T′ (after T): `[T′ [T did] [NegP [Neg′ [Neg not] [VP …]]]]`.
   *Kim never eats meat*: `[T′ [T Ø] [NegP [Neg′ [Neg never] [VP …]]]]`.
7. **Passive**: *be* in T (or Aux), the participle in V, the *by* phrase is a PP adjunct on V′. No object trace.
   A participle after *be* is drawn as a passive verb when a *by* phrase follows or an action is meant
   (*was broken by the wind*, *was painted last year*); a state after a linking verb is an adjective
   (*looked tired*).

## Verb phrases

8. `[VP [V′ [V verb] complements…]]`. **Complements** are sisters of V, in the order said:
   - object NP: `[V′ [V fixed] [NP …]]`;
   - two objects: `[V′ [V handed] [NP …] [NP …]]` (one flat V′);
   - a clause: `[V′ [V said] [CP …]]`;
   - an adjective after a linking verb (*seem, become, look, feel, sound, stay, remain, get, grow, turn*):
     `[V′ [V seems] [AdjP …]]`;
   - a particle (*picked up the box*, *gave up*): `[V′ [V picked] [PP [P′ [P up]]] [NP …]]`;
   - a **selected PP**: a PP the verb needs or picks by its meaning:
     *put / place / set / hang / lay* + where; *give / send / hand / lend / show / sell / offer / explain / mention /
     read / write* + X *to* (or *for*) Y; *depend on, rely on, belong to, listen to, look at / for / after, talk / speak to /
     with / about, think about / of, wait for, ask for, care about / for, agree with, apply for, laugh at,
     consist of, worry about, deal with, believe in, refer to, point at, search for, pay for, hope for, dream of /
     about*; and the **goal of a motion verb** (*go, come, walk, run, drive, fly, move, travel, return, hurry,
     climb, jump, fall, swim, ride, sail, follow* + *to / into / onto / toward / across / through / up / down /
     out (of)*; a PP with any other preposition after a motion verb is an adjunct: *walked along the river*).
   The lists above are **complete**: a PP after any other verb is an adjunct (*hid it under the bed*, *barked at
   the cat*, *left it in the car*). The goal of a motion verb is a complement whether or not the verb has an
   object (*walked her aunt to the bus stop*), and so is a goal word with no object after a motion verb
   (*went outside*, *came back*, *walked home*: `[V′ [V walked] [AdvP [Adv′ [Adv home]]]]`).
9. **Adjuncts** (everything optional: place, time, manner, reason, instrument, company, purpose) adjoin to V′,
   one V′ layer per adjunct, the one nearest the verb lowest:
   `[VP [V′ [V′ [V′ [V ate] [NP lunch]] [PP in the park]] [AdvP [Adv′ [Adv yesterday]]]]]`.
   An adverb before the verb adjoins on the left: `[VP [V′ [AdvP [Adv′ [Adv often]]] [V′ [V visits] …]]]`.
   A bare noun phrase of time (*last week*, *every morning*) is an NP adjunct on V′.
   With copula *be* in T, an adverb or adjunct still goes on the V′ that holds the trace:
   *is always late* → `[T is] [VP [V′ [AdvP [Adv′ [Adv always]]] [V′ [V t] [AdjP …]]]]`.
10. **Sentence-initial adjuncts** (*Yesterday, …*, *After lunch, …*, *When the bell rang, …*) adjoin to TP:
    `[TP [PP …] [TP [NP …] [T′ …]]]`.

## Noun phrases

11. `[NP (D) N′]`. Determiners (D): *the a an this that these those*, possessive *my your his her its our their*,
    *some any no every each all both many several few much*, and numbers (*two cats*). Only one D per noun
    phrase: a number after another determiner, and *last / next / other / same*, are adjectives
    (*those three ducks* → `[NP [D those] [N′ [AdjP [Adj′ [Adj three]]] [N′ [N ducks]]]]`, *last week*).
12. A noun: `[N′ [N cat]]`. A pronoun or a name: `[NP [N′ [N she]]]`, `[NP [N′ [N Nadia]]]`.
    A two-word name or a compound noun: `[N [N bus] [N stop]]`, `[N [N Rosa] [N Lind]]`.
13. Adjectives stack on N′, the first one highest:
    `[NP [D a] [N′ [AdjP [Adj′ [Adj tall]]] [N′ [AdjP [Adj′ [Adj green]]] [N′ [N vase]]]]]`.
14. Words that modify an adjective or adverb (*very, quite, too, so, really, rather, extremely*) are an AdvP in the
    specifier: `[AdjP [AdvP [Adv′ [Adv very]]] [Adj′ [Adj tired]]]`. An adjective's PP or clause is its complement:
    `[AdjP [Adj′ [Adj proud] [PP …]]]`, `[AdjP [Adj′ [Adj ready] [CP …]]]`.
15. **PP after a noun**: an *of*-PP is a complement (`[N′ [N cup] [PP of tea]]`); any other PP is an adjunct
    (`[N′ [N′ [N lamp]] [PP on the desk]]`).
    **Order when a noun has both**: adjectives sit lower than a PP adjunct or a relative clause after the noun:
    *the red lamp on the desk* → `[NP [D the] [N′ [N′ [AdjP [Adj′ [Adj red]]] [N′ [N lamp]]] [PP …]]]`.
16. A possessive *'s* noun phrase sits in the specifier: *Omar's bike* →
    `[NP [NP [N′ [N Omar's]]] [N′ [N bike]]]`.

## Prepositions and adverbs

17. `[PP [P′ [P in] [NP …]]]`. A preposition with no object (*went outside*, *came back*, *fell down*):
    `[PP [P′ [P outside]]]`.
18. `[AdvP [Adv′ [Adv quickly]]]`. *yesterday, today, tomorrow, tonight, now, then, soon, here, there (a place),
    home (went home), again, too, also, already, still, often, always, sometimes* are adverbs.

## Clauses inside clauses

19. ***that* clause**: `[CP [C′ [C that] [TP …]]]`; with no *that*: `[CP [C′ [C Ø] [TP …]]]`.
20. **Adverbial clause words** are C: *because, although, though, while, when, if, unless, since, until, before,
    after, once* + a clause: `[CP [C′ [C because] [TP …]]]` (as an adjunct on V′, or on TP at the front).
    *before / after / since / until* + a noun phrase are P.
21. **Infinitives**: *to* in T of a TP inside a CP with an empty C. Understood subject: `PRO`.
    *Mia wants to swim* → `[V′ [V wants] [CP [C′ [C Ø] [TP [NP PRO] [T′ [T to] [VP [V′ [V swim]]]]]]]]`.
    With a said subject (*wants Leo to swim*): `[CP [C′ [C Ø] [TP [NP [N′ [N Leo]]] [T′ [T to] …]]]]`.
    A purpose clause (*went out to buy bread*) is the same CP as an adjunct on V′.
    After an adjective (*happy to help*) it is the adjective's complement.
22. **-ing clauses** (not the progressive): a CP with an empty C, a PRO subject and an empty T; the -ing verb is V
    and the rest of its clause is inside its VP. At the front of a sentence the CP adjoins to TP:
    *Holding the map, Lena saw a fox* →
    `[CP [C′ [C Ø] [TP [CP [C′ [C Ø] [TP [NP PRO] [T′ [T Ø] [VP [V′ [V holding] [NP [D the] [N′ [N map]]]]]]]]] [TP [NP [N′ [N Lena]]] [T′ [T Ø] [VP [V′ [V saw] [NP [D a] [N′ [N fox]]]]]]]]]]`.
23. **Embedded questions** (*asked where Kim went*, *wonders whether it rained*): the wh-word in the CP specifier
    with an empty C and no inversion; *whether / if* are C.

## Relative clauses

24. A relative clause is a CP adjoined to N′: `[N′ [N′ [N bag]] [CP …]]`.
25. With *that*: *that* is C, and a trace marks the gap: *the bag that Rosa lost* →
    `[CP [C′ [C that] [TP [NP [N′ [N Rosa]]] [T′ [T Ø] [VP [V′ [V lost] [NP t]]]]]]]`.
26. With *who / whom / which*: the relative word is an NP in the CP specifier, C is empty:
    *the man who fixed it* → `[CP [NP [N′ [N who]]] [C′ [C Ø] [TP [NP t] [T′ [T Ø] [VP …]]]]]`.
27. With no relative word (*the cake Mia baked*): `[CP [C′ [C Ø] [TP … [NP t]]]]`.

## Questions

28. **Yes/no**: the first helping word moves to C and leaves a trace in T:
    *Will Kim win?* → `[CP [C′ [C will] [TP [NP [N′ [N Kim]]] [T′ [T t] [VP [V′ [V win]]]]]]]`.
    Copula: *Is Lena busy?* → `[C is] … [T t] [VP [V′ [V t] [AdjP …]]]`.
29. **wh-questions**: the wh-phrase moves to the CP specifier, its trace is where it came from:
    - object: *What did Sam eat?* → `[CP [NP [N′ [N what]]] [C′ [C did] [TP [NP [N′ [N Sam]]] [T′ [T t] [VP [V′ [V eat] [NP t]]]]]]]`;
    - *which / whose* + noun: `[NP [D which] [N′ [N book]]]` (*how many* is not covered);
    - subject: *Who broke the cup?* → `[CP [NP [N′ [N who]]] [C′ [C Ø] [TP [NP t] [T′ [T Ø] [VP …]]]]]` (no *do*);
    - *where / when / why / how*: `[AdvP [Adv′ [Adv where]]]` in the specifier and `[AdvP t]` as a V′ adjunct;
    - a preposition left behind keeps a trace: *Who did you talk to?* → `… [PP [P′ [P to] [NP t]]]`.

## Coordination

30. Same label on both sides and on top: `[NP [NP …] [Conj and] [NP …]]`, `[AdjP [AdjP …] [Conj or] [AdjP …]]`.
31. One subject with two verbs and no shared helping verb (*Kim sang and danced*): coordinate **T′**, each with its
    own T: `[TP [NP …] [T′ [T′ [T Ø] [VP …]] [Conj and] [T′ [T Ø] [VP …]]]]`.
    With a shared helping verb (*will wash and dry*): coordinate **VP** under that T.
32. Two whole clauses (*Kim sang and Lee danced*): coordinate **TP** inside one CP:
    `[CP [C′ [C Ø] [TP [TP …] [Conj and] [TP …]]]]`.

## Other sentence types

33. **Imperative**: an empty subject: `[TP [NP Ø] [T′ [T Ø] [VP …]]]`.
34. ***there is / there are***: *there* is the subject NP, *be* follows rule 4, and everything after it is a
    complement of V: `[TP [NP [N′ [N there]]] [T′ [T are] [VP [V′ [V t] [NP …] [PP …]]]]]`.

## Writing new sentences

- Every sentence is new: written for this set, not taken from a book, a course, a test or a well-known example.
- Everyday topics. No real people, brands, companies or products. First names from many languages are fine.
- One sentence per line, ending in `.` or `?` (no `!`). No contractions (*did not*, not *didn't*), no quotation
  marks, no dashes, no numbers written as digits.
- Natural length: 4 to 16 words.
