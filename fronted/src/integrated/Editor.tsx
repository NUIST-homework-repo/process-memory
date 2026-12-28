import { Plus, Trash2 } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import { Modal } from '../Modal';
import { pidLabel } from '../simulation';
import { format, parse } from '../program';
import { pidColor } from '../theme';
import { example, type Experiment } from './model';

function drafts(config: Experiment) {
  return config.processes.map(({ instructions, ...job }) => ({ ...job, text: format(instructions) }));
}

export function Editor({ initial, close, apply }: {
  initial: Experiment; close: () => void; apply: (value: Experiment) => void;
}) {
  const [settings, setSettings] = useState(initial);
  const [jobs, setJobs] = useState(() => drafts(initial));
  const [error, setError] = useState('');
  const list = useRef<HTMLDivElement>(null);

  function update(index: number, change: Partial<typeof jobs[number]>) {
    setJobs(items => items.map((job, i) => (index === i ? { ...job, ...change } : job)));
  }

  function add() {
    setJobs([...jobs, { name: '进程 ' + (jobs.length + 1), arrivalTime: 0, memoryMb: 1, deadline: 12, text: 'R0 C W1024' }]);
    requestAnimationFrame(() => list.current?.querySelector<HTMLInputElement>('.program-card:last-child input')?.select());
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    let total = 0;
    let pid = 0;
    try {
      const processes = jobs.map(({ text, ...job }, i) => {
        pid = i + 1;
        const instructions = parse(text, job.memoryMb, true);
        total += instructions.length;
        if (total > 512) throw new Error('所有进程合计最多 512 条指令。');
        return { ...job, name: job.name.trim(), instructions };
      });
      apply({ ...settings, processes });
    } catch (problem) {
      setError(pidLabel(pid) + '　' + (problem as Error).message);
      list.current?.querySelectorAll('textarea')[pid - 1]?.focus();
    }
  }

  return (
    <Modal title="配置集成模拟" close={close}>
      <form className="integrated-editor memory-editor" onSubmit={submit} onChange={() => setError('')}>
        <div className="memory-fields">
          {([
            ['quantum', 'RR 时间片', 9999],
            ['pageSize', '页大小 (字节)', 65536],
            ['frameCount', '共享页框数', 32],
          ] as const).map(([field, label, max]) => (
            <label key={field}>
              {label}
              <input
                required
                type="number"
                min={1}
                max={max}
                value={Number.isNaN(settings[field]) ? '' : settings[field]}
                onChange={e => setSettings({ ...settings, [field]: e.target.valueAsNumber })}
              />
            </label>
          ))}
        </div>

        <p id="program-help" className="muted text-xs">
          <code>R12</code> 读地址 12，<code>W1030</code> 写地址 1030，<code>C</code> 只计算。空格或逗号分隔，每条 1 tick，合计最多 512 条。
        </p>

        <div ref={list} className="program-list">
          {jobs.map((job, i) => {
            const pid = pidLabel(i + 1);
            const color = pidColor(i + 1);
            return (
              <fieldset key={i} className="program-card" aria-label={pid}>
                <div className="flex items-center justify-between mb-2">
                  <span className="pid-tag" style={{ background: color.soft, color: color.text, borderColor: color.border }}>
                    {pid}
                  </span>
                  <button
                    type="button"
                    className="btn sm ghost danger-text"
                    disabled={jobs.length === 1}
                    aria-label={'删除 ' + pid}
                    onClick={() => { setJobs(jobs.filter((_, index) => index !== i)); setError(''); }}
                  >
                    <Trash2 size={13} /> 删除
                  </button>
                </div>
                <div className="program-fields">
                  <label>
                    进程名称
                    <input
                      aria-label={pid + ' 进程名称'}
                      required
                      maxLength={24}
                      pattern=".*\S.*"
                      value={job.name}
                      onChange={e => update(i, { name: e.target.value })}
                    />
                  </label>
                  {([
                    ['arrivalTime', '到达时刻', 0, 999999],
                    ['memoryMb', '虚拟内存 (MB)', 1, 65536],
                    ['deadline', '截止时刻', job.arrivalTime || 0, 1999999],
                  ] as const).map(([field, label, min, max]) => (
                    <label key={field}>
                      {label}
                      <input
                        aria-label={pid + ' ' + label}
                        required
                        type="number"
                        min={min}
                        max={max}
                        value={Number.isNaN(job[field]) ? '' : job[field]}
                        onChange={e => update(i, { [field]: e.target.valueAsNumber })}
                      />
                    </label>
                  ))}
                </div>
                <label className="!mb-0">
                  指令序列
                  <textarea
                    rows={1}
                    required
                    aria-label={pid + ' 指令序列'}
                    aria-describedby="program-help"
                    value={job.text}
                    onChange={e => update(i, { text: e.target.value })}
                  />
                </label>
              </fieldset>
            );
          })}
        </div>

        {error && <p className="danger-text mt-2 text-sm" role="alert">{error}</p>}

        <footer>
          <button type="button" className="btn sm" onClick={add} disabled={jobs.length >= 100}>
            <Plus size={14} /> 添加进程
          </button>
          <button
            type="button"
            className="link mr-auto"
            onClick={() => { setSettings(example); setJobs(drafts(example)); setError(''); }}
          >
            载入示例
          </button>
          <button type="button" className="btn" onClick={close}>取消</button>
          <button type="submit" className="btn primary">应用并重置</button>
        </footer>
      </form>
    </Modal>
  );
}
