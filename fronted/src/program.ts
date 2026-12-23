import type { Instruction } from './memory/model';

export type Operation = Instruction | { type: 'COMPUTE' };

export function format(program: Operation[]) {
  return program.map(i => i.type === 'COMPUTE' ? 'C' : (i.type === 'WRITE' ? 'W' : 'R') + i.virtualAddress).join(' ');
}

export function parse(text: string, memoryMb: number): Instruction[];
export function parse(text: string, memoryMb: number, allowCompute: true): Operation[];
export function parse(text: string, memoryMb: number, allowCompute = false): Operation[] {
  const tokens = text.trim().split(/[\s,，]+/);
  if (!text.trim()) throw new Error('请至少输入一条指令。');
  if (tokens.length > 512) throw new Error('最多输入 512 条指令。');
  const limit = memoryMb * 1024 * 1024;
  return tokens.map((token, index) => {
    if (allowCompute && token.toUpperCase() === 'C') return { type: 'COMPUTE' };
    const match = /^([RW]?)(\d+)$/i.exec(token);
    if (!match) throw new Error('第 ' + (index + 1) + ' 条指令格式有误，请输入 R12 或 W1030 这样的读写指令。');
    const virtualAddress = Number(match[2]);
    if (virtualAddress >= limit) throw new Error('第 ' + (index + 1) + ' 条指令越界，可用地址为 0 至 ' + (limit - 1) + '。');
    return { type: match[1].toUpperCase() === 'W' ? 'WRITE' : 'READ', virtualAddress };
  });
}
