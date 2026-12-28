import { Pause, Play, RotateCcw, Settings2, StepForward, Trophy, TableProperties } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { FormulaTip } from '../FormulaTip';
import { Modal } from '../Modal';
import { pidLabel, type PCB } from '../simulation';
import { pidColor } from '../theme';
import { algorithms, example, sliceAt, type Algorithm, type Experiment, type Result } from './model';
import { Editor } from './Editor';
import { Timeline } from './Timeline';
import './schedule.css';

function Comparison({ results, active, select }: {
  results: Result[]; active: Algorithm; select: (key: Algorithm) => void;
}) {
  const maxTurn = Math.max(...results.map(r => r.averageTurnaroundTime), 1);
  const minTurn = Math.min(...results.map(r => r.averageTurnaroundTime));
  const maxWeighted = Math.max(...results.map(r => r.averageWeightedTurnaroundTime), 1);
  const minWeighted = Math.min(...results.map(r => r.averageWeightedTurnaroundTime));

  return (
    <section className="card">
      <div className="card-head">
        <h2 className="card-title"><Trophy size={17} /> 五种算法横向对比</h2>
        <span className="muted text-xs">点击任意行切换甘特图，保留当前回放时刻</span>
      </div>
      <div className="compare-grid">
        <div className="compare-header">
          <span>算法</span>
          <span>平均周转时间</span>
          <span>平均带权周转时间</span>
          <span className="text-right">超期数</span>
        </div>
        {results.map(r => {
          const isBestTurn = Math.abs(r.averageTurnaroundTime - minTurn) < 1e-6;
          const isBestWeighted = Math.abs(r.averageWeightedTurnaroundTime - minWeighted) < 1e-6;
          return (
            <button
              key={r.algorithm}
              className="compare-item"
              onClick={() => select(r.algorithm)}
              aria-label={'查看 ' + r.algorithm + ' 调度结果'}
              aria-pressed={r.algorithm === active}
            >
              <div className="flex flex-col">
                <strong className="text-sm text-[var(--ink)]">{r.algorithm}</strong>
                <span className="text-xs muted">{algorithms[r.algorithm][0]}</span>
              </div>
              <div className="compare-metric">
                <div className="compare-bar-track">
                  <div
                    className={'compare-bar-fill' + (isBestTurn ? ' best' : '')}
                    style={{ width: Math.max(8, (r.averageTurnaroundTime / maxTurn) * 100) + '%' }}
                  />
                </div>
                <span className="compare-val">{r.averageTurnaroundTime.toFixed(2)}</span>
              </div>
              <div className="compare-metric">
                <div className="compare-bar-track">
                  <div
                    className={'compare-bar-fill' + (isBestWeighted ? ' best' : '')}
                    style={{ width: Math.max(8, (r.averageWeightedTurnaroundTime / maxWeighted) * 100) + '%' }}
                  />
                </div>
                <span className="compare-val">{r.averageWeightedTurnaroundTime.toFixed(2)}</span>
              </div>
              <div className="text-right">
                <span className={'chip ' + (r.missedDeadlines > 0 ? 'danger' : 'ok')}>
                  {r.missedDeadlines > 0 ? `超期 ${r.missedDeadlines}` : '全部按期'}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}

function Details({ result, config, clock }: { result: Result; config: Experiment; clock: number }) {
  const active = sliceAt(result.timeline, clock);
  const used = useMemo(() => {
    const elapsed = config.processes.map(() => 0);
    for (const s of result.timeline) {
      if (s.startTime >= clock) break;
      if (s.pid !== null) elapsed[s.pid - 1] += Math.min(s.endTime, clock) - s.startTime;
    }
    return elapsed;
  }, [config, result, clock]);

  return (
    <section className="card schedule-details">
      <div className="card-head">
        <h2 className="card-title"><TableProperties size={17} /> 进程调度明细</h2>
        <span className="chip">已完成 {result.processes.filter(p => p.finishTime <= clock).length} / {config.processes.length}</span>
      </div>
      <div className="overflow-x-auto">
        <table>
          <thead>
            <tr>
              <th>进程</th>
              <th>当前状态</th>
              <th>到达时刻</th>
              <th>已运行 / 所需</th>
              <th>截止时刻</th>
              {result.algorithm === 'LLF' && (
                <th>
                  <FormulaTip formula="松弛度 = 截止时刻 − 当前时刻 − 剩余时间" detail="剩余时间 = 所需时间 − 已运行时间">
                    当前松弛度
                  </FormulaTip>
                </th>
              )}
              <th>完成时刻</th>
              <th>周转时间</th>
              <th>带权周转时间</th>
            </tr>
          </thead>
          <tbody>
            {result.processes.map((p, i) => {
              const job = config.processes[i];
              const done = p.finishTime <= clock;
              const late = p.finishTime > job.deadline;
              const state = done ? 'completed' : active?.pid === p.pid ? 'running' : job.arrivalTime <= clock ? 'ready' : 'pending';
              const remaining = job.totalTime - used[i];
              const laxity = job.deadline - clock - remaining;
              const detail = `${job.deadline} − ${clock} − (${job.totalTime} − ${used[i]}) = ${laxity}`;
              const color = pidColor(p.pid);
              const pct = Math.min(100, Math.round((used[i] / job.totalTime) * 100));
              return (
                <tr key={p.pid}>
                  <td>
                    <div className="flex items-center gap-2">
                      <span className="pid-tag" style={{ background: color.soft, color: color.text, borderColor: color.border }}>
                        {pidLabel(p.pid)}
                      </span>
                      <span className="font-medium truncate max-w-[140px]">{job.name}</span>
                    </div>
                  </td>
                  <td>
                    <span className={'badge ' + state}>
                      {{ completed: '已完成', running: '运行中', ready: '就绪', pending: '未到达' }[state]}
                    </span>
                  </td>
                  <td data-label="到达时刻">T = {job.arrivalTime}</td>
                  <td data-label="已运行 / 所需">
                    <div className="progress-cell">
                      <div className="progress-track">
                        <div className="progress-fill" style={{ width: pct + '%', background: color.solid }} />
                      </div>
                      <span className="text-xs font-medium whitespace-nowrap">{used[i]}/{job.totalTime}</span>
                    </div>
                  </td>
                  <td data-label="截止时刻">T = {job.deadline}</td>
                  {result.algorithm === 'LLF' && (
                    <td data-label="当前松弛度">
                      {done || state === 'pending' ? '—' : (
                        <FormulaTip formula="松弛度 = 截止时刻 − 当前时刻 − 剩余时间" detail={detail}>
                          <span className={laxity < 0 ? 'late' : 'font-semibold'}>{laxity}</span>
                        </FormulaTip>
                      )}
                    </td>
                  )}
                  <td data-label="完成时刻">
                    {p.finishTime}{' '}
                    {late && <span className="chip danger ml-1">超期</span>}
                  </td>
                  <td data-label="周转时间">{p.turnaroundTime}</td>
                  <td data-label="带权周转时间">{p.weightedTurnaroundTime.toFixed(2)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function ScheduleHelp({ close }: { close: () => void }) {
  return (
    <Modal title="进程调度使用指南" close={close}>
      <div className="help space-y-3">
        <p><b>配置实验</b>可添加进程或复制进程模拟中的列表。五种算法使用相同的输入，修改实验不会改变进程模拟的运行状态。</p>
        <p><b>读图与回放</b>横轴单位为 tick，色块表示 CPU 占用区间，空白时段表示空闲。点击色块定位起点，拖动滑块查看任一时刻。点击算法按钮或对比行切换算法，保留回放时刻。超过 120 ticks 时，甘特图分段显示，滑块仍覆盖整个实验。</p>
        <dl className="help-algorithms">
          {Object.entries(algorithms).map(([key, [name, rule]]) => (
            <div key={key}><dt>{key} · {name}</dt><dd>{rule}</dd></div>
          ))}
        </dl>
        <p><b>调度规则</b>同时到达时按输入顺序入队。RR 时间片结束时，先接收新到达的进程，再将未完成的进程放回队尾。实时算法只在更紧急的任务出现时抢占。</p>
        <p><b>计算指标</b>周转时间 = 完成时刻 − 到达时刻。带权周转时间 = 周转时间 ÷ 所需时间。松弛度 = 截止时刻 − 当前时刻 − 剩余时间。超期进程继续执行到完成。</p>
      </div>
      <footer><button className="btn primary" onClick={close}>知道了</button></footer>
    </Modal>
  );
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
          method: 'POST',
          body: JSON.stringify(config),
          headers: { 'Content-Type': 'application/json' },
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

  const statusText = !result ? '待计算' : clock === end ? '已结束' : playing ? '回放中' : clock ? '已暂停' : '待回放';

  return (
    <main hidden={!visible}>
      <div className="page-header">
        <div className="page-title-group">
          <div className="page-title-row">
            <h1>进程调度</h1>
            <span className={'status-pill' + (playing ? ' live' : '')}>
              <span className="status-dot" />
              {statusText}
            </span>
          </div>
          <p className="page-subtitle">同一进程集合在 FCFS / SJF / RR / EDF / LLF 下的时序对比</p>
        </div>

        <div className="transport">
          <div className="speed-pills" role="group" aria-label="回放速度">
            {[0.5, 1, 2, 4, 8].map(n => (
              <button key={n} aria-pressed={speed === n} onClick={() => setSpeed(n)}>{n}×</button>
            ))}
          </div>
          <span className="transport-divider" />
          <button className="btn sm" onClick={() => seek(0)} disabled={!result}>
            <RotateCcw size={13} /> 重置
          </button>
          <button className="btn sm" onClick={() => seek(clock + 1)} disabled={playing || clock >= end}>
            <StepForward size={13} /> 单步
          </button>
          <button
            className="btn sm primary"
            disabled={!result}
            onClick={() => { if (clock === end) setClock(0); setPlaying(!playing); }}
          >
            {playing ? <><Pause size={13} /> 暂停回放</> : <><Play size={13} /> {clock === end ? '重新回放' : '开始回放'}</>}
          </button>
        </div>
      </div>

      <section className="card">
        <div className="strategy-bar" style={{ marginBottom: 10 }}>
          <div className="algo-pills" role="group" aria-label="调度算法">
            {(Object.keys(algorithms) as Algorithm[]).map(key => (
              <button key={key} className="algo-pill" aria-pressed={algorithm === key} onClick={() => select(key)}>
                {key} <span>{algorithms[key][0]}</span>
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2.5">
            {algorithm === 'RR' && <span className="chip accent">时间片 {config.quantum} ticks</span>}
            <button className="btn sm" onClick={() => { setPlaying(false); setEditing(true); }}>
              <Settings2 size={14} /> 配置实验
            </button>
          </div>
        </div>
        <p className="text-xs muted">{algorithms[algorithm][1]}</p>
      </section>

      {result ? (
        <>
          <Timeline result={result} jobs={config.processes} clock={clock} seek={seek} />
          <Comparison results={results} active={algorithm} select={select} />
          <Details config={config} clock={clock} result={result} />
        </>
      ) : (
        <div className="card empty-state">
          {error ? (
            <>
              <p className="mb-3">{error}</p>
              <button className="btn primary" onClick={() => { setError(''); setRetry(n => n + 1); }}>重新计算</button>
            </>
          ) : (
            '正在计算五种算法的调度时序…'
          )}
        </div>
      )}

      {editing && visible && <Editor initial={config} source={source} apply={apply} close={() => setEditing(false)} />}
    </main>
  );
}
