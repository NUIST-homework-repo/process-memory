import { Plus, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { Modal } from '../Modal';
import { pidLabel, type PCB } from '../simulation';
import { pidColor } from '../theme';
import { example, type Experiment, type Job } from './model';

type Props = {
  initial: Experiment;
  source: PCB[];
  apply: (next: Experiment) => void;
  close: () => void;
};

export function Editor({ initial, source, apply, close }: Props) {
  const [jobs, setJobs] = useState(initial.processes);
  const [quantum, setQuantum] = useState(initial.quantum);
  const list = useRef<HTMLDivElement>(null);

  function update(index: number, patch: Partial<Job>) {
    setJobs(items => items.map((job, i) => (i === index ? { ...job, ...patch } : job)));
  }

  function add() {
    setJobs([...jobs, { name: '进程 ' + (jobs.length + 1), arrivalTime: 0, totalTime: 3, deadline: 12 }]);
    requestAnimationFrame(() => list.current?.querySelector<HTMLInputElement>('.job-row:last-child input')?.select());
  }

  function copySource() {
    const duration = source.reduce((sum, p) => sum + p.totalTime, 0);
    setJobs(
      source.map(p => ({
        name: p.name,
        arrivalTime: p.arrivalTime,
        totalTime: p.totalTime,
        deadline: p.deadline ?? Math.min(1999999, p.arrivalTime + duration),
      })),
    );
  }

  return (
    <Modal title="配置调度实验" close={close}>
      <form
        className="schedule-editor"
        onSubmit={event => {
          event.preventDefault();
          apply({ quantum, processes: jobs.map(j => ({ ...j, name: j.name.trim() })) });
        }}
      >
        <div className="editor-tools">
          <button type="button" className="btn sm" onClick={() => { setJobs(example.processes); setQuantum(example.quantum); }}>
            载入示例
          </button>
          <button
            type="button"
            className="btn sm"
            disabled={!source.length || source.some(p => p.arrivalTime > 999999)}
            onClick={copySource}
          >
            从进程模拟复制
          </button>
          <label>
            RR 时间片
            <input
              type="number"
              min={1}
              max={9999}
              required
              value={quantum || ''}
              onChange={e => setQuantum(Number(e.target.value))}
            />
          </label>
        </div>

        <p className="text-xs muted mb-3">
          时间单位为 tick，截止时刻为绝对时间。复制进程时默认截止时刻为到达时刻加全部进程总用时。
        </p>

        <div className="job-list" ref={list}>
          <div className="job-labels">
            <span>PID</span>
            <span>进程名称</span>
            <span>到达时刻</span>
            <span>所需时间</span>
            <span>截止时刻</span>
            <span />
          </div>
          {jobs.map((job, i) => {
            const pid = pidLabel(i + 1);
            const color = pidColor(i + 1);
            return (
              <div className="job-row" key={i}>
                <span className="pid-tag" style={{ background: color.soft, color: color.text, borderColor: color.border }}>
                  {pid}
                </span>
                <label>
                  <span>进程名称</span>
                  <input
                    required
                    maxLength={24}
                    pattern=".*\S.*"
                    title="名称不能为空"
                    aria-label={pid + ' 进程名称'}
                    value={job.name}
                    onChange={e => update(i, { name: e.target.value })}
                  />
                </label>
                {([
                  ['arrivalTime', '到达时刻', 0, 999999],
                  ['totalTime', '所需时间', 1, 9999],
                  ['deadline', '截止时刻', job.arrivalTime || 0, 1999999],
                ] as const).map(([field, label, min, max]) => (
                  <label key={field}>
                    <span>{label}</span>
                    <input
                      type="number"
                      required
                      min={min}
                      max={max}
                      aria-label={pid + ' ' + label}
                      value={Number.isNaN(job[field]) ? '' : job[field]}
                      onChange={e => update(i, { [field]: e.target.valueAsNumber })}
                    />
                  </label>
                ))}
                <button
                  className="icon-btn hover:text-[var(--danger)]"
                  type="button"
                  aria-label={'删除 ' + pid}
                  disabled={jobs.length === 1}
                  onClick={() => setJobs(jobs.filter((_, index) => index !== i))}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            );
          })}
        </div>

        <button type="button" className="btn sm mt-3" onClick={add} disabled={jobs.length >= 100}>
          <Plus size={14} /> 添加进程
        </button>

        <footer>
          <button type="button" className="btn" onClick={close}>取消</button>
          <button type="submit" className="btn primary">应用并比较</button>
        </footer>
      </form>
    </Modal>
  );
}
