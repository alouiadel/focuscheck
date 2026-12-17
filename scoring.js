/*
 * FocusCheck — scoring logic
 *
 * Transparent scoring:
 *  - ASRS v1.1 Part A: WHO "shaded box" rule, 4+ of 6 = positive screen.
 *  - ASRS Part A / Part B / total frequency sums and cluster profiles are descriptive only.
 *  - WURS-25: 0–100 total; 36+ common threshold, 46+ original (more specific) threshold.
 *  - Context questions mirror DSM-5-TR criteria (onset before 12, 2+ settings, impairment)
 *    plus common factors that can mimic or worsen ADHD symptoms.
 *  - The integrated tier ("high" / "moderate" / "low") is an educational summary of how
 *    these signals line up — it is NOT a validated diagnostic algorithm or a probability.
 */
(function (root) {
  'use strict';

  const DATA =
    typeof module !== 'undefined' && module.exports ? require('./data.js') : root.QuizData;

  const THRESHOLDS = {
    asrsPartAPositive: 4,
    wursCommon: 36,
    wursOriginal: 46,
    impairment: 2
  };

  const CONTEXT_LABELS = {
    onset: { yes: 'Yes', no: 'No', unsure: 'Not sure' },
    settings: { one: 'Just one area', multiple: 'Two or more areas', unsure: 'Not sure' },
    impact: { 0: 'Not at all', 1: 'A little', 2: 'Moderately', 3: 'Quite a bit', 4: 'Extremely' },
    diagnosed: { yes: 'Yes', no: 'No', unsure: 'Not sure' }
  };

  function num(value) {
    const n = Number(value);
    return Number.isFinite(n) ? n : 0;
  }

  function clampScore(value, max) {
    return Math.max(0, Math.min(max, num(value)));
  }

  function score(answers) {
    const a = answers || {};

    // ---- ASRS v1.1 ------------------------------------------------------
    const asrsValues = {};
    DATA.ASRS_ITEMS.forEach(function (item) {
      asrsValues[item.n] = clampScore(a['asrs' + item.n], 4);
    });

    const partAItems = DATA.ASRS_ITEMS.filter(function (i) {
      return i.part === 'A';
    });
    const partBItems = DATA.ASRS_ITEMS.filter(function (i) {
      return i.part === 'B';
    });

    const partAShaded = partAItems.reduce(function (count, item) {
      return count + (asrsValues[item.n] >= item.threshold ? 1 : 0);
    }, 0);
    const partASum = partAItems.reduce(function (sum, item) {
      return sum + asrsValues[item.n];
    }, 0);
    const partBSum = partBItems.reduce(function (sum, item) {
      return sum + asrsValues[item.n];
    }, 0);

    const domains = DATA.ASRS_DOMAINS.map(function (d) {
      const total = d.items.reduce(function (s, n) {
        return s + asrsValues[n];
      }, 0);
      const max = d.items.length * 4;
      return {
        id: d.id,
        label: d.label,
        tone: d.tone,
        score: total,
        max: max,
        pct: max ? Math.round((total / max) * 100) : 0
      };
    });

    const dsmCounts = DATA.DSM_DOMAINS.map(function (d) {
      return {
        id: d.id,
        label: d.label,
        oftenCount: d.items.filter(function (n) {
          return asrsValues[n] >= 3; // Often or Very often
        }).length,
        total: d.items.length
      };
    });

    const asrs = {
      values: asrsValues,
      shadedCount: partAShaded,
      positive: partAShaded >= THRESHOLDS.asrsPartAPositive,
      partASum: partASum, // 0–24 (descriptive)
      partBSum: partBSum, // 0–48 (descriptive; no official cut-off)
      totalSum: partASum + partBSum, // 0–72 (descriptive)
      domains: domains,
      dsmCounts: dsmCounts
    };

    // ---- WURS-25 --------------------------------------------------------
    let wursScore = 0;
    DATA.WURS_ITEMS.forEach(function (item) {
      wursScore += clampScore(a['wurs' + item.n], 4);
    });

    const wurs = {
      score: wursScore, // 0–100
      commonThreshold: THRESHOLDS.wursCommon,
      originalThreshold: THRESHOLDS.wursOriginal,
      aboveCommon: wursScore >= THRESHOLDS.wursCommon,
      aboveOriginal: wursScore >= THRESHOLDS.wursOriginal
    };

    // ---- Context --------------------------------------------------------
    const onset = ['yes', 'no', 'unsure'].indexOf(a.c_onset) >= 0 ? a.c_onset : 'unsure';
    const settings = ['one', 'multiple', 'unsure'].indexOf(a.c_settings) >= 0 ? a.c_settings : 'unsure';
    const impact = clampScore(a.c_impact, 4);
    const diagnosed = ['yes', 'no', 'unsure'].indexOf(a.c_diagnosed) >= 0 ? a.c_diagnosed : 'unsure';
    const rawFactors = Array.isArray(a.c_factors) ? a.c_factors : [];
    const factors = rawFactors.filter(function (f) {
      return f !== 'none' && Object.prototype.hasOwnProperty.call(DATA.FACTOR_LABELS, f);
    });
    const uniqueFactors = factors.filter(function (f, i) {
      return factors.indexOf(f) === i;
    });

    const context = {
      onset: onset,
      settings: settings,
      impact: impact,
      factors: uniqueFactors,
      diagnosed: diagnosed,
      onsetLabel: CONTEXT_LABELS.onset[onset],
      settingsLabel: CONTEXT_LABELS.settings[settings],
      impactLabel: CONTEXT_LABELS.impact[impact],
      diagnosedLabel: CONTEXT_LABELS.diagnosed[diagnosed]
    };

    // ---- Signals --------------------------------------------------------
    const signals = {
      asrsPositive: asrs.positive,
      childhood: wurs.aboveCommon,
      childhoodStrong: wurs.aboveOriginal,
      onsetBefore12: onset === 'yes',
      onsetUnsure: onset === 'unsure',
      multipleSettings: settings === 'multiple',
      impaired: impact >= THRESHOLDS.impairment,
      impactSignal: settings === 'multiple' && impact >= THRESHOLDS.impairment
    };

    // ---- Integrated educational summary ---------------------------------
    let tier;
    if (signals.asrsPositive && signals.childhood && signals.impactSignal) {
      tier = 'high';
    } else if (
      signals.asrsPositive ||
      (signals.childhood && (signals.impactSignal || signals.onsetBefore12))
    ) {
      tier = 'moderate';
    } else {
      tier = 'low';
    }

    let nuance;
    if (tier === 'high') {
      nuance = signals.onsetBefore12
        ? 'All core areas line up: current symptoms, childhood signs, onset before age 12, and daily impact.'
        : 'Current symptoms, childhood signs, and daily impact line up. A clinician would also explore when the difficulties began, since onset before age 12 is part of the picture.';
    } else if (tier === 'moderate') {
      if (signals.asrsPositive && !signals.childhood) {
        nuance =
          'Your current symptoms stand out, but your childhood history looks less typical. ADHD symptoms usually begin before age 12, so a clinician would also look at other explanations such as sleep, stress, anxiety, or mood.';
      } else if (!signals.asrsPositive && signals.childhood) {
        nuance =
          'Your 6-month screen is below the threshold, but your childhood history is notable. ADHD can look different at different life stages, so it is worth bringing both results to a professional if you are struggling.';
      } else if (signals.asrsPositive && !signals.impactSignal) {
        nuance =
          'Your current symptoms are highly consistent with ADHD, but daily interference or the number of affected settings looks limited. A clinician can help clarify whether this is ADHD or something else.';
      } else {
        nuance =
          'Some pieces of the ADHD picture are present, but not all of them line up. A conversation with a professional can help sort out what is going on.';
      }
    } else {
      nuance =
        'Your current symptoms, childhood history, and daily impact all fall below the screening thresholds. A screener cannot rule ADHD out, so if you are struggling, it is still worth talking to a professional.';
    }

    return {
      asrs: asrs,
      wurs: wurs,
      context: context,
      signals: signals,
      tier: tier,
      nuance: nuance,
      factorNote:
        uniqueFactors.length > 0
          ? 'You reported ' +
            uniqueFactors
              .map(function (f) {
                return DATA.FACTOR_LABELS[f];
              })
              .join(', ') +
            '. These can cause or worsen attention problems and are important to discuss in any assessment.'
          : '',
      diagnosed: diagnosed === 'yes'
    };
  }

  const Scoring = {
    THRESHOLDS: THRESHOLDS,
    CONTEXT_LABELS: CONTEXT_LABELS,
    score: score
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = Scoring;
  } else {
    root.Scoring = Scoring;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
