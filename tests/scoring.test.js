/* Run with: node tests/scoring.test.js */
'use strict';

const assert = require('assert');
const DATA = require('../data.js');
const Scoring = require('../scoring.js');

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log('  ok  ' + name);
  } catch (err) {
    console.error('FAIL  ' + name);
    throw err;
  }
}

function allAsrs(value) {
  const a = {};
  DATA.ASRS_ITEMS.forEach((item) => {
    a['asrs' + item.n] = value;
  });
  return a;
}

function baseAnswers() {
  const a = {};
  DATA.QUESTIONS.forEach((q) => {
    if (q.kind === 'scale') a[q.id] = 0;
  });
  a.c_onset = 'no';
  a.c_settings = 'one';
  a.c_impact = '0';
  a.c_factors = ['none'];
  a.c_diagnosed = 'no';
  return a;
}

console.log('\nQuestion bank');

test('48 questions: 18 ASRS + 25 WURS + 5 context', () => {
  assert.strictEqual(DATA.QUESTIONS.length, 48);
  assert.strictEqual(DATA.ASRS_ITEMS.length, 18);
  assert.strictEqual(DATA.WURS_ITEMS.length, 25);
  assert.strictEqual(DATA.CONTEXT_QUESTIONS.length, 5);
  assert.strictEqual(DATA.QUESTIONS.filter((q) => q.section === 'partA').length, 6);
  assert.strictEqual(DATA.QUESTIONS.filter((q) => q.section === 'partB').length, 12);
  assert.strictEqual(DATA.QUESTIONS.filter((q) => q.section === 'childhood').length, 25);
  assert.strictEqual(DATA.QUESTIONS.filter((q) => q.section === 'context').length, 5);
});

test('unique question ids', () => {
  const ids = new Set(DATA.QUESTIONS.map((q) => q.id));
  assert.strictEqual(ids.size, DATA.QUESTIONS.length);
});

test('WHO shaded-box thresholds: items 1-3 from Sometimes, 4-6 from Often', () => {
  const byN = {};
  DATA.ASRS_ITEMS.forEach((i) => (byN[i.n] = i));
  [1, 2, 3].forEach((n) => assert.strictEqual(byN[n].threshold, 2));
  [4, 5, 6].forEach((n) => assert.strictEqual(byN[n].threshold, 3));
});

test('domain items cover all 18 ASRS items exactly once', () => {
  const all = DATA.ASRS_DOMAINS.flatMap((d) => d.items).sort((a, b) => a - b);
  assert.deepStrictEqual(all, Array.from({ length: 18 }, (_, i) => i + 1));
});

console.log('\nASRS scoring');

test('all-never answers score zero and are screen negative', () => {
  const s = Scoring.score(baseAnswers());
  assert.strictEqual(s.asrs.shadedCount, 0);
  assert.strictEqual(s.asrs.partASum, 0);
  assert.strictEqual(s.asrs.partBSum, 0);
  assert.strictEqual(s.asrs.positive, false);
  assert.strictEqual(s.tier, 'low');
});

test('shaded count uses per-item thresholds', () => {
  const a = baseAnswers();
  a.asrs1 = 2; // Sometimes -> counts
  a.asrs2 = 1; // Rarely -> does not count
  a.asrs3 = 2; // Sometimes -> counts
  a.asrs4 = 2; // Sometimes -> does not count (needs Often)
  a.asrs5 = 3; // Often -> counts
  a.asrs6 = 3; // Often -> counts
  const s = Scoring.score(a);
  assert.strictEqual(s.asrs.shadedCount, 4);
  assert.strictEqual(s.asrs.positive, true);
  assert.strictEqual(s.asrs.partASum, 13);
});

test('3 of 6 is screen negative; 4 of 6 is positive', () => {
  const a = baseAnswers();
  a.asrs1 = 2;
  a.asrs2 = 2;
  a.asrs3 = 2;
  let s = Scoring.score(a);
  assert.strictEqual(s.asrs.shadedCount, 3);
  assert.strictEqual(s.asrs.positive, false);
  a.asrs4 = 3;
  s = Scoring.score(a);
  assert.strictEqual(s.asrs.shadedCount, 4);
  assert.strictEqual(s.asrs.positive, true);
});

test('"Very often" on items 1-3 counts, "Often" on item 5 counts', () => {
  const a = baseAnswers();
  a.asrs1 = 4;
  a.asrs2 = 3;
  a.asrs3 = 4;
  a.asrs5 = 3;
  const s = Scoring.score(a);
  assert.strictEqual(s.asrs.shadedCount, 4);
  assert.strictEqual(s.asrs.positive, true);
});

test('all very often gives maximum scores and profile maxima', () => {
  const s = Scoring.score(allAsrs(4));
  assert.strictEqual(s.asrs.shadedCount, 6);
  assert.strictEqual(s.asrs.partASum, 24);
  assert.strictEqual(s.asrs.partBSum, 48);
  assert.strictEqual(s.asrs.totalSum, 72);
  const byId = {};
  s.asrs.domains.forEach((d) => (byId[d.id] = d));
  assert.strictEqual(byId.inattention.score, 36);
  assert.strictEqual(byId.inattention.max, 36);
  assert.strictEqual(byId.motor.score, 20);
  assert.strictEqual(byId.motor.max, 20);
  assert.strictEqual(byId.verbal.score, 16);
  assert.strictEqual(byId.verbal.max, 16);
  assert.strictEqual(s.asrs.dsmCounts[0].oftenCount, 9);
  assert.strictEqual(s.asrs.dsmCounts[1].oftenCount, 9);
});

test('Often/Very often counts per DSM-aligned domain', () => {
  const a = baseAnswers();
  a.asrs1 = 3;
  a.asrs7 = 4;
  a.asrs10 = 3;
  a.asrs5 = 3;
  a.asrs13 = 2; // Sometimes -> not counted
  const s = Scoring.score(a);
  assert.strictEqual(s.asrs.dsmCounts[0].oftenCount, 3);
  assert.strictEqual(s.asrs.dsmCounts[1].oftenCount, 1);
});

console.log('\nWURS-25 scoring');

test('WURS sums 25 items from 0 to 100', () => {
  const a = baseAnswers();
  for (let i = 1; i <= 25; i += 1) a['wurs' + i] = 4;
  const s = Scoring.score(a);
  assert.strictEqual(s.wurs.score, 100);
  assert.strictEqual(s.wurs.aboveCommon, true);
  assert.strictEqual(s.wurs.aboveOriginal, true);
});

test('WURS threshold boundaries: 35 / 36 / 45 / 46', () => {
  function wursWithSum(target) {
    const a = baseAnswers();
    let remaining = target;
    for (let i = 1; i <= 25 && remaining > 0; i += 1) {
      const v = Math.min(4, remaining);
      a['wurs' + i] = v;
      remaining -= v;
    }
    return Scoring.score(a).wurs;
  }
  assert.strictEqual(wursWithSum(35).score, 35);
  assert.strictEqual(wursWithSum(35).aboveCommon, false);
  assert.strictEqual(wursWithSum(36).score, 36);
  assert.strictEqual(wursWithSum(36).aboveCommon, true);
  assert.strictEqual(wursWithSum(36).aboveOriginal, false);
  assert.strictEqual(wursWithSum(45).aboveOriginal, false);
  assert.strictEqual(wursWithSum(46).aboveOriginal, true);
});

console.log('\nContext & tiers');

test('tier high: ASRS positive + WURS 36+ + 2 settings + moderate impairment', () => {
  const a = baseAnswers();
  Object.assign(a, allAsrs(3));
  a.wurs1 = 4;
  a.wurs2 = 4;
  a.wurs3 = 4;
  a.wurs4 = 4;
  a.wurs5 = 4;
  a.wurs6 = 4;
  a.wurs7 = 4;
  a.wurs8 = 4;
  a.wurs9 = 4; // 36
  a.c_onset = 'yes';
  a.c_settings = 'multiple';
  a.c_impact = '2';
  const s = Scoring.score(a);
  assert.strictEqual(s.signals.asrsPositive, true);
  assert.strictEqual(s.signals.childhood, true);
  assert.strictEqual(s.signals.impactSignal, true);
  assert.strictEqual(s.signals.onsetBefore12, true);
  assert.strictEqual(s.tier, 'high');
});

test('tier moderate: ASRS positive alone', () => {
  const a = baseAnswers();
  a.asrs1 = 2;
  a.asrs2 = 2;
  a.asrs3 = 2;
  a.asrs4 = 3;
  const s = Scoring.score(a);
  assert.strictEqual(s.tier, 'moderate');
});

test('tier moderate: childhood signs + impact, ASRS negative', () => {
  const a = baseAnswers();
  a.wurs1 = 4;
  a.wurs2 = 4;
  a.wurs3 = 4;
  a.wurs4 = 4;
  a.wurs5 = 4;
  a.wurs6 = 4;
  a.wurs7 = 4;
  a.wurs8 = 4;
  a.wurs9 = 4; // 36
  a.c_settings = 'multiple';
  a.c_impact = '3';
  const s = Scoring.score(a);
  assert.strictEqual(s.signals.asrsPositive, false);
  assert.strictEqual(s.signals.childhood, true);
  assert.strictEqual(s.tier, 'moderate');
});

test('tier moderate: childhood signs + onset before 12, no impact signal', () => {
  const a = baseAnswers();
  a.wurs1 = 4;
  a.wurs2 = 4;
  a.wurs3 = 4;
  a.wurs4 = 4;
  a.wurs5 = 4;
  a.wurs6 = 4;
  a.wurs7 = 4;
  a.wurs8 = 4;
  a.wurs9 = 4; // 36
  a.c_onset = 'yes';
  const s = Scoring.score(a);
  assert.strictEqual(s.tier, 'moderate');
});

test('tier moderate: ASRS positive + childhood signs but impact not met', () => {
  const a = baseAnswers();
  Object.assign(a, allAsrs(3));
  a.wurs1 = 4;
  a.wurs2 = 4;
  a.wurs3 = 4;
  a.wurs4 = 4;
  a.wurs5 = 4;
  a.wurs6 = 4;
  a.wurs7 = 4;
  a.wurs8 = 4;
  a.wurs9 = 4; // 36
  a.c_settings = 'multiple';
  a.c_impact = '1'; // only a little -> not impaired
  const s = Scoring.score(a);
  assert.strictEqual(s.signals.childhood, true);
  assert.strictEqual(s.signals.impactSignal, false);
  assert.strictEqual(s.tier, 'moderate');
});

test('tier low: everything below thresholds', () => {
  const a = baseAnswers();
  a.wurs1 = 4;
  a.wurs2 = 4;
  a.wurs3 = 4;
  a.wurs4 = 4;
  a.wurs5 = 4;
  a.wurs6 = 4;
  a.wurs7 = 4;
  a.wurs8 = 4; // 32
  a.c_settings = 'multiple';
  a.c_impact = '2';
  const s = Scoring.score(a);
  assert.strictEqual(s.wurs.score, 32);
  assert.strictEqual(s.tier, 'low');
});

test('impact and settings must both be present for impact signal', () => {
  const a = baseAnswers();
  a.c_settings = 'one';
  a.c_impact = '4';
  assert.strictEqual(Scoring.score(a).signals.impactSignal, false);
  a.c_settings = 'multiple';
  a.c_impact = '1';
  assert.strictEqual(Scoring.score(a).signals.impactSignal, false);
  a.c_impact = '2';
  assert.strictEqual(Scoring.score(a).signals.impactSignal, true);
});

test('context labels and factors', () => {
  const a = baseAnswers();
  a.c_impact = '3';
  a.c_factors = ['stress', 'sleep', 'none', 'bogus'];
  a.c_diagnosed = 'yes';
  const s = Scoring.score(a);
  assert.strictEqual(s.context.impact, 3);
  assert.strictEqual(s.context.impactLabel, 'Quite a bit');
  assert.deepStrictEqual(s.context.factors, ['stress', 'sleep']);
  assert.ok(s.factorNote.includes('High stress or burnout'));
  assert.ok(s.factorNote.includes('Poor sleep or not enough sleep'));
  assert.strictEqual(s.diagnosed, true);
});

test('"none" factors produce empty list and empty factor note', () => {
  const a = baseAnswers();
  a.c_factors = ['none'];
  const s = Scoring.score(a);
  assert.deepStrictEqual(s.context.factors, []);
  assert.strictEqual(s.factorNote, '');
});

test('missing answers are handled defensively', () => {
  const s = Scoring.score({});
  assert.strictEqual(s.asrs.partASum, 0);
  assert.strictEqual(s.wurs.score, 0);
  assert.strictEqual(s.tier, 'low');
  assert.strictEqual(s.context.onset, 'unsure');
  assert.strictEqual(s.context.impactLabel, 'Not at all');
});

test('out-of-range values are clamped', () => {
  const a = baseAnswers();
  Object.assign(a, allAsrs(9));
  for (let i = 1; i <= 25; i += 1) a['wurs' + i] = 99;
  a.c_impact = '99';
  const s = Scoring.score(a);
  assert.strictEqual(s.asrs.partASum, 24);
  assert.strictEqual(s.wurs.score, 100);
  assert.strictEqual(s.context.impact, 4);
});

console.log('\n' + passed + ' tests passed.\n');
