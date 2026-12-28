import { Pause, Play, RotateCcw, Settings2, StepBack, StepForward } from 'lucide-react';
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
  return (
    <Modal title="集成模拟使用指南" close={close}>
      <div className="help space-y-3">
        <p><b>先看谁在运行，再看内存怎么变</b>调度算法决定哪个进程执行下一条指令。每个进程都有自己的虚拟内存，即使读写同一地址，也要分别装入各自的页。所有进程共用一组物理页框。</p>
        <p><b>试试默认示例</b>点四次「下一步」。P01 先写入页 0，轮到 P02 时内存逐渐装满。第 4 步 LRU 换出 P01 的页 0，需要写回。切到 OPT，看第 5 步 P01 能否直接命中。</p>
        <p><b>切换算法</b>切换算法保留步数。OPT 看所有进程未来的访问顺序，LRU 看上次访问时刻，Clock 按指针扫描访问位。改用 FCFS，观察先完成的进程如何给后来的进程腾出页框。</p>
        <p><b>如何操作</b>点击执行顺序中的格子跳到该步。卡片高亮本步执行的进程和访问或释放的页框，状态显示本步结束后的情况。空闲时一步跳到下一次到达。</p>
        <p><b>如何计时</b>每条指令占用 1 tick。缺页处理和脏页写回不另计耗时。缺页率只统计读写。进程完成后立即释放驻留页，回收不计置换和写回。</p>
      </div>
      <footer><button className="btn primary" onClick={close}>知道了</button></footer>
    </Modal>
  );
}

export function Integrated({ visible, suspended }: { visible: boolean; suspended: boolean }) {
  const [config, setConfig] = useState(example);
  const { data: result, error } = useExperimentResult<Result>(
    '/api/integrated/run', config, '无法获取集成模拟结果，请检查后端服务。',
  );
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

  function seek(value: number) { setPlaying(false); setPosition(value); }
  function apply(next: Experiment, step = 0) { setEditing(false); seek(step); setConfig(next); }

  const statusText = done ? '已完成' : playing ? '运行中' : position ? '已暂停' : '未开始';

  return (
    <main className="integrated" hidden={!visible}>
      <div className="page-header">
        <div className="page-title-group">
          <div className="page-title-row">
            <h1>集成模拟</h1>
            <span className={'status-pill' + (playing ? ' live' : '')}>
              <span className="status-dot" />
              {statusText}
            </span>
          </div>
          <p className="page-subtitle">多进程 CPU 调度与共享物理页框请求分页协同模拟</p>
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
          <button className="btn sm" disabled={!result || done} onClick={() => seek(position + 1)}>
            <StepForward size={13} /> 下一步
          </button>
          <button
            className="btn sm primary"
            disabled={!result}
            onClick={() => { if (done) setPosition(0); setPlaying(!playing); }}
          >
            {playing ? <><Pause size={13} /> 暂停模拟</> : <><Play size={13} /> {done ? '重新模拟' : '开始模拟'}</>}
          </button>
        </div>
      </div>

      <section className="card">
        <div className="dual-strategy">
          <div className="strategy-group">
            <label className="strategy-field">
              进程调度
              <select
                aria-label="进程调度"
                className="strategy-select"
                value={config.scheduling}
                onChange={e => apply({ ...config, scheduling: e.target.value as Scheduling }, position)}
              >
                {Object.entries(schedulers).map(([key, [name]]) => (
                  <option key={key} value={key}>{key} · {name}</option>
                ))}
              </select>
            </label>
            <label className="strategy-field">
              页面置换
              <select
                aria-label="页面置换"
                className="strategy-select"
                value={config.replacement}
                onChange={e => apply({ ...config, replacement: e.target.value as Replacement }, position)}
              >
                {Object.entries(replacements).map(([key, name]) => (
                  <option key={key} value={key}>{name}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {config.scheduling === 'RR' && <span className="chip accent">时间片 {config.quantum}t</span>}
            <span className="chip">每页 {config.pageSize} B</span>
            <span className="chip">{config.frameCount} 个共享页框</span>
            <button className="btn sm" onClick={() => { setPlaying(false); setEditing(true); }}>
              <Settings2 size={14} /> 配置实验
            </button>
          </div>
        </div>
      </section>

      {result ? (
        <Replay result={result} config={config} position={position} seek={seek} />
      ) : (
        <div className="card empty-state">
          {error ? (
            <>
              <p className="mb-3">{error}</p>
              <button className="btn primary" onClick={() => apply({ ...config }, position)}>重新计算</button>
            </>
          ) : (
            '正在联合计算调度与访存轨迹…'
          )}
        </div>
      )}

      {visible && editing && <Editor initial={config} close={() => setEditing(false)} apply={apply} />}
    </main>
  );
}
