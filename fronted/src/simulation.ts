import { useCallback, useEffect, useRef, useState } from 'react';

export const states = {
  RUNNING: '运行中', READY: '就绪', BLOCKED: '阻塞', COMPLETED: '已完成', TERMINATED: '已终止',
};
export type State = keyof typeof states;
export type ProcessInput = { name: string; priority: number; totalTime: number; memoryMb: number };
export type ProcessConfig = { processes: ProcessInput[] };
export type PCB = ProcessInput & {
  pid: number;
  runTime: number;
  state: State;
  programCounter: number;
  remainingTime: number;
  arrivalTime: number;
  finishTime: number | null;
  deadline: number | null;
  turnaroundTime: number | null;
  weightedTurnaroundTime: number | null;
};
export type Simulation = {
  clock: number;
  sliceUsed: number;
  quantum: number;
  ready: number[];
  processes: PCB[];
  events: { clock: number; message: string }[];
  canStepBack: boolean;
};

export const pidLabel = (pid: number) => 'P' + String(pid).padStart(2, '0');
export const ended = (p: PCB) => p.state === 'TERMINATED' || p.state === 'COMPLETED';

export function useSimulation() {
  const [view, setView] = useState<Simulation>();
  const [error, setError] = useState('');
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);

  // 上一次请求完成后再安排下一个 tick，避免慢请求造成时钟重叠。
  const request = useCallback(async (path = '', method = 'POST', body?: ProcessInput | ProcessConfig) => {
    if (pending.current) return false;
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/processes' + path, {
        method,
        headers: body ? { 'Content-Type': 'application/json' } : {},
        body: body && JSON.stringify(body),
        signal: AbortSignal.timeout(8000),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.message || '操作未成功，请刷新状态后重试。');
        setPlaying(false);
        return false;
      }
      const result: Simulation = data;
      setView(result);
      if (!result.processes.some(p => p.state === 'RUNNING')) setPlaying(false);
      return true;
    } catch {
      setPlaying(false);
      setError('无法连接模拟服务，请确认后端已启动，然后刷新状态。');
      return false;
    } finally {
      setBusy(false);
      pending.current = false;
    }
  }, []);

  const refresh = useCallback(() => request('', 'GET'), [request]);
  useEffect(() => { void refresh(); }, [refresh]);
  useEffect(() => {
    if (!playing || busy) return;
    const id = window.setTimeout(() => void request('/step'), 1000 / speed);
    return () => clearTimeout(id);
  }, [playing, speed, busy, request, view]);

  return { view, request, refresh, error, setError, playing, setPlaying, speed, setSpeed, busy };
}
