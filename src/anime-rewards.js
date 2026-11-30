import {levelUps} from './chart-data.js';
import {snapshotTime} from './forecast.js';

function crossed(previous, current, step) {
  return Number.isFinite(previous) && Number.isFinite(current) &&
    Math.floor(current / step) > Math.floor(previous / step);
}

export function animeReward(history, lastSeen) {
  const levels = levelUps(history);
  if (!Number.isFinite(lastSeen)) {
    const latestLevelUp = levels.at(-1);
    return latestLevelUp ? {level: latestLevelUp.snapshot.level} : null;
  }

  const levelUp = levels.findLast(({snapshot}) => snapshotTime(snapshot) > lastSeen);
  if (levelUp) return {level: levelUp.snapshot.level};

  const unlocked = history.some((snapshot, index) => {
    if (index === 0 || snapshotTime(snapshot) <= lastSeen) return false;
    const previous = history[index - 1];
    return crossed(previous.passed, snapshot.passed, 25) ||
      crossed(previous.lessonsCompleted, snapshot.lessonsCompleted, 50) ||
      crossed(previous.reviewsCompleted, snapshot.reviewsCompleted, 500);
  });
  return unlocked ? {} : null;
}
