import React, {useEffect, useId, useMemo, useRef, useState} from 'react';
import {axis, chartTimeline, increase, levelUps, nearestSnapshot} from './chart-data.js';
import {snapshotKey, snapshotLabel} from './forecast.js';

const metrics = [
  {key: 'passed', title: 'Kanji reached Guru', countLabel: 'total', note: 'Cumulative kanji that have reached Guru at least once.'},
  {key: 'lessonsCompleted', title: 'Lessons completed', countLabel: 'total', note: 'Cumulative lessons across radicals, kanji, and vocabulary.'},
  {key: 'reviewsCompleted', title: 'Review activity', countLabel: 'since previous snapshot', note: 'Bars span the interval between checks. They count correct and incorrect meaning and reading answers. One item can contribute two answers.'},
];
const dateLabel = new Intl.DateTimeFormat('en-US', {timeZone: 'America/Chicago', month: 'short', day: 'numeric'});
const compactNumber = new Intl.NumberFormat('en', {notation: 'compact'});
const number = value => Number.isFinite(value) ? value.toLocaleString() : 'Unavailable';

function ChartPanel({metric, timeline, width, selected, onSelect}) {
  const id = useId();
  const {history, positions, markers} = timeline;
  const {key, title, countLabel, note} = metric;
  const bars = key === 'reviewsCompleted';
  const values = history.map((snapshot, index) => bars ? increase(history, index, key) : snapshot[key]);
  const hasValues = values.some(Number.isFinite);
  const scale = axis(values, bars);
  const height = key === 'passed' ? 200 : 164;
  const left = 47, right = width - 15, top = 23, bottom = height - 27;
  const x = index => left + positions[index] * (right - left);
  const y = value => bottom - (value - scale.min) / (scale.max - scale.min) * (bottom - top);
  const path = values.reduce((points, value, index) => {
    if (Number.isFinite(value)) points.push(`${Number.isFinite(values[index - 1]) ? 'L' : 'M'}${x(index)} ${y(value)}`);
    return points;
  }, []).join(' ');
  const dateAt = index => {
    const snapshot = history[index];
    return dateLabel.format(new Date(snapshot.capturedAt || `${snapshot.date}T12:00:00Z`));
  };
  const last = history.length - 1;
  const middle = nearestSnapshot(positions, .5);
  const ticks = dateAt(0) === dateAt(last) ? [0] : [0, last];
  if (positions[middle] > .27 && positions[middle] < .73 &&
      dateAt(middle) !== dateAt(0) && dateAt(middle) !== dateAt(last)) ticks.splice(1, 0, middle);
  let previousLabel = -Infinity;
  const value = values[selected];

  function selectFromPlot(event) {
    const rect = event.currentTarget.getBoundingClientRect();
    const plotX = (event.clientX - rect.left) * width / rect.width;
    const position = (plotX - left) / (right - left);
    const interval = bars ? positions.findIndex((end, index) =>
      Number.isFinite(values[index]) && position > positions[index - 1] && position <= end) : -1;
    onSelect(interval >= 0 ? interval : nearestSnapshot(positions, position));
  }

  return <section className={`progress-chart progress-chart--${key}`} aria-labelledby={id}>
    <div className="chart-panel-heading">
      <h3 id={id}>{title}</h3>
      <div className="chart-reading">
        <strong>{number(value)}</strong> {Number.isFinite(value) && <span>{countLabel}</span>}
        {bars && Number.isFinite(history[selected][key]) && <small>{number(history[selected][key])} cumulative</small>}
      </div>
    </div>
    <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${title} over the shared timeline`} onClick={selectFromPlot}>
      <title>{title}</title>
      {hasValues && scale.ticks.map((tick, index) => (scale.ticks.length <= 5 || index % 2 === 0) &&
        <g key={tick}>
          <line className="chart-grid" x1={left} x2={right} y1={y(tick)} y2={y(tick)}/>
          <text className="chart-label" x={left - 7} y={y(tick)} dominantBaseline="central" textAnchor="end">
            {compactNumber.format(tick)}
          </text>
        </g>)}
      {markers.map(({snapshot, index}) => {
        const labelX = Math.min(x(index), right - 51);
        const showLabel = labelX - previousLabel >= 56;
        if (showLabel) previousLabel = labelX;
        return <g className="chart-level-marker" key={snapshotKey(snapshot)}>
          <title>Level {snapshot.level} first observed {snapshotLabel(snapshot)}</title>
          <line x1={x(index)} x2={x(index)} y1={top} y2={bottom}/>
          {showLabel && <text x={labelX} y={14}>Level {snapshot.level}</text>}
        </g>;
      })}
      {hasValues ? bars ? values.map((count, index) => Number.isFinite(count) &&
        <rect key={snapshotKey(history[index])} className="chart-bar" x={x(index - 1)} y={count === 0 ? bottom - 2 : y(count)}
          width={Math.max(0, x(index) - x(index - 1))} height={count === 0 ? 2 : bottom - y(count)}/>) :
        <>
          <path className="chart-line" d={path}/>
          {values.map((count, index) => Number.isFinite(count) && (history.length <= 80 ||
            (!Number.isFinite(values[index - 1]) && !Number.isFinite(values[index + 1]))) &&
            <circle key={snapshotKey(history[index])} className="chart-point" cx={x(index)} cy={y(count)} r="2.5"/>)}
        </> :
        <text className="chart-label" x={width / 2} y={(top + bottom) / 2} textAnchor="middle">
          {bars ? 'No review intervals recorded yet' : 'No snapshots record this metric yet'}
        </text>}
      <line className="chart-selection" x1={x(selected)} x2={x(selected)} y1={top} y2={bottom}/>
      {Number.isFinite(value) && <circle className="chart-point" cx={x(selected)} cy={y(value)} r="5"/>}
      {ticks.map((index, tickIndex) => <text key={index} className="chart-label"
        x={tickIndex === 0 ? left : index === last ? right : x(index)} y={height - 6}
        textAnchor={tickIndex === 0 ? 'start' : index === last ? 'end' : 'middle'}>{dateAt(index)}</text>)}
    </svg>
    <p className="chart-note">{note}</p>
  </section>;
}

export default function ProgressChart({history}) {
  const id = useId();
  const chartStack = useRef(null);
  const [width, setWidth] = useState(280);
  const [selection, setSelection] = useState(null);
  const timeline = useMemo(() => ({
    history, positions: chartTimeline(history), markers: levelUps(history),
  }), [history]);
  const last = history.length - 1;
  const selected = Math.min(selection ?? last, last);
  const snapshot = history[selected];
  const hasHistory = last >= 0;
  useEffect(() => {
    const element = chartStack.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(element);
    return () => observer.disconnect();
  }, [hasHistory]);
  if (!snapshot) return null;

  const observed = timeline.markers.some(marker => marker.index === selected);
  const start = selected === 0 ? ' · Starting level' : observed ? ' · First observed at this level' : '';
  const label = `${snapshotLabel(snapshot)} · Level ${snapshot.level}${start}`;
  const select = index => setSelection(Math.min(last, Math.max(0, index)));
  return <section className="progress-timeline" aria-labelledby={`${id}-heading`}>
    <div className="section-title"><h2 id={`${id}-heading`}>Progress over time</h2><span>Central time</span></div>
    <div className="chart-controls">
      <div className="chart-stepper">
        <button type="button" aria-label="Previous snapshot" disabled={selected === 0} onClick={() => select(selected - 1)}>‹</button>
        <div className="chart-scrubber">
          <label htmlFor={`${id}-snapshot`}>Selected snapshot</label>
          <input id={`${id}-snapshot`} type="range" min="0" max={last} value={selected} disabled={last === 0}
            aria-valuetext={`${label}. ${number(snapshot.passed)} Guru kanji. ${number(snapshot.lessonsCompleted)} lessons. Review answers since previous snapshot: ${number(increase(history, selected, "reviewsCompleted"))}.`} onChange={event => select(Number(event.target.value))}/>
        </div>
        <button type="button" aria-label="Next snapshot" disabled={selected === last} onClick={() => select(selected + 1)}>›</button>
      </div>
      <p className="chart-snapshot" role="status">{label}</p>
      {timeline.markers.length > 0 && <p className="chart-note">Dashed lines mark the first snapshot at a higher level.</p>}
    </div>
    <div className="chart-stack" ref={chartStack}>
      {metrics.map(metric => <ChartPanel key={metric.key} {...{metric, timeline, width, selected}} onSelect={select}/>)}
    </div>
  </section>;
}
