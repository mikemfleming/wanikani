import {day} from './forecast.js';
import {increase} from './chart-data.js';
import {centralDay} from './snapshot-days.js';

const summaryMetrics = [
  {key: 'passed', title: 'Kanji reached Guru'},
  {key: 'lessonsCompleted', title: 'Lessons completed'},
  {key: 'reviewsCompleted', title: 'Review answers'},
];

function summarizeWindow(values) {
  const known = values.filter(Number.isFinite);
  const coverage = known.length;
  const gain = coverage ? known.reduce((sum, value) => sum + value, 0) : null;
  return {coverage, gain, average: coverage ? gain / coverage : null};
}

export function snapshotSummary(daily, now = Date.now()) {
  const history = daily.map(([, snapshot]) => snapshot);
  const indexes = new Map(daily.map(([date], index) => [date, index]));
  const today = centralDay(now);
  const comparisonDates = Array.from({length: 21}, (_, index) => today - (21 - index) * day);

  function dailyGain(date, key) {
    const index = indexes.get(date);
    if (index === undefined || daily[index - 1]?.[0] !== date - day) return null;
    return increase(history, index, key);
  }

  const metrics = summaryMetrics.map(({key, title}) => {
    const comparison = comparisonDates.map(date => dailyGain(date, key));
    const values = comparison.slice(-7);
    return {key, title, values, recent: summarizeWindow(values.slice(-3)),
      week: summarizeWindow(values), threeWeeks: summarizeWindow(comparison)};
  });

  return {dates: comparisonDates.slice(-7), metrics};
}
