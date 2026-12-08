import test from 'node:test';
import assert from 'node:assert/strict';
import {axis,chartTimeline,increase} from '../src/chart-data.js';
test('Guru axis fits recorded range with whole-number ticks',()=>{
 const scale=axis([89,91,97]);assert.ok(scale.min>0);assert.ok(scale.min<=89);assert.ok(scale.max>=97);assert.ok(scale.max-scale.min<=20);assert.ok(scale.ticks.every(Number.isInteger));
});
test('constant and empty series still have a usable range; review axis starts at zero',()=>{
 for(const values of [[],[0],[91,91]]){const s=axis(values);assert.ok(s.max>s.min);assert.ok(s.ticks.every(Number.isFinite))}
 assert.equal(axis([20,50],true).min,0);
});
test('missing historical fields and decreases have no inferred positive increase',()=>{
 assert.equal(increase([{}, {lessonsCompleted:100}],1,'lessonsCompleted'),null);
 assert.equal(increase([{lessonsCompleted:100},{lessonsCompleted:10}],1,'lessonsCompleted'),null);
 assert.equal(increase([{passed:89},{passed:91}],1,'passed'),2);
});
test('level markers exclude the starting baseline and repeated levels, and preserve skipped-level observations',async()=>{
 const {levelUps}=await import('../src/chart-data.js');
 assert.deepEqual(levelUps([]),[]);
 const history=[{level:4},{level:4},{level:5},{level:5},{level:7}];
 assert.deepEqual(levelUps(history).map(m=>[m.index,m.snapshot.level]),[[2,5],[4,7]]);
 assert.deepEqual(levelUps([{level:5},{level:4}]),[]);
});

test('the 30-day timeline ends yesterday in Central time and preserves level-up context', () => {
  const history = [
    {date: '2026-10-31', level: 4},
    {date: '2026-11-01', level: 5},
    {capturedAt: '2026-11-02T05:59:00Z', level: 5},
    {capturedAt: '2026-11-02T06:01:00Z', level: 5},
    {capturedAt: '2026-11-30T22:00:00Z', level: 6},
    {capturedAt: '2026-12-01T06:00:00Z', level: 7},
  ];
  const end = Date.parse('2026-12-01T06:01:00Z');
  const timeline = chartTimeline(history, end);
  assert.deepEqual(timeline.history, history.slice(2, 5));
  assert.deepEqual(timeline.positions, [0, 1 / 29, 1]);
  assert.deepEqual(timeline.markers, [{index: 0, snapshot: history[2]}, {index: 2, snapshot: history[4]}]);
  assert.deepEqual(timeline.ticks.map(time => new Date(time).toISOString().slice(0, 10)),
    ['2026-11-01', '2026-11-16', '2026-11-30']);
  assert.deepEqual(chartTimeline(history, Date.parse('2027-02-01')).history, []);
});

test('review intervals distinguish zero answers from a missing or decreasing total', () => {
  const history = [undefined, 10, 10, 14, undefined, 20, 4].map(reviewsCompleted => ({reviewsCompleted}));
  assert.deepEqual(history.map((_, index) => increase(history, index, 'reviewsCompleted')),
    [null, null, 0, 4, null, null, null]);
});
