import {
  CalendarClock, Cpu, HelpCircle, Layers, Menu, Moon,
  Pause, Play, RotateCcw, ScrollText, StepBack, StepForward, Sun, Workflow, X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ended, pidLabel, useSimulation, type PCB, type ProcessInput, type ProcessConfig } from './simulation';
import { Flow, ProcessKpis } from './Flow';
import { BrandMark } from './Illustrations';
import { CreateDialog, Modal } from './Modal';
import { ProcessTable, StateBadge } from './ProcessTable';
import { downloadConfig, ImportDialog } from './ProcessConfig';
import { pidColor } from './theme';
import './style.css';
import { Scheduling, ScheduleHelp } from './scheduling/Scheduling';
import { Memory, MemoryHelp } from './memory/Memory';
import { Integrated, IntegratedHelp } from './integrated/Integrated';

const modules = {
  processes: { label: '进程模拟', desc: '状态机与 PCB 生命周期', icon: Cpu },
  scheduling: { label: '进程调度', desc: '五种算法甘特图对比', icon: CalendarClock },
  memory: { label: '内存管理', desc: '分页转换与页面置换', icon: Layers },
  integrated: { label: '集成模拟', desc: '调度与分页协同回放', icon: Workflow },
} as const;

type ModuleKey = keyof typeof modules;

function currentModule(): ModuleKey {
  const hash = location.hash.slice(1);
  return hash === 'scheduling' || hash === 'memory' || hash === 'integrated' ? hash : 'processes';
}

const prompts = {
  reset: ['重置模拟', '保留所有进程配置，清零时钟、运行进度和日志。所有进程将按创建顺序重新运行。', '确认重置'],
  clear: ['清空进程', '将移除全部进程和日志，并把模拟时钟归零。此操作无法撤销。', '确认清空'],
  demo: ['载入示例', '用 5 个示例进程替换当前模拟，时钟从第 15 个 tick 继续。', '确认载入'],
  terminate: ['终止进程', '该进程将停止运行，保留已用时间和 PCB，重置后可以重新运行。', '确认终止'],
  remove: ['移除进程', '该进程及其 PCB 将从本次模拟中移除。此操作无法撤销。', '确认移除'],
};

type Action = keyof typeof prompts;
type Dialog = Action | 'help' | 'create' | 'info' | 'ready' | 'blocked' | 'import';

function App() {
  const { view, request, refresh, error, setError, playing, setPlaying, speed, setSpeed, busy } = useSimulation();
  const [page, setPage] = useState<ModuleKey>(currentModule);
  const [visited, setVisited] = useState(() => new Set<ModuleKey>([page]));
  const [dark, setDark] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const [dialog, setDialog] = useState<Dialog>();
  const [selectedPid, setSelectedPid] = useState<number>();
  const [filter, setFilter] = useState('');

  const processes = view?.processes ?? [];
  const selected = processes.find(p => p.pid === selectedPid);
  const active = processes.some(p => p.state === 'RUNNING');
  const waiting = processes.some(p => p.state === 'BLOCKED');
  const status = playing ? '模拟中' : active ? '已暂停' : waiting ? '等待唤醒' : processes.length ? '已结束' : '未开始';
  const statusClass = playing ? 'live' : waiting && !active ? 'waiting' : '';

  useEffect(() => {
    function navigate() {
      setPlaying(false);
      setDialog(undefined);
      setNavOpen(false);
      const next = currentModule();
      setPage(next);
      setVisited(previous => new Set(previous).add(next));
    }
    window.addEventListener('hashchange', navigate);
    return () => window.removeEventListener('hashchange', navigate);
  }, [setPlaying]);

  useEffect(() => {
    document.title = modules[page].label + ' · 内核视界';
  }, [page]);

  function goTo(key: ModuleKey) {
    location.hash = key;
    setNavOpen(false);
  }

  function open(next: Dialog, process?: PCB) {
    setPlaying(false);
    setSelectedPid(process?.pid);
    setDialog(next);
  }

  const close = () => setDialog(undefined);
  const inspect = (process: PCB) => open('info', process);

  async function act(path: string, method = 'POST', body?: ProcessInput) {
    if (await request(path, method, body)) close();
  }

  async function importConfig(config: ProcessConfig) {
    if (await request('/config', 'PUT', config)) {
      setFilter('');
      close();
    }
  }

  async function exportConfig() {
    try {
      const message = await downloadConfig();
      if (message) {
        setPlaying(false);
        setError(message);
      }
    } catch {
      setPlaying(false);
      setError('无法下载配置，请检查后端连接后重试。');
    }
  }

  function changeState(p: PCB) {
    void act('/' + p.pid + (p.state === 'BLOCKED' ? '/wake' : '/block'));
  }

  function confirm(action: Action) {
    if (action === 'clear') return act('', 'DELETE');
    if (action === 'remove') return act('/' + selected!.pid, 'DELETE');
    if (action === 'terminate') return act('/' + selected!.pid + '/terminate');
    return act('/' + action);
  }

  function dialogContent() {
    if (page === 'processes' && error && view) {
      return (
        <Modal title="操作未完成" close={() => setError('')}>
          <p>{error}</p>
          <footer>
            <button className="btn" onClick={() => setError('')}>关闭</button>
            <button className="btn primary" onClick={() => { close(); void refresh(); }}>刷新状态</button>
          </footer>
        </Modal>
      );
    }
    if (!dialog) return null;
    switch (dialog) {
      case 'help':
        if (page === 'integrated') return <IntegratedHelp close={close} />;
        if (page === 'memory') return <MemoryHelp close={close} />;
        if (page === 'scheduling') return <ScheduleHelp close={close} />;
        return (
          <Modal title="进程模拟使用指南" close={close}>
            <div className="help space-y-4">
              <p><b>模拟时钟</b>单步让当前进程执行 1 tick，回退可恢复到上一步状态。1× 速度下每秒约执行 1 tick，暂停只会停止推进时钟。</p>
              <p><b>状态切换</b>单核 CPU 采用 RR（时间片轮转）调度，按就绪队列顺序分派，时间片为 {view?.quantum ?? 3} ticks。运行中的进程可手动阻塞，唤醒后回到就绪队尾。阻塞不会自动解除。</p>
              <p><b>进程控制块</b>点击进程名称或标签查看详情、终止或移除进程。优先级和内存仅记录需求，暂不参与调度和分配。</p>
              <p><b>导入与导出</b>导出会保存全部进程的初始配置，包含筛选隐藏的进程。导入 JSON 后先预览，确认才会替换当前列表，并从第 0 个 tick 开始。</p>
              <p><b>示例与重置</b>新会话从示例的第 15 个 tick 开始。重置可从零观察，清空后可自行创建。模拟仅保留在当前后端会话中。</p>
            </div>
            <footer><button className="btn primary" onClick={close}>知道了</button></footer>
          </Modal>
        );
      case 'import':
        return <ImportDialog count={processes.length} busy={busy} close={close} apply={importConfig} />;
      case 'create':
        return <CreateDialog busy={busy} close={close} create={data => void act('', 'POST', data)} />;
      case 'ready':
      case 'blocked': {
        const list = dialog === 'ready'
          ? view?.ready.map(pid => processes.find(p => p.pid === pid)!)
          : processes.filter(p => p.state === 'BLOCKED');
        return (
          <Modal title={dialog === 'ready' ? '就绪队列' : '阻塞队列'} close={close}>
            <div className="queue-list">
              {list?.map(p => {
                const color = pidColor(p.pid);
                return (
                  <button key={p.pid} onClick={() => inspect(p)}>
                    <span className="pid-tag" style={{ background: color.soft, color: color.text, borderColor: color.border }}>
                      {pidLabel(p.pid)}
                    </span>
                    <span className="truncate font-medium text-sm">{p.name}</span>
                    <span className="muted ml-auto whitespace-nowrap text-xs">{p.runTime} / {p.totalTime}t</span>
                  </button>
                );
              })}
            </div>
          </Modal>
        );
      }
      case 'info': {
        if (!selected) return null;
        const p = selected;
        return (
          <Modal title={pidLabel(p.pid) + ' · ' + p.name} close={close}>
            <div className="detail-kpi-grid">
              <div className="detail-kpi">
                <span>已运行 / 总时间</span>
                <strong>{p.runTime} / {p.totalTime} <small className="font-normal text-xs muted">ticks</small></strong>
              </div>
              <div className="detail-kpi">
                <span>剩余时间</span>
                <strong>{p.remainingTime} <small className="font-normal text-xs muted">ticks</small></strong>
              </div>
            </div>
            <dl className="details">
              <dt>进程状态</dt><dd><StateBadge state={p.state} /></dd>
              <dt>优先级</dt><dd><span className="chip">P{p.priority}</span></dd>
              <dt>所需内存</dt><dd>{p.memoryMb} MB</dd>
              <dt>程序计数器 (PC)</dt><dd className="font-mono">{p.programCounter}</dd>
              <dt>到达时刻</dt><dd>T = {p.arrivalTime}</dd>
              {p.deadline != null && <><dt>截止时刻</dt><dd>T = {p.deadline}</dd></>}
              {p.finishTime != null && (
                <>
                  <dt>完成时刻</dt><dd>T = {p.finishTime}</dd>
                  <dt>周转时间</dt><dd>{p.turnaroundTime} ticks</dd>
                  <dt>带权周转时间</dt><dd>{p.weightedTurnaroundTime?.toFixed(2)}</dd>
                </>
              )}
              {p.state === 'RUNNING' && (
                <><dt>当前时间片已用</dt><dd>{view?.sliceUsed} / {view?.quantum} ticks</dd></>
              )}
              {p.state === 'READY' && view && (
                <><dt>就绪队列位置</dt><dd>第 {view.ready.indexOf(p.pid) + 1} 位</dd></>
              )}
            </dl>
            <footer>
              <button className="btn ghost danger-text mr-auto" onClick={() => open('remove', p)}>移除进程</button>
              {!ended(p) && <button className="btn" onClick={() => open('terminate', p)}>终止进程</button>}
              {(p.state === 'RUNNING' || p.state === 'BLOCKED') && (
                <button className="btn primary" disabled={busy} onClick={() => changeState(p)}>
                  {p.state === 'BLOCKED' ? '唤醒进程' : '阻塞进程'}
                </button>
              )}
            </footer>
          </Modal>
        );
      }
      default: {
        const [title, description, label] = prompts[dialog];
        return (
          <Modal title={title + (selected ? ' · ' + pidLabel(selected.pid) : '')} close={close}>
            <p>{description}</p>
            <footer>
              <button className="btn" onClick={close}>取消</button>
              <button
                className={'btn ' + (dialog === 'reset' || dialog === 'demo' ? 'primary' : 'danger')}
                disabled={busy}
                onClick={() => confirm(dialog)}
              >
                {label}
              </button>
            </footer>
          </Modal>
        );
      }
    }
  }

  return (
    <div className={'app' + (dark ? ' dark' : '')}>
      <div className="app-layout">
        <div className="mobile-header">
          <div className="mobile-brand">
            <BrandMark />
            <span>内核视界</span>
          </div>
          <div className="flex items-center gap-1">
            <button className="icon-btn" aria-label={dark ? '切换浅色' : '切换深色'} onClick={() => setDark(!dark)}>
              {dark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <button className="icon-btn" aria-label="打开菜单" onClick={() => setNavOpen(!navOpen)}>
              {navOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>

        <div className={'sidebar-backdrop' + (navOpen ? ' open' : '')} onClick={() => setNavOpen(false)} />

        <aside className={'sidebar' + (navOpen ? ' open' : '')} aria-label="实验导航">
          <div className="sidebar-brand">
            <BrandMark />
            <div>
              <div className="sidebar-brand-title">内核视界</div>
              <div className="sidebar-brand-sub">OS Kernel Studio</div>
            </div>
          </div>

          <div className="sidebar-section-label">实验模块</div>
          <nav className="sidebar-nav">
            {(Object.entries(modules) as [ModuleKey, typeof modules[ModuleKey]][]).map(([key, item]) => {
              const Icon = item.icon;
              return (
                <button
                  key={key}
                  className="nav-item"
                  aria-current={page === key ? 'page' : undefined}
                  onClick={() => goTo(key)}
                >
                  <span className="nav-icon"><Icon size={17} /></span>
                  <span className="nav-text">
                    <span className="nav-title">{item.label}</span>
                    <span className="nav-desc">{item.desc}</span>
                  </span>
                </button>
              );
            })}
          </nav>

          <div className="sidebar-footer">
            <button className="sidebar-footer-btn" aria-label={dark ? '切换浅色' : '切换深色'} onClick={() => setDark(!dark)}>
              <span>{dark ? <Sun size={15} /> : <Moon size={15} />} {dark ? '浅色主题' : '深色主题'}</span>
              <span className="text-xs muted">{dark ? 'Dark' : 'Light'}</span>
            </button>
            <button className="sidebar-footer-btn" onClick={() => { setNavOpen(false); open('help'); }}>
              <span><HelpCircle size={15} /> 使用指南</span>
            </button>
          </div>
        </aside>

        <div className="workspace">
          <div className="workspace-inner">
            {visited.has('scheduling') && <Scheduling source={processes} visible={page === 'scheduling'} suspended={!!dialog} />}
            {visited.has('memory') && <Memory visible={page === 'memory'} suspended={!!dialog} />}
            {visited.has('integrated') && <Integrated visible={page === 'integrated'} suspended={!!dialog} />}

            {page === 'processes' && (
              <main>
                <div className="page-header">
                  <div className="page-title-group">
                    <div className="page-title-row">
                      <h1>进程模拟</h1>
                      {view && (
                        <span className={'status-pill ' + statusClass} aria-live="polite">
                          <span className="status-dot" />
                          {status}
                        </span>
                      )}
                    </div>
                    <p className="page-subtitle">单核 RR 时间片轮转下的进程状态转换与 PCB 管理</p>
                  </div>

                  <div className="transport">
                    <div className="speed-pills" role="group" aria-label="模拟速度">
                      {[0.5, 1, 2, 4].map(n => (
                        <button key={n} aria-pressed={speed === n} onClick={() => setSpeed(n)}>{n}×</button>
                      ))}
                    </div>
                    <span className="transport-divider" />
                    <button className="btn sm" disabled={!processes.length || busy} onClick={() => open('reset')}>
                      <RotateCcw size={13} /> 重置
                    </button>
                    <button className="btn sm" disabled={!view?.canStepBack || busy || playing} onClick={() => void request('/back')}>
                      <StepBack size={13} /> 回退
                    </button>
                    <button className="btn sm" disabled={!active || busy || playing} onClick={() => void request('/step')}>
                      <StepForward size={13} /> 单步
                    </button>
                    <button className="btn sm primary" disabled={!active} onClick={() => setPlaying(!playing)}>
                      {playing ? <><Pause size={13} /> 暂停模拟</> : <><Play size={13} /> 开始模拟</>}
                    </button>
                  </div>
                </div>

                {view ? (
                  <>
                    <ProcessKpis view={view} inspect={inspect} showQueue={open} />
                    <div className="process-layout">
                      <div className="process-main">
                        <Flow view={view} inspect={inspect} showQueue={open} />
                        <ProcessTable
                          filter={filter}
                          setFilter={setFilter}
                          importConfig={() => open('import')}
                          exportConfig={exportConfig}
                          processes={processes}
                          inspect={inspect}
                          changeState={changeState}
                          busy={busy}
                          create={() => open('create')}
                          clear={() => open('clear')}
                          demo={() => open('demo')}
                        />
                      </div>

                      <aside className="card event-stream-card" aria-label="事件日志">
                        <div className="card-head">
                          <h2 className="card-title"><ScrollText size={16} /> 实时事件流</h2>
                          <span className="chip">{view.events.length}</span>
                        </div>
                        <ol className="event-list">
                          {!view.events.length && <li className="empty-state text-xs">暂无事件记录</li>}
                          {view.events.map((e, i) => (
                            <li key={i} className={'event-item' + (i === 0 ? ' latest' : '')}>
                              <span className="event-tick">T={e.clock}</span>
                              <span>{e.message}</span>
                            </li>
                          ))}
                        </ol>
                      </aside>
                    </div>
                  </>
                ) : (
                  <div className="card empty-state">
                    {error ? (
                      <>
                        <p className="mb-3">{error}</p>
                        <button className="btn primary" onClick={() => void refresh()}>重新连接</button>
                      </>
                    ) : (
                      '正在连接模拟服务并加载进程快照…'
                    )}
                  </div>
                )}
              </main>
            )}
          </div>
        </div>
      </div>
      {dialogContent()}
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
