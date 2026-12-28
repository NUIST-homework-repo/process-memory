import { Cpu, HardDrive, ListOrdered, TableProperties, Workflow } from 'lucide-react';
import { FormulaTip } from '../FormulaTip';
import { action, algorithms as replacements, percent } from '../memory/model';
import { algorithms as schedulers, sliceAt } from '../scheduling/model';
import { pidLabel } from '../simulation';
import { pidColor } from '../theme';
import { useRowScroll, useSequenceScroll } from '../useReplayScroll';
import type { Experiment, Result, Step } from './model';

type ReplayProps = { config: Experiment; result: Result; position: number };

function instruction(step: Step) {
  if (step.pid === null) return '空闲';
  if (!step.access) return '计算';
  const op = step.access.instruction;
  return action(op) + ' ' + op.virtualAddress;
}

function dispatch({ config, result, position }: ReplayProps) {
  const step = result.steps[position - 1];
  const previous = result.steps[position - 2];
  const pid = step.pid!;
  const name = pidLabel(pid);
  const slice = sliceAt(result.schedule.timeline, step.startTime)!;
  if (slice.startTime < step.startTime) return name + ' 继续运行';
  if (!previous?.pid) return name + ' 获得 CPU';
  const last = pidLabel(previous.pid);
  if (result.schedule.processes[previous.pid - 1].finishTime === step.startTime) {
    return last + ' 已完成，' + name + ' 获得 CPU';
  }
  if (config.scheduling === 'RR') {
    return last + ' 时间片用完，' + (pid === previous.pid ? '没有其他进程就绪，继续运行' : '轮到 ' + name);
  }
  return name + (config.scheduling === 'EDF' ? ' 截止更早' : ' 松弛度更低') + '，抢占 ' + last + ' 的 CPU';
}

function Explanation(props: ReplayProps) {
  const { config, result, position } = props;
  const step = result.steps[position - 1];
  const next = result.steps[position];

  if (!step) {
    return (
      <section className="card" style={{ marginTop: 16 }}>
        <div className="card-head">
          <h2 className="card-title"><Workflow size={17} /> 步骤解说</h2>
          <span className="chip accent">初始状态</span>
        </div>
        <div className="dual-narration">
          <div className="narration-pane cpu">
            <div className="narration-pane-title">CPU 调度</div>
            {next.pid ? `点击「下一步」，${pidLabel(next.pid)} 将执行第一条指令。` : '时钟将快进到首个进程到达时刻。'}
            <div className="text-xs muted mt-1">{schedulers[config.scheduling][1]}</div>
          </div>
          <div className="narration-pane">
            <div className="narration-pane-title">共享物理内存</div>
            各进程拥有独立虚拟页表，共同竞争 <b>{config.frameCount}</b> 个物理页框。切换进程时驻留页会保留。
          </div>
        </div>
      </section>
    );
  }

  if (step.pid === null) {
    return (
      <section className="card" style={{ marginTop: 16 }}>
        <div className="card-head">
          <h2 className="card-title"><Workflow size={17} /> 第 {position} 步 · CPU 空闲</h2>
          <span className="chip">T = {step.startTime}–{step.endTime}</span>
        </div>
        <div className="narration-body">
          当前没有就绪进程，系统时钟快进到 <b>{step.endTime}</b>。下一步将由 <b>{pidLabel(next.pid!)}</b> 运行。
        </div>
      </section>
    );
  }

  const a = step.access;
  const finished = result.schedule.processes[step.pid - 1].finishTime === step.endTime;
  const reason = { LRU: '这页最久未用', OPT: '这页下次使用最晚或不再使用', CLOCK: '扫描到该页时访问位为 0' };

  return (
    <section className="card" style={{ marginTop: 16 }}>
      <div className="card-head">
        <h2 className="card-title"><Workflow size={17} /> 第 {position} 步 · 调度与访存解说</h2>
        <span className="chip accent">T = {step.startTime} → {step.endTime}</span>
      </div>
      <div className="dual-narration">
        <div className="narration-pane cpu">
          <div className="narration-pane-title">CPU 分派决策</div>
          <strong className="text-[var(--ink)]">{dispatch(props)}</strong>
          <div className="mt-1">
            指令：{a ? `${action(a.instruction)}虚拟地址 ${a.instruction.virtualAddress}` : '纯计算指令（不访存）'}
          </div>
          {finished && (
            <div className="mt-1 text-[var(--accent-ink)] font-medium">
              {pidLabel(step.pid)} 执行完毕，{step.releasedFrames.length
                ? '释放页框 ' + step.releasedFrames.map(n => '#' + n).join('、')
                : '无驻留页需要释放'}。{!next && '全部进程已完成。'}
            </div>
          )}
        </div>
        <div className="narration-pane">
          <div className="narration-pane-title">内存访问结果</div>
          {a ? (
            <>
              <div>
                <strong>{pidLabel(step.pid)}</strong> 的页 <b>{a.pageNumber}</b>{' '}
                <span className={'chip ' + (a.pageFault ? (a.evictedPid !== null ? 'danger' : 'warn') : 'ok')}>
                  {a.pageFault ? (a.evictedPid !== null ? '缺页置换' : '缺页装入') : '命中'}
                </span>
              </div>
              {a.evictedPid !== null && (
                <div className="mt-1">
                  {replacements[config.replacement]} 选中 <b>{pidLabel(a.evictedPid)}</b> 的页 {a.evictedPage}（{reason[config.replacement]}），
                  {a.writeBack ? '先写回脏页再换出。' : '直接换出。'}
                </div>
              )}
              <div className="mt-1">
                {a.pageFault ? '装入' + (a.evictedPid === null ? '空闲' : '') : '访问'}页框 <b>#{a.frameNumber}</b>，
                物理地址为 <code className="font-semibold">{a.physicalAddress}</code>。
              </div>
            </>
          ) : (
            <div>本指令仅占用 CPU，不访问页表，也不计入缺页率统计。</div>
          )}
        </div>
      </div>
    </section>
  );
}

function Tables({ config, result, position }: ReplayProps) {
  const grid = useRowScroll(position, result);
  const current = result.steps[position - 1];
  const next = result.steps[position];
  const clock = current?.endTime ?? 0;
  const frames = current?.frames ?? [];
  const hand = config.replacement === 'CLOCK' ? current?.hand ?? 0 : null;
  const elapsed = config.processes.map(() => 0);
  for (const step of result.steps.slice(0, position)) {
    if (step.pid !== null) elapsed[step.pid - 1]++;
  }

  return (
    <div className="integrated-grid" ref={grid}>
      <section className="card">
        <div className="card-head">
          <h2 className="card-title"><Cpu size={17} /> 进程运行状态</h2>
          <span className="chip">{next ? '下一步：' + (next.pid ? pidLabel(next.pid) : 'CPU 空闲') : '全部完成'}</span>
        </div>
        <div className="memory-scroll overflow-x-auto">
          <table aria-label="进程状态">
            <thead>
              <tr><th>进程</th><th>到达</th><th>状态</th><th>执行进度</th><th>内存需求</th><th>驻留页框</th></tr>
            </thead>
            <tbody>
              {config.processes.map((job, i) => {
                const pid = i + 1;
                const color = pidColor(pid);
                const status = job.arrivalTime > clock ? '未到达' : elapsed[i] === job.instructions.length ? '完成'
                  : next?.pid === pid ? '待执行' : '就绪';
                const badgeClass = status === '完成' ? 'completed' : status === '待执行' ? 'running' : status === '就绪' ? 'ready' : 'pending';
                const pct = Math.round((elapsed[i] / job.instructions.length) * 100);
                return (
                  <tr key={pid} className={pid === current?.pid ? 'current' : ''}>
                    <td title={job.name}>
                      <div className="flex items-center gap-2">
                        <span className="pid-tag" style={{ background: color.soft, color: color.text, borderColor: color.border }}>
                          {pidLabel(pid)}
                        </span>
                        <span className="truncate max-w-[110px] font-medium">{job.name}</span>
                      </div>
                    </td>
                    <td>{job.arrivalTime}</td>
                    <td><span className={'badge ' + badgeClass}>{status}</span></td>
                    <td>
                      <div className="progress-cell" style={{ minWidth: 96 }}>
                        <div className="progress-track">
                          <div className="progress-fill" style={{ width: pct + '%', background: color.solid }} />
                        </div>
                        <span className="text-xs font-medium">{elapsed[i]}/{job.instructions.length}</span>
                      </div>
                    </td>
                    <td className="muted">{job.memoryMb} MB</td>
                    <td><span className="chip">{frames.filter(f => f.pid === pid).length} 个</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card">
        <div className="card-head">
          <h2 className="card-title"><HardDrive size={17} /> 共享物理内存</h2>
          <span className="chip accent">已用 {frames.length} / {config.frameCount}</span>
        </div>
        <div className="memory-scroll">
          <div className="frame-rack" aria-label="共享物理内存">
            {Array.from({ length: config.frameCount }, (_, i) => {
              const frame = frames.find(f => f.number === i);
              const released = current?.releasedFrames.includes(i);
              const isCurrent = i === current?.access?.frameNumber || released;
              const ownerColor = frame ? pidColor(frame.pid) : undefined;
              return (
                <div
                  key={i}
                  data-current={isCurrent ? 'true' : undefined}
                  className={'frame-slot' + (released ? ' released' : isCurrent ? ' current' : !frame ? ' empty' : '')}
                  style={ownerColor && !isCurrent ? { borderLeftWidth: 4, borderLeftColor: ownerColor.solid } : undefined}
                >
                  <div className="frame-slot-left">
                    <span className="frame-index">#{i}</span>
                    {frame && ownerColor ? (
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="pid-tag" style={{ background: ownerColor.soft, color: ownerColor.text, borderColor: ownerColor.border }}>
                          {pidLabel(frame.pid)}
                        </span>
                        <span className="text-sm font-semibold">页 {frame.pageNumber}</span>
                        <span className="text-xs muted font-mono">T={frame.lastAccessTime}</span>
                      </div>
                    ) : (
                      <span className="text-xs muted">{released ? '本步已释放' : '空闲页框'}</span>
                    )}
                  </div>
                  <div className="frame-slot-right">
                    {hand === i && <span className="chip accent">Clock 指针</span>}
                    {frame && (
                      <>
                        <span className={'chip ' + (frame.dirty ? 'warn' : '')}>M={Number(frame.dirty)}</span>
                        {hand !== null && (
                          <span className={'chip ' + (frame.referenced ? 'ok' : '')}>R={Number(frame.referenced)}</span>
                        )}
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        {hand !== null && (
          <p className="muted text-xs mt-3">Clock 下次将从页框 #{hand} 开始扫描。</p>
        )}
      </section>
    </div>
  );
}

export function Replay(props: ReplayProps & { seek: (value: number) => void }) {
  const { result, config, position, seek } = props;
  const { steps, schedule } = result;
  const strip = useSequenceScroll(position);
  const accesses = steps.slice(0, position).filter(s => s.access);
  const faults = position === steps.length ? result.metrics.faultCount : accesses.filter(s => s.access?.pageFault).length;
  const clock = steps[position - 1]?.endTime ?? 0;
  const totalTime = steps.at(-1)!.endTime;
  const done = position === steps.length;
  const replacementCount = done ? result.replacementCount : accesses.filter(s => s.access?.evictedPid != null).length;
  const writes = done ? result.writeBackCount : accesses.filter(s => s.access?.writeBack).length;

  return (
    <>
      <div className="integrated-kpis">
        <div className="mini-kpi">
          <span>模拟时钟</span>
          <strong>{clock} <small className="text-xs font-normal muted">/ {totalTime}t</small></strong>
        </div>
        <div className="mini-kpi">
          <span>访存 / 缺页率</span>
          <strong>
            {faults}/{accesses.length}{' '}
            {accesses.length > 0 && (
              <span className="chip accent">
                <FormulaTip
                  formula="缺页率 = 缺页次数 ÷ 读写访存次数 × 100%"
                  detail={`${faults} ÷ ${accesses.length} × 100% = ${percent(faults / accesses.length)}（不含计算指令）`}
                >
                  {percent(faults / accesses.length)}
                </FormulaTip>
              </span>
            )}
          </strong>
        </div>
        <div className="mini-kpi">
          <span>已置换次数</span>
          <strong>{replacementCount} <small className="text-xs font-normal muted">次</small></strong>
        </div>
        <div className="mini-kpi">
          <span>脏页写回次数</span>
          <strong>{writes} <small className="text-xs font-normal muted">次</small></strong>
        </div>
      </div>

      <section className="card">
        <div className="card-head">
          <h2 className="card-title"><ListOrdered size={17} /> CPU 执行时间线</h2>
          <span className="muted text-xs">共 {steps.length} 步，点击任意格子定位</span>
        </div>
        <div className="tape-scroll" ref={strip}>
          {steps.map((step, i) => {
            const color = step.pid ? pidColor(step.pid) : undefined;
            return (
              <button
                key={i}
                className="integrated-tape-cell"
                style={color ? { background: color.soft, borderColor: color.border, color: color.text } : undefined}
                aria-current={position === i + 1 ? 'step' : undefined}
                aria-label={'第 ' + (i + 1) + ' 步，' + (step.pid ? pidLabel(step.pid) : '') + ' ' + instruction(step)}
                onClick={() => seek(i + 1)}
              >
                <span className="text-[10.5px] opacity-75 font-semibold">#{i + 1}</span>
                <span className="font-mono text-xs font-bold">{step.pid ? pidLabel(step.pid) : '空闲'}</span>
                <span className="text-[11px] font-medium whitespace-nowrap">
                  {step.pid ? instruction(step) : step.startTime + '–' + step.endTime}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <div aria-live="polite"><Explanation {...props} /></div>
      <Tables {...props} />

      <section className="card" style={{ marginTop: 16 }}>
        <div className="card-head">
          <h2 className="card-title"><TableProperties size={17} /> 本轮综合统计</h2>
          <div className="card-meta">
            <span className="chip">置换 {replacementCount} 次</span>
            <span className="chip warn">写回 {writes} 次</span>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table aria-label="本轮统计">
            <thead>
              <tr><th>进程</th><th>访存</th><th>缺页</th><th>截止时刻</th><th>完成时刻</th><th>周转时间</th><th>带权周转</th></tr>
            </thead>
            <tbody>
              {schedule.processes.map(({ pid, finishTime, turnaroundTime, weightedTurnaroundTime }) => {
                const own = accesses.filter(s => s.pid === pid);
                const deadline = config.processes[pid - 1].deadline;
                const finished = finishTime <= clock;
                const color = pidColor(pid);
                return (
                  <tr key={pid}>
                    <td>
                      <span className="pid-tag" style={{ background: color.soft, color: color.text, borderColor: color.border }}>
                        {pidLabel(pid)}
                      </span>
                    </td>
                    <td>{own.length}</td>
                    <td>{own.filter(s => s.access?.pageFault).length}</td>
                    <td>T = {deadline}</td>
                    <td>
                      {finished ? (
                        <>
                          {finishTime} {finishTime > deadline && <span className="chip danger ml-1">超期</span>}
                        </>
                      ) : '—'}
                    </td>
                    <td>{finished ? turnaroundTime : '—'}</td>
                    <td>{finished ? weightedTurnaroundTime.toFixed(2) : '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="muted text-xs mt-3">
          {done
            ? `平均周转时间 ${schedule.averageTurnaroundTime.toFixed(2)} ticks，平均带权周转时间 ${schedule.averageWeightedTurnaroundTime.toFixed(2)}，超期 ${schedule.missedDeadlines} 个进程。`
            : '统计指标随步骤实时更新。每条指令耗时 1 tick，缺页和写回不另计耗时。'}
        </p>
      </section>
    </>
  );
}
