import test from 'node:test';
import assert from 'node:assert/strict';
import {dailySnapshots} from '../src/snapshot-days.js';
import {snapshotSummary} from '../src/snapshot-summary.js';

test('legacy history exposes known kanji gains while missing metrics stay unavailable', () => {
  const raw = [
    {date: '2026-11-16', level: 4, passed: 89},
    {date: '2026-11-17', level: 4, passed: 97},
  ];
  const daily = dailySnapshots(raw);
  const summary = snapshotSummary(daily, Date.parse('2026-11-18T12:00:00Z'));
  assert.deepEqual(summary.metrics.map(({week}) => week), [
    {gain: 8, coverage: 1, average: 8},
    {gain: null, coverage: 0, average: null},
    {gain: null, coverage: 0, average: null},
  ]);
});

test('Central midnight and DST keep adjacent days adjacent, with gaps and counter drops unknown', () => {
  const rows = [
    {date: '2026-10-30', reviewsCompleted: 10, level: 3},
    {capturedAt: '2026-11-01T04:59:00Z', reviewsCompleted: 12, level: 4},
    {capturedAt: '2026-11-01T05:00:00Z', reviewsCompleted: 13, level: 4},
    {capturedAt: '2026-11-02T05:59:00Z', reviewsCompleted: 20, level: 4},
    {capturedAt: '2026-11-03T06:00:00Z', reviewsCompleted: 30, level: 5},
    {capturedAt: '2026-11-04T06:00:00Z', reviewsCompleted: 2, level: 5},
    {capturedAt: '2026-11-05T06:00:00Z', reviewsCompleted: 2, level: 5},
    {capturedAt: '2026-11-06T06:00:00Z', reviewsCompleted: 7, level: 5},
  ];
  const daily = dailySnapshots(rows.toReversed());
  assert.deepEqual(daily.map(([, row]) => row), rows.filter((_, index) => index !== 2));
  const summary = snapshotSummary(daily, Date.parse('2026-11-07T12:00:00Z'));
  assert.deepEqual(summary.metrics[2].values, [2, 8, null, null, null, 0, 5]);
});

test('comparison uses overlapping completed Central dates and averages only days with data', () => {
  const rows = [
    {date: '2026-11-12', level: 5, passed: 60},
    {date: '2026-11-13', level: 5, passed: 65},
    {date: '2026-11-14', level: 5, passed: 71},
    {date: '2026-11-29', level: 5, passed: 96, reviewsCompleted: 100},
    {date: '2026-11-30', level: 5, passed: 100, reviewsCompleted: 100},
    {date: '2026-12-01', level: 5, passed: 103, reviewsCompleted: 110},
    {date: '2026-12-02', level: 5, passed: 103, reviewsCompleted: 130},
    {date: '2026-12-03', level: 5, passed: 106, reviewsCompleted: 120},
    {capturedAt: '2026-12-04T14:00:00Z', level: 5, passed: 150, reviewsCompleted: 300},
  ];
  const summarize = now => snapshotSummary(dailySnapshots(rows, now), now);
  const summary = summarize(Date.parse('2026-12-05T05:59:00Z'));
  const dateStrings = dates => dates.map(date => new Date(date).toISOString().slice(0, 10));
  assert.deepEqual(dateStrings(summary.dates), [
    '2026-11-27', '2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03',
  ]);
  assert.deepEqual(summary.metrics[0].recent, {gain: 6, coverage: 3, average: 2});
  assert.deepEqual(summary.metrics[0].week, {gain: 10, coverage: 4, average: 2.5});
  assert.deepEqual(summary.metrics[0].threeWeeks, {gain: 21, coverage: 6, average: 3.5});
  assert.deepEqual(summary.metrics[2].recent, {gain: 30, coverage: 2, average: 15});
  assert.deepEqual(summary.metrics[2].week, {gain: 30, coverage: 3, average: 10});
});
