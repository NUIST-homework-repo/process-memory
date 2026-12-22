import { useMemo } from 'react';
import { pidLabel } from '../simulation';
import { algorithms, sliceAt, sliceIndex, type Job, type Result } from './model';

type Props = {
  result: Result;
  jobs: Job[];
  clock: number;
  seek: (time: number) => void;
};

export function Timeline({ result, jobs, clock, seek }: Props) {
  const slices = result.timeline;
  const end = slices[slices.length - 1].endTime;
  const current = sliceAt(slices, clock);
  // 长实验只绘制当前窗口，避免每个时间片都生成一个按钮。
  const pageSize = end > 120 ? 60 : end;
  const from = Math.floor(Math.min(clock, end - 1) / pageSize) * pageSize;
  const to = Math.min(from + pageSize, end);
  const span = to - from;
  const interval = Math.ceil(span / (to >= 10000 ? 4 : to >= 100 ? 6 : 10));
  const ticks = [from];
  for (let t = from + interval; t <= to - interval; t += interval) ticks.push(t);
  ticks.push(to);
  const rows = useMemo(() => {
    const lanes = jobs.map(() => [] as typeof slices);
    for (let i = sliceIndex(slices, from); i < slices.length && slices[i].startTime < to; i++) {
      const slice = slices[i];
      if (slice.pid != null) lanes[slice.pid - 1].push(slice);
    }
    return lanes;
  }, [slices, jobs, from, to]);
  const pos = (time: number) => (time - from) / span * 100 + '%';
  return <section className="panel gantt">
    <div className="panel-head">
      <h2>{algorithms[result.algorithm][0]}时序图</h2>
      <div className="metrics flex items-center">模拟时钟 <strong>{clock} / {end}</strong> ticks</div>
    </div>
    <div className="plot-scroll">
      <div className="plot">
        <div className="guides">
          {ticks.map(t => <i key={t} style={{ left: pos(t) }}><span>{t}</span></i>)}
          <div className="playhead" style={{ left: pos(clock) }}/>
        </div>
        {jobs.map((job, i) => <div key={i} className={'lane' + (current?.pid === i + 1 ? ' now' : '')}>
          <span className="lane-pid">{pidLabel(i + 1)}</span>
          <div className="lane-bars">
            {rows[i].map(slice => {
              const start = Math.max(slice.startTime, from);
              const duration = Math.min(slice.endTime, to) - start;
              const label = pidLabel(i + 1) + ' · ' + job.name + '　' + slice.startTime + ' – ' + slice.endTime + ' ticks';
              return <button key={slice.startTime} title={label} aria-label={label} onClick={() => seek(slice.startTime)}
                style={{ left: pos(start), width: duration / span * 100 + '%' }}
                className={current === slice ? 'live' : ''}>
                {duration / span > 0.075 && duration === slice.endTime - slice.startTime && duration}
              </button>;
            })}
          </div>
        </div>)}
      </div>
    </div>
    <div className="scrub">
      {span < end && <div className="window-controls">
        <button className="link" disabled={from === 0} onClick={() => seek(Math.max(0, from - pageSize))}>上一段</button>
        <span className="muted">{from} – {to}</span>
        <button className="link" disabled={to === end} onClick={() => seek(to)}>下一段</button>
      </div>}
      <input aria-label="调度回放时刻" type="range" min="0" max={end} value={clock} onChange={e => seek(Number(e.target.value))}/>
      <div className="play-caption">
        <span>{current ? <>{current.pid == null ? 'CPU 空闲' : pidLabel(current.pid) + ' · ' + jobs[current.pid - 1].name}
          <span className="muted">　T = {current.startTime} – {current.endTime}</span></> : '全部进程已完成'}</span>
        {current?.pid === null && <button className="link" onClick={() => seek(current.endTime)}>跳过空闲</button>}
        <button className="link" onClick={() => seek(end)} disabled={clock === end}>跳至结束</button>
      </div>
    </div>
  </section>;
}
