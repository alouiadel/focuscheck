# FocusCheck — ADHD self-check

**Live app:** https://alouiadel.github.io/focuscheck/

A small, private web app that screens for adult ADHD using validated questionnaires, makes every question a single tap, and turns the answers into a plain-language results page you can take to a clinician.

> **Not a diagnosis.** FocusCheck is an educational screening tool. Only a qualified clinician can diagnose ADHD.

## Run it

No build step, no dependencies, no network calls.

- **Simplest:** double-click `index.html` (works from `file://`).
- **Or serve it locally:**

  ```bash
  cd adhd-check
  python3 -m http.server 4173
  # open http://127.0.0.1:4173/
  ```

Answers are saved only in `localStorage` on the device, so a refresh (or closing the tab) keeps your place. Nothing is sent anywhere.

## What is in the check (48 questions, ~5 minutes)

| Section | Items | Source | How it is scored |
| --- | --- | --- | --- |
| **Part A — quick screen** | 6 | WHO **ASRS v1.1**, Part A | Official "shaded box" rule: items 1–3 count from *Sometimes*; items 4–6 count from *Often*. **4+ of 6 = positive screen**, meaning symptoms highly consistent with adult ADHD and further investigation warranted. |
| **Part B — full picture** | 12 | WHO **ASRS v1.1**, Part B | Adds detail; no official cut-off. Shown as descriptive frequency scores and three symptom clusters. |
| **Childhood** | 25 | **WURS-25** (Wender Utah Rating Scale) | 0–100 total. **36+** is the commonly used threshold; **46+** is the original, more specific threshold. |
| **Context** | 5 | Written for this tool from **DSM-5-TR** criteria | Onset before age 12, two or more settings, interference with daily life, other factors that can mimic or worsen ADHD, existing diagnosis. Not scored like a quiz — used to interpret the rest. |

### The three-level summary

The results page shows four transparent signals:

1. Current symptoms — ASRS Part A positive (4+ of 6)
2. Childhood signs — WURS-25 36+
3. Began before age 12 — answered "Yes"
4. Daily impact — 2+ areas affected **and** moderate-or-more interference

- **Strong indication** — current symptoms + childhood signs + daily impact all present.
- **Some indication** — e.g. ASRS positive but childhood/impact not clearly present, or childhood signs plus impact/onset with a negative 6-month screen.
- **Below screening threshold** — none of the above.

This integrated tier is an educational way of showing how the signals line up. It is **not** a validated diagnostic algorithm or a probability score. The validated pieces are the ASRS Part A rule and the WURS-25 thresholds; the context questions map onto DSM-5-TR criteria.

## Accuracy notes

- **ASRS v1.1** (Kessler et al., 2005): the 6-question screener identified about **69%** of adults with ADHD and correctly ruled out more than **99%** of those without it (total classification accuracy 97.9% in the original general-population sample).
- **WURS-25** (Ward, Wender & Reimherr, 1993): a cut-off of **46** correctly identified **86%** of patients with ADHD and **99%** of controls. A cut-off of **36** is widely used and is more sensitive but less specific, especially in psychiatric populations.
- **Combined** (Brevik et al., 2020): ASRS AUC **0.904**, WURS AUC **0.956**, both together **0.964** — combining current symptoms with childhood history improves discrimination.
- A positive screen is not a diagnosis. A negative screen does not rule ADHD out (inattentive presentations and masking can score low). Anxiety, depression, sleep problems, stress, learning differences, and substance use can all produce similar symptoms.

## Design notes

- **Concept: "The Attention Trail."** A wandering coral dot travels a dotted indigo trail through four stops: Quick screen, Full picture, Growing up, and Daily life. On the welcome screen it is an animated trail map; during the check the same trail becomes the progress indicator, with the dot gliding toward each stop as you answer. It hides its runner and shows a static dot when reduced motion is requested.
- **Palette and type.** Dot-grid periwinkle paper, indigo ink, cobalt actions, coral for attention, sunflower and mint accents. Display type is Bricolage Grotesque; body text is Lexend (designed for reading ease). Both are self-hosted in `assets/fonts/` under the SIL Open Font License 1.1 (license files included), so the app still makes no network calls at runtime.
- **Tactile cards.** Question cards, primary buttons, tier cards, and the dark next-steps panel use ink borders with hard offset shadows. Motion is limited to the trail dot and direct interaction feedback.

## UX details

- One question per screen; tap an option (or press `1`–`5` on a keyboard) to answer and auto-advance.
- `←` / `Backspace` goes back; previous answers stay selected.
- Multi-select question supports number keys + `Enter`; "None of these" clears other choices.
- Trail progress map and "Question X of 48" throughout; progress auto-saves and can be resumed.
- Welcome copy adapts to state: start fresh, continue where you left off, or view your last results.
- Results include: overall summary with a four-pip signal strip, four-signal grid, ASRS Part A screen + dots, descriptive frequency scores, symptom-cluster bars, WURS-25 gauge with both thresholds, context summary, a dark "what to do next" panel, and **Copy summary for your clinician** / **Print results** actions.
- Copy falls back to a selectable text dialog if the browser blocks clipboard access.
- Responsive down to 390 px wide; visible keyboard focus, `prefers-reduced-motion` support, accessible labels and live toast; the print stylesheet outputs a clean, light, ink-friendly version of the results only.

## Files

```
adhd-check/
├── index.html              # markup shell
├── styles.css              # design system, responsive & print styles
├── data.js                 # question bank (ASRS v1.1, WURS-25, context) and scales
├── scoring.js              # scoring + signal/tier logic (also loads in Node)
├── app.js                  # views, attention trail, keyboard/tap interactions, results, copy/print
├── assets/fonts/           # self-hosted Bricolage Grotesque + Lexend (woff2) & OFL licenses
├── tests/scoring.test.js   # 23 unit tests for the scoring logic
├── LICENSE                 # MIT
└── README.md
```

Run tests:

```bash
node tests/scoring.test.js
```

## Sources

1. Kessler RC, Adler L, Ames M, et al. The World Health Organization Adult ADHD Self-Report Scale (ASRS): a short screening scale for use in the general population. *Psychological Medicine*. 2005;35(2):245–256. [DOI](https://doi.org/10.1017/S0033291704002892) · [PubMed](https://pubmed.ncbi.nlm.nih.gov/15841682/)
2. World Health Organization. *Adult ADHD Self-Report Scale (ASRS-v1.1) Symptom Checklist and Scoring Instructions*. [ASRS form (PDF, archived copy)](https://web.archive.org/web/20231030130753/https://www.hcp.med.harvard.edu/ncs/ftpdir/adhd/18Q_ASRS_English.pdf)
3. Ward MF, Wender PH, Reimherr FW. The Wender Utah Rating Scale: an aid in the retrospective diagnosis of childhood attention deficit hyperactivity disorder. *American Journal of Psychiatry*. 1993;150(6):885–890. [DOI](https://doi.org/10.1176/ajp.150.6.885) · [PubMed](https://pubmed.ncbi.nlm.nih.gov/8494063/)
4. Brevik EJ, Lundervold AJ, Haavik J, Posserud MB. Validity and accuracy of the Adult ADHD Self-Report Scale (ASRS) and the Wender Utah Rating Scale (WURS) symptom checklists in discriminating between adults with and without ADHD. *Brain and Behavior*. 2020;10(6):e01605. [DOI](https://doi.org/10.1002/brb3.1605) · [Free full text (PMC)](https://pmc.ncbi.nlm.nih.gov/articles/PMC7303368/)
5. American Psychiatric Association. *Diagnostic and Statistical Manual of Mental Disorders*, 5th ed., Text Revision (DSM-5-TR). 2022. ADHD diagnostic criteria. [APA DSM library](https://www.psychiatry.org/psychiatrists/practice/dsm)
6. Stanton K, Forbes MK, Zimmerman M. Distinct dimensions defining the Adult ADHD Self-Report Scale: implications for assessing inattentive and hyperactive/impulsive symptoms. *Psychological Assessment*. 2018;30(12):1549–1559. [DOI](https://doi.org/10.1037/pas0000604) · [PubMed](https://pubmed.ncbi.nlm.nih.gov/30565962/)

## Further reading, guidelines & trusted resources

- [NICE guideline NG87 — ADHD: diagnosis and management](https://www.nice.org.uk/guidance/ng87) (UK National Institute for Health and Care Excellence)
- [NIMH — Attention-Deficit/Hyperactivity Disorder](https://www.nimh.nih.gov/health/topics/attention-deficit-hyperactivity-disorder-adhd) (US National Institute of Mental Health)
- [NHS — ADHD overview](https://www.nhs.uk/conditions/attention-deficit-hyperactivity-disorder-adhd/) (symptoms, diagnosis and support)
- [American Psychological Association — ADHD topics](https://www.apa.org/topics/adhd)
- **Book:** [Russell A. Barkley, *Taking Charge of Adult ADHD*](https://books.google.com/books/about/Taking_Charge_of_Adult_ADHD.html?id=6ytKEAAAQBAJ) (2nd ed., Guilford Press, 2021) — practical, evidence-based strategies for adults.
- **Book:** [Edward M. Hallowell & John J. Ratey, *Driven to Distraction*](https://www.penguinrandomhouse.com/books/209384/driven-to-distraction-revised-by-edward-m-hallowell-md-and-john-j-ratey-md/) (revised ed., Anchor Books, 2011) — a classic, readable introduction to ADHD in adults.
