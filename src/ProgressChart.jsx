import React, {useId, useState} from 'react';
import {axis, increase, levelUps} from './chart-data.js';
import {snapshotTime, snapshotKey, snapshotLabel} from './forecast.js';

const labelDate = snapshot => new Date(snapshotTime(snapshot)).toLocaleDateString('en-US', {timeZone:'America/Chicago',month:'short',day:'numeric'});
const dayKey = snapshot => new Date(snapshotTime(snapshot)).toLocaleDateString('sv-SE', {timeZone:'America/Chicago'});
const dayNumber = key => Date.parse(`${key}T00:00:00Z`) / 86400000;
const valid = value => Number.isFinite(value);

function LineChart({history, title, series, note, zero=false}) {
  const id=useId();
  const [active,setActive]=useState(null);
  const markers=levelUps(history);
  const width=800,height=340,left=64,right=series.length>2?122:series.length>1?76:32,top=markers.length?82:38,bottom=52;
  const innerWidth=width-left-right, innerHeight=height-top-bottom;
  const dailyPoints=new Map();
  history.forEach(snapshot=>{
    const key=dayKey(snapshot);
    if(!dailyPoints.has(key))dailyPoints.set(key,[]);
    dailyPoints.get(key).push(snapshot);
  });
  const days=[...dailyPoints.keys()];
  const firstDay=dayNumber(days[0]), lastDay=dayNumber(days.at(-1));
  const dayWeights=new Map(), dayOffsets=new Map();
  let totalWeight=0;
  for(let value=firstDay;value<=lastDay;value++){
    const key=new Date(value*86400000).toISOString().slice(0,10);
    dayOffsets.set(key,totalWeight);
    const weight=Math.max(1,dailyPoints.get(key)?.length||0);
    dayWeights.set(key,weight);
    totalWeight+=weight;
  }
  const x=snapshot=>{
    const key=dayKey(snapshot), points=dailyPoints.get(key), ordinal=points.indexOf(snapshot);
    const withinDay=(ordinal+.5)/points.length*dayWeights.get(key);
    return left+((dayOffsets.get(key)+withinDay)/totalWeight)*innerWidth;
  };
  const xForDay=key=>left+((dayOffsets.get(key)+dayWeights.get(key)/2)/totalWeight)*innerWidth;
  const scales=series.map(item=>axis(history.map(snapshot=>snapshot[item.key]),zero));
  const y=(snapshot,index)=>top+innerHeight*(1-(snapshot[series[index].key]-scales[index].min)/(scales[index].max-scales[index].min));
  const tickDays=[...new Set([days[0],days[Math.floor((days.length-1)/2)],days.at(-1)])];
  const lines=series.map(item=>{
    const segments=[];let segment=[];
    history.forEach(snapshot=>{
      if(valid(snapshot[item.key]))segment.push(`${x(snapshot)},${y(snapshot,series.indexOf(item))}`);
      else if(segment.length){segments.push(segment);segment=[];}
    });
    if(segment.length)segments.push(segment);
    return segments;
  });
  const detail=(snapshot,index,item)=>{
    if(!valid(snapshot[item.key]))return `${item.label}: not recorded`;
    const delta=increase(history,index,item.key);
    return `${item.label}: ${snapshot[item.key].toLocaleString()}${delta===null?'':` (+${delta} since previous snapshot)`}`;
  };
  return <section aria-labelledby={`${id}-heading`}>
   <div className="section-title"><h3 id={`${id}-heading`}>{title}</h3><span>Dates · Central</span></div>
   <figure className="progress-chart">
    <div className="chart-legend">{series.map((item,index)=><span key={item.key}><i className={`chart-key chart-series-${index}`}/>{item.label}{series.length>1?` (${index===0?'left':`right ${index}`})`:''}</span>)}</div>
    <div className="chart-level-note">Starting level: {history[0].level}{markers.length>0?' · Dashed markers show the first snapshot at a higher level.':''} · Days with more checks get more room on the timeline.</div>
    <svg viewBox={`0 0 ${width} ${height}`} aria-labelledby={`${id}-title`}>
     <title id={`${id}-title`}>{title}. Hover, focus, or tap a point for exact counts.</title>
     {scales[0].ticks.map(value=>{const yy=top+innerHeight*(1-(value-scales[0].min)/(scales[0].max-scales[0].min));return <g key={value}><line className="chart-grid" x1={left} x2={width-right} y1={yy} y2={yy}/><text className="chart-label" x={left-12} y={yy+4} textAnchor="end">{value}</text></g>;})}
     {series.slice(1).map((item,index)=>scales[index+1].ticks.map(value=>{const yy=top+innerHeight*(1-(value-scales[index+1].min)/(scales[index+1].max-scales[index+1].min));return <text key={`${item.key}-${value}`} className={`chart-label chart-axis-secondary chart-axis-series-${index+1}`} x={width-right+10+index*42} y={yy+4}>{value}</text>;}))}
     {tickDays.map(key=><text key={key} className="chart-label" x={xForDay(key)} y={height-19} textAnchor="middle">{labelDate({capturedAt:`${key}T12:00:00Z`})}</text>)}
     {markers.map(({snapshot},index)=>{
      const position=x(snapshot), close=index>0&&position-x(markers[index-1].snapshot)<90, labelY=top-14-(close?(index%3)*20:0);
      return <g key={snapshotKey(snapshot)} className="chart-level-marker"><title>{`Level ${snapshot.level} first observed ${snapshotLabel(snapshot)}. Actual level-up occurred since the previous snapshot.`}</title><line x1={position} x2={position} y1={labelY+5} y2={height-bottom}/><text x={position} y={labelY} textAnchor={position>width-right-50?'end':'start'}>Level {snapshot.level}</text></g>;
     })}
     {series.map((item,seriesIndex)=><g key={item.key} className={`chart-series-${seriesIndex}`}>
      {lines[seriesIndex].map((points,index)=>points.length>1&&<polyline key={index} className={`chart-line ${seriesIndex>0?'chart-secondary':''} chart-series-line-${seriesIndex}`} points={points.join(' ')}/>)}
      {history.map((snapshot,index)=>valid(snapshot[item.key])&&<g key={snapshotKey(snapshot)}>
       <circle className={`chart-point ${seriesIndex>0?'chart-secondary':''} chart-series-point-${seriesIndex}`} cx={x(snapshot)} cy={y(snapshot,seriesIndex)} r="4"/>
       <circle className={`chart-hit chart-series-hit-${seriesIndex}`} cx={x(snapshot)} cy={y(snapshot,seriesIndex)} r="12" tabIndex="0" role="button" aria-label={`${snapshotLabel(snapshot)}. Level ${snapshot.level}. ${detail(snapshot,index,item)}`} onMouseEnter={()=>setActive(index)} onMouseLeave={()=>setActive(null)} onFocus={()=>setActive(index)} onBlur={()=>setActive(null)} onClick={()=>setActive(index)} onKeyDown={event=>{if(event.key==='Escape')setActive(null);if(event.key==='Enter'||event.key===' '){event.preventDefault();setActive(index);}}}><title>{`${snapshotLabel(snapshot)}. Level ${snapshot.level}: ${detail(snapshot,index,item)}`}</title></circle>
      </g>)}
     </g>)}
     {active!==null&&<g className="chart-tooltip" pointerEvents="none" transform={`translate(${Math.min(width-365,Math.max(left,x(history[active])-170))},${top+8})`}>
      <rect width="330" height={57+series.length*23} rx="4"/><text x="12" y="21" fontWeight="700">{snapshotLabel(history[active])}</text><text x="12" y="44">Level {history[active].level}</text>
      {series.map((item,index)=><text key={item.key} x="12" y={67+index*23}>{item.label}: {valid(history[active][item.key])?history[active][item.key].toLocaleString():'Not recorded'}</text>)}
     </g>}
    </svg>
    <figcaption>{note}</figcaption>
   </figure>
  </section>;
}

export default function ProgressChart({history}) {
 if(!history.length)return null;
 const hasLessons=history.some(snapshot=>valid(snapshot.lessonsCompleted));
 const hasReviews=history.some(snapshot=>valid(snapshot.reviewsCompleted));
 return <LineChart history={history} title="Kanji reached Guru, lessons & reviews completed" series={[{key:'passed',label:'Kanji reached Guru'},{key:'lessonsCompleted',label:'Lessons completed'},{key:'reviewsCompleted',label:'Reviews completed'}]} note={`Cumulative totals. Each line uses its own labeled axis. Reviews count meaning and reading answers, including incorrect answers; one review item can count as two answers. Lessons include radicals, kanji, and vocabulary. Level-up markers show when a new level was first observed, not its exact unlock time.${hasLessons?'':' Lesson tracking begins with the next daily workflow run.'}${hasReviews?'':' Review tracking begins with the next daily workflow run; older totals cannot be reconstructed.'}`}/>;
}
