import { useEffect, useMemo, useState } from 'react';
import { Modal } from '../Modal';
import { pidLabel, type PCB } from '../simulation';
import { algorithms, example, sliceAt, type Algorithm, type Experiment, type Result } from './model';
import { Editor } from './Editor';
import { Timeline } from './Timeline';
import './schedule.css';

function Comparison({ results, active, select }: {
  results: Result[]; active: Algorithm; select: (key: Algorithm) => void;
}) {
  return <section className="panel comparison">
    <div className="panel-head"><h2>算法对比</h2><span className="muted text-xs">完整结果</span></div>
    <div className="compare-labels"><span>算法</span><span>平均周转时间</span><span>平均带权周转时间</span><span>超期数</span></div>
    {results.map(r => <button key={r.algorithm} className="compare-row" onClick={() => select(r.algorithm)}
      aria-label={'查看 ' + r.algorithm + ' 调度结果'} aria-pressed={r.algorithm === active}>
      <strong>{r.algorithm}</strong>
      <span>{r.averageTurnaroundTime.toFixed(2)}</span>
      <span>{r.averageWeightedTurnaroundTime.toFixed(2)}</span>
      <span>{r.missedDeadlines}</span>
    </button>)}
  </section>;
}

function Details({ result, config, clock }: { result: Result; config: Experiment; clock: number }) {
  const [tip, setTip] = useState<{ x: number; y: number; formula: string; detail: string }>();
  const active = sliceAt(result.timeline, clock);
  const used = useMemo(() => {
    const elapsed = config.processes.map(() => 0);
    for (const s of result.timeline) {
      if (s.startTime >= clock) break;
      if (s.pid !== null) elapsed[s.pid - 1] += Math.min(s.endTime, clock) - s.startTime;
    }
    return elapsed;
  }, [config, result, clock]);
  useEffect(() => { setTip(undefined); }, [result.algorithm]);
  useEffect(() => {
    if (!tip) return;
    const hide = () => setTip(undefined);
    window.addEventListener('scroll', hide, true);
    return () => window.removeEventListener('scroll', hide, true);
  }, [tip]);
  function showTip(el: HTMLElement, detail: string) {
    const rect = el.getBoundingClientRect();
    const x = Math.min(Math.max(rect.left + rect.width / 2, 150), window.innerWidth - 150);
    setTip({ x, y: rect.top, formula: '松弛度 = 截止时刻 − 当前时刻 − 剩余时间', detail });
  }
  return <section className="panel schedule-details">
    <div className="panel-head">
      <h2>进程明细</h2>
      <span className="muted text-sm">已完成 {result.processes.filter(p => p.finishTime <= clock).length} / {config.processes.length}</span>
    </div>
    <div className="overflow-x-auto">
      <table><thead><tr><th>进程</th><th>当前状态</th><th>到达时刻</th><th>已运行 / 所需</th><th>截止时刻</th>
        {result.algorithm === 'LLF' && <th>
          <span
            className="laxity-trigger"
            tabIndex={0}
            onMouseEnter={e => showTip(e.currentTarget, '剩余时间 = 所需时间 − 已运行时间')}
            onFocus={e => showTip(e.currentTarget, '剩余时间 = 所需时间 − 已运行时间')}
            onMouseLeave={() => setTip(undefined)}
            onBlur={() => setTip(undefined)}
          >当前松弛度</span>
        </th>}
        <th>完成时刻</th><th>周转时间</th><th>带权周转时间</th></tr></thead>
        <tbody>{result.processes.map((p, i) => {
          const job = config.processes[i];
          const done = p.finishTime <= clock;
          const late = p.finishTime > job.deadline;
          const state = done ? 'completed' : active?.pid === p.pid ? 'running' : job.arrivalTime <= clock ? 'ready' : 'pending';
          const remaining = job.totalTime - used[i];
          const laxity = job.deadline - clock - remaining;
          const detail = `${job.deadline} − ${clock} − (${job.totalTime} − ${used[i]}) = ${laxity}`;
          return <tr key={p.pid}>
            <td><div className="job-name"><b>{pidLabel(p.pid)}</b>{job.name}</div></td>
            <td><span className={'badge ' + state}>{{ completed: '已完成', running: '运行中', ready: '就绪', pending: '未到达' }[state]}</span></td>
            <td data-label="到达时刻">{job.arrivalTime}</td><td data-label="已运行 / 所需">{used[i]} <span className="muted">/ {job.totalTime}</span></td>
            <td data-label="截止时刻">{job.deadline}</td>
            {result.algorithm === 'LLF' && <td data-label="当前松弛度">{done || state === 'pending' ? '—' :
              <span
                className="laxity-trigger"
                tabIndex={0}
                onMouseEnter={e => showTip(e.currentTarget, detail)}
                onFocus={e => showTip(e.currentTarget, detail)}
                onMouseLeave={() => setTip(undefined)}
                onBlur={() => setTip(undefined)}
              >{laxity}</span>}</td>}
            <td data-label="完成时刻" className={late ? 'late' : ''}>{p.finishTime}{late && ' 超期'}</td>
            <td data-label="周转时间">{p.turnaroundTime}</td><td data-label="带权周转时间">{p.weightedTurnaroundTime.toFixed(2)}</td>
          </tr>;
        })}</tbody>
      </table>
    </div>
    {tip && <div className="laxity-tip" role="tooltip" style={{ left: tip.x, top: tip.y }}>
      <strong>{tip.formula}</strong>
      <span>{tip.detail}</span>
    </div>}
  </section>;
}

export function ScheduleHelp({ close }: { close: () => void }) {
  return <Modal title="进程调度说明" close={close}>
    <div className="help space-y-3">
      <p><b>配置实验</b>可添加进程或复制进程模拟中的列表。五种算法使用相同的输入，修改实验不会改变进程模拟的运行状态。</p>
      <p><b>读图与回放</b>横轴单位为 tick，色块表示 CPU 占用区间，空白时段表示空闲。点击色块定位起点，拖动滑块查看任一时刻。点击算法名称或对比表中的一行切换算法，保留回放时刻。超过 120 ticks 时，时序图分段显示，滑块仍覆盖整个实验。</p>
      <dl className="help-algorithms">
        {Object.entries(algorithms).map(([key, [name, rule]]) =>
          <div key={key}><dt>{key} · {name}</dt><dd>{rule}</dd></div>)}
      </dl>
      <p><b>调度规则</b>同时到达时按输入顺序入队。RR 时间片结束时，先接收新到达的进程，再将未完成的进程放回队尾。实时算法只在更紧急的任务出现时抢占。</p>
      <p><b>计算指标</b>周转时间 = 完成时刻 − 到达时刻。带权周转时间 = 周转时间 ÷ 所需时间。松弛度 = 截止时刻 − 当前时刻 − 剩余时间。超期进程继续执行到完成。统计指标显示本轮最终结果，状态和已运行时间随回放更新。</p>
    </div>
    <footer><button className="btn primary" onClick={close}>知道了</button></footer>
  </Modal>;
}

export function Scheduling({ source, visible, suspended }: { source: PCB[]; visible: boolean; suspended: boolean }) {
  const [config, setConfig] = useState(example);
  const [results, setResults] = useState<Result[]>([]);
  const [algorithm, setAlgorithm] = useState<Algorithm>('FCFS');
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [clock, setClock] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const result = results.find(r => r.algorithm === algorithm);
  const end = result?.timeline.at(-1)?.endTime ?? 0;
  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort('timeout'), 15000);
    async function compare() {
      try {
        const response = await fetch('/api/scheduling/compare', {
          method: 'POST', body: JSON.stringify(config), headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
        });
        const data = await response.json();
        if (!response.ok) {
          setError(data.message || '调度参数有误，请检查输入。');
          return;
        }
        if (!controller.signal.aborted) setResults(data);
      } catch {
        if (controller.signal.reason !== 'cancel') setError('无法获取调度结果，请检查后端服务并重试。');
      } finally {
        clearTimeout(timer);
      }
    }
    void compare();
    return () => { clearTimeout(timer); controller.abort('cancel'); };
  }, [config, retry]);

  useEffect(() => {
    if (!visible) setEditing(false);
    if (suspended || !visible || clock >= end) setPlaying(false);
  }, [suspended, visible, clock, end]);
  useEffect(() => {
    if (!playing || suspended || !visible || clock >= end) return;
    const id = window.setTimeout(() => setClock(clock + 1), 1000 / speed);
    return () => clearTimeout(id);
  }, [playing, suspended, visible, speed, clock, end]);
  const seek = (t: number) => { setPlaying(false); setClock(t); };
  const select = (key: Algorithm) => { setPlaying(false); setAlgorithm(key); };
  function apply(next: Experiment) {
    setEditing(false);
    setResults([]);
    setError('');
    setConfig(next);
    seek(0);
  }
  return <main className="shell scheduling" hidden={!visible}>
    <div className="toolbar">
      <div className="flex items-center gap-3">
        <h1>进程调度</h1>
        <span className={'status ' + (playing ? 'active' : '')}>{!result ? '待计算' : clock === end ? '已结束' : playing ? '回放中' : clock ? '已暂停' : '待回放'}</span>
      </div>
      <div className="controls flex gap-2.5 items-center">
        <select className="btn" aria-label="回放速度" value={speed} onChange={e => setSpeed(Number(e.target.value))}>
          {[0.5, 1, 2, 4, 8].map(n => <option key={n} value={n}>{n}×</option>)}
        </select>
        <button className="btn" onClick={() => seek(0)} disabled={!result}>重置</button>
        <button className="btn" onClick={() => seek(clock + 1)} disabled={playing || clock >= end}>单步</button>
        <button className="btn primary start" disabled={!result} onClick={() => { if (clock === end) setClock(0); setPlaying(!playing); }}>
          {playing ? '暂停回放' : clock === end ? '重新回放' : '开始回放'}
        </button>
      </div>
    </div>
    <div className="strategy-top">
      <div className="algorithm-tabs" role="group" aria-label="调度算法">
        {(Object.keys(algorithms) as Algorithm[]).map(key =>
          <button key={key} aria-pressed={algorithm === key} title={algorithms[key][0]} onClick={() => select(key)}>{key}</button>)}
      </div>
      <div className="flex items-center gap-4">
        {algorithm === 'RR' && <span className="muted text-sm">RR 时间片 {config.quantum} ticks</span>}
        <button className="btn ml-auto" onClick={() => { setPlaying(false); setEditing(true); }}>配置实验</button>
      </div>
    </div>
    {result ? <>
      <div className="schedule-grid">
        <Timeline result={result} jobs={config.processes} clock={clock} seek={seek}/>
        <Comparison results={results} active={algorithm} select={select}/>
      </div>
      <Details config={config} clock={clock} result={result}/>
    </> : <div className="panel empty">{error ? <><p>{error}</p>
      <button className="btn mx-auto mt-4" onClick={() => { setError(''); setRetry(n => n + 1); }}>重新计算</button></> : '正在计算调度时序…'}</div>}
    {editing && visible && <Editor initial={config} source={source} apply={apply} close={() => setEditing(false)}/>}
  </main>;
}
