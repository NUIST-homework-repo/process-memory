import { useState, type FormEvent } from 'react';
import { Modal } from '../Modal';
import { example, type Experiment, type Instruction } from './model';

function format(program: Instruction[]) {
  return program.map(i => (i.type === 'WRITE' ? 'W' : 'R') + i.virtualAddress).join(' ');
}

function parse(text: string, memoryMb: number): Instruction[] {
  const tokens = text.trim().split(/[\s,，]+/);
  if (!text.trim()) throw new Error('请至少输入一条指令。');
  if (tokens.length > 512) throw new Error('最多输入 512 条指令。');
  const limit = memoryMb * 1024 * 1024;
  return tokens.map((token, index) => {
    const match = /^([RW]?)(\d+)$/i.exec(token);
    if (!match) throw new Error('第 ' + (index + 1) + ' 条指令格式有误，请输入 R12 或 W1030 这样的读写指令。');
    const virtualAddress = Number(match[2]);
    if (virtualAddress >= limit) throw new Error('第 ' + (index + 1) + ' 条指令越界，可用地址为 0 至 ' + (limit - 1) + '。');
    return { type: match[1].toUpperCase() === 'W' ? 'WRITE' : 'READ', virtualAddress };
  });
}

export function Editor({ initial, close, apply }: {
  initial: Experiment; close: () => void; apply: (config: Experiment) => void;
}) {
  const [params, setParams] = useState(initial);
  const [text, setText] = useState(format(initial.instructions));
  const [error, setError] = useState('');
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      apply({ ...params, instructions: parse(text, params.memoryMb) });
    } catch (problem) {
      setError((problem as Error).message);
    }
  }
  return <Modal title="配置分页实验" close={close}>
    <form className="memory-editor" onSubmit={submit} onChange={() => setError('')}>
      <div className="memory-fields">
        {([['memoryMb', '虚拟内存 (MB)', 65536], ['pageSize', '页大小 (字节)', 65536],
          ['frameCount', '页框数', 32]] as const).map(([key, name, max]) =>
          <label key={key}>{name}
            <input type="number" required min={1} max={max} value={Number.isNaN(params[key]) ? '' : params[key]}
              onChange={e => setParams({ ...params, [key]: e.target.valueAsNumber })}/>
          </label>)}
      </div>
      <label>访存指令
        <textarea rows={4} required aria-describedby="address-format" value={text} onChange={e => setText(e.target.value)}/>
      </label>
      <p id="address-format" className="muted text-sm">输入虚拟字节地址，用空格或逗号分隔，最多 512 条。R12 表示读地址 12，W1030 表示写地址 1030，省略字母默认读。</p>
      {error && <p className="danger-text mt-2" role="alert">{error}</p>}
      <footer>
        <button type="button" className="link mr-auto" onClick={() => {
          setParams(example); setText(format(example.instructions)); setError('');
        }}>载入示例</button>
        <button type="button" className="btn" onClick={close}>取消</button>
        <button className="btn primary" type="submit">应用并重置</button>
      </footer>
    </form>
  </Modal>;
}
