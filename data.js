/*
 * FocusCheck — question bank
 *
 * Instruments:
 *  - ASRS v1.1 (Adult ADHD Self-Report Scale), WHO / Kessler et al. 2005. 18 items, Part A = items 1–6.
 *  - WURS-25 (Wender Utah Rating Scale, 25-item short form), Ward, Wender & Reimherr 1993.
 *  - Context questions written for this tool, based on DSM-5-TR criteria and common differential factors.
 */
(function (root) {
  'use strict';

  const SCALES = {
    frequency: [
      { value: 0, label: 'Never' },
      { value: 1, label: 'Rarely' },
      { value: 2, label: 'Sometimes' },
      { value: 3, label: 'Often' },
      { value: 4, label: 'Very often' }
    ],
    childhood: [
      { value: 0, label: 'Not at all', sub: 'or very slightly' },
      { value: 1, label: 'Mildly' },
      { value: 2, label: 'Moderately' },
      { value: 3, label: 'Quite a bit' },
      { value: 4, label: 'Very much' }
    ]
  };

  // threshold = lowest response index that falls in the WHO "shaded box" (Part A only)
  const ASRS_ITEMS = [
    {
      n: 1,
      part: 'A',
      threshold: 2,
      text: 'How often do you have trouble wrapping up the final details of a project, once the challenging parts have been done?'
    },
    {
      n: 2,
      part: 'A',
      threshold: 2,
      text: 'How often do you have difficulty getting things in order when you have to do a task that requires organization?'
    },
    {
      n: 3,
      part: 'A',
      threshold: 2,
      text: 'How often do you have problems remembering appointments or obligations?'
    },
    {
      n: 4,
      part: 'A',
      threshold: 3,
      text: 'When you have a task that requires a lot of thought, how often do you avoid or delay getting started?'
    },
    {
      n: 5,
      part: 'A',
      threshold: 3,
      text: 'How often do you fidget or squirm with your hands or feet when you have to sit down for a long time?'
    },
    {
      n: 6,
      part: 'A',
      threshold: 3,
      text: 'How often do you feel overly active and compelled to do things, like you were driven by a motor?'
    },
    {
      n: 7,
      part: 'B',
      text: 'How often do you make careless mistakes when you have to work on a boring or difficult project?'
    },
    {
      n: 8,
      part: 'B',
      text: 'How often do you have difficulty keeping your attention when you are doing boring or repetitive work?'
    },
    {
      n: 9,
      part: 'B',
      text: 'How often do you have difficulty concentrating on what people say to you, even when they are speaking to you directly?'
    },
    {
      n: 10,
      part: 'B',
      text: 'How often do you misplace or have difficulty finding things at home or at work?'
    },
    {
      n: 11,
      part: 'B',
      text: 'How often are you distracted by activity or noise around you?'
    },
    {
      n: 12,
      part: 'B',
      text: 'How often do you leave your seat in meetings or other situations in which you are expected to remain seated?'
    },
    {
      n: 13,
      part: 'B',
      text: 'How often do you feel restless or fidgety?'
    },
    {
      n: 14,
      part: 'B',
      text: 'How often do you have difficulty unwinding and relaxing when you have time to yourself?'
    },
    {
      n: 15,
      part: 'B',
      text: 'How often do you find yourself talking too much when you are in social situations?'
    },
    {
      n: 16,
      part: 'B',
      text: "When you're in a conversation, how often do you find yourself finishing the sentences of the people you are talking to, before they can finish them themselves?"
    },
    {
      n: 17,
      part: 'B',
      text: 'How often do you have difficulty waiting your turn in situations when turn taking is required?'
    },
    {
      n: 18,
      part: 'B',
      text: 'How often do you interrupt others when they are busy?'
    }
  ];

  const CHILD_PREFIX = 'As a child I was (or had):';
  const SCHOOL_PREFIX = 'As a child in school I was (or had):';

  const WURS_ITEMS = [
    { n: 1, prefix: CHILD_PREFIX, text: 'Concentration problems, easily distracted' },
    { n: 2, prefix: CHILD_PREFIX, text: 'Anxious, worrying' },
    { n: 3, prefix: CHILD_PREFIX, text: 'Nervous, fidgety' },
    { n: 4, prefix: CHILD_PREFIX, text: 'Inattentive, daydreaming' },
    { n: 5, prefix: CHILD_PREFIX, text: 'Hot- or short-tempered, low boiling point' },
    { n: 6, prefix: CHILD_PREFIX, text: 'Temper outbursts, tantrums' },
    { n: 7, prefix: CHILD_PREFIX, text: 'Trouble with stick-to-it-tiveness, not following through, failing to finish things started' },
    { n: 8, prefix: CHILD_PREFIX, text: 'Stubborn, strong-willed' },
    { n: 9, prefix: CHILD_PREFIX, text: 'Sad or blue, depressed, unhappy' },
    { n: 10, prefix: CHILD_PREFIX, text: 'Disobedient with parents, rebellious, sassy' },
    { n: 11, prefix: CHILD_PREFIX, text: 'Low opinion of myself' },
    { n: 12, prefix: CHILD_PREFIX, text: 'Irritable' },
    { n: 13, prefix: CHILD_PREFIX, text: 'Moody, ups and downs' },
    { n: 14, prefix: CHILD_PREFIX, text: 'Angry' },
    { n: 15, prefix: CHILD_PREFIX, text: 'Acting without thinking, impulsive' },
    { n: 16, prefix: CHILD_PREFIX, text: 'Tendency to be immature' },
    { n: 17, prefix: CHILD_PREFIX, text: 'Guilty feelings, regretful' },
    { n: 18, prefix: CHILD_PREFIX, text: 'Losing control of myself' },
    { n: 19, prefix: CHILD_PREFIX, text: 'Tendency to be or act irrational' },
    { n: 20, prefix: CHILD_PREFIX, text: "Unpopular with other children, didn't keep friends for long, didn't get along with other children" },
    { n: 21, prefix: CHILD_PREFIX, text: "Trouble seeing things from someone else's point of view" },
    { n: 22, prefix: CHILD_PREFIX, text: "Trouble with authorities, trouble with school, visits to principal's office" },
    { n: 23, prefix: SCHOOL_PREFIX, text: 'Overall a poor student, slow learner' },
    { n: 24, prefix: SCHOOL_PREFIX, text: 'Trouble with mathematics or numbers' },
    { n: 25, prefix: SCHOOL_PREFIX, text: 'Not achieving up to potential' }
  ];

  // Three descriptive symptom clusters found in ASRS factor analyses (Stanton et al., 2018)
  const ASRS_DOMAINS = [
    { id: 'inattention', label: 'Inattention', items: [1, 2, 3, 4, 7, 8, 9, 10, 11], tone: 'teal' },
    { id: 'motor', label: 'Physical restlessness & impulsivity', items: [5, 6, 12, 13, 14], tone: 'amber' },
    { id: 'verbal', label: 'Verbal impulsivity & waiting', items: [15, 16, 17, 18], tone: 'indigo' }
  ];

  // Broader DSM-aligned clusters, used to count items rated Often / Very often
  const DSM_DOMAINS = [
    { id: 'dsm_inattention', label: 'Inattention', items: [1, 2, 3, 4, 7, 8, 9, 10, 11] },
    { id: 'dsm_hyperactive', label: 'Hyperactivity–impulsivity', items: [5, 6, 12, 13, 14, 15, 16, 17, 18] }
  ];

  const CONTEXT_QUESTIONS = [
    {
      id: 'c_onset',
      kind: 'single',
      prompt: 'Looking back, did you have these kinds of difficulties before age 12 — for example, at school or at home?',
      options: [
        { value: 'yes', label: 'Yes' },
        { value: 'no', label: 'No' },
        { value: 'unsure', label: 'Not sure' }
      ]
    },
    {
      id: 'c_settings',
      kind: 'single',
      prompt: 'Do these difficulties show up in more than one area of your life — such as work or study, home, relationships, or hobbies?',
      options: [
        { value: 'one', label: 'Just one area' },
        { value: 'multiple', label: 'Two or more areas' },
        { value: 'unsure', label: 'Not sure' }
      ]
    },
    {
      id: 'c_impact',
      kind: 'single',
      prompt: 'How much do these difficulties interfere with your daily life — work or study, home, relationships, money, or health?',
      options: [
        { value: '0', label: 'Not at all' },
        { value: '1', label: 'A little' },
        { value: '2', label: 'Moderately' },
        { value: '3', label: 'Quite a bit' },
        { value: '4', label: 'Extremely' }
      ]
    },
    {
      id: 'c_factors',
      kind: 'multi',
      prompt: 'Which of these apply to you right now? Select all that apply.',
      options: [
        { value: 'stress', label: 'High stress or burnout' },
        { value: 'sleep', label: 'Poor sleep or not enough sleep' },
        { value: 'mood', label: 'Anxiety or low mood' },
        { value: 'substances', label: 'Medication, alcohol, cannabis, or other substances affecting my focus' },
        { value: 'medical', label: 'Another medical or mental-health condition' },
        { value: 'none', label: 'None of these' }
      ]
    },
    {
      id: 'c_diagnosed',
      kind: 'single',
      prompt: 'Has a doctor or mental-health professional ever diagnosed you with ADHD?',
      options: [
        { value: 'yes', label: 'Yes' },
        { value: 'no', label: 'No' },
        { value: 'unsure', label: 'Not sure' }
      ]
    }
  ];

  const SECTIONS = [
    {
      id: 'partA',
      step: 'Section 1 of 4',
      chip: 'Part A · Quick screen',
      title: 'The 6-question screener',
      timeframe: 'Past 6 months',
      intro:
        'These are the six questions the World Health Organization found most predictive of adult ADHD. Think about the past 6 months and rate how often each one has been true for you.',
      tips: [
        'There are no right or wrong answers.',
        'Go with your first instinct — it is usually the most accurate.',
        'One tap per question. On a keyboard, press 1–5.'
      ],
      startLabel: 'Start Part A'
    },
    {
      id: 'partB',
      step: 'Section 2 of 4',
      chip: 'Part B · Full picture',
      title: 'The rest of the picture',
      timeframe: 'Past 6 months',
      intro:
        'These 12 questions add detail about focus, organization, restlessness, and impulsivity over the past 6 months. Together with Part A, they give a fuller symptom picture.',
      tips: [
        'Keep thinking about the past 6 months.',
        'Answer based on how things have actually been, not how you wish they were.',
        'Part B adds context; it does not have its own cut-off.'
      ],
      startLabel: 'Start Part B'
    },
    {
      id: 'childhood',
      step: 'Section 3 of 4',
      chip: 'Childhood · WURS-25',
      title: 'How things were growing up',
      timeframe: 'Roughly ages 6–12',
      intro:
        'ADHD symptoms usually begin before age 12. Think back to roughly ages 6 to 12 and rate how well each description fit you as a child. Your best recollection is fine — it does not need to be perfect.',
      tips: [
        'This is the Wender Utah Rating Scale (WURS-25), a widely used childhood rating scale.',
        'Rate each item on its own — some are about attention, others about mood or behavior.',
        'Try to recall how you were, not how others described you.'
      ],
      startLabel: 'Start childhood section'
    },
    {
      id: 'context',
      step: 'Section 4 of 4',
      chip: 'Context · A few quick questions',
      title: 'The bigger picture',
      timeframe: 'Overall',
      intro:
        'Almost done. These questions cover the other parts of a real ADHD assessment: when difficulties started, where they show up, how much they affect daily life, and what else might be going on.',
      tips: [
        'These are not scored like a quiz — they help interpret your answers.',
        'Other conditions and circumstances can mimic ADHD, so honesty helps accuracy.',
        'One question asks you to select all that apply.'
      ],
      startLabel: 'Start final section'
    }
  ];

  const QUESTIONS = []
    .concat(
      ASRS_ITEMS.map(function (item) {
        return {
          id: 'asrs' + item.n,
          section: item.part === 'A' ? 'partA' : 'partB',
          kind: 'scale',
          scale: 'frequency',
          number: item.n,
          prompt: item.text
        };
      })
    )
    .concat(
      WURS_ITEMS.map(function (item) {
        return {
          id: 'wurs' + item.n,
          section: 'childhood',
          kind: 'scale',
          scale: 'childhood',
          number: item.n,
          prompt: item.text,
          prefix: item.prefix
        };
      })
    )
    .concat(
      CONTEXT_QUESTIONS.map(function (q, i) {
        return {
          id: q.id,
          section: 'context',
          kind: q.kind,
          number: i + 1,
          prompt: q.prompt,
          options: q.options
        };
      })
    );

  const FACTOR_LABELS = {
    stress: 'High stress or burnout',
    sleep: 'Poor sleep or not enough sleep',
    mood: 'Anxiety or low mood',
    substances: 'Medication, alcohol, cannabis, or other substances affecting focus',
    medical: 'Another medical or mental-health condition'
  };

  const DATA = {
    SCALES: SCALES,
    ASRS_ITEMS: ASRS_ITEMS,
    WURS_ITEMS: WURS_ITEMS,
    ASRS_DOMAINS: ASRS_DOMAINS,
    DSM_DOMAINS: DSM_DOMAINS,
    CONTEXT_QUESTIONS: CONTEXT_QUESTIONS,
    SECTIONS: SECTIONS,
    QUESTIONS: QUESTIONS,
    FACTOR_LABELS: FACTOR_LABELS
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = DATA;
  } else {
    root.QuizData = DATA;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
