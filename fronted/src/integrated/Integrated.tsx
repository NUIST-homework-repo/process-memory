import { useEffect, useState } from 'react';
import { useExperimentResult } from '../useExperimentResult';
import { Modal } from '../Modal';
import { algorithms as schedulers, type Algorithm as Scheduling } from '../scheduling/model';
import { algorithms as replacements, type Algorithm as Replacement } from '../memory/model';
import { Editor } from './Editor';
import { Replay } from './Replay';
import { example, type Experiment, type Result } from './model';
import './integrated.css';

export function IntegratedHelp({ close }: { close: () => void }) {
  return <Modal title="集成模拟说明" close={close}>
    <div className="help space-y-3">
      <p><b>先看谁在运行，再看内存怎么变</b>调度算法决定哪个进程执行下一条指令。每个进程都有自己的虚拟内存，即使读写同一地址，也要分别装入各自的页。所有进程共用一组物理页框。</p>
      <p><b>试试默认示例</b>点四次「下一步」。P01 先写入页 0，轮到 P02 时内存逐渐装满。第 4 步 LRU 换出 P01 的页 0，需要写回。切到 OPT，看第 5 步 P01 能否直接命中。</p>
      <p><b>切换算法</b>切换算法保留步数。OPT 看所有进程未来的访问顺序，LRU 看上次访问时刻，Clock 按指针扫描访问位。改用 FCFS，观察先完成的进程如何给后来的进程腾出页框。</p>
      <p><b>如何操作</b>点执行顺序中的格子跳到该步。表格高亮本步执行的进程和访问或释放的页框，状态显示本步结束后的情况。空闲时一步跳到下一次到达。重置保留参数，配置实验可更改进程、指令与页框数。</p>
      <p><b>如何计时</b>每条指令占用 1 tick。缺页处理和脏页写回不另计耗时。缺页率只统计读写。进程完成后立即释放驻留页，回收不计置换和写回。</p>
    </div>
    <footer><button className="btn primary" onClick={close}>知道了</button></footer>
  </Modal>;
}

export function Integrated({ visible, suspended }: { visible: boolean; suspended: boolean }) {
  const [config, setConfig] = useState(example);
  const { data: result, error } = useExperimentResult<Result>(
    '/api/integrated/run', config, '无法获取集成模拟结果，请检查后端服务。');
  const [editing, setEditing] = useState(false);
  const [position, setPosition] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const done = result && position === result.steps.length;

  useEffect(() => {
    if (!visible) setEditing(false);
    if (!visible || suspended || done) setPlaying(false);
    else if (playing) {
      const timer = window.setTimeout(() => setPosition(position + 1), 1000 / speed);
      return () => clearTimeout(timer);
    }
  }, [visible, suspended, playing, speed, position, done]);

  function seek(value: number) {
    setPlaying(false);
    setPosition(value);
  }
  function apply(next: Experiment, step = 0) {
    setEditing(false);
    seek(step);
    setConfig(next);
  }

  return <main className="shell memory integrated" hidden={!visible}>
    <div className="toolbar">
      <div className="flex items-center gap-3"><h1>集成模拟</h1>
        <span className="status">{done ? '已完成' : playing ? '运行中' : position ? '已暂停' : '未开始'}</span>
      </div>
      <div className="controls flex gap-2.5 items-center">
        <select className="btn" aria-label="演示速度" value={speed} onChange={e => setSpeed(Number(e.target.value))}>
          {[0.5, 1, 2, 4].map(n => <option key={n} value={n}>{n}×</option>)}
        </select>
        <button className="btn" disabled={!position && !playing} onClick={() => seek(0)}>重置</button>
        <button className="btn" disabled={!position} onClick={() => seek(position - 1)}>上一步</button>
        <button className="btn" disabled={!result || done} onClick={() => seek(position + 1)}>下一步</button>
        <button className="btn primary start" disabled={!result} onClick={() => {
          if (done) setPosition(0);
          setPlaying(!playing);
        }}>{playing ? '暂停模拟' : done ? '重新模拟' : '开始模拟'}</button>
      </div>
    </div>
    <div className="strategy-top">
      <div className="integrated-select">
        <label>进程调度<select aria-label="进程调度" className="btn" value={config.scheduling} onChange={e =>
          apply({ ...config, scheduling: e.target.value as Scheduling }, position)}>
          {Object.entries(schedulers).map(([key, [name]]) => <option key={key} value={key}>{key} · {name}</option>)}
        </select></label>
        <label>页面置换<select aria-label="页面置换" className="btn" value={config.replacement} onChange={e =>
          apply({ ...config, replacement: e.target.value as Replacement }, position)}>
          {Object.entries(replacements).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
        </select></label>
      </div>
      <div className="flex gap-3 items-center">
        <span className="muted text-sm">{config.scheduling === 'RR' && '时间片 ' + config.quantum + ' · '}每页 {config.pageSize} 字节 · {config.frameCount} 个页框</span>
        <button className="btn" onClick={() => { setPlaying(false); setEditing(true); }}>配置实验</button>
      </div>
    </div>
    {result ? <Replay result={result} config={config} position={position} seek={seek}/>
      : <div className="empty">{error ? <><p>{error}</p>
        <button className="btn mt-3" onClick={() => apply({ ...config }, position)}>重新计算</button></> : '正在计算调度和访存结果…'}</div>}
    {visible && editing && <Editor initial={config} close={() => setEditing(false)} apply={apply}/>}
  </main>;
}
