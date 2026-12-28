import { Activity, CheckCircle2, Clock, Cpu, Layers } from 'lucide-react';
import { pidLabel, type Simulation, type PCB } from './simulation';
import { pidColor } from './theme';

type Props = {
  view: Simulation;
  inspect: (process: PCB) => void;
  showQueue: (type: 'ready' | 'blocked') => void;
};

export function ProcessKpis({ view, inspect, showQueue }: Props) {
  const { processes, ready, clock, quantum, sliceUsed } = view;
  const running = processes.find(p => p.state === 'RUNNING');
  const blockedCount = processes.filter(p => p.state === 'BLOCKED').length;
  const done = processes.filter(p => p.state === 'COMPLETED').length;
  const total = processes.length;
  const pct = total ? Math.round((done / total) * 100) : 0;
  const slicePct = quantum ? Math.min(100, Math.round((sliceUsed / quantum) * 100)) : 0;

  return (
    <section className="kpi-grid" aria-label="关键运行指标">
      <div className="kpi-card">
        <div className="kpi-head">
          <span>模拟时钟</span>
          <span className="kpi-icon"><Clock size={15} /></span>
        </div>
        <div className="kpi-value">
          {clock} <span className="kpi-unit">ticks</span>
        </div>
        <div className="kpi-sub">
          <span className="chip accent">RR · {quantum}t</span>
          {running && <span>时间片 {sliceUsed}/{quantum}</span>}
        </div>
        {running && (
          <div className="progress-track" style={{ height: 5 }}>
            <div className="progress-fill" style={{ width: slicePct + '%' }} />
          </div>
        )}
      </div>

      <div className="kpi-card">
        <div className="kpi-head">
          <span>CPU 核心</span>
          <span className="kpi-icon"><Cpu size={15} /></span>
        </div>
        {running ? (
          <>
            <button className="kpi-value hover:underline text-left" onClick={() => inspect(running)}>
              <span className="pid-dot" style={{ background: pidColor(running.pid).solid }} />
              <span className="font-mono">{pidLabel(running.pid)}</span>
            </button>
            <div className="kpi-sub">
              <span className="truncate font-medium text-[var(--secondary)]">{running.name}</span>
              <span>剩余 {running.remainingTime}t</span>
            </div>
          </>
        ) : (
          <>
            <div className="kpi-value text-[var(--muted)]">空闲</div>
            <div className="kpi-sub">当前无运行中进程</div>
          </>
        )}
      </div>

      <div className="kpi-card">
        <div className="kpi-head">
          <span>队列负载</span>
          <span className="kpi-icon"><Layers size={15} /></span>
        </div>
        <div className="kpi-value">
          {ready.length + blockedCount} <span className="kpi-unit">等待中</span>
        </div>
        <div className="kpi-sub">
          <button
            className="chip hover:border-[var(--info)] disabled:opacity-50"
            disabled={!ready.length}
            onClick={() => showQueue('ready')}
          >
            就绪 {ready.length}
          </button>
          <button
            className="chip hover:border-[var(--warn)] disabled:opacity-50"
            disabled={!blockedCount}
            onClick={() => showQueue('blocked')}
          >
            阻塞 {blockedCount}
          </button>
        </div>
      </div>

      <div className="kpi-card">
        <div className="kpi-head">
          <span>任务完成率</span>
          <span className="kpi-icon"><CheckCircle2 size={15} /></span>
        </div>
        <div className="kpi-value">
          {pct}% <span className="kpi-unit">{done} / {total}</span>
        </div>
        <div className="progress-track">
          <div className="progress-fill" style={{ width: pct + '%' }} />
        </div>
      </div>
    </section>
  );
}

export function Flow({ view, inspect, showQueue }: Props) {
  const { processes, ready, quantum, sliceUsed } = view;
  const running = processes.find(p => p.state === 'RUNNING');
  const blocked = processes.filter(p => p.state === 'BLOCKED');

  function group(items: PCB[], type: 'ready' | 'blocked') {
    if (!items.length) return <span className="muted text-xs">队列为空</span>;
    const count = items.length > 3 || items.some(p => p.pid >= 100) ? 2 : 3;
    return (
      <div className="state-chips">
        {items.slice(0, count).map(p => {
          const color = pidColor(p.pid);
          return (
            <button key={p.pid} className="state-chip" title={p.name} onClick={() => inspect(p)}
              style={{ borderColor: color.border, color: color.text, background: color.soft }}>
              <span className="pid-dot" style={{ background: color.solid }} />
              {pidLabel(p.pid)}
            </button>
          );
        })}
        {items.length > count && (
          <button className="state-chip more" aria-label="查看完整队列" onClick={() => showQueue(type)}>
            +{items.length - count}
          </button>
        )}
      </div>
    );
  }

  return (
    <section className="card">
      <div className="card-head">
        <h2 className="card-title"><Activity size={17} /> 进程状态流转图</h2>
        <div className="card-meta">
          <span className="chip accent">RR 时间片轮转 ({quantum} ticks)</span>
          <span className="muted">点击进程标签查看 PCB</span>
        </div>
      </div>
      <div className="state-diagram">
        <div className="state-node ready">
          <div className="state-node-head">
            <span className="state-node-title">就绪队列</span>
            <span className="state-node-count">{ready.length}</span>
          </div>
          {group(ready.map(pid => processes.find(p => p.pid === pid)!), 'ready')}
        </div>

        <div className="state-connector">
          <div className="state-arrow">分派</div>
          <div className="state-arrow reverse">时间片满</div>
        </div>

        <div className="state-node running">
          <div className="state-node-head">
            <span className="state-node-title">运行核心</span>
            <span className="state-node-count">{running ? `${sliceUsed}/${quantum}t` : '空闲'}</span>
          </div>
          {running ? (
            <button className="running-proc-btn" title={running.name} onClick={() => inspect(running)}>
              <span
                className="pid-tag"
                style={{
                  background: pidColor(running.pid).soft,
                  color: pidColor(running.pid).text,
                  borderColor: pidColor(running.pid).border,
                }}
              >
                <span className="pid-dot" style={{ background: pidColor(running.pid).solid }} />
                {pidLabel(running.pid)}
              </span>
              <span className="truncate font-semibold text-sm text-[var(--ink)]">{running.name}</span>
            </button>
          ) : (
            <span className="muted text-xs">CPU 暂无可运行任务</span>
          )}
        </div>

        <div className="state-connector">
          <div className="state-arrow">阻塞</div>
        </div>

        <div className="state-node blocked">
          <div className="state-node-head">
            <span className="state-node-title">阻塞队列</span>
            <span className="state-node-count">{blocked.length}</span>
          </div>
          {group(blocked, 'blocked')}
        </div>

        <div className="state-return"><span>I/O 唤醒回队</span></div>
      </div>
    </section>
  );
}
