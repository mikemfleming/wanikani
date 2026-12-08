import React, {useEffect, useId, useMemo, useRef, useState} from 'react';
import {axis, chartTimeline, increase} from './chart-data.js';
import {snapshotKey, snapshotLabel} from './forecast.js';

const metrics = [
  {key: 'passed', title: 'Kanji reached Guru', countLabel: 'total', note: 'Cumulative kanji that have reached Guru at least once.'},
  {key: 'lessonsCompleted', title: 'Lessons completed', countLabel: 'total', note: 'Cumulative lessons across radicals, kanji, and vocabulary.'},
  {key: 'reviewsCompleted', title: 'Review activity', countLabel: 'since previous plotted day', note: 'Bars show the increase between the latest snapshots on consecutive recorded days. They count correct and incorrect meaning and reading answers. One item can contribute two answers.'},
];
const dateLabel = new Intl.DateTimeFormat('en-US', {timeZone: 'UTC', month: 'short', day: 'numeric'});
const compactNumber = new Intl.NumberFormat('en', {notation: 'compact'});
const number = value => Number.isFinite(value) ? value.toLocaleString() : 'Unavailable';

function ChartPanel({metric, timeline, width}) {
  const id = useId();
  const [active, setActive] = useState(null);
  const {history, positions, markers, ticks} = timeline;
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
  let previousLabel = -Infinity;
  const value = values.at(-1);
  const latest = history.at(-1);

  function detail(index) {
    const when = snapshotLabel(history[index]);
    if (bars) return `${number(values[index])} review answers · ${snapshotLabel(history[index - 1])} to ${when}`;
    return `${number(values[index])} ${title.toLowerCase()} · ${when}`;
  }
  const showDetail = active !== null && Number.isFinite(values[active]);

  return <section className={`progress-chart progress-chart--${key}`} aria-labelledby={id}>
    <div className="chart-panel-heading">
      <h3 id={id}>{title}</h3>
      <div className="chart-reading">
        <strong>{number(value)}</strong> {Number.isFinite(value) && <span>{countLabel}</span>}
        {bars && Number.isFinite(latest?.[key]) && <small>{number(latest[key])} cumulative</small>}
      </div>
    </div>
    <div className="chart-plot">
    <svg viewBox={`0 0 ${width} ${height}`} role="group" aria-label={`${title} over the shared timeline`}>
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
      {hasValues ? <>
        {!bars && <path className="chart-line" d={path}/>}
        {values.map((count, index) => {
          if (!Number.isFinite(count)) return null;
          const barTop = count === 0 ? bottom - 2 : y(count);
          return <g key={snapshotKey(history[index])} className="chart-datum" tabIndex={0}
            role="img" aria-label={detail(index)}
            onPointerEnter={() => setActive(index)}
            onPointerLeave={event => { if (event.pointerType === 'mouse') setActive(null); }}
            onFocus={() => setActive(index)} onBlur={() => setActive(null)}
            onClick={() => setActive(index)}
            onKeyDown={event => { if (event.key === 'Escape') setActive(null); }}>
            {bars ? <>
              <rect className="chart-bar" x={x(index - 1)} y={barTop}
                width={x(index) - x(index - 1)} height={bottom - barTop}/>
              <rect fill="transparent" x={x(index - 1)} y={Math.min(barTop, bottom - 12)}
                width={x(index) - x(index - 1)} height={Math.max(12, bottom - barTop)}/>
            </> : <>
              <circle className="chart-point" cx={x(index)} cy={y(count)} r={active === index ? 4 : 2.5}/>
              <ellipse fill="transparent" cx={x(index)} cy={y(count)} rx={Math.min(10, (right - left) / 58)} ry="12"/>
            </>}
          </g>;
        })}
      </> :
        <text className="chart-label" x={width / 2} y={(top + bottom) / 2} textAnchor="middle">
          {bars ? 'No review intervals recorded yet' : 'No snapshots record this metric yet'}
        </text>}
      {ticks.map((time, index) => <text key={time} className="chart-label"
        x={left + (time - ticks[0]) / (ticks[2] - ticks[0]) * (right - left)} y={height - 6}
        textAnchor={['start', 'middle', 'end'][index]}>{dateLabel.format(time)}</text>)}
    </svg>
    {showDetail && <div className="chart-tooltip" aria-hidden="true"
      style={{left: `clamp(0px, calc(${100 * (bars ? (x(active - 1) + x(active)) / 2 : x(active)) / width}% - var(--tooltip-width) / 2), calc(100% - var(--tooltip-width)))`,
        top: `${100 * y(values[active]) / height}%`}}>
      {detail(active)}
    </div>}
    </div>
    <p className="chart-note">{note}</p>
  </section>;
}

export default function ProgressChart({history}) {
  const id = useId();
  const chartStack = useRef(null);
  const [width, setWidth] = useState(280);
  const timeline = useMemo(() => chartTimeline(history), [history]);
  const hasHistory = history.length > 0;
  useEffect(() => {
    const element = chartStack.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(element);
    return () => observer.disconnect();
  }, [hasHistory]);
  if (!hasHistory) return null;

  return <section className="progress-timeline" aria-labelledby={`${id}-heading`}>
    <div className="section-title"><h2 id={`${id}-heading`}>Last 30 days</h2><span>Through {dateLabel.format(timeline.ticks.at(-1))} · Central time</span></div>
    {timeline.markers.length > 0 && <p className="chart-marker-note chart-note">Dashed lines mark the first snapshot at a higher level.</p>}
    <div className="chart-stack" ref={chartStack}>
      {metrics.map(metric => <ChartPanel key={metric.key} {...{metric, timeline, width}}/>)}
    </div>
  </section>;
}
