import { pidLabel, type Simulation, type PCB } from './simulation';

type Props = { view: Simulation; inspect: (process: PCB) => void; showQueue: (type: "ready" | "blocked") => void };

export function Flow({ view, inspect, showQueue }: Props) {
  const { processes, ready, clock, quantum } = view;
  const running = processes.find(p => p.state === 'RUNNING');
  const blocked = processes.filter(p => p.state === 'BLOCKED');
  const done = processes.filter(p => p.state === 'COMPLETED').length;

  function group(items: PCB[]) {
    if (!items.length) return <span className="muted text-sm">队列为空</span>;
    const count = items.length > 3 || items.some(p => p.pid >= 100) ? 2 : 3;
    return <div className="chips flex gap-3">
      {items.slice(0, count).map(p =>
        <button key={p.pid} title={p.name} onClick={() => inspect(p)}>{pidLabel(p.pid)}</button>)}
      {items.length > count && <button className="more" aria-label="查看完整队列"
        onClick={() => showQueue(items[0].state === 'READY' ? 'ready' : 'blocked')}>+{items.length - count}</button>}
    </div>;
  }

  return <section className="panel flow">
    <div className="panel-head">
      <h2>进程状态流转</h2>
      <div className="metrics flex flex-wrap items-center">
        调度算法 <strong>RR 时间片轮转（{quantum} ticks）</strong>
        <span className="divider"/>模拟时钟 <strong>{clock}</strong> ticks
        <span className="divider"/>已完成 <strong>{done} / {processes.length}</strong>
      </div>
    </div>
    <div className="diagram">
      <div className="node ready">
        <div><h3>就绪队列 <span>({ready.length})</span></h3>
          {group(ready.map(pid => processes.find(p => p.pid === pid)!))}
        </div>
      </div>
      <div className="connector">
        <div className="arrow">调度</div><div className="arrow reverse">时间片用尽</div>
      </div>
      <div className="node running">
        <div>
          <h3>运行中</h3>
          {running ? <div className="chips flex items-center gap-2">
            <button title={running.name} onClick={() => inspect(running)}>{pidLabel(running.pid)}</button>
            <span className="truncate">{running.name}</span>
          </div> : <span className="muted text-sm">CPU 空闲</span>}
        </div>
      </div>
      <div className="connector"><div className="arrow">阻塞</div></div>
      <div className="node blocked">
        <div><h3>阻塞队列 <span>({blocked.length})</span></h3>{group(blocked)}</div>
      </div>
      <div className="return-line"><span>唤醒</span></div>
    </div>
  </section>;
}
