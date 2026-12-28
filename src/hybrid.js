import {day, forecast as paceForecast, snapshotTime} from './forecast.js';
import {centralDay} from './snapshot-days.js';

const calendar = s => s.capturedAt ? centralDay(snapshotTime(s)) : Date.parse(s.date);
const iso = time => new Date(time).toISOString().slice(0, 10);
const passed = s => s.levels.find(l => l.level === s.level)?.passed ?? 0;
const mean = values => values.reduce((sum, x) => sum + x, 0) / values.length;

// Only adjacent observed level changes give us a known start. The first
// level in the file may already be partially complete.
function levelHistory(history) {
  const starts = history.filter((s, i) => i && s.level === history[i-1].level + 1);
  const durations = [];
  for (let i = 1; i < starts.length; i++) {
    const days = (calendar(starts[i]) - calendar(starts[i-1])) / day;
    if (days > 0 && starts[i].level === starts[i-1].level + 1) durations.push(days);
  }
  return {start: starts.at(-1), durations: durations.slice(-5)};
}

function behavior(recent) {
  const last = recent.at(-1);
  const first = recent.find(s => s.lessonsCompletedByType?.kanji != null);
  const days = first && (calendar(last) - calendar(first)) / day;
  const lessons = days >= 7 ? (last.lessonsCompletedByType?.kanji - first.lessonsCompletedByType.kanji) / days : 0;
  const pairs = recent.slice(1).map((s,i) => ({s, previous: recent[i]})).filter(({s, previous}) => calendar(s)-calendar(previous) === day &&
    s.reviewsCompleted >= previous.reviewsCompleted);
  const active = pairs.filter(({s, previous}) => s.reviewsCompleted > previous.reviewsCompleted).length;
  const stats = recent.find(s => s.kanjiIncorrect != null);
  const answers = last.reviewAnswersByType?.kanji - stats?.reviewAnswersByType?.kanji;
  const mistakes = last.kanjiIncorrect - stats?.kanjiIncorrect;
  return {lessons, activity: (active + 1)/(pairs.length + 1),
    error: answers > 0 && mistakes >= 0 ? Math.min(1, mistakes / answers) : 0};
}

// Order statistics matter: only the first "needed" passes have to arrive.
function schedule(s, needed, habits) {
  const now = snapshotTime(s);
  const items = s.guruQueue ?? (s.oneReviewAway || []).map(item => ({
    due: Date.parse(item.availableAt), hours: 0, reviews: 1,
  }));
  const ordered = items.filter(item => Number.isFinite(item.due))
    .sort((a,b) => a.due - b.due);
  let lesson = 0;
  const estimates = ordered.map(item => {
    const wait = Math.max(0, (item.due - now) / day);
    const queue = item.lesson && habits.lessons > 0 ? Math.floor(lesson++ / habits.lessons) : 0;
    const earliest = wait + item.hours / 24;
    const delay = item.reviews * ((1 / habits.activity - 1) / 2 + habits.error);
    return {earliest, expected: Math.max(wait, queue) + item.hours / 24 + delay};
  });
  const nth = key => estimates.map(x => x[key]).sort((a,b) => a-b)[needed-1];
  // A legacy stage-four list is incomplete. Other items still need at
  // least the final review interval, but their exact due times are unknown.
  let earliest = nth('earliest');
  if (!s.guruQueue && s.oneReviewAway) {
    const finalInterval = (s.level <= 2 ? 23 : 47) / 24;
    earliest = Math.min(earliest ?? Infinity, finalInterval);
  }
  const floor = earliest == null ? 0 : (centralDay(now + earliest * day) - calendar(s)) / day;
  return {floor, expected: nth('expected')};
}

export function hybridForecast(history) {
  const latest = history.at(-1);
  if (!latest) return paceForecast([]);
  const series = history.filter(s => s.account === latest.account);
  const base = paceForecast(series);
  const next = base.milestones[0];
  if (!next || !next.remaining) return base;
  const today = calendar(latest);
  const recent = series.filter(s => today - calendar(s) <= 28 * day);
  const habits = behavior(recent);
  const {start, durations} = levelHistory(series);
  const typical = durations.length ? mean(durations) : null;
  const age = start ? (today - calendar(start)) / day : 0;
  const first = recent.find(s => s.level === latest.level) ?? latest;
  const elapsed = (today - calendar(first)) / day;
  // Give the rolling pace one week of weight while current-level data builds.
  const rate = (passed(latest) - passed(first) + 7 * base.rate) / (elapsed + 7);
  const timing = schedule(latest, next.remaining, habits);
  const estimates = [];
  if (rate > 0) {
    const startup = start && !passed(latest) ? Math.max(0, 3.5 - age) : 0;
    estimates.push(startup + next.remaining / rate);
  }
  if (typical && start) estimates.push(Math.max(1, typical - age));
  if (timing.expected != null) estimates.push(timing.expected);
  if (!estimates.length) return base;

  const floor = Math.max(1, timing.floor);
  const days = Math.max(floor, Math.round(mean(estimates)));
  const spread = Math.max(1, Math.ceil(days * .2), ...estimates.map(x => Math.ceil(Math.abs(x-days))));
  const date = n => iso(today + n * day);
  next.date = date(days);
  next.range = [date(Math.max(floor, days-spread)), date(days+spread)];
  let offset = days;
  for (const [i, milestone] of base.milestones.entries()) {
    if (!i) continue;
    const count = milestone.remaining - base.milestones[i-1].remaining;
    const pace = base.rate > 0 ? count / base.rate : typical;
    if (!pace) break;
    offset += typical ? (typical + pace)/2 : pace;
    milestone.date = date(Math.ceil(offset));
  }
  return base;
}
