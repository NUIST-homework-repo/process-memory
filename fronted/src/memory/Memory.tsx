import { useEffect, useRef, useState } from 'react';
import { Modal } from '../Modal';
import { Editor } from './Editor';
import { action, algorithms, example, explainVictim, percent, type Algorithm, type Experiment, type Result } from './model';
import './memory.css';

export function MemoryHelp({ close }: { close: () => void }) {
  return <Modal title="内存管理说明" close={close}>
    <div className="help space-y-3">
      <p><b>要观察什么？</b>一个进程不断读写虚拟地址。虚拟内存被分成页，物理内存被分成等大的页框。页表记录哪一页放在哪个页框中。</p>
      <p><b>先试五步</b>默认示例只有 3 个页框。前三步装入页 0、1、2。第 4 步再次访问页 0，直接命中。第 5 步需要页 3，内存已满，切换算法看看谁被换出。</p>
      <p><b>如何换页？</b>OPT 换出未来最晚用到的页，需预知后续指令。LRU 换出过去最久没用的页。Clock 从指针开始扫描，遇到访问位 1 就清零并跳过，遇到 0 就换出。写过的页被换出前要写回。</p>
      <p><b>怎么操作？</b>「下一步」执行一条指令，点击序列中的任一步可直接查看结果。最后一步模拟进程退出并回收页框。重置保留配置，切换算法保留步数。</p>
      <p><b>如何统计？</b>首次装入也算缺页。缺页率等于缺页次数除以读写次数。缺页处理和写回计入本次访问，不另计磁盘耗时。</p>
    </div>
    <footer><button className="btn primary" onClick={close}>知道了</button></footer>
  </Modal>;
}

type Replay = { result: Result; config: Experiment; position: number };

function Explanation({ result, config, position }: Replay) {
  const step = result.steps[position - 1];
  if (position === 0) return <div className="explanation">
    <strong>先点「下一步」，观察页 {result.steps[0].access.pageNumber} 如何装入内存。</strong>
    <p>进程将{action(config.instructions[0])}虚拟地址 {config.instructions[0].virtualAddress}。每个页框只能放一页，全部占满后再发生缺页就需要置换。</p>
  </div>;
  if (!step) return <div className="explanation">
    <strong>进程已退出，回收了 {result.releasedFrames.length} 个页框。</strong>
    <p>所有映射已撤销。共访存 {result.steps.length} 次，缺页 {result.faultCount} 次，缺页率 {percent(result.faultRate)}。</p>
  </div>;
  const a = step.access;
  const { pageSize } = config;
  const reason = explainVictim(result, position - 1);
  return <div className="explanation">
    <strong>第 {position} 步　{action(a.instruction)}虚拟地址 {a.instruction.virtualAddress}　{a.pageFault ? '缺页中断' : '命中'}</strong>
    <p>{a.instruction.virtualAddress} ÷ {pageSize} 得到页号 {a.pageNumber}，页内偏移为 {a.offset} 字节。</p>
    <p>{a.evictedPage !== null
      ? <>{algorithms[result.algorithm]} 选中页 {a.evictedPage}，{reason}。{a.writeBack && '先写回脏页，再'}换出页 {a.evictedPage}，将页 {a.pageNumber} 装入页框 {a.frameNumber}。</>
      : a.pageFault ? <>页 {a.pageNumber} 不在内存中，将它装入空闲页框 {a.frameNumber}。</>
        : <>页 {a.pageNumber} 已在页框 {a.frameNumber} 中，直接访问。</>}
      {a.instruction.type === 'WRITE' && '写入后，修改位变为 1。'}</p>
    <p>物理地址 = 页框号 × 页大小 + 偏移 = {a.frameNumber} × {pageSize} + {a.offset} = <b>{a.physicalAddress}</b></p>
  </div>;
}

function Mappings({ result, config, position }: Replay) {
  const step = result.steps[position - 1];
  const frames = step?.frames ?? [];
  const hand = position === 0 && result.algorithm === 'CLOCK' ? 0 : step?.hand;
  const pages = [...new Set(result.steps.slice(0, position).map(s => s.access.pageNumber))].sort((a, b) => a - b);
  const released = position > result.steps.length;
  const grid = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // 只滚动表格内部，避免长序列回放时把操作区推离屏幕。
    grid.current?.querySelectorAll<HTMLElement>('.memory-scroll').forEach(container => {
      const row = container.querySelector<HTMLElement>('tr.current');
      if (!row) container.scrollTop = 0;
      else {
        const top = row.offsetTop - (container.querySelector('thead')?.offsetHeight ?? 0);
        const bottom = row.offsetTop + row.offsetHeight - container.clientHeight;
        if (top < container.scrollTop) container.scrollTop = top;
        else if (bottom > container.scrollTop) container.scrollTop = bottom;
      }
    });
  }, [position, result]);
  return <div className="memory-grid" ref={grid}>
    <section>
      <div className="panel-head"><h2>物理内存</h2><span className="muted text-sm">已用 {frames.length} / {config.frameCount} 个页框</span></div>
      <div className="memory-scroll">
        <table aria-label="物理内存"><thead><tr><th>页框号</th><th>虚拟页</th><th>上次访问</th><th>修改位</th>
          {hand != null && <th>访问位</th>}</tr></thead>
          <tbody>{Array.from({ length: config.frameCount }, (_, number) => {
            const frame = frames.find(f => f.number === number);
            return <tr key={number} className={number === step?.access.frameNumber ? 'current' : ''}>
              <td>{number}{number === hand && ' ←'}</td><td>{frame?.pageNumber ?? '空闲'}</td>
              <td>{frame ? '第 ' + (frame.lastAccessTime + 1) + ' 步' : '—'}</td>
              <td>{frame ? Number(frame.dirty) : '—'}</td>
              {hand != null && <td>{frame ? Number(frame.referenced) : '—'}</td>}
            </tr>;
          })}</tbody>
        </table>
      </div>
      {hand != null && <p className="muted text-xs mt-2">← Clock 下次从页框 {hand} 开始扫描。</p>}
    </section>
    <section>
      <div className="panel-head"><h2>进程页表</h2><span className="muted text-sm">仅列出访问过的页</span></div>
      <div className="memory-scroll">
        <table aria-label="进程页表"><thead><tr><th>虚拟页号</th><th>页框号</th><th>状态</th></tr></thead>
          <tbody>{pages.map(page => {
            const frame = frames.find(f => f.pageNumber === page);
            return <tr key={page} className={page === step?.access.pageNumber ? 'current' : ''}>
              <td>{page}</td><td>{frame?.number ?? '—'}</td><td>{released ? '已失效' : frame ? '在内存中' : '已换出'}</td>
            </tr>;
          })}
          {!pages.length && <tr><td colSpan={3} className="muted">还没有访问页面，页表为空。</td></tr>}</tbody>
        </table>
      </div>
    </section>
  </div>;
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
  return <section className="memory-comparison">
    <div className="panel-head"><h2>算法对比</h2><span className="muted text-sm">完整序列 · {results[0].steps.length} 次访存</span></div>
    <table><thead><tr><th>算法</th><th>缺页次数</th><th>缺页率</th><th>置换次数</th><th>写回次数</th></tr></thead>
      <tbody>{results.map(r => <tr key={r.algorithm} className={algorithm === r.algorithm ? 'current' : ''}>
        <td><button className="link" aria-label={'查看 ' + algorithms[r.algorithm] + ' 结果'} onClick={() => select(r.algorithm)}>{algorithms[r.algorithm]}</button></td>
        <td>{r.faultCount}</td><td>{percent(r.faultRate)}</td><td>{r.replacementCount}</td><td>{r.writeBackCount}</td>
      </tr>)}</tbody>
    </table>
    <p className="muted text-sm mt-3">{min === max
      ? '这组指令下，三种算法的缺页率相同。'
      : '这组指令下，' + names(min) + ' 缺页最少，比 ' + names(max) + ' 少 ' + (max - min) + ' 次。'}
      {difference >= 0
        ? <>第 {difference + 1} 步访问页 {results[0].steps[difference].access.pageNumber} 时，
          {hits.map(r => algorithms[r.algorithm]).join('、')} 仍保留该页，其他算法需要重新调入。</>
        : results.every(r => r.replacementCount === 0)
          ? '页框足够容纳访问过的所有页，无需置换。'
          : '每次访问的命中和缺页情况都相同。'}</p>
  </section>;
}

function Sequence({ result, position, seek }: { result: Result; position: number; seek: (step: number) => void }) {
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = strip.current;
    if (!node) return;
    const current = node.querySelector<HTMLElement>('[aria-current="step"]');
    if (!current) node.scrollLeft = 0;
    else if (current.offsetLeft < node.scrollLeft || current.offsetLeft + current.offsetWidth > node.scrollLeft + node.clientWidth) {
      node.scrollLeft = current.offsetLeft - node.clientWidth / 3;
    }
  }, [position]);
  const faults = result.steps.slice(0, position).filter(s => s.access.pageFault).length;
  const count = Math.min(position, result.steps.length);
  return <section>
    <div className="panel-head"><h2>访存顺序</h2>
      <span className="metrics">已访问 {count} / {result.steps.length} 次　缺页 {faults} 次{count > 0 && '（' + percent(faults / count) + '）'}</span></div>
    <div ref={strip} className="memory-sequence">
      {result.steps.map(({ access: a }, i) => <button key={i} onClick={() => seek(i + 1)}
        aria-current={position === i + 1 ? 'step' : undefined} aria-label={'第 ' + (i + 1) + ' 步，' + action(a.instruction) + '地址 ' + a.instruction.virtualAddress}>
        <span>{action(a.instruction)} {a.instruction.virtualAddress}</span>
        <small>{i < position ? a.pageFault ? a.evictedPage !== null ? '置换' : '缺页' : '命中' : '页 ' + a.pageNumber}</small>
      </button>)}
      <button aria-current={position > result.steps.length ? 'step' : undefined} onClick={() => seek(result.steps.length + 1)}>退出回收</button>
    </div>
  </section>;
}

export function Memory({ visible, suspended }: { visible: boolean; suspended: boolean }) {
  const [config, setConfig] = useState(example);
  const [algorithm, setAlgorithm] = useState<Algorithm>('LRU');
  const [results, setResults] = useState<Result[]>([]);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const [position, setPosition] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const result = results.find(r => r.algorithm === algorithm);
  const end = config.instructions.length + 1;
  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort('timeout'), 15000);
    async function compare() {
      try {
        const response = await fetch('/api/memory/compare', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(config), signal: controller.signal,
        });
        const data = await response.json();
        if (controller.signal.aborted) return;
        if (response.ok) setResults(data);
        else setError(data.message || '请检查实验配置。');
      } catch {
        if (controller.signal.reason !== 'cancel') setError('无法获取分页结果，请检查后端服务。');
      } finally {
        clearTimeout(timer);
      }
    }
    void compare();
    return () => { clearTimeout(timer); controller.abort('cancel'); };
  }, [config]);

  useEffect(() => {
    if (!visible) setEditing(false);
    if (!visible || suspended || position === end) setPlaying(false);
    else if (playing) {
      const timer = window.setTimeout(() => setPosition(position + 1), 1000 / speed);
      return () => clearTimeout(timer);
    }
  }, [visible, suspended, playing, speed, position, end]);

  function seek(value: number) {
    setPlaying(false);
    setPosition(value);
  }
  function select(key: Algorithm) {
    setPlaying(false);
    setAlgorithm(key);
  }
  function apply(next: Experiment) {
    setEditing(false);
    setResults([]);
    setError('');
    seek(0);
    setConfig(next);
  }

  return <main hidden={!visible} className="shell memory">
    <div className="toolbar">
      <div className="flex items-center gap-3">
        <h1>内存管理</h1>
        <span className="status">{position === end ? '已回收' : playing ? '运行中' : position ? '已暂停' : '未开始'}</span>
      </div>
      <div className="controls flex gap-2.5 items-center">
        <select className="btn" aria-label="演示速度" value={speed} onChange={e => setSpeed(Number(e.target.value))}>
          {[0.5, 1, 2, 4].map(n => <option key={n} value={n}>{n}×</option>)}
        </select>
        <button className="btn" disabled={!position && !playing} onClick={() => seek(0)}>重置</button>
        <button className="btn" disabled={!position} onClick={() => seek(position - 1)}>上一步</button>
        <button className="btn" disabled={!result || position === end} onClick={() => seek(position + 1)}>
          {position === end - 1 ? '回收页框' : '下一步'}</button>
        <button className="btn primary start" disabled={!result} onClick={() => {
          if (position === end) setPosition(0);
          setPlaying(!playing);
        }}>{playing ? '暂停演示' : position === end ? '重新演示' : '自动演示'}</button>
      </div>
    </div>
    <div className="strategy-top">
      <div className="algorithm-tabs" role="group" aria-label="页面置换算法">
        {(Object.keys(algorithms) as Algorithm[]).map(key =>
          <button key={key} aria-pressed={algorithm === key} onClick={() => select(key)}>{algorithms[key]}</button>)}
      </div>
      <div className="flex gap-3 items-center">
        <span className="muted text-sm">每页 {config.pageSize} 字节 · {config.frameCount} 个页框</span>
        <button className="btn" onClick={() => { setPlaying(false); setEditing(true); }}>配置实验</button>
      </div>
    </div>
    {result ? <>
      <Sequence result={result} position={position} seek={seek}/>
      <div aria-live="polite"><Explanation result={result} config={config} position={position}/></div>
      <Mappings result={result} config={config} position={position}/>
      <Comparison results={results} algorithm={algorithm} select={select}/>
    </> : <div className="empty">{error ? <><p>{error}</p>
      <button className="btn mt-3" onClick={() => apply({ ...config })}>重新计算</button></> : '正在计算分页结果…'}</div>}
    {visible && editing && <Editor initial={config} close={() => setEditing(false)} apply={apply}/>}
  </main>;
}
