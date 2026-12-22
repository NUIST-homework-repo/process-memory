export const algorithms = {
  FCFS: ['先来先服务', '按到达顺序执行，进程运行到完成才释放 CPU。'],
  SJF: ['短作业优先', 'CPU 空闲时选择已到达的最短作业，运行中不抢占。'],
  RR: ['时间片轮转', '按就绪队列轮流执行，时间片用尽后回到队尾。'],
  EDF: ['最早截止时间优先', '优先执行截止时刻最早的进程，必要时抢占 CPU。'],
  LLF: ['最低松弛度优先', '每个 tick 比较松弛度，优先运行剩余时间最紧张的进程。'],
};

export type Algorithm = keyof typeof algorithms;
export type Job = { name: string; arrivalTime: number; totalTime: number; deadline: number };
export type Experiment = { quantum: number; processes: Job[] };
export type Slice = { pid: number | null; startTime: number; endTime: number };
export type Result = {
  algorithm: Algorithm;
  timeline: Slice[];
  processes: { pid: number; finishTime: number; turnaroundTime: number; weightedTurnaroundTime: number }[];
  averageTurnaroundTime: number;
  averageWeightedTurnaroundTime: number;
  missedDeadlines: number;
};

export const example: Experiment = {
  quantum: 3,
  processes: [
    { name: '代码编译', arrivalTime: 0, totalTime: 7, deadline: 16 },
    { name: '数据处理', arrivalTime: 1, totalTime: 4, deadline: 8 },
    { name: '文件读取', arrivalTime: 2, totalTime: 2, deadline: 5 },
    { name: '网络请求', arrivalTime: 4, totalTime: 5, deadline: 21 },
    { name: '图像渲染', arrivalTime: 6, totalTime: 3, deadline: 13 },
  ],
};

// 区间左闭右开。二分查找便于在长时序中拖动播放位置。
export function sliceIndex(timeline: Slice[], clock: number) {
  let left = 0, right = timeline.length;
  while (left < right) {
    const mid = Math.floor((left + right) / 2);
    if (timeline[mid].endTime <= clock) left = mid + 1;
    else right = mid;
  }
  return left;
}

export function sliceAt(timeline: Slice[], clock: number) {
  return timeline[sliceIndex(timeline, clock)] as Slice | undefined;
}
