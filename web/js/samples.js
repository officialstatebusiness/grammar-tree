/* Grammar Tree — starting trees shown in the sidebar.
 * Example 4 is marked Advanced: the reduced relative as a CP with PRO is a valid analysis, but not for a first course.
 * The four example trees follow one tree style: NP not DP, every word under its own node, no triangles, every
 * clause a CP over a TP, the -ing clause with its own CP, and dashed arrows for affix lowering.
 */
(function (GT) {
  'use strict';
  const FARM_CAT = '[NP [D the] [N′ [N [N farm] [N cat]]]]';
  const FARM_CAT_I = '[NP_i [D the] [N′ [N [N farm] [N cat]]]]';
  const SMALL_BIRD = '[NP [D the] [N′ [AdjP [Adj′ [Adj small]]] [N′ [N bird]]]]';
  const ING_CP = `[CP [C′ [C Ø]
          [TP_{[−fin]} [NP PRO_i]
            [T′ [T -ing@ing]
              [VP [V′ [V watch@watch]
                ${SMALL_BIRD}]]]]]]`;

  GT.SAMPLES = [
    { group: 'Examples', name: '1  was + -ing, and (progressive)', text:
`[CP
  [C′ [C Ø]
    [TP
      ${FARM_CAT}
      [T′
        [T′ [T -ed@ed1]
          [ProgP
            [Prog′ [Prog be@be +ing@ing]
              [VP [V′ [V watch@watch]
                ${SMALL_BIRD}]]]]]
        [Conj and]
        [T′ [T -ed@ed2] [VP [V′ [V jump@jump]]]]]]]]
-> ed1 be
-> ing watch
-> ed2 jump
caption: The farm cat was watching the small bird and jumped.
` },
    { group: 'Examples', name: '2  -ing words between commas (adjunct)', text:
`[CP
  [C′ [C Ø]
    [TP
      ${FARM_CAT_I}
      [T′
        ${ING_CP}
        [T′ [T -ed@ed] [VP [V′ [V jump@jump]]]]]]]]
-> ing watch
-> ed jump
caption: The farm cat, watching the small bird, jumped.
` },
    { group: 'Examples', name: '3  -ing words at the front (fronted clause)', text:
`[CP
  [C′ [C Ø]
    [TP
      ${ING_CP}
      [TP
        ${FARM_CAT_I}
        [T′ [T -ed@ed] [VP [V′ [V jump@jump]]]]]]]]
-> ing watch
-> ed jump
caption: Watching the small bird, the farm cat jumped.
` },
    { group: 'Examples', name: '4  Advanced: reduced relative', text:
`[CP
  [C′ [C Ø]
    [TP
      [NP_i [D the]
        [N′
          [N′ [N [N farm] [N cat]]]
          ${ING_CP}]]
      [T′ [T -ed@ed] [VP [V′ [V jump@jump]]]]]]]
-> ing watch
-> ed jump
caption: The farm cat watching the small bird jumped.
` },
    { group: 'Starters', name: 'Simple sentence', key: 'simple', text:
`[CP [C′ [C Ø]
  [TP [NP [N′ [N Kim]]]
    [T′ [T -ed@t]
      [VP [V′ [V read@v] [NP [D the] [N′ [N book]]]]]]]]]
-> t v
` },
    { group: 'Starters', name: 'will, can… (modal)', key: 'modal', text:
`[CP [C′ [C Ø]
  [TP [NP [N′ [N Kim]]]
    [T′ [T will]
      [VP [V′ [V read] [NP [D the] [N′ [N book]]]]]]]]]
` },
    { group: 'Starters', name: 'Question with what, who… (wh-movement)', key: 'wh', text:
`[CP [NP_i@wh [N′ [N what]]]
  [C′ [C will_j@c]
    [TP [NP [N′ [N Kim]]]
      [T′ [T t_j@tt]
        [VP [V′ [V read] [NP t_i@tw]]]]]]]
-> tw wh solid
-> tt c solid
` },
    { group: 'Starters', name: 'want to … (control, PRO)', key: 'control', text:
`[CP [C′ [C Ø]
  [TP [NP_i [N′ [N Kim]]]
    [T′ [T -ed@t]
      [VP [V′ [V want@v]
        [CP [C′ [C Ø]
          [TP_{[−fin]} [NP PRO_i]
            [T′ [T to] [VP [V′ [V leave]]]]]]]]]]]]]
-> t v
` },
    { group: 'Starters', name: 'Triangle over words (shorthand)', text:
`[TP [NP ^the farm cat] [T′ [T -ed] [VP ^jump]]]
` },
  ];
})(typeof window !== 'undefined' ? (window.GT = window.GT || {}) : (globalThis.GT = globalThis.GT || {}));
