import {snapshotTime} from './forecast.js';

const centralDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit',
});

// UTC midnight is a calendar coordinate, independent of the length of a Central day.
export const centralDay = time => Date.parse(centralDate.format(time));

export function dailySnapshots(history, end = Infinity) {
  const latest = new Map();
  for (const snapshot of history) {
    const time = snapshotTime(snapshot);
    if (time > end) continue;
    const date = snapshot.capturedAt ? centralDay(time) : Date.parse(snapshot.date);
    const previous = latest.get(date);
    if (!previous || time >= snapshotTime(previous)) latest.set(date, snapshot);
  }
  return [...latest].sort(([a], [b]) => a - b);
}
