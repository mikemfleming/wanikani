import test from 'node:test';
import assert from 'node:assert/strict';
import {day, snapshot, forecast} from '../src/forecast.js';
import {hybridForecast} from '../src/hybrid.js';

const entry = (date, level, passed) => ({
  date, level, account: 1, passed: (level-1)*10 + passed,
  levels: [3,4,5,6].map(n => ({level:n, total:10, passed:n===level ? passed : 0})),
});
const next = history => hybridForecast(history).milestones[0];

test('partial first level does not supply a duration and old snapshots still work', () => {
  const first = entry('2026-01-01',3,3);
  assert.equal(next([first]).date, null);
  const h = [first, entry('2026-01-02',3,6)];
  assert.equal(next(h).date, forecast(h).milestones[0].date);
  assert.deepEqual(hybridForecast([]).milestones, []);
});

test('only completed intervals change the level duration estimate', () => {
  const history = [entry('2026-01-01',3,8), entry('2026-01-02',4,0), entry('2026-02-02',5,0)];
  assert.equal(next(history).date, '2026-03-05');
  assert.equal(next(history.slice(1)).date, null);
});

test('uses the required pass in Central time, ignoring the slowest spare kanji', () => {
  const s = entry('2026-01-01',3,7);
  s.capturedAt = '2026-01-02T02:00:00Z';
  s.guruQueue = [10, 1, 2].map(n => ({due: Date.parse(s.capturedAt)+n*day, hours:0, reviews:1}));
  assert.equal(next([s]).date, '2026-01-03');
  assert.equal(next([s]).range[0], '2026-01-03');
});

test('snapshot accounts for a locked lesson, prerequisite and wrong answers', () => {
  const now = new Date('2026-01-01T15:00Z');
  const s = snapshot({user:{level:3}, subjects:[{id:5,object:'kanji',data:{level:3,component_subject_ids:[1]}}],
    assignments:[{data:{subject_id:1,srs_stage:3,available_at:'2026-01-01T16:00Z'}}],
    statistics:[{data:{subject_type:'kanji',meaning_incorrect:2,reading_incorrect:1}}],
  },now);
  assert.deepEqual(s.guruQueue,[{due:+now+2*day,hours:82,reviews:4,lesson:true}]);
  assert.equal(s.kanjiIncorrect,3);
});

test('missed days and errors delay a scheduled estimate', () => {
  const h = [1,2,3].map(n => ({...entry('2026-01-0'+n,3,8), reviewsCompleted:n,
    kanjiIncorrect:0, reviewAnswersByType:{kanji:n*10}}));
  h.at(-1).guruQueue = [{due:Date.parse('2026-01-04'),hours:23,reviews:2}];
  const initial = next(h).date;
  h.at(-1).kanjiIncorrect = 10;
  h[1].reviewsCompleted = 1;
  assert.ok(next(h).date > initial);
});
