import {readFile} from 'node:fs/promises';
import {day, forecast} from '../src/forecast.js';
import {hybridForecast} from '../src/hybrid.js';
import {dailySnapshots} from '../src/snapshot-days.js';

const file = process.argv.slice(2).find(arg => !arg.startsWith('--')) || 'public/progress.json';
const daily = dailySnapshots(JSON.parse(await readFile(file, 'utf8')));
const saved = process.argv.includes('--saved');
const history = [];
const rows = [];
const date = t => new Date(t).toISOString().slice(0,10);
for (const [time, snapshot] of daily) {
  history.push(snapshot);
  const baseline = saved ? {level: snapshot.level+1, date: snapshot.predictions?.baseline} : forecast(history).milestones[0];
  const hybrid = saved ? snapshot.predictions?.hybrid : hybridForecast(history).milestones[0];
  if (!baseline || !hybrid) continue;
  const actual = daily.find(([t,s]) => t > time && s.level === baseline.level && s.account === snapshot.account);
  if (!actual) continue;
  const error = m => m.date ? (Date.parse(m.date)-actual[0])/day : null;
  rows.push({asOf: date(time), level: baseline.level, actual: date(actual[0]),
    baseline: baseline.date, hybrid: hybrid.date, oldError: error(baseline), newError: error(hybrid)});
}
if (process.argv.includes('--daily')) console.table(rows);
const paired = rows.filter(r => r.oldError != null && r.newError != null);
console.log(paired.length, 'paired forecasts from', rows.length, 'days with observed outcomes');
function metrics(sample, key) {
  const errors = sample.map(r => r[key]);
  const average = fn => errors.reduce((sum,e) => sum+fn(e),0)/errors.length;
  return {days: errors.length, MAE: average(Math.abs).toFixed(2), bias: average(e => e).toFixed(2),
    withinOne: errors.filter(e => Math.abs(e)<=1).length};
}
for (const level of new Set([...paired.map(r => r.level), 'all'])) {
  const sample = paired.filter(r => level === 'all' || r.level === level);
  if (sample.length) console.table(['oldError','newError'].map(key => ({
    level, model: key === 'oldError' ? 'baseline' : 'hybrid', ...metrics(sample,key),
  })));
}
console.log('Latest next level', forecast(history).milestones[0]?.date, hybridForecast(history).milestones[0]);
