import React, {useEffect, useRef, useState} from 'react';
import {snapshotTime} from './forecast.js';
import {animeReward} from './anime-rewards.js';
import dancers from './anime-dancers.png';
import catDance from './anime-cat-dance.png';

const characters = ['cat', 'student', 'oni'];

export default function AnimeCelebration({history}) {
  const [reward, setReward] = useState(null);
  const observed = useRef(null);

  useEffect(() => {
    const latest = history.at(-1);
    if (!latest) return;
    const time = snapshotTime(latest);
    const key = `kanji-horizon:anime-rewards:${latest.account}`;
    if (observed.current?.key === key && observed.current.time >= time) return;
    let lastSeen = observed.current?.key === key ? observed.current.time : undefined;
    try {
      const stored = localStorage.getItem(key);
      if (stored !== null) lastSeen = Math.max(lastSeen ?? -Infinity, Number(stored));
      if (!Number.isFinite(lastSeen) || lastSeen < time) localStorage.setItem(key, String(time));
    } catch {
      // The current visit can still show a celebration if storage is unavailable.
    }
    observed.current = {key, time};
    const unlocked = animeReward(history, lastSeen);
    if (unlocked) {
      const character = unlocked.level ? 'cat-dance' : characters[Math.floor(Math.random() * characters.length)];
      setReward({...unlocked, character});
    }
  }, [history]);

  if (!reward) return null;
  const title = reward.level ? `Level ${reward.level} reached!` : 'Milestone unlocked!';

  return <aside className="anime-celebration" aria-label="Milestone celebration">
    <div role="status"><h2>{title}</h2></div>
    <button type="button" className="anime-dance-stage" aria-label="Dismiss celebration"
      onClick={() => setReward(null)}>
      <span className="anime-dance-spark anime-dance-spark--one" aria-hidden="true">✦</span>
      <span className="anime-dance-spark anime-dance-spark--two" aria-hidden="true">✧</span>
      <span className={`anime-dancer anime-dancer--${reward.character}`} aria-hidden="true"
        style={{backgroundImage: `url("${reward.character === 'cat-dance' ? catDance : dancers}")`}}/>
    </button>
  </aside>;
}
