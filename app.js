/*
 * FocusCheck — app controller (vanilla JS, no dependencies)
 *
 * Design concept: "The Attention Trail". A wandering coral dot moves along an
 * indigo trail through four stops (the four parts of the check). The same trail
 * becomes the progress indicator during the quiz.
 */
(function () {
  'use strict';

  var DATA = window.QuizData;
  var Scoring = window.Scoring;
  var STORAGE_KEY = 'focuscheck-adhd-v1';

  var ICONS = {
    check:
      '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7"/></svg>',
    rows:
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M9.5 7h10M9.5 12h10M9.5 17h10"/><circle cx="4.6" cy="7" r="1.3" fill="currentColor" stroke="none"/><circle cx="4.6" cy="12" r="1.3" fill="currentColor" stroke="none"/><circle cx="4.6" cy="17" r="1.3" fill="currentColor" stroke="none"/></svg>',
    clock:
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
    lock:
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="10.5" width="14" height="9.5" rx="2.5"/><path d="M8.5 10.5V8a3.5 3.5 0 017 0v2.5"/></svg>',
    clipboard:
      '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="4.5" width="14" height="16.5" rx="3"/><path d="M9 4.5a1.5 1.5 0 011.5-1.5h3A1.5 1.5 0 0115 4.5"/><path d="M9 10h6M9 13.5h6M9 17h3.5"/></svg>',
    book:
      '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 5.5A2.5 2.5 0 017.5 3H20v15H7.5A2.5 2.5 0 005 20.5z"/><path d="M5 20.5A2.5 2.5 0 017.5 18H20"/><path d="M9 8h6.5M9 11.5h4.5"/></svg>',
    compass:
      '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M15.6 8.4l-2.2 5.1-5 2.1 2.2-5.1z"/></svg>'
  };

  // ---------------------------------------------------------------------------
  // Steps: each section has an intro card followed by its questions
  // ---------------------------------------------------------------------------
  var STEPS = [];
  DATA.SECTIONS.forEach(function (section) {
    STEPS.push({ type: 'intro', section: section.id });
    DATA.QUESTIONS.filter(function (q) {
      return q.section === section.id;
    }).forEach(function (q) {
      STEPS.push({ type: 'question', question: q });
    });
  });

  var QUESTION_COUNT = DATA.QUESTIONS.length;
  var QUESTION_NUMBER = {};
  var n = 0;
  STEPS.forEach(function (step) {
    if (step.type === 'question') {
      n += 1;
      QUESTION_NUMBER[step.question.id] = n;
    }
  });

  var SECTION_BY_ID = {};
  var SECTION_INDEX = {};
  DATA.SECTIONS.forEach(function (s, i) {
    SECTION_BY_ID[s.id] = s;
    SECTION_INDEX[s.id] = i;
  });

  // Cumulative progress boundaries for the four sections (0, ..., 1)
  var SECTION_CUM = [0];
  (function () {
    var total = 0;
    DATA.SECTIONS.forEach(function (s) {
      total += DATA.QUESTIONS.filter(function (q) {
        return q.section === s.id;
      }).length;
      SECTION_CUM.push(total / QUESTION_COUNT);
    });
  })();

  var TRAIL_MINI_PATH =
    'M42 22 C58 22 72 22 87.5 22 C145.5 36 204.5 8 262.5 22 C320.5 36 379.5 8 437.5 22 C495.5 36 554.5 8 612.5 22';
  var TRAIL_HERO_PATH =
    'M86 62 C210 62 294 112 294 166 C170 166 86 220 86 270 C210 270 294 320 294 374';

  var TIER_META = {
    high: {
      badge: 'Strong indication',
      title: 'Your answers are highly consistent with adult ADHD',
      summary:
        'Current symptoms, childhood history, and daily impact all line up with the pattern of adult ADHD. The next step is a full assessment with a qualified clinician. Bring these results with you.'
    },
    moderate: {
      badge: 'Some indication',
      title: 'Some signs are present, but the picture is mixed',
      summary:
        'Part of the ADHD picture shows up in your answers, but not all of it. A professional assessment is worth considering, especially if these difficulties are affecting your daily life.'
    },
    low: {
      badge: 'Below screening threshold',
      title: 'Your answers do not point strongly toward ADHD',
      summary:
        'Your results fall below the screening thresholds used here. That is reassuring, but no online screener can rule ADHD out. If you are struggling, it is still worth talking to a professional.'
    }
  };

  // ---------------------------------------------------------------------------
  // State & persistence
  // ---------------------------------------------------------------------------
  function freshState() {
    return {
      answers: {},
      idx: 0,
      completed: false,
      startedAt: null,
      completedAt: null
    };
  }

  function loadState() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return freshState();
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || typeof parsed.answers !== 'object') {
        return freshState();
      }
      var s = freshState();
      s.answers = parsed.answers || {};
      s.idx = Math.max(0, Math.min(STEPS.length - 1, Number(parsed.idx) || 0));
      s.completed = Boolean(parsed.completed);
      s.startedAt = parsed.startedAt || null;
      s.completedAt = parsed.completedAt || null;
      return s;
    } catch (err) {
      return freshState();
    }
  }

  function persist() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      /* storage may be unavailable (private mode / file restrictions) */
    }
  }

  var state = loadState();
  var view = 'welcome'; // 'welcome' | 'quiz' | 'results'
  var advancing = false;
  var advanceTimer = null;

  var viewEl = document.getElementById('view');
  var toastEl = document.getElementById('toast');
  var toastTimer = null;

  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------
  function hasAnswer(id) {
    var v = state.answers[id];
    if (v === undefined || v === null || v === '') return false;
    if (Array.isArray(v)) return v.length > 0;
    return true;
  }

  function answeredCount() {
    return DATA.QUESTIONS.filter(function (q) {
      return hasAnswer(q.id);
    }).length;
  }

  function getOptions(q) {
    if (q.kind === 'scale') return DATA.SCALES[q.scale];
    return q.options || [];
  }

  function formatDate(iso) {
    var d = iso ? new Date(iso) : new Date();
    if (isNaN(d.getTime())) d = new Date();
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  }

  function scrollTop() {
    window.scrollTo(0, 0);
  }

  function focusEl(selector) {
    var el = viewEl.querySelector(selector);
    if (el && typeof el.focus === 'function') {
      try {
        el.focus({ preventScroll: true });
      } catch (err) {
        el.focus();
      }
    }
  }

  function cancelAdvance() {
    if (advanceTimer) {
      window.clearTimeout(advanceTimer);
      advanceTimer = null;
    }
    advancing = false;
  }

  function showToast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add('is-visible');
    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      toastEl.classList.remove('is-visible');
    }, 2600);
  }

  // ---------------------------------------------------------------------------
  // Attention-trail progress + welcome map
  // ---------------------------------------------------------------------------
  function progressHeader(sectionId, progress, countLabel) {
    var sectionIndex = SECTION_INDEX[sectionId] || 0;
    var section = SECTION_BY_ID[sectionId] || DATA.SECTIONS[0];
    var p = Math.max(0, Math.min(1, progress));
    var pct = Math.round(p * 100);
    var segStart = SECTION_CUM[sectionIndex];
    var segEnd = SECTION_CUM[sectionIndex + 1];
    var segT = segEnd > segStart ? (p - segStart) / (segEnd - segStart) : 0;
    segT = Math.max(0, Math.min(1, segT));
    var stopsX = [87.5, 262.5, 437.5, 612.5];

    var stops = stopsX
      .map(function (x, i) {
        var cls = i < sectionIndex ? ' is-done' : i === sectionIndex ? ' is-next' : '';
        return '<circle class="trail-stop' + cls + '" cx="' + x + '" cy="22" r="8"/>';
      })
      .join('');

    var labels = DATA.SECTIONS.map(function (s, i) {
      return '<span class="' + (i === sectionIndex ? 'is-current' : '') + '">' + s.chip + '</span>';
    }).join('');

    return (
      '<div class="quiz-top">' +
      '<div class="progress-meta">' +
      '<span class="chip chip--section chip--' + section.id + '"><span class="chip-dot" aria-hidden="true"></span>' + section.chip + '</span>' +
      '<span class="progress-count">' + countLabel + '</span>' +
      '</div>' +
      '<div class="trail-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '" aria-label="Overall progress">' +
      '<svg class="trail-mini" viewBox="0 0 700 44" data-section="' + sectionIndex + '" data-t="' + segT.toFixed(4) + '" aria-hidden="true">' +
      '<path class="trail-path" d="' + TRAIL_MINI_PATH + '"/>' +
      stops +
      '<circle class="trail-runner" r="8.5" cx="42" cy="22"/>' +
      '</svg>' +
      '<div class="trail-mini-labels" aria-hidden="true">' + labels + '</div>' +
      '</div>' +
      '</div>'
    );
  }

  function positionTrailRunner() {
    var svg = viewEl.querySelector('.trail-mini');
    if (!svg) return;
    var path = svg.querySelector('.trail-path');
    var runner = svg.querySelector('.trail-runner');
    if (!path || !runner || typeof path.getTotalLength !== 'function') return;

    var total = path.getTotalLength();
    var sectionIndex = Number(svg.getAttribute('data-section')) || 0;
    var t = Number(svg.getAttribute('data-t'));
    if (!isFinite(t)) t = 0;
    t = Math.max(0, Math.min(1, t));

    // Find where each stop sits along the path (the path is monotonic in x).
    var stopsX = [87.5, 262.5, 437.5, 612.5];
    var stopFracs = [];
    var nextStop = 0;
    for (var len = 0; len <= total && nextStop < stopsX.length; len += 1) {
      var p = path.getPointAtLength(Math.min(len, total));
      while (nextStop < stopsX.length && p.x >= stopsX[nextStop] - 0.49) {
        stopFracs[nextStop] = len / total;
        nextStop += 1;
      }
    }
    while (stopFracs.length < stopsX.length) stopFracs.push(1);

    var from = sectionIndex === 0 ? 0 : stopFracs[sectionIndex - 1];
    var to = stopFracs[sectionIndex];
    var frac = from + t * (to - from);
    frac = Math.max(0, Math.min(1, frac));
    var pt = path.getPointAtLength(total * frac);
    runner.setAttribute('cx', pt.x.toFixed(2));
    runner.setAttribute('cy', pt.y.toFixed(2));
  }

  function heroTrailSVG() {
    var stops = [
      { x: 86, y: 62, n: 1, label: 'Quick screen', sub: '6 questions' },
      { x: 294, y: 166, n: 2, label: 'Full picture', sub: '12 questions' },
      { x: 86, y: 270, n: 3, label: 'Growing up', sub: '25 childhood items' },
      { x: 294, y: 374, n: 4, label: 'Daily life', sub: '5 questions' }
    ];

    var nodes = stops
      .map(function (s) {
        return (
          '<g class="th-node">' +
          '<circle cx="' + s.x + '" cy="' + s.y + '" r="16"/>' +
          '<text x="' + s.x + '" y="' + s.y + '" text-anchor="middle" dominant-baseline="central">' + s.n + '</text>' +
          '</g>' +
          '<text class="th-title" x="' + s.x + '" y="' + (s.y + 36) + '" text-anchor="middle">' + s.label + '</text>' +
          '<text class="th-sub" x="' + s.x + '" y="' + (s.y + 53) + '" text-anchor="middle">' + s.sub + '</text>'
        );
      })
      .join('');

    return (
      '<svg class="trail-hero-svg" viewBox="0 0 380 444" role="img" aria-label="An attention trail with four stops: Quick screen, 6 questions; Full picture, 12 questions; Growing up, 25 childhood items; Daily life, 5 questions.">' +
      '<path class="th-path" d="' + TRAIL_HERO_PATH + '"/>' +
      nodes +
      '<circle class="th-rest" cx="86" cy="62" r="9"/>' +
      '<g class="th-runner">' +
      '<circle class="th-halo" r="19" cx="0" cy="0"/>' +
      '<circle class="th-dot" r="9" cx="0" cy="0"/>' +
      '<animateMotion dur="12s" repeatCount="indefinite" rotate="auto" path="' + TRAIL_HERO_PATH + '"/>' +
      '</g>' +
      '</svg>'
    );
  }

  // ---------------------------------------------------------------------------
  // Welcome view
  // ---------------------------------------------------------------------------
  function methodologyHTML() {
    return (
      '<details class="details">' +
      '<summary><span>How this check works, accuracy and sources</span><span class="details-caret" aria-hidden="true"></span></summary>' +
      '<div class="details-body">' +
      '<h4>What the result is based on</h4>' +
      '<p>The 18 current-symptom questions are the WHO <strong>Adult ADHD Self-Report Scale (ASRS v1.1)</strong>, scored with the official key: on Part A questions 1–3, an answer of “Sometimes” or more counts; on questions 4–6, “Often” or more counts. <strong>Four or more of the six</strong> is a positive screen. The 25 childhood questions are the <strong>Wender Utah Rating Scale (WURS-25)</strong>, scored from 0 to 100.</p>' +
      '<p>The four “signals” mirror how clinicians apply DSM-5-TR criteria for adult ADHD: symptoms before age 12, difficulties in two or more settings, clear interference with daily life, and 5+ symptoms in a symptom domain. The overall three-level summary (strong, some, or below threshold) is an educational way of showing how these signals line up. It is <strong>not</strong> a validated diagnostic algorithm or a probability score.</p>' +
      '<h4>How accurate are the questionnaires?</h4>' +
      '<ul>' +
      '<li><strong>ASRS v1.1:</strong> In the original WHO validation (Kessler et al., 2005), the 6-question screener identified about <strong>69%</strong> of adults with ADHD and correctly ruled out more than <strong>99%</strong> of those without it (overall accuracy 97.9% in that general-population sample).</li>' +
      '<li><strong>WURS-25:</strong> In Ward et al. (1993), a score of <strong>46 or higher</strong> correctly identified <strong>86%</strong> of patients with ADHD and <strong>99%</strong> of controls. A cut-off of <strong>36</strong> is widely used and is more sensitive but less specific, particularly among people with anxiety, depression, or emotional dysregulation.</li>' +
      '<li><strong>Together:</strong> In Brevik et al. (2020), the ASRS alone had an AUC of 0.904, the WURS 0.956, and the two combined <strong>0.964</strong>, meaning that pairing current symptoms with childhood history improves discrimination.</li>' +
      '</ul>' +
      '<h4>What this check cannot do</h4>' +
      '<ul>' +
      '<li>It <strong>cannot diagnose ADHD</strong>. Only a qualified clinician can, using a full history and interview.</li>' +
      '<li>ADHD overlaps with anxiety, depression, trauma, sleep problems, learning differences, and substance use, and often co-occurs with them.</li>' +
      '<li>Self-report and childhood memory are imperfect. Some people, especially those with mainly inattentive symptoms or who mask well, score below thresholds despite real difficulties.</li>' +
      '<li>It is designed for <strong>adults aged 18+</strong>. It is not for children or teenagers.</li>' +
      '</ul>' +
      '<h4>Sources</h4>' +
      '<ol class="refs">' +
      '<li>Kessler RC, Adler L, Ames M, et al. The World Health Organization Adult ADHD Self-Report Scale (ASRS): a short screening scale for use in the general population. <em>Psychological Medicine</em>. 2005;35(2):245–256. <a href="https://doi.org/10.1017/S0033291704002892" target="_blank" rel="noopener noreferrer">DOI</a> · <a href="https://pubmed.ncbi.nlm.nih.gov/15841682/" target="_blank" rel="noopener noreferrer">PubMed</a></li>' +
      '<li>World Health Organization. <em>Adult ADHD Self-Report Scale (ASRS-v1.1) Symptom Checklist and Scoring Instructions</em>. <a href="https://web.archive.org/web/20231030130753/https://www.hcp.med.harvard.edu/ncs/ftpdir/adhd/18Q_ASRS_English.pdf" target="_blank" rel="noopener noreferrer">ASRS form (PDF, archived copy)</a></li>' +
      '<li>Ward MF, Wender PH, Reimherr FW. The Wender Utah Rating Scale: an aid in the retrospective diagnosis of childhood attention deficit hyperactivity disorder. <em>American Journal of Psychiatry</em>. 1993;150(6):885–890. <a href="https://doi.org/10.1176/ajp.150.6.885" target="_blank" rel="noopener noreferrer">DOI</a> · <a href="https://pubmed.ncbi.nlm.nih.gov/8494063/" target="_blank" rel="noopener noreferrer">PubMed</a></li>' +
      '<li>Brevik EJ, Lundervold AJ, Haavik J, Posserud MB. Validity and accuracy of the Adult ADHD Self-Report Scale (ASRS) and the Wender Utah Rating Scale (WURS) symptom checklists in discriminating between adults with and without ADHD. <em>Brain and Behavior</em>. 2020;10(6):e01605. <a href="https://doi.org/10.1002/brb3.1605" target="_blank" rel="noopener noreferrer">DOI</a> · <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC7303368/" target="_blank" rel="noopener noreferrer">Free full text (PMC)</a></li>' +
      '<li>American Psychiatric Association. <em>Diagnostic and Statistical Manual of Mental Disorders</em>, 5th ed., Text Revision (DSM-5-TR). 2022. ADHD diagnostic criteria. <a href="https://www.psychiatry.org/psychiatrists/practice/dsm" target="_blank" rel="noopener noreferrer">APA DSM library</a></li>' +
      '<li>Stanton K, Forbes MK, Zimmerman M. Distinct dimensions defining the Adult ADHD Self-Report Scale: implications for assessing inattentive and hyperactive/impulsive symptoms. <em>Psychological Assessment</em>. 2018;30(12):1549–1559. <a href="https://doi.org/10.1037/pas0000604" target="_blank" rel="noopener noreferrer">DOI</a> · <a href="https://pubmed.ncbi.nlm.nih.gov/30565962/" target="_blank" rel="noopener noreferrer">PubMed</a></li>' +
      '</ol>' +
      '<h4>Further reading, guidelines and trusted resources</h4>' +
      '<ul class="resources">' +
      '<li><a href="https://www.nice.org.uk/guidance/ng87" target="_blank" rel="noopener noreferrer">NICE guideline NG87: ADHD diagnosis and management</a> (UK National Institute for Health and Care Excellence).</li>' +
      '<li><a href="https://www.nimh.nih.gov/health/topics/attention-deficit-hyperactivity-disorder-adhd" target="_blank" rel="noopener noreferrer">NIMH: Attention-Deficit/Hyperactivity Disorder</a> (US National Institute of Mental Health).</li>' +
      '<li><a href="https://www.nhs.uk/conditions/attention-deficit-hyperactivity-disorder-adhd/" target="_blank" rel="noopener noreferrer">NHS: ADHD overview</a> (symptoms, diagnosis and support).</li>' +
      '<li><a href="https://www.apa.org/topics/adhd" target="_blank" rel="noopener noreferrer">American Psychological Association: ADHD topics</a>.</li>' +
      '<li><strong>Book:</strong> <a href="https://books.google.com/books/about/Taking_Charge_of_Adult_ADHD.html?id=6ytKEAAAQBAJ" target="_blank" rel="noopener noreferrer">Russell A. Barkley, <em>Taking Charge of Adult ADHD</em></a> (2nd ed., Guilford Press, 2021), practical, evidence-based strategies for adults.</li>' +
      '<li><strong>Book:</strong> <a href="https://www.penguinrandomhouse.com/books/209384/driven-to-distraction-revised-by-edward-m-hallowell-md-and-john-j-ratey-md/" target="_blank" rel="noopener noreferrer">Edward M. Hallowell &amp; John J. Ratey, <em>Driven to Distraction</em></a> (revised ed., Anchor Books, 2011), a classic, readable introduction to ADHD in adults.</li>' +
      '</ul>' +
      '<p class="fine">Question wording follows the published instruments, with light formatting changes only (capitalisation of WURS items). Parent and teacher versions and clinical interviews are outside the scope of this tool.</p>' +
      '</div>' +
      '</details>'
    );
  }

  function toolsSectionHTML() {
    return (
      '<section class="tools-card" aria-labelledby="toolsTitle">' +
      '<div class="tools-intro">' +
      '<h2 id="toolsTitle">Built on real screening tools</h2>' +
      '<p>No engagement quizzes here. These are published instruments, scored with their authors’ rules.</p>' +
      '</div>' +
      '<div class="tools-grid">' +
      '<article class="tool">' +
      '<span class="tool-icon tool-icon--lilac" aria-hidden="true">' + ICONS.clipboard + '</span>' +
      '<h3>WHO ASRS v1.1</h3>' +
      '<p class="tool-meta">18 questions about the past 6 months</p>' +
      '<p>The adult ADHD self-report scale, scored with the official 6-question screening rule.</p>' +
      '</article>' +
      '<article class="tool">' +
      '<span class="tool-icon tool-icon--sun" aria-hidden="true">' + ICONS.book + '</span>' +
      '<h3>WURS-25</h3>' +
      '<p class="tool-meta">25 items about roughly ages 6 to 12</p>' +
      '<p>The Wender Utah Rating Scale, looking back at how you were growing up.</p>' +
      '</article>' +
      '<article class="tool">' +
      '<span class="tool-icon tool-icon--mint" aria-hidden="true">' + ICONS.compass + '</span>' +
      '<h3>DSM-5-TR context</h3>' +
      '<p class="tool-meta">5 questions about onset, settings and impact</p>' +
      '<p>Quick questions on when difficulties started, where they show up, and what else might be going on.</p>' +
      '</article>' +
      '</div>' +
      '</section>'
    );
  }

  function renderWelcome() {
    var answered = answeredCount();
    var inProgress = !state.completed && answered > 0;
    var completed = state.completed && answered > 0;

    var primary;
    var secondary = '';
    var note = '';

    if (inProgress) {
      primary = '<button type="button" class="btn btn-primary btn-lg" data-action="resume">Continue the check</button>';
      secondary = '<button type="button" class="btn btn-ghost btn-lg" data-action="restart">Start over</button>';
      note =
        '<p class="cta-note">You have answered <strong>' + answered + ' of ' + QUESTION_COUNT + '</strong> questions. Your place is saved on this device.</p>';
    } else if (completed) {
      primary = '<button type="button" class="btn btn-primary btn-lg" data-action="view-results">See your results</button>';
      secondary = '<button type="button" class="btn btn-ghost btn-lg" data-action="restart">Start over</button>';
      note = '<p class="cta-note">Your last answers are saved on this device.</p>';
    } else {
      primary = '<button type="button" class="btn btn-primary btn-lg" data-action="start">Start the check</button>';
      note = '<p class="cta-note">About 5 minutes. Pause anytime and your place is saved.</p>';
    }

    viewEl.innerHTML =
      '<section class="hero-grid">' +
      '<div class="hero-copy">' +
      '<span class="stage-pill"><span class="stage-dot" aria-hidden="true"></span>For adults 18+</span>' +
      '<h1 class="hero-title">Where does your attention go?</h1>' +
      '<p class="hero-lead">A five-minute check built on the WHO ADHD screener and the Wender Utah Rating Scale. One tap per question, and a clear summary you can bring to a clinician.</p>' +
      '<div class="cta-row">' + primary + secondary + '</div>' +
      note +
      '<ul class="trust-row">' +
      '<li><span class="trust-icon trust-icon--lilac" aria-hidden="true">' + ICONS.rows + '</span><span><strong>' + QUESTION_COUNT + ' questions</strong>one tap each</span></li>' +
      '<li><span class="trust-icon trust-icon--sun" aria-hidden="true">' + ICONS.clock + '</span><span><strong>About 5 minutes</strong>finish in one sitting or pause</span></li>' +
      '<li><span class="trust-icon trust-icon--mint" aria-hidden="true">' + ICONS.lock + '</span><span><strong>Private by design</strong>answers stay in your browser</span></li>' +
      '</ul>' +
      '<p class="hero-disclaimer">FocusCheck is a screening tool, not a diagnosis. Only a qualified clinician can diagnose ADHD.</p>' +
      '</div>' +
      '<aside class="trail-card" aria-label="What the check covers">' +
      '<div class="trail-card-head"><h2>Your attention trail</h2><span class="trail-time">about 5 min</span></div>' +
      heroTrailSVG() +
      '</aside>' +
      '</section>' +
      toolsSectionHTML() +
      '<section class="details-card">' + methodologyHTML() + '</section>';

    scrollTop();
  }

  // ---------------------------------------------------------------------------
  // Quiz view
  // ---------------------------------------------------------------------------
  function renderIntro(step) {
    var section = SECTION_BY_ID[step.section];
    var answered = answeredCount();
    var progress = answered / QUESTION_COUNT;

    var tips = section.tips
      .map(function (t) {
        return '<li><span class="tip-check" aria-hidden="true">' + ICONS.check + '</span><span>' + t + '</span></li>';
      })
      .join('');

    viewEl.innerHTML =
      progressHeader(section.id, progress, answered + ' of ' + QUESTION_COUNT + ' answered') +
      '<article class="intro-card">' +
      '<span class="section-tag">' + section.step + '</span>' +
      '<h1 class="intro-title" id="introTitle" tabindex="-1">' + section.title + '</h1>' +
      '<div class="pill-row"><span class="pill pill--time">' + section.timeframe + '</span></div>' +
      '<p class="intro-text">' + section.intro + '</p>' +
      '<ul class="tips">' + tips + '</ul>' +
      '<div class="quiz-footer">' +
      '<button type="button" class="btn btn-ghost" data-action="back">Back</button>' +
      '<button type="button" class="btn btn-primary" data-action="begin-section">' + section.startLabel + '</button>' +
      '</div>' +
      '</article>';

    positionTrailRunner();
    scrollTop();
    focusEl('#introTitle');
  }

  function optionMarkup(q, options, index) {
    var o = options[index];
    var keyBadge = '<span class="option-key" aria-hidden="true">' + (index + 1) + '</span>';
    var label = '<span class="option-label">' + o.label + '</span>';

    if (q.kind === 'multi') {
      var arr = Array.isArray(state.answers[q.id]) ? state.answers[q.id] : [];
      var sel = arr.indexOf(o.value) >= 0;
      return (
        '<button type="button" class="option option--multi' + (sel ? ' is-selected' : '') + '" data-option-index="' + index + '" aria-pressed="' + sel + '">' +
        '<span class="option-check" aria-hidden="true">' + ICONS.check + '</span>' +
        label +
        '<span class="option-key option-key--end" aria-hidden="true">' + (index + 1) + '</span>' +
        '</button>'
      );
    }

    var current = state.answers[q.id];
    var selected = current !== undefined && String(current) === String(o.value);
    var sub = o.sub ? '<span class="option-sub">' + o.sub + '</span>' : '';
    return (
      '<button type="button" class="option' + (selected ? ' is-selected' : '') + '" data-option-index="' + index + '" aria-pressed="' + selected + '">' +
      keyBadge +
      '<span class="option-text">' + label + sub + '</span>' +
      '</button>'
    );
  }

  function renderQuestion(q) {
    var section = SECTION_BY_ID[q.section];
    var num = QUESTION_NUMBER[q.id];
    var progress = (num - 1) / QUESTION_COUNT;
    var options = getOptions(q);
    var isMulti = q.kind === 'multi';

    var optionsHTML = options
      .map(function (_, i) {
        return optionMarkup(q, options, i);
      })
      .join('');

    var prefix = q.prefix ? '<p class="q-prefix">' + q.prefix + '</p>' : '';
    var timeframe =
      q.section === 'context' ? '' : '<span class="pill pill--timeframe">' + section.timeframe + '</span>';

    var footer;
    if (isMulti) {
      var arr = Array.isArray(state.answers[q.id]) ? state.answers[q.id] : [];
      footer =
        '<button type="button" class="btn btn-ghost" data-action="back">Back</button>' +
        '<button type="button" class="btn btn-primary" id="continueBtn" data-action="continue"' + (arr.length ? '' : ' disabled') + '>Continue</button>';
    } else {
      footer =
        '<button type="button" class="btn btn-ghost" data-action="back">Back</button>' +
        '<span class="hint">Press <kbd>1</kbd>–<kbd>' + options.length + '</kbd> to choose</span>';
    }

    viewEl.innerHTML =
      progressHeader(q.section, progress, 'Question ' + num + ' of ' + QUESTION_COUNT) +
      '<article class="quiz-card">' +
      '<div class="question-head">' +
      '<span class="chip chip--section chip--' + q.section + '"><span class="chip-dot" aria-hidden="true"></span>' + section.chip + '</span>' +
      timeframe +
      '</div>' +
      prefix +
      '<h2 class="q-text" id="questionText" tabindex="-1">' + q.prompt + '</h2>' +
      '<div class="options" role="group" aria-labelledby="questionText">' + optionsHTML + '</div>' +
      '<div class="quiz-footer">' + footer + '</div>' +
      '</article>';

    positionTrailRunner();
    scrollTop();
    focusEl('#questionText');
  }

  function renderQuiz() {
    var step = STEPS[state.idx] || STEPS[0];
    if (step.type === 'intro') renderIntro(step);
    else renderQuestion(step.question);
  }

  // ---------------------------------------------------------------------------
  // Interactions
  // ---------------------------------------------------------------------------
  function beginNew() {
    cancelAdvance();
    state = freshState();
    state.startedAt = new Date().toISOString();
    state.idx = 0;
    view = 'quiz';
    persist();
    render();
  }

  function skipAnsweredSingles() {
    while (state.idx < STEPS.length - 1) {
      var step = STEPS[state.idx];
      if (step.type === 'question' && step.question.kind !== 'multi' && hasAnswer(step.question.id)) {
        state.idx += 1;
      } else {
        break;
      }
    }
  }

  function resumeCheck() {
    skipAnsweredSingles();
    persist();
    view = 'quiz';
    render();
  }

  function selectSingle(q, value, optEl) {
    if (advancing) return;
    state.answers[q.id] = value;
    persist();

    var container = optEl.closest('.options');
    if (container) {
      var all = container.querySelectorAll('.option');
      Array.prototype.forEach.call(all, function (el) {
        el.classList.remove('is-selected');
        el.setAttribute('aria-pressed', 'false');
      });
      optEl.classList.add('is-selected');
      optEl.setAttribute('aria-pressed', 'true');
      container.classList.add('is-locked');
    }

    advancing = true;
    advanceTimer = window.setTimeout(function () {
      advanceTimer = null;
      advancing = false;
      advance();
    }, 190);
  }

  function updateMultiUI(q, arr) {
    var options = getOptions(q);
    var container = viewEl.querySelector('.options');
    if (!container) return;
    var buttons = container.querySelectorAll('.option');
    Array.prototype.forEach.call(buttons, function (btn) {
      var i = Number(btn.getAttribute('data-option-index'));
      var opt = options[i];
      if (!opt) return;
      var sel = arr.indexOf(opt.value) >= 0;
      btn.classList.toggle('is-selected', sel);
      btn.setAttribute('aria-pressed', String(sel));
    });
    var cont = viewEl.querySelector('#continueBtn');
    if (cont) cont.disabled = arr.length === 0;
  }

  function toggleMulti(q, value) {
    var arr = Array.isArray(state.answers[q.id]) ? state.answers[q.id].slice() : [];
    if (value === 'none') {
      arr = ['none'];
    } else {
      arr = arr.filter(function (v) {
        return v !== 'none';
      });
      var i = arr.indexOf(value);
      if (i >= 0) arr.splice(i, 1);
      else arr.push(value);
    }
    state.answers[q.id] = arr;
    persist();
    updateMultiUI(q, arr);
  }

  function advance() {
    cancelAdvance();
    if (state.idx >= STEPS.length - 1) {
      finish();
      return;
    }
    state.idx += 1;
    persist();
    renderQuiz();
  }

  function finish() {
    cancelAdvance();
    state.completed = true;
    state.completedAt = new Date().toISOString();
    persist();
    view = 'results';
    render();
  }

  function goBack() {
    cancelAdvance();
    if (state.idx <= 0) {
      view = 'welcome';
      render();
      return;
    }
    state.idx -= 1;
    persist();
    renderQuiz();
  }

  function handleAction(action) {
    switch (action) {
      case 'start':
      case 'restart':
      case 'retake':
        beginNew();
        break;
      case 'resume':
        resumeCheck();
        break;
      case 'view-results':
        view = 'results';
        render();
        break;
      case 'begin-section':
        advance();
        break;
      case 'back':
        goBack();
        break;
      case 'continue':
        if (state.idx < STEPS.length) {
          var step = STEPS[state.idx];
          if (step && step.type === 'question' && step.question.kind === 'multi') {
            var arr = state.answers[step.question.id];
            if (Array.isArray(arr) && arr.length > 0) advance();
          } else {
            advance();
          }
        }
        break;
      case 'copy-summary':
        copySummary();
        break;
      case 'print':
        window.print();
        break;
      default:
        break;
    }
  }

  viewEl.addEventListener('click', function (e) {
    var actionEl = e.target.closest ? e.target.closest('[data-action]') : null;
    if (actionEl && viewEl.contains(actionEl)) {
      handleAction(actionEl.getAttribute('data-action'));
      return;
    }

    var optEl = e.target.closest ? e.target.closest('.option') : null;
    if (optEl && viewEl.contains(optEl) && view === 'quiz') {
      var step = STEPS[state.idx];
      if (!step || step.type !== 'question') return;
      var q = step.question;
      var options = getOptions(q);
      var index = Number(optEl.getAttribute('data-option-index'));
      var opt = options[index];
      if (!opt) return;
      if (q.kind === 'multi') toggleMulti(q, opt.value);
      else selectSingle(q, opt.value, optEl);
    }
  });

  document.addEventListener('keydown', function (e) {
    if (view !== 'quiz') return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;

    var step = STEPS[state.idx];
    if (!step) return;

    var tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : '';
    var onButton = tag === 'button' || tag === 'a';

    if (step.type === 'intro') {
      if (e.key === 'Enter' && !onButton) {
        e.preventDefault();
        advance();
      } else if (e.key === 'ArrowLeft' || e.key === 'Backspace') {
        e.preventDefault();
        goBack();
      }
      return;
    }

    var q = step.question;
    var options = getOptions(q);

    if (/^[1-9]$/.test(e.key)) {
      var idx = Number(e.key) - 1;
      if (idx < options.length) {
        e.preventDefault();
        var opt = options[idx];
        if (q.kind === 'multi') {
          toggleMulti(q, opt.value);
        } else if (!advancing) {
          var optEl = viewEl.querySelector('.option[data-option-index="' + idx + '"]');
          if (optEl) selectSingle(q, opt.value, optEl);
        }
      }
      return;
    }

    if (e.key === 'ArrowLeft' || e.key === 'Backspace') {
      e.preventDefault();
      goBack();
      return;
    }

    if (q.kind === 'multi' && e.key === 'Enter' && !onButton) {
      e.preventDefault();
      var arr = state.answers[q.id];
      if (Array.isArray(arr) && arr.length > 0) advance();
    }
  });

  // ---------------------------------------------------------------------------
  // Results view
  // ---------------------------------------------------------------------------
  function signalTile(kind, title, detail) {
    var icon = kind === 'met' ? ICONS.check : kind === 'unsure' ? '?' : '–';
    var label = kind === 'met' ? 'Present' : kind === 'unsure' ? 'Unsure' : 'Not met';
    return (
      '<li class="signal signal--' + kind + '">' +
      '<div class="signal-top">' +
      '<span class="signal-icon" aria-hidden="true">' + icon + '</span>' +
      '<strong>' + title + '</strong>' +
      '<span class="signal-state">' + label + '</span>' +
      '</div>' +
      '<p class="signal-detail">' + detail + '</p>' +
      '</li>'
    );
  }

  function heroSignalStrip(s) {
    var items = [
      { state: s.signals.asrsPositive ? 'on' : 'off', label: 'Current', spoken: 'Current symptoms' },
      { state: s.signals.childhood ? 'on' : 'off', label: 'Childhood', spoken: 'Childhood signs' },
      {
        state: s.signals.onsetBefore12 ? 'on' : s.signals.onsetUnsure ? 'unsure' : 'off',
        label: 'Before 12',
        spoken: 'Began before age 12'
      },
      { state: s.signals.impactSignal ? 'on' : 'off', label: 'Daily life', spoken: 'Daily impact' }
    ];
    var aria =
      'Signal summary. ' +
      items
        .map(function (it) {
          return it.spoken + ': ' + (it.state === 'on' ? 'present' : it.state === 'unsure' ? 'unsure' : 'not met');
        })
        .join('. ') +
      '.';
    return (
      '<div class="signal-strip" role="img" aria-label="' + aria + '">' +
      items
        .map(function (it) {
          return (
            '<span class="signal-pip-item"><span class="signal-pip is-' + it.state + '" aria-hidden="true"></span><span>' + it.label + '</span></span>'
          );
        })
        .join('') +
      '</div>'
    );
  }

  function buildGauge(s) {
    var score = s.wurs.score;
    var pct = Math.max(0, Math.min(100, score));
    return (
      '<div class="gauge" style="--p:' + pct + '%">' +
      '<div class="gauge-plot" role="img" aria-label="WURS-25 score ' + score + ' out of 100. Common threshold 36, original threshold 46.">' +
      '<div class="gauge-track"></div>' +
      '<div class="gauge-tick" style="left:36%"><span>36</span></div>' +
      '<div class="gauge-tick" style="left:46%"><span>46</span></div>' +
      '<div class="gauge-marker"><span class="gauge-bubble">' + score + '</span><span class="gauge-dot"></span></div>' +
      '</div>' +
      '<div class="gauge-ends" aria-hidden="true"><span>0</span><span>Score out of 100</span><span>100</span></div>' +
      '<div class="gauge-legend">' +
      '<span><i class="swatch swatch--mid"></i>36+ common threshold</span>' +
      '<span><i class="swatch swatch--high"></i>46+ original, more specific threshold</span>' +
      '</div>' +
      '</div>'
    );
  }

  function renderResults() {
    var s = Scoring.score(state.answers);
    var meta = TIER_META[s.tier];
    var date = formatDate(state.completedAt);

    var partAItems = DATA.ASRS_ITEMS.filter(function (i) {
      return i.part === 'A';
    });
    var dots = partAItems
      .map(function (item) {
        var above = s.asrs.values[item.n] >= item.threshold;
        return '<span class="pa-dot' + (above ? ' is-on' : '') + '"></span>';
      })
      .join('');

    var asrsPill = s.asrs.positive
      ? '<span class="status-pill status-pill--positive">Positive screen</span>'
      : '<span class="status-pill status-pill--negative">Below threshold</span>';

    var screenCopy = s.asrs.positive
      ? 'Four or more is a positive screen: symptoms highly consistent with adult ADHD, and further investigation is warranted.'
      : 'The WHO threshold is 4 or more of 6. A negative screen is reassuring, but it does not rule out ADHD.';

    var domainsHTML = s.asrs.domains
      .map(function (d) {
        return (
          '<div class="profile-row">' +
          '<div class="profile-head"><span>' + d.label + '</span><span class="profile-score">' + d.score + ' <em>/ ' + d.max + '</em></span></div>' +
          '<div class="bar"><span class="bar-fill bar-fill--' + d.tone + '" style="width:' + d.pct + '%"></span></div>' +
          '</div>'
        );
      })
      .join('');

    var dsmInatt = s.asrs.dsmCounts[0];
    var dsmHyper = s.asrs.dsmCounts[1];

    var wursCopy;
    if (s.wurs.aboveOriginal) {
      wursCopy = 'Your score is above the original <strong>46-point</strong> threshold linked to childhood ADHD traits.';
    } else if (s.wurs.aboveCommon) {
      wursCopy = 'Your score is above the commonly used <strong>36-point</strong> threshold, but below the original 46-point threshold.';
    } else {
      wursCopy = 'Your score is below the commonly used <strong>36-point</strong> threshold.';
    }

    var signalsHTML =
      signalTile(
        s.signals.asrsPositive ? 'met' : 'not',
        'Current symptoms',
        'ASRS Part A: <strong>' + s.asrs.shadedCount + ' of 6</strong> answers at or above the WHO threshold. Four or more is a positive screen.'
      ) +
      signalTile(
        s.signals.childhood ? 'met' : 'not',
        'Childhood signs',
        'WURS-25: <strong>' + s.wurs.score + ' / 100</strong>, ' +
          (s.wurs.aboveOriginal
            ? 'above the original 46-point threshold.'
            : s.wurs.aboveCommon
              ? 'above the common 36-point threshold, below the original 46-point threshold.'
              : 'below the common 36-point threshold.')
      ) +
      signalTile(
        s.signals.onsetBefore12 ? 'met' : s.signals.onsetUnsure ? 'unsure' : 'not',
        'Began before age 12',
        'Your answer: <strong>' + s.context.onsetLabel + '</strong>. ADHD symptoms typically begin before age 12.'
      ) +
      signalTile(
        s.signals.impactSignal ? 'met' : 'not',
        'Impact on daily life',
        'Areas affected: <strong>' + s.context.settingsLabel + '</strong>. Interference: <strong>' + s.context.impactLabel + '</strong>. This signal needs two or more areas and moderate-or-more interference.'
      );

    var diagnosedNote = s.diagnosed
      ? '<div class="banner-note"><strong>You reported an existing ADHD diagnosis.</strong> This check is not a diagnostic test, but your scores can still help you track symptoms and prepare for appointments.</div>'
      : '';

    var factorsBlock = s.context.factors.length
      ? '<div class="callout callout--amber"><strong>Also worth mentioning</strong><p>' + s.factorNote + '</p></div>'
      : '<p class="fine">You did not report other factors commonly linked to attention difficulties, such as poor sleep, high stress, anxiety, or low mood.</p>';

    viewEl.innerHTML =
      '<div class="results">' +
      '<header class="results-head">' +
      '<span class="results-kicker">Your results</span>' +
      '<h1 class="results-title" id="resultsTitle" tabindex="-1">Here’s how your answers line up</h1>' +
      '<p class="results-date">Completed ' + date + '</p>' +
      '</header>' +

      '<section class="card result-hero result-hero--' + s.tier + '">' +
      '<div class="result-badge"><span class="badge-dot" aria-hidden="true"></span>' + meta.badge + '</div>' +
      '<h2>' + meta.title + '</h2>' +
      '<p class="result-summary">' + meta.summary + '</p>' +
      '<p class="result-nuance">' + s.nuance + '</p>' +
      heroSignalStrip(s) +
      '</section>' +
      diagnosedNote +

      '<section class="card">' +
      '<div class="card-head"><h3>How the pieces line up</h3><p>Four signals based on how clinicians think about adult ADHD.</p></div>' +
      '<ul class="signals">' + signalsHTML + '</ul>' +
      '<p class="fine">The overall summary is an educational way of combining these signals, not a diagnosis or a probability score.</p>' +
      '</section>' +

      '<section class="card card--asrs">' +
      '<div class="card-head"><span class="card-source">WHO ASRS v1.1, past 6 months</span><h3>Current symptoms</h3></div>' +
      '<div class="screen-result">' +
      '<div class="screen-count"><span class="big-num">' + s.asrs.shadedCount + '</span><span class="of">/ 6</span></div>' +
      '<div class="screen-copy"><div class="screen-line"><strong>Part A answers at or above the WHO threshold</strong>' + asrsPill + '</div>' +
      '<p>' + screenCopy + '</p></div>' +
      '</div>' +
      '<div class="pa-dots-wrap"><div class="pa-dots" aria-hidden="true">' + dots + '</div><span class="pa-dots-caption">Each dot is one Part A question. Filled dots are at or above that question’s threshold.</span></div>' +
      '<div class="stat-row">' +
      '<div class="stat"><span class="stat-num">' + s.asrs.partASum + '</span><span class="stat-label">Part A frequency <em>0–24, descriptive</em></span></div>' +
      '<div class="stat"><span class="stat-num">' + s.asrs.partBSum + '</span><span class="stat-label">Part B detail <em>0–48, no official cut-off</em></span></div>' +
      '<div class="stat"><span class="stat-num">' + s.asrs.totalSum + '</span><span class="stat-label">Total frequency <em>0–72, descriptive</em></span></div>' +
      '</div>' +
      '<h4 class="subhead">Where symptoms show up</h4>' +
      '<div class="profile">' + domainsHTML + '</div>' +
      '<p class="fine">Items rated “Often” or “Very often”: <strong>Inattention ' + dsmInatt.oftenCount + '/' + dsmInatt.total + '</strong> and <strong>Hyperactivity–impulsivity ' + dsmHyper.oftenCount + '/' + dsmHyper.total + '</strong>. DSM-5-TR looks for 5 or more symptoms in a domain for adults, but only a clinician can apply the full criteria.</p>' +
      '</section>' +

      '<section class="card card--wurs">' +
      '<div class="card-head"><span class="card-source">WURS-25, roughly ages 6–12</span><h3>Childhood signs</h3></div>' +
      buildGauge(s) +
      '<p class="result-line">' + wursCopy + '</p>' +
      '<p class="fine">WURS-25 is a memory-based retrospective scale. Mood, anxiety, or stress can raise scores, so clinicians read it alongside current symptoms and history.</p>' +
      '</section>' +

      '<section class="card card--context">' +
      '<div class="card-head"><span class="card-source">DSM-5-TR context</span><h3>Background and daily life</h3></div>' +
      '<dl class="context-list">' +
      '<div><dt>Difficulties before age 12</dt><dd>' + s.context.onsetLabel + '</dd></div>' +
      '<div><dt>Areas affected</dt><dd>' + s.context.settingsLabel + '</dd></div>' +
      '<div><dt>Daily interference</dt><dd>' + s.context.impactLabel + '</dd></div>' +
      '<div><dt>Previous ADHD diagnosis</dt><dd>' + s.context.diagnosedLabel + '</dd></div>' +
      '</dl>' +
      factorsBlock +
      '</section>' +

      '<section class="next-card">' +
      '<div class="card-head"><h3>What to do with this</h3><p>Three small steps make the most of your results.</p></div>' +
      '<ol class="next-steps">' +
      '<li><strong>Note real-life examples.</strong> Write down 2–3 specific ways attention, organization, or restlessness affect your day, and roughly when they started.</li>' +
      '<li><strong>Talk to a qualified professional.</strong> A GP or family doctor, psychiatrist, or psychologist who assesses adult ADHD can do a proper evaluation. Waiting lists can be long, so starting early helps.</li>' +
      '<li><strong>Bring your summary.</strong> Copy or print the summary below so you do not have to repeat everything from memory.</li>' +
      '</ol>' +
      '<div class="actions no-print">' +
      '<button type="button" class="btn btn-primary" data-action="copy-summary">Copy summary for your clinician</button>' +
      '<button type="button" class="btn btn-soft" data-action="print">Print results</button>' +
      '<button type="button" class="btn btn-ghost" data-action="retake">Retake the check</button>' +
      '</div>' +
      '<p class="crisis-note">If you are in crisis or having thoughts of self-harm, contact your local emergency number or a crisis line right away (988 in the US; NHS 111 or Samaritans 116 123 in the UK).</p>' +
      '</section>' +

      '<section class="details-card">' + methodologyHTML() + '</section>' +
      '<p class="disclaimer-final">FocusCheck is an educational screening tool, not a medical device or diagnosis. Results are saved only in this browser and are never sent anywhere.</p>' +
      '</div>';

    scrollTop();
    focusEl('#resultsTitle');
  }

  // ---------------------------------------------------------------------------
  // Summary copy
  // ---------------------------------------------------------------------------
  function buildSummary() {
    var s = Scoring.score(state.answers);
    var meta = TIER_META[s.tier];
    var date = formatDate(state.completedAt);

    var lines = [
      'ADHD self-check — results summary',
      'Date: ' + date,
      'Tool: FocusCheck (WHO ASRS v1.1 + WURS-25 + DSM-5-TR context questions)',
      '',
      'OVERALL SCREEN: ' + meta.badge + ' — ' + meta.title,
      '',
      'CURRENT SYMPTOMS (ASRS v1.1, past 6 months)',
      '- Part A screener: ' + s.asrs.shadedCount + ' of 6 answers at or above the WHO threshold (4+ = positive screen) -> ' + (s.asrs.positive ? 'POSITIVE' : 'NEGATIVE'),
      '- Part A frequency score: ' + s.asrs.partASum + '/24 (descriptive)',
      '- Part B detail score: ' + s.asrs.partBSum + '/48 (descriptive; no official cut-off)',
      '- Profile: ' +
        s.asrs.domains
          .map(function (d) {
            return d.label + ' ' + d.score + '/' + d.max;
          })
          .join('; '),
      '- Rated Often/Very often: ' +
        s.asrs.dsmCounts
          .map(function (d) {
            return d.label + ' ' + d.oftenCount + '/' + d.total;
          })
          .join('; '),
      '',
      'CHILDHOOD (WURS-25, roughly ages 6–12)',
      '- Score: ' + s.wurs.score + '/100 (common threshold 36+, original threshold 46+)',
      '',
      'CONTEXT (DSM-5-TR-based questions)',
      '- Difficulties before age 12: ' + s.context.onsetLabel,
      '- Areas affected: ' + s.context.settingsLabel,
      '- Daily interference: ' + s.context.impactLabel,
      '- Previous ADHD diagnosis: ' + s.context.diagnosedLabel,
      '- Other current factors: ' +
        (s.context.factors.length
          ? s.context.factors
              .map(function (f) {
                return DATA.FACTOR_LABELS[f];
              })
              .join('; ')
          : 'None reported'),
      '',
      'IMPORTANT: This is a screening summary, not a diagnosis. Only a qualified clinician can diagnose ADHD.',
      'Sources: Kessler et al. 2005 (ASRS v1.1); Ward et al. 1993 (WURS-25); Brevik et al. 2020; DSM-5-TR.'
    ];

    return lines.join('\n');
  }

  function closeCopyModal() {
    var modal = document.getElementById('copyModal');
    if (modal) modal.remove();
    document.removeEventListener('keydown', onModalKeydown);
  }

  function onModalKeydown(e) {
    if (e.key === 'Escape') {
      e.preventDefault();
      closeCopyModal();
    }
  }

  function openCopyModal(text) {
    closeCopyModal();
    var wrap = document.createElement('div');
    wrap.className = 'modal-backdrop';
    wrap.id = 'copyModal';
    wrap.innerHTML =
      '<div class="modal" role="dialog" aria-modal="true" aria-labelledby="copyModalTitle">' +
      '<h3 id="copyModalTitle">Copy your summary</h3>' +
      '<p>Your browser blocked automatic copying, so copy the text below manually (Ctrl/⌘ + C).</p>' +
      '<textarea id="copyModalText" readonly rows="12" aria-label="Results summary text"></textarea>' +
      '<div class="modal-actions"><button type="button" class="btn btn-primary" data-modal-action="close">Done</button></div>' +
      '</div>';
    document.body.appendChild(wrap);
    var ta = wrap.querySelector('textarea');
    ta.value = text;
    ta.focus();
    ta.select();
    wrap.addEventListener('click', function (e) {
      if (e.target === wrap) {
        closeCopyModal();
        return;
      }
      var act = e.target.closest ? e.target.closest('[data-modal-action]') : null;
      if (act && act.getAttribute('data-modal-action') === 'close') closeCopyModal();
    });
    document.addEventListener('keydown', onModalKeydown);
  }

  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '0';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (err) {
      ok = false;
    }
    document.body.removeChild(ta);
    if (ok) {
      showToast('Summary copied to clipboard');
    } else {
      openCopyModal(text);
    }
  }

  function copySummary() {
    var text = buildSummary();
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(text).then(
        function () {
          showToast('Summary copied to clipboard');
        },
        function () {
          fallbackCopy(text);
        }
      );
    } else {
      fallbackCopy(text);
    }
  }

  // ---------------------------------------------------------------------------
  // Render dispatcher
  // ---------------------------------------------------------------------------
  function render() {
    if (view === 'quiz') renderQuiz();
    else if (view === 'results') renderResults();
    else renderWelcome();
  }

  render();
})();
