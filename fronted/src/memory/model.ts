export const algorithms = {
  OPT: 'OPT',
  LRU: 'LRU',
  CLOCK: 'Clock',
};

export type Algorithm = keyof typeof algorithms;
export type Instruction = { type: 'READ' | 'WRITE'; virtualAddress: number };
export type Experiment = {
  memoryMb: number;
  pageSize: number;
  frameCount: number;
  instructions: Instruction[];
};
export type Frame = {
  number: number;
  pageNumber: number;
  dirty: boolean;
  referenced: boolean;
  lastAccessTime: number;
};
export type Access = {
  evictedPid: number | null;
  instruction: Instruction;
  pageNumber: number;
  offset: number;
  frameNumber: number;
  physicalAddress: number;
  pageFault: boolean;
  evictedPage: number | null;
  writeBack: boolean;
};
export type Step = { access: Access; frames: Frame[]; hand: number | null };
export type Result = {
  algorithm: Algorithm;
  steps: Step[];
  faultCount: number;
  faultRate: number;
  replacementCount: number;
  writeBackCount: number;
  releasedFrames: number[];
};

export const example: Experiment = {
  memoryMb: 1, pageSize: 1024, frameCount: 3,
  instructions: [
    { type: 'READ', virtualAddress: 12 }, { type: 'WRITE', virtualAddress: 1030 },
    { type: 'READ', virtualAddress: 2048 }, { type: 'READ', virtualAddress: 36 },
    { type: 'READ', virtualAddress: 3080 }, { type: 'READ', virtualAddress: 1024 },
    { type: 'WRITE', virtualAddress: 4100 }, { type: 'READ', virtualAddress: 0 },
    { type: 'READ', virtualAddress: 3072 }, { type: 'READ', virtualAddress: 2050 },
    { type: 'READ', virtualAddress: 16 }, { type: 'READ', virtualAddress: 1030 },
  ],
};

export const action = (i: Instruction) => i.type === 'READ' ? '读' : '写';
export const percent = (ratio: number) => (ratio * 100).toFixed(2) + '%';

// 根据前后快照解释实际被换出的页，回放时不重新运行置换算法。
export function explainVictim(result: Result, index: number) {
  const { frameNumber, evictedPage } = result.steps[index].access;
  if (evictedPage === null) return '';
  const before = result.steps[index - 1];
  const victim = before.frames.find(f => f.number === frameNumber)!;
  switch (result.algorithm) {
    case 'OPT': {
      const next = result.steps.findIndex((s, i) => i > index && s.access.pageNumber === evictedPage);
      return next < 0 ? '后续不再访问该页' : '该页下次使用最晚，在第 ' + (next + 1) + ' 步';
    }
    case 'LRU':
      return '该页最久未用，上次访问在第 ' + (victim.lastAccessTime + 1) + ' 步';
    case 'CLOCK': {
      const count = before.frames.length;
      const skipped = (frameNumber - before.hand! + count) % count || (victim.referenced ? count : 0);
      return '从页框 ' + before.hand + ' 开始，' + (skipped ? '清除 ' + skipped + ' 个访问位后' : '') + '找到访问位为 0 的页';
    }
  }
}
