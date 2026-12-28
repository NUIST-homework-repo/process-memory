import { BarChart3 } from 'lucide-react';
import { useMemo } from 'react';
import { pidLabel } from '../simulation';
import { pidColor } from '../theme';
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
  // 长实验仅渲染当前窗口，避免大量 DOM 节点影响拖动流畅度。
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

  const pos = (time: number) => ((time - from) / span) * 100 + '%';

  return (
    <section className="card">
      <div className="card-head">
        <h2 className="card-title"><BarChart3 size={17} /> {algorithms[result.algorithm][0]} · 执行甘特图</h2>
        <div className="card-meta">
          <span className="chip accent">T = {clock} / {end} ticks</span>
        </div>
      </div>

      <div className="gantt-scroll">
        <div className="gantt-plot">
          <div className="gantt-guides">
            {ticks.map(t => (
              <i key={t} style={{ left: pos(t) }}><span>{t}</span></i>
            ))}
            <div className="gantt-playhead" style={{ left: pos(clock) }}>
              <span className="gantt-playhead-tag">T={clock}</span>
            </div>
          </div>

          {jobs.map((job, i) => {
            const color = pidColor(i + 1);
            return (
              <div key={i} className={'gantt-lane' + (current?.pid === i + 1 ? ' now' : '')}>
                <div className="gantt-label" title={pidLabel(i + 1) + ' · ' + job.name}>
                  <span className="pid-tag" style={{ background: color.soft, color: color.text, borderColor: color.border }}>
                    {pidLabel(i + 1)}
                  </span>
                  <span className="gantt-label-name">{job.name}</span>
                </div>
                <div className="gantt-bars">
                  {rows[i].map(slice => {
                    const start = Math.max(slice.startTime, from);
                    const duration = Math.min(slice.endTime, to) - start;
                    const label = pidLabel(i + 1) + ' · ' + job.name + '　' + slice.startTime + ' – ' + slice.endTime + ' ticks';
                    return (
                      <button
                        key={slice.startTime}
                        title={label}
                        aria-label={label}
                        onClick={() => seek(slice.startTime)}
                        style={{
                          left: pos(start),
                          width: (duration / span) * 100 + '%',
                          background: color.solid,
                        }}
                        className={'gantt-slice' + (current === slice ? ' live' : '')}
                      >
                        {duration / span > 0.065 && duration === slice.endTime - slice.startTime && duration}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="gantt-scrub">
        {span < end && (
          <div className="window-controls">
            <button className="link" disabled={from === 0} onClick={() => seek(Math.max(0, from - pageSize))}>← 上一段</button>
            <span className="muted font-mono">{from} – {to} ticks</span>
            <button className="link" disabled={to === end} onClick={() => seek(to)}>下一段 →</button>
          </div>
        )}
        <input
          aria-label="调度回放时刻"
          type="range"
          min="0"
          max={end}
          value={clock}
          onChange={e => seek(Number(e.target.value))}
        />
        <div className="gantt-caption">
          <div className="flex items-center gap-2 flex-wrap">
            {current ? (
              current.pid == null ? (
                <span className="chip">CPU 空闲 · T = {current.startTime}–{current.endTime}</span>
              ) : (
                <>
                  <span
                    className="pid-tag"
                    style={{
                      background: pidColor(current.pid).soft,
                      color: pidColor(current.pid).text,
                      borderColor: pidColor(current.pid).border,
                    }}
                  >
                    {pidLabel(current.pid)}
                  </span>
                  <span className="font-semibold text-sm">{jobs[current.pid - 1].name}</span>
                  <span className="muted text-xs font-mono">T = {current.startTime} – {current.endTime}</span>
                </>
              )
            ) : (
              <span className="chip ok">全部进程已完成</span>
            )}
          </div>
          <div className="flex items-center gap-4">
            {current?.pid === null && (
              <button className="link" onClick={() => seek(current.endTime)}>跳过空闲</button>
            )}
            <button className="link" onClick={() => seek(end)} disabled={clock === end}>跳至结束</button>
          </div>
        </div>
      </div>
    </section>
  );
}
