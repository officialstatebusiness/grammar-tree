# A second check: 60 fresh sentences, judged blind

After the held-out test, a separate AI reviewer that had not seen the gold trees or the tests wrote 60 new
everyday sentences inside what [GUIDE.md](GUIDE.md) covers, saved them before running the guesser, and then judged
each guessed tree (words-as-said notation, NP) against the guide: RIGHT, WRONG (an error against a guide rule), or
unsure (the guide is silent; counted as RIGHT). The guesser was at commit 37065b5 and has not been tuned on these
sentences since.

**Result: 51 of 60 right.**

| # | Sentence | Verdict | What was wrong |
|---:|---|---|---|
| 1 | The plumber checked the pipes. | RIGHT |  |
| 2 | My cousin bakes excellent bread. | RIGHT |  |
| 3 | A small lizard slept on the warm step. | RIGHT |  |
| 4 | Farida handed the nurse a folder. | RIGHT |  |
| 5 | The soup smells wonderful. | RIGHT |  |
| 6 | Our neighbours planted three apple trees. | RIGHT |  |
| 7 | The toddler threw his spoon across the kitchen. | RIGHT |  |
| 8 | Mateo is a patient teacher. | RIGHT |  |
| 9 | The old radio still works. | WRONG | "works" parsed as a noun object of verb "still"; should be AdvP still + V works (rules 8, 18) |
| 10 | We waited for the last train. | RIGHT |  |
| 11 | The painter has finished the hallway. | RIGHT |  |
| 12 | The kids were building a sandcastle. | RIGHT |  |
| 13 | You should not leave your bike outside. | WRONG | "outside" drawn as AdvP; objectless preposition should be PP (rule 17) |
| 14 | The parcel was delivered by a young courier. | RIGHT |  |
| 15 | Ingrid will be staying with her aunt. | RIGHT |  |
| 16 | The windows have not been cleaned. | RIGHT |  |
| 17 | I did not understand the instructions. | RIGHT |  |
| 18 | The meeting might be moved to Friday. | unsure (counted RIGHT) | "to Friday" as complement of "moved" (time, not clearly a motion goal) |
| 19 | They have never seen such a heavy snowfall. | WRONG | "such a heavy snowfall" split into two object NPs "such" + "a heavy snowfall" (rules 8, 11) |
| 20 | The dog may have eaten my sandwich. | RIGHT |  |
| 21 | Did the baker open early today? | RIGHT |  |
| 22 | Is your brother still at the library? | WRONG | "still at the library" drawn as AdjP headed by "still"; should be AdvP on V' and PP complement (rules 9, 18) |
| 23 | Can you lend me a ladder? | RIGHT |  |
| 24 | Where did Priya park the van? | RIGHT |  |
| 25 | What are the children drawing? | RIGHT |  |
| 26 | Who left the gate open? | WRONG | "open" drawn as a second object noun; it is an adjective (rule 8, labels) |
| 27 | Why is the floor so sticky? | RIGHT |  |
| 28 | Which jacket will you wear tomorrow? | RIGHT |  |
| 29 | Has the plumber called you back? | WRONG | "back" drawn as AdvP adjunct; particle / objectless preposition is PP (rules 8, 17) |
| 30 | When does the pharmacy close? | RIGHT |  |
| 31 | The woman who lives upstairs plays the cello. | RIGHT |  |
| 32 | I think that the milk has turned sour. | RIGHT |  |
| 33 | Tomas promised to water the plants. | RIGHT |  |
| 34 | The sweater that my grandmother knitted is too big. | RIGHT |  |
| 35 | We hope the weather will improve. | RIGHT |  |
| 36 | She asked me to close the curtains. | RIGHT |  |
| 37 | The man whose car broke down called a mechanic. | RIGHT |  |
| 38 | It is hard to find a quiet table here. | RIGHT |  |
| 39 | He wondered whether the shop was still open. | RIGHT |  |
| 40 | The film we watched last night was rather dull. | RIGHT |  |
| 41 | Lena and her sister walked to the market. | RIGHT |  |
| 42 | After dinner, we washed the dishes and dried them. | RIGHT |  |
| 43 | The cat jumped onto the shelf and knocked over a vase. | RIGHT |  |
| 44 | Unfortunately, the bus left without us. | RIGHT |  |
| 45 | Because it was raining, the children played indoors. | RIGHT |  |
| 46 | Omar quietly closed the door behind him. | RIGHT |  |
| 47 | You can pay with cash or card at the counter. | WRONG | "at the counter" attached to "card" inside the coordinated NP; should be a V' adjunct (rule 9) |
| 48 | In the morning, the fisherman mends his nets by the harbour. | RIGHT |  |
| 49 | The tea was hot, but the biscuits were stale. | RIGHT |  |
| 50 | If you finish early, you may go home. | RIGHT |  |
| 51 | The new librarian showed the visitors around the building on Monday morning. | WRONG | "around the building" attached to "visitors", and "Monday morning" split into PP "on Monday" + NP "morning" (rules 9, 12) |
| 52 | While I was cooking dinner, my roommate fixed the broken chair in the hall. | RIGHT |  |
| 53 | The girl with the red backpack forgot her lunch on the bus again. | RIGHT |  |
| 54 | Our team will probably finish the report before the end of the week. | RIGHT |  |
| 55 | Although the hill was steep, the old couple climbed it without any help. | RIGHT |  |
| 56 | The gardener who works next door gave us a basket of ripe plums. | unsure (counted RIGHT) | "next door" as a bare NP adjunct with "next" as adjective |
| 57 | My parents want to sell their house and move closer to the sea. | unsure (counted RIGHT) | "closer to the sea" as AdjP complement of "move", which is not a linking verb |
| 58 | Somebody had left a wet umbrella beside the front door of the office. | unsure (counted RIGHT) | "front" as AdjP rather than part of a compound noun |
| 59 | Do you know where I can buy fresh eggs around here? | WRONG | "around here" split into two separate adverb adjuncts (rules 9, 17) |
| 60 | The students were asked to bring their own pencils to the exam. | RIGHT |  |
