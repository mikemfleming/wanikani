import React, {useRef, useState} from 'react';
import {Pause, Play} from 'lucide-react';
import track from './anime-lofi.mp3';

export default function AnimeMusic() {
  const audio = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);

  async function togglePlayback() {
    const player = audio.current;
    if (!player.paused) {
      player.pause();
      return;
    }
    if (player.error) player.load();
    setFailed(false);
    try {
      await player.play();
    } catch (error) {
      if (error.name !== 'AbortError') setFailed(true);
    }
  }

  return <div className="anime-music">
    <audio ref={audio} src={track} preload="none" loop
      onPlaying={() => setPlaying(true)} onPause={() => setPlaying(false)}
      onError={() => { setPlaying(false); setFailed(true); }}/>
    <button type="button" onClick={togglePlayback} aria-label={playing ? 'Pause lo-fi music' : 'Play lo-fi music'}>
      {playing ? <Pause size={16} aria-hidden="true"/> : <Play size={16} aria-hidden="true"/>}
      <span>{playing ? 'Pause lo-fi' : 'Play lo-fi'}</span>
    </button>
    {failed && <small role="status">Music could not play. Try again.</small>}
  </div>;
}
