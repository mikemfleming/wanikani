import {day} from "./forecast.js";
import {centralDay, dailySnapshots} from "./snapshot-days.js";


export function axis(values, zero = false) {
  const valid = values.filter(Number.isFinite);
  const min = valid.length ? Math.min(...valid) : 0;
  const max = valid.length ? Math.max(...valid) : 1;
  const padding = Math.max(1, (max - min) * .12);
  const lower = zero ? 0 : Math.max(0, min - padding);
  const upper = Math.max(lower + 4, max + padding);
  const raw = (upper - lower) / 4;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map(n => n * power).find(n => n >= raw && n >= 1) || 1;
  const bottom = Math.floor(lower / step) * step;
  const top = Math.ceil(upper / step) * step;
  return {min:bottom, max:top, ticks:Array.from({length:Math.round((top-bottom)/step)+1},(_,i)=>bottom+i*step)};
}
export function increase(history, index, key) {
  const current = history[index]?.[key], previous = history[index-1]?.[key];
  return Number.isFinite(current) && Number.isFinite(previous) && current >= previous ? current - previous : null;
}
// The first snapshot establishes a baseline; only later increases are level-ups.
export function levelUps(history) {
  return history.flatMap((snapshot, index) => index > 0 && snapshot.level > history[index-1].level ? [{snapshot, index}] : []);
}

// Use calendar dates as axis coordinates so daylight saving changes don't shift points.
export function chartTimeline(history, end = Date.now()) {
  const lastDay = centralDay(end) - day;
  const span = 29 * day;
  const start = lastDay - span;
  const daily = [];
  const markers = [];
  let previous;
  for (const [time, snapshot] of dailySnapshots(history, end)) {
    if (time >= start && time <= lastDay) {
      if (previous && snapshot.level > previous.level) {
        markers.push({snapshot, index: daily.length});
      }
      daily.push([time, snapshot]);
    }
    previous = snapshot;
  }
  return {
    history: daily.map(([, snapshot]) => snapshot),
    positions: daily.map(([time]) => (time - start) / span),
    markers,
    ticks: [start, start + 15 * day, lastDay],
  };
}
