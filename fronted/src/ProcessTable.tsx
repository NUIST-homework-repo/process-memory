import { ChevronDown, FileText, Globe, Database, Image, ListFilter, Plus, SquareTerminal,
  TableProperties, Ellipsis, Boxes, Trash2, ListRestart, Download, Upload } from 'lucide-react';
import { pidLabel, states, type PCB, type State } from './simulation';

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

const icons = [SquareTerminal, Database, FileText, Globe, Image, Boxes];

export function StateBadge({ state }: { state: State }) {
  return <span className={'badge ' + state.toLowerCase()}>{states[state]}</span>;
}

export function ProcessTable({ processes, inspect, changeState, create, clear, demo, busy,
  filter, setFilter, importConfig, exportConfig }: Props) {
  const rows = processes.filter(p => !filter || p.state === filter);
  return <section className="panel pcb">
    <div className="panel-head">
      <h2><TableProperties size={19}/>进程控制块 <span className="muted font-normal">(PCB)</span></h2>
      <div className="pcb-actions flex items-center gap-2.5">
        <button className="btn" onClick={importConfig}><Upload/>导入配置</button>
        <button className="btn" onClick={exportConfig} disabled={!processes.length}><Download/>导出配置</button>
        <label className="select btn">
          <ListFilter size={16}/>
          <select aria-label="筛选进程状态" value={filter} onChange={e => setFilter(e.target.value)}>
            <option value="">全部状态</option>
            {Object.entries(states).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
          </select><ChevronDown size={14}/>
        </label>
        <button className="btn primary" onClick={() => { setFilter(''); create(); }}><Plus size={17}/>创建进程</button>
      </div>
    </div>
    <div className="overflow-x-auto">
      <table>
        <thead><tr><th>PID</th><th>进程名称</th><th>状态</th><th>优先级</th><th>所需内存</th>
          <th>已运行 / 总时间</th><th>执行进度</th><th>操作</th></tr></thead>
        <tbody>{rows.map(p => {
          const Icon = icons[(p.pid - 1) % icons.length];
          const percent = Math.round(100 * p.runTime / p.totalTime);
          return <tr key={p.pid} className={p.state.toLowerCase()}>
            <td className="font-mono">{pidLabel(p.pid)}</td>
            <td><button className="process-name" onClick={() => inspect(p)}>
              <span className={'avatar a' + p.pid % 6}><Icon size={16}/></span>
              <span className="truncate">{p.name}</span>
            </button></td>
            <td><StateBadge state={p.state}/></td><td>{p.priority}</td><td>{p.memoryMb} MB</td>
            <td>{p.runTime} <span className="muted">/ {p.totalTime} ticks</span></td>
            <td><div className="progress"><div><i style={{ width: percent + '%' }}/></div>{percent}%</div></td>
            <td><div className="flex gap-3 items-center">
              {p.state === 'RUNNING' || p.state === 'BLOCKED'
                ? <button className="link" disabled={busy} onClick={() => changeState(p)}>{p.state === 'BLOCKED' ? '唤醒' : '阻塞'}</button>
                : <button className="link" onClick={() => inspect(p)}>详情</button>}
              <button className="icon" aria-label={pidLabel(p.pid) + ' 更多操作'} onClick={() => inspect(p)}><Ellipsis size={18}/></button>
            </div></td>
          </tr>;
        })}</tbody>
      </table>
    </div>
    {!rows.length && <div className="empty">{processes.length ? '没有符合筛选条件的进程' : '还没有进程，请创建进程或载入示例。'}</div>}
    <div className="table-foot flex items-center justify-between">
      <span>共 {rows.length} 个进程</span>
      <div className="flex gap-5">
        <button onClick={() => {setFilter(''); demo();}}><ListRestart size={15}/>载入示例</button>
        <button onClick={() => {setFilter(''); clear();}} disabled={!processes.length}><Trash2 size={14}/>清空进程</button>
      </div>
    </div>
  </section>;
}
