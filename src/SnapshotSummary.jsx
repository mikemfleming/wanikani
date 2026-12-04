import React from 'react';
import {snapshotSummary} from './snapshot-summary.js';

const dateLabel = new Intl.DateTimeFormat(undefined, {timeZone: 'UTC', month: 'short', day: 'numeric'});
const decimal = new Intl.NumberFormat(undefined, {maximumFractionDigits: 1});
const count = value => Number.isFinite(value) ? value.toLocaleString() : '—';

function PaceCell({length, stats, max}) {
  return <td>
    <strong className="snapshot-pace-value">{stats.average === null ? '—' : decimal.format(stats.average)}</strong>
    <div className="snapshot-pace-track" aria-hidden="true">
      {stats.average !== null && <span style={{width: `${max ? 100 * stats.average / max : 0}%`}}/>}
    </div>
    {stats.gain !== null && <span className="snapshot-pace-total">{count(stats.gain)} total</span>}
    {stats.coverage < length && <span className="snapshot-pace-coverage">{stats.coverage}/{length} days recorded</span>}
  </td>;
}

export default function SnapshotSummary({daily}) {
  const {dates, metrics} = snapshotSummary(daily);

  return <>
    <div className="section-title snapshot-heading">
      <h3 id="recent-study-activity">Recent study activity</h3>
      <span>Through {dateLabel.format(dates.at(-1))} · Central time</span>
    </div>
    <div className="progress-chart snapshot-pace-panel">
      <table className="snapshot-pace" aria-labelledby="recent-study-activity">
        <thead>
          <tr><th scope="col">Daily average</th><th scope="col">Last 3 days</th><th scope="col">Last 7 days</th><th scope="col">Last 21 days</th></tr>
        </thead>
        <tbody>
          {metrics.map(metric => {
            const max = Math.max(metric.recent.average, metric.week.average, metric.threeWeeks.average);
            return <tr key={metric.key} className={`progress-chart--${metric.key}`}>
              <th scope="row">{metric.title}</th>
              <PaceCell length={3} stats={metric.recent} max={max}/>
              <PaceCell length={7} stats={metric.week} max={max}/>
              <PaceCell length={21} stats={metric.threeWeeks} max={max}/>
            </tr>;
          })}
        </tbody>
      </table>
      <p className="snapshot-caption">Bars compare daily pace within each row. Averages use recorded days.</p>
    </div>
  </>;
}
