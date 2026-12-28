import {
  ArrowRight, Cpu, HardDrive, Layers, Pause, Play, RotateCcw,
  Settings2, StepBack, StepForward, Table2, Trophy,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { FormulaTip } from '../FormulaTip';
import { Modal } from '../Modal';
import { useRowScroll, useSequenceScroll } from '../useReplayScroll';
import { useExperimentResult } from '../useExperimentResult';
import { Editor } from './Editor';
import { action, algorithms, example, explainVictim, percent, type Algorithm, type Experiment, type Result } from './model';
import './memory.css';

const algoMeta: Record<Algorithm, { label: string; desc: string }> = {
  OPT: { label: '最佳置换', desc: '预知未来访问序列，换出最晚使用的页' },
  LRU: { label: '最近最久未用', desc: '换出距今最长时间未被访问的页' },
  CLOCK: { label: '时钟扫描', desc: '循环扫描访问位，清零 1 并换出首个 0' },
};

export function MemoryHelp({ close }: { close: () => void }) {
  return (
    <Modal title="内存管理使用指南" close={close}>
      <div className="help space-y-3">
        <p><b>要观察什么？</b>一个进程不断读写虚拟地址。虚拟内存被分成页，物理内存被分成等大的页框。页表记录哪一页放在哪个页框中。</p>
        <p><b>先试五步</b>默认示例只有 3 个页框。前三步装入页 0、1、2。第 4 步再次访问页 0，直接命中。第 5 步需要页 3，内存已满，切换算法看看谁被换出。</p>
        <p><b>如何换页？</b>OPT 换出未来最晚用到的页，需预知后续指令。LRU 换出过去最久没用的页。Clock 从指针开始扫描，遇到访问位 1 就清零并跳过，遇到 0 就换出。写过的页被换出前要写回。</p>
        <p><b>怎么操作？</b>「下一步」执行一条指令，点击指令带中的任一步可直接查看结果。最后一步模拟进程退出并回收页框。重置保留配置，切换算法保留步数。</p>
        <p><b>如何统计？</b>首次装入也算缺页。缺页率等于缺页次数除以读写次数。缺页处理和写回计入本次访问，不另计磁盘耗时。</p>
      </div>
      <footer><button className="btn primary" onClick={close}>知道了</button></footer>
    </Modal>
  );
}

type Replay = { result: Result; config: Experiment; position: number };

function Explanation({ result, config, position }: Replay) {
  const step = result.steps[position - 1];
  if (position === 0) {
    return (
      <section className="card">
        <div className="card-head">
          <h2 className="card-title"><Cpu size={17} /> 地址转换与换页过程</h2>
          <span className="chip accent">准备就绪</span>
        </div>
        <div className="narration-body">
          <strong>点击「下一步」，观察页 {result.steps[0].access.pageNumber} 如何首次装入物理页框。</strong>
          <p className="mt-1">
            即将{action(config.instructions[0])}虚拟地址 <code>{config.instructions[0].virtualAddress}</code>。
            共 {config.frameCount} 个物理页框，全部占满后再次缺页将触发 <b>{algorithms[result.algorithm]}</b> 页面置换。
          </p>
        </div>
      </section>
    );
  }
  if (!step) {
    return (
      <section className="card">
        <div className="card-head">
          <h2 className="card-title"><Cpu size={17} /> 地址转换与换页过程</h2>
          <span className="chip ok">已回收全部页框</span>
        </div>
        <div className="narration-body">
          <strong>进程已退出，系统回收了 {result.releasedFrames.length} 个物理页框。</strong>
          <p className="mt-1">
            页表映射全部失效。本次共访存 <b>{result.steps.length}</b> 次，缺页 <b>{result.faultCount}</b> 次，
            缺页率 <b>{percent(result.faultRate)}</b>。
          </p>
        </div>
      </section>
    );
  }
  const a = step.access;
  const { pageSize } = config;
  const reason = explainVictim(result, position - 1);
  return (
    <section className="card">
      <div className="card-head">
        <h2 className="card-title"><Cpu size={17} /> 第 {position} 步 · 地址转换与决策</h2>
        <span className={'chip ' + (a.pageFault ? (a.evictedPage !== null ? 'danger' : 'warn') : 'ok')}>
          {a.evictedPage !== null ? '缺页置换' : a.pageFault ? '缺页装入' : '页表命中'}
        </span>
      </div>

      <div className="translation-pipeline">
        <div className="pipe-box">
          <span className="pipe-label">{action(a.instruction)} · 虚拟地址</span>
          <span className="pipe-value">{a.instruction.virtualAddress}</span>
        </div>
        <span className="pipe-arrow"><ArrowRight size={15} /></span>
        <div className="pipe-box">
          <span className="pipe-label">÷ {pageSize} 字节</span>
          <span className="pipe-value">页 {a.pageNumber} + {a.offset}</span>
        </div>
        <span className="pipe-arrow"><ArrowRight size={15} /></span>
        <div className={'pipe-box ' + (a.pageFault ? 'fault' : 'hit')}>
          <span className="pipe-label">页表检索</span>
          <span className="pipe-value">{a.pageFault ? '缺页中断' : `命中 #${a.frameNumber}`}</span>
        </div>
        <span className="pipe-arrow"><ArrowRight size={15} /></span>
        <div className="pipe-box highlight">
          <span className="pipe-label">物理地址 ({a.frameNumber}×{pageSize}+{a.offset})</span>
          <span className="pipe-value">{a.physicalAddress}</span>
        </div>
      </div>

      <div className="narration-body">
        {a.evictedPage !== null ? (
          <>
            {algorithms[result.algorithm]} 选中淘汰 <strong>页 {a.evictedPage}</strong>（{reason}）。
            {a.writeBack && '由于该页修改位为 1，需先写回外存；'}
            随后将 <strong>页 {a.pageNumber}</strong> 装入页框 <strong>#{a.frameNumber}</strong>。
          </>
        ) : a.pageFault ? (
          <>页 {a.pageNumber} 尚未驻留内存，直接装入空闲页框 <strong>#{a.frameNumber}</strong>。</>
        ) : (
          <>页 {a.pageNumber} 已在页框 <strong>#{a.frameNumber}</strong> 中，直接完成地址映射。</>
        )}
        {a.instruction.type === 'WRITE' && ' 本次为写操作，修改位 (M) 置为 1。'}
      </div>
    </section>
  );
}

function Mappings({ result, config, position }: Replay) {
  const step = result.steps[position - 1];
  const frames = step?.frames ?? [];
  const hand = position === 0 && result.algorithm === 'CLOCK' ? 0 : step?.hand;
  const pages = [...new Set(result.steps.slice(0, position).map(s => s.access.pageNumber))].sort((a, b) => a - b);
  const released = position > result.steps.length;
  const grid = useRowScroll(position, result);

  return (
    <div className="memory-grid" ref={grid}>
      <section className="card">
        <div className="card-head">
          <h2 className="card-title"><HardDrive size={17} /> 物理内存页框</h2>
          <span className="chip">已用 {frames.length} / {config.frameCount}</span>
        </div>
        <div className="memory-scroll">
          <div className="frame-rack" aria-label="物理内存">
            {Array.from({ length: config.frameCount }, (_, number) => {
              const frame = frames.find(f => f.number === number);
              const isCurrent = number === step?.access.frameNumber;
              return (
                <div
                  key={number}
                  data-current={isCurrent ? 'true' : undefined}
                  className={'frame-slot' + (isCurrent ? ' current' : '') + (!frame ? ' empty' : '')}
                >
                  <div className="frame-slot-left">
                    <span className="frame-index">#{number}</span>
                    {frame ? (
                      <div className="min-w-0">
                        <div className="text-sm font-semibold">虚拟页 {frame.pageNumber}</div>
                        <div className="text-xs muted">上次访问：第 {frame.lastAccessTime + 1} 步</div>
                      </div>
                    ) : (
                      <span className="text-xs muted">空闲页框</span>
                    )}
                  </div>
                  <div className="frame-slot-right">
                    {number === hand && <span className="chip accent">Clock 指针</span>}
                    {frame && (
                      <>
                        <span className={'chip ' + (frame.dirty ? 'warn' : '')}>M={Number(frame.dirty)}</span>
                        {hand != null && (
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
        {hand != null && (
          <p className="muted text-xs mt-3">Clock 下次将从页框 #{hand} 开始扫描访问位。</p>
        )}
      </section>

      <section className="card">
        <div className="card-head">
          <h2 className="card-title"><Table2 size={17} /> 进程页表</h2>
          <span className="muted text-xs">已访问 {pages.length} 个虚拟页</span>
        </div>
        <div className="memory-scroll">
          <table aria-label="进程页表">
            <thead>
              <tr><th>虚拟页号</th><th>页框号</th><th>驻留状态</th></tr>
            </thead>
            <tbody>
              {pages.map(page => {
                const frame = frames.find(f => f.pageNumber === page);
                return (
                  <tr key={page} className={page === step?.access.pageNumber ? 'current' : ''}>
                    <td className="font-mono font-semibold">页 {page}</td>
                    <td className="font-mono">{frame ? `→ #${frame.number}` : '—'}</td>
                    <td>
                      <span className={'chip ' + (released ? '' : frame ? 'ok' : 'warn')}>
                        {released ? '已失效' : frame ? '在内存中' : '已换出'}
                      </span>
                    </td>
                  </tr>
                );
              })}
              {!pages.length && (
                <tr><td colSpan={3} className="muted text-center py-6">还没有访存操作，页表为空。</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function Comparison({ results, algorithm, select }: {
  results: Result[]; algorithm: Algorithm; select: (key: Algorithm) => void;
}) {
  const min = Math.min(...results.map(r => r.faultCount));
  const max = Math.max(...results.map(r => r.faultCount));
  const names = (count: number) => results.filter(r => r.faultCount === count).map(r => algorithms[r.algorithm]).join('、');
  const difference = results[0].steps.findIndex((step, i) =>
    results.some(r => r.steps[i].access.pageFault !== step.access.pageFault));
  const hits = results.filter(r => difference >= 0 && !r.steps[difference].access.pageFault);

  return (
    <section className="card" style={{ marginTop: 16 }}>
      <div className="card-head">
        <h2 className="card-title"><Trophy size={17} /> 置换算法对比</h2>
        <span className="muted text-xs">完整序列 · {results[0].steps.length} 次访存</span>
      </div>
      <div className="mem-compare-grid">
        {results.map(r => {
          const isBest = r.faultCount === min && min !== max;
          return (
            <button
              key={r.algorithm}
              className="mem-compare-card"
              aria-pressed={algorithm === r.algorithm}
              aria-label={'查看 ' + algorithms[r.algorithm] + ' 结果'}
              onClick={() => select(r.algorithm)}
            >
              <div className="mem-compare-head">
                <div>
                  <strong className="text-sm text-[var(--ink)]">{algorithms[r.algorithm]}</strong>
                  <span className="block text-xs muted">{algoMeta[r.algorithm].label}</span>
                </div>
                {isBest && <span className="chip ok">缺页最少</span>}
              </div>
              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <FormulaTip formula="缺页率 = 缺页次数 ÷ 总访存次数 × 100%" detail="首次装入页面也计入缺页次数">
                    缺页率
                  </FormulaTip>
                  <FormulaTip
                    formula="缺页率 = 缺页次数 ÷ 总访存次数 × 100%"
                    detail={`${r.faultCount} ÷ ${r.steps.length} × 100% = ${percent(r.faultRate)}`}
                  >
                    <strong>{percent(r.faultRate)}</strong>
                  </FormulaTip>
                </div>
                <div className="progress-track">
                  <div className="progress-fill" style={{ width: Math.round(r.faultRate * 100) + '%' }} />
                </div>
              </div>
              <div className="mem-compare-stats">
                <div><span>缺页</span><strong>{r.faultCount}</strong></div>
                <div><span>置换</span><strong>{r.replacementCount}</strong></div>
                <div><span>写回</span><strong>{r.writeBackCount}</strong></div>
              </div>
            </button>
          );
        })}
      </div>
      <p className="muted text-xs mt-3 leading-relaxed">
        {min === max
          ? '这组指令下，三种算法的缺页率相同。'
          : `这组指令下，${names(min)} 缺页最少，比 ${names(max)} 少 ${max - min} 次。`}
        {difference >= 0
          ? ` 第 ${difference + 1} 步访问页 ${results[0].steps[difference].access.pageNumber} 时，${hits.map(r => algorithms[r.algorithm]).join('、')} 仍保留该页，其他算法需要重新调入。`
          : results.every(r => r.replacementCount === 0)
            ? ' 页框足够容纳访问过的所有页，无需置换。'
            : ' 每次访问的命中和缺页情况都相同。'}
      </p>
    </section>
  );
}

function Sequence({ result, position, seek }: { result: Result; position: number; seek: (step: number) => void }) {
  const strip = useSequenceScroll(position);
  const faults = result.steps.slice(0, position).filter(s => s.access.pageFault).length;
  const count = Math.min(position, result.steps.length);

  return (
    <section className="card">
      <div className="card-head">
        <h2 className="card-title"><Layers size={17} /> 访存指令序列</h2>
        <div className="card-meta">
          <span className="chip">已访问 {count} / {result.steps.length}</span>
          <span className="chip warn">缺页 {faults} 次</span>
          {count > 0 && (
            <span className="chip accent">
              <FormulaTip
                formula="缺页率 = 已缺页次数 ÷ 已访存次数 × 100%"
                detail={`${faults} ÷ ${count} × 100% = ${percent(faults / count)}`}
              >
                {percent(faults / count)}
              </FormulaTip>
            </span>
          )}
        </div>
      </div>
      <div ref={strip} className="tape-scroll">
        {result.steps.map(({ access: a }, i) => {
          const visited = i < position;
          const kind = !visited ? '' : a.pageFault ? (a.evictedPage !== null ? 'evict' : 'fault') : 'hit';
          return (
            <button
              key={i}
              className="tape-cell"
              onClick={() => seek(i + 1)}
              aria-current={position === i + 1 ? 'step' : undefined}
              aria-label={'第 ' + (i + 1) + ' 步，' + action(a.instruction) + '地址 ' + a.instruction.virtualAddress}
            >
              <span className="tape-step-no">#{i + 1}</span>
              <span className="tape-op">{action(a.instruction)} {a.instruction.virtualAddress}</span>
              <span className={'tape-sub ' + kind}>
                {visited ? (a.pageFault ? (a.evictedPage !== null ? '置换' : '缺页') : '命中') : '页 ' + a.pageNumber}
              </span>
            </button>
          );
        })}
        <button
          className="tape-cell reclaim"
          aria-current={position > result.steps.length ? 'step' : undefined}
          onClick={() => seek(result.steps.length + 1)}
        >
          退出回收
        </button>
      </div>
    </section>
  );
}

export function Memory({ visible, suspended }: { visible: boolean; suspended: boolean }) {
  const [config, setConfig] = useState(example);
  const [algorithm, setAlgorithm] = useState<Algorithm>('LRU');
  const { data: results = [], error } = useExperimentResult<Result[]>(
    '/api/memory/compare', config, '无法获取分页结果，请检查后端服务。',
  );
  const [editing, setEditing] = useState(false);
  const [position, setPosition] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);

  const result = results.find(r => r.algorithm === algorithm);
  const end = config.instructions.length + 1;

  useEffect(() => {
    if (!visible) setEditing(false);
    if (!visible || suspended || position === end) setPlaying(false);
    else if (playing) {
      const timer = window.setTimeout(() => setPosition(position + 1), 1000 / speed);
      return () => clearTimeout(timer);
    }
  }, [visible, suspended, playing, speed, position, end]);

  function seek(value: number) { setPlaying(false); setPosition(value); }
  function select(key: Algorithm) { setPlaying(false); setAlgorithm(key); }
  function apply(next: Experiment) { setEditing(false); seek(0); setConfig(next); }

  const statusText = position === end ? '已回收' : playing ? '运行中' : position ? '已暂停' : '未开始';

  return (
    <main hidden={!visible} className="memory">
      <div className="page-header">
        <div className="page-title-group">
          <div className="page-title-row">
            <h1>内存管理</h1>
            <span className={'status-pill' + (playing ? ' live' : '')}>
              <span className="status-dot" />
              {statusText}
            </span>
          </div>
          <p className="page-subtitle">虚拟页地址转换、物理页框分配与 OPT / LRU / Clock 置换对比</p>
        </div>

        <div className="transport">
          <div className="speed-pills" role="group" aria-label="演示速度">
            {[0.5, 1, 2, 4].map(n => (
              <button key={n} aria-pressed={speed === n} onClick={() => setSpeed(n)}>{n}×</button>
            ))}
          </div>
          <span className="transport-divider" />
          <button className="btn sm" disabled={!position && !playing} onClick={() => seek(0)}>
            <RotateCcw size={13} /> 重置
          </button>
          <button className="btn sm" disabled={!position} onClick={() => seek(position - 1)}>
            <StepBack size={13} /> 上一步
          </button>
          <button className="btn sm" disabled={!result || position === end} onClick={() => seek(position + 1)}>
            <StepForward size={13} /> {position === end - 1 ? '回收页框' : '下一步'}
          </button>
          <button
            className="btn sm primary"
            disabled={!result}
            onClick={() => { if (position === end) setPosition(0); setPlaying(!playing); }}
          >
            {playing ? <><Pause size={13} /> 暂停演示</> : <><Play size={13} /> {position === end ? '重新演示' : '自动演示'}</>}
          </button>
        </div>
      </div>

      <section className="card">
        <div className="strategy-bar" style={{ marginBottom: 10 }}>
          <div className="algo-pills" role="group" aria-label="页面置换算法">
            {(Object.keys(algorithms) as Algorithm[]).map(key => (
              <button key={key} className="algo-pill" aria-pressed={algorithm === key} onClick={() => select(key)}>
                {algorithms[key]} <span>{algoMeta[key].label}</span>
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="chip">每页 {config.pageSize} B</span>
            <span className="chip accent">{config.frameCount} 个页框</span>
            <span className="chip">{config.memoryMb} MB 虚存</span>
            <button className="btn sm" onClick={() => { setPlaying(false); setEditing(true); }}>
              <Settings2 size={14} /> 配置实验
            </button>
          </div>
        </div>
        <p className="text-xs muted">{algoMeta[algorithm].desc}</p>
      </section>

      {result ? (
        <>
          <Sequence result={result} position={position} seek={seek} />
          <div aria-live="polite" style={{ marginTop: 16 }}>
            <Explanation result={result} config={config} position={position} />
          </div>
          <Mappings result={result} config={config} position={position} />
          <Comparison results={results} algorithm={algorithm} select={select} />
        </>
      ) : (
        <div className="card empty-state">
          {error ? (
            <>
              <p className="mb-3">{error}</p>
              <button className="btn primary" onClick={() => apply({ ...config })}>重新计算</button>
            </>
          ) : (
            '正在计算三种置换算法的分页轨迹…'
          )}
        </div>
      )}

      {visible && editing && <Editor initial={config} close={() => setEditing(false)} apply={apply} />}
    </main>
  );
}
