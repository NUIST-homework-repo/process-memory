import { Download, Plus, TableProperties, Trash2, Upload, Sparkles } from 'lucide-react';
import { pidLabel, states, type PCB, type State } from './simulation';
import { pidColor } from './theme';

type Props = {
  processes: PCB[];
  inspect: (p: PCB) => void;
  changeState: (p: PCB) => void;
  create: () => void;
  clear: () => void;
  demo: () => void;
  importConfig: () => void;
  exportConfig: () => void;
  filter: string;
  setFilter: (value: string) => void;
  busy: boolean;
};

export function StateBadge({ state }: { state: State }) {
  return <span className={'badge ' + state.toLowerCase()}>{states[state]}</span>;
}

export function ProcessTable({
  processes, inspect, changeState, create, clear, demo, busy,
  filter, setFilter, importConfig, exportConfig,
}: Props) {
  const rows = processes.filter(p => !filter || p.state === filter);
  const countByState = (state: State) => processes.filter(p => p.state === state).length;

  return (
    <section className="card pcb">
      <div className="card-head">
        <h2 className="card-title">
          <TableProperties size={17} /> 进程控制块 <span className="muted font-normal text-sm">(PCB)</span>
        </h2>
        <div className="flex items-center gap-2 flex-wrap">
          <button className="btn sm" onClick={importConfig}><Upload size={14} /> 导入</button>
          <button className="btn sm" onClick={exportConfig} disabled={!processes.length}><Download size={14} /> 导出</button>
          <button className="btn sm primary" onClick={() => { setFilter(''); create(); }}><Plus size={14} /> 新建进程</button>
        </div>
      </div>

      <div className="filter-pills" role="group" aria-label="筛选进程状态">
        <button className="filter-pill" aria-pressed={!filter} onClick={() => setFilter('')}>
          全部 <span className="count">{processes.length}</span>
        </button>
        {(Object.entries(states) as [State, string][]).map(([value, name]) => {
          const count = countByState(value);
          return (
            <button key={value} className="filter-pill" aria-pressed={filter === value} onClick={() => setFilter(value)}>
              {name} <span className="count">{count}</span>
            </button>
          );
        })}
      </div>

      <div className="overflow-x-auto">
        <table>
          <thead>
            <tr>
              <th>PID</th>
              <th>进程名称</th>
              <th>状态</th>
              <th>优先级</th>
              <th>所需内存</th>
              <th>已运行 / 总时间</th>
              <th>执行进度</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(p => {
              const percent = Math.round((100 * p.runTime) / p.totalTime);
              const color = pidColor(p.pid);
              return (
                <tr key={p.pid} className={p.state.toLowerCase()}>
                  <td>
                    <span className="pid-tag" style={{ background: color.soft, color: color.text, borderColor: color.border }}>
                      {pidLabel(p.pid)}
                    </span>
                  </td>
                  <td>
                    <button className="process-name-btn" onClick={() => inspect(p)}>
                      <span className="truncate">{p.name}</span>
                    </button>
                  </td>
                  <td><StateBadge state={p.state} /></td>
                  <td><span className="chip">P{p.priority}</span></td>
                  <td className="muted">{p.memoryMb} MB</td>
                  <td>
                    <span className="font-semibold">{p.runTime}</span>
                    <span className="muted"> / {p.totalTime}t</span>
                  </td>
                  <td>
                    <div className="progress-cell">
                      <div className="progress-track">
                        <div className="progress-fill" style={{ width: percent + '%', background: color.solid }} />
                      </div>
                      <span className="progress-label">{percent}%</span>
                    </div>
                  </td>
                  <td>
                    <div className="flex gap-2 items-center">
                      {(p.state === 'RUNNING' || p.state === 'BLOCKED') && (
                        <button className="btn sm" disabled={busy} onClick={() => changeState(p)}>
                          {p.state === 'BLOCKED' ? '唤醒' : '阻塞'}
                        </button>
                      )}
                      <button className="btn sm ghost" aria-label={pidLabel(p.pid) + ' 详情'} onClick={() => inspect(p)}>
                        详情
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {!rows.length && (
        <div className="empty-state">
          {processes.length ? '当前筛选条件下没有匹配的进程。' : '还没有进程，点击「新建进程」或「载入示例」开始体验。'}
        </div>
      )}

      <div className="table-foot">
        <span>当前显示 {rows.length} / {processes.length} 个进程</span>
        <div className="flex items-center gap-4">
          <button className="link flex items-center gap-1" onClick={() => { setFilter(''); demo(); }}>
            <Sparkles size={13} /> 载入示例
          </button>
          <button
            className="text-[var(--danger)] font-medium text-xs flex items-center gap-1 hover:underline disabled:opacity-45"
            onClick={() => { setFilter(''); clear(); }}
            disabled={!processes.length}
          >
            <Trash2 size={13} /> 清空进程
          </button>
        </div>
      </div>
    </section>
  );
}
