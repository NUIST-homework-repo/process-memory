import type { Algorithm as Scheduling, Result as Schedule } from '../scheduling/model';
import type { Access, Algorithm as Replacement, Frame } from '../memory/model';
import { parse, type Operation } from '../program';

export type Job = {
  name: string;
  arrivalTime: number;
  memoryMb: number;
  deadline: number;
  instructions: Operation[];
};
export type Experiment = {
  scheduling: Scheduling;
  replacement: Replacement;
  quantum: number;
  pageSize: number;
  frameCount: number;
  processes: Job[];
};
export type Step = {
  startTime: number;
  endTime: number;
  pid: number | null;
  access: Access | null;
  frames: (Frame & { pid: number })[];
  releasedFrames: number[];
  hand: number | null;
};
export type Result = {
  schedule: Schedule;
  steps: Step[];
  metrics: { accessCount: number; faultCount: number; faultRate: number };
  replacementCount: number;
  writeBackCount: number;
};

export const example: Experiment = {
  scheduling: 'RR', replacement: 'LRU', quantum: 2, pageSize: 1024, frameCount: 3,
  processes: [
    { name: '数据处理', arrivalTime: 0, memoryMb: 2, deadline: 12,
      instructions: parse('W12 R1030 R12 C R16', 2, true) },
    { name: '文件读取', arrivalTime: 1, memoryMb: 1, deadline: 9,
      instructions: parse('R12 R2048 R32 C R3080 R2048', 1, true) },
  ],
};
