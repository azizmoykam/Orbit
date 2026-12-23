import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatPrice,
  calculateDiscountedUsd,
  validateLuhn,
  isValidUzRegionalCard,
  computeWeakTopics,
  computeAverageAccuracy,
  buildStudyPlan,
  generateCsvContent,
  getDailyQuestionIndex,
  calculateStreakUpdate,
} from './logic';

test('formatPrice converts USD to UZS, RUB, and USD accurately', () => {
  assert.equal(formatPrice(0, 'USD'), '$0');
  assert.equal(formatPrice(9, 'USD'), '$9');
  assert.equal(formatPrice(9, 'RUB'), '855 ₽');
  assert.equal(formatPrice(9, 'UZS'), "115 200 so'm");
});

test('calculateDiscountedUsd applies ORBIT10 promo code', () => {
  assert.deepEqual(calculateDiscountedUsd(10, 'ORBIT10'), { finalUsd: 9, applied: true });
  assert.deepEqual(calculateDiscountedUsd(10, 'BADCODE'), { finalUsd: 10, applied: false });
});

test('card validation recognizes valid Uzcard/Humo and Visa Luhn', () => {
  assert.equal(isValidUzRegionalCard('8600 1234 5678 9012'), true);
  assert.equal(isValidUzRegionalCard('9860 1111 2222 3333'), true);
  assert.equal(isValidUzRegionalCard('1234 5678 9012 3456'), false);
  assert.equal(validateLuhn('4242 4242 4242 4242'), true);
  assert.equal(validateLuhn('4242 4242 4242 4243'), false);
});

test('computeWeakTopics groups and sorts mistakes descending', () => {
  const weak = computeWeakTopics([
    { questionId: '1', subject: 'Mathematics', topic: 'Logarithms', prompt: 'p', selectedOption: 'a', correctOption: 'b', explanation: 'e', timestamp: '' },
    { questionId: '2', subject: 'Physics', topic: 'Optics', prompt: 'p', selectedOption: 'a', correctOption: 'b', explanation: 'e', timestamp: '' },
    { questionId: '3', subject: 'Mathematics', topic: 'Logarithms', prompt: 'p', selectedOption: 'a', correctOption: 'b', explanation: 'e', timestamp: '' },
  ]);
  assert.equal(weak[0].topic, 'Logarithms');
  assert.equal(weak[0].count, 2);
  assert.equal(weak[1].topic, 'Optics');
});

test('computeAverageAccuracy computes overall percentage', () => {
  assert.equal(computeAverageAccuracy([]), 0);
  assert.equal(
    computeAverageAccuracy([
      { id: '1', subject: 'Math', mode: 'stage_quiz', score: 8, total: 10, durationSec: 60, createdAt: '' },
      { id: '2', subject: 'Physics', mode: 'mock_exam', score: 7, total: 10, durationSec: 120, createdAt: '' },
    ]),
    75
  );
});

test('buildStudyPlan creates three progressive phases', () => {
  const plan = buildStudyPlan('2027-06-01', ['Physics', 'English'], '2026-12-23');
  assert.equal(plan.length, 3);
  assert.ok(plan[0].focus.includes('Physics'));
});

test('getDailyQuestionIndex is deterministic per date', () => {
  const a = getDailyQuestionIndex(60, '2026-12-23');
  const b = getDailyQuestionIndex(60, '2026-12-23');
  assert.equal(a, b);
  assert.ok(a >= 0 && a < 60);
});

test('generateCsvContent properly escapes commas and quotes', () => {
  const csv = generateCsvContent(['Name', 'Note'], [['Ali, Jr', 'Said "hi"']]);
  assert.equal(csv, 'Name,Note\n"Ali, Jr","Said ""hi"""');
});

test('calculateStreakUpdate handles consecutive and reset days', () => {
  assert.equal(calculateStreakUpdate('2026-12-22', 4, '2026-12-23'), 5);
  assert.equal(calculateStreakUpdate('2026-12-23', 4, '2026-12-23'), 4);
  assert.equal(calculateStreakUpdate('2026-12-20', 4, '2026-12-23'), 1);
});
