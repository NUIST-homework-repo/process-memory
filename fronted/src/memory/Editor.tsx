import { useState, type FormEvent } from 'react';
import { Modal } from '../Modal';
import { example, type Experiment } from './model';
import { format, parse } from '../program';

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

  return (
    <Modal title="配置分页实验" close={close}>
      <form className="memory-editor" onSubmit={submit} onChange={() => setError('')}>
        <div className="memory-fields">
          {([
            ['memoryMb', '虚拟内存 (MB)', 65536],
            ['pageSize', '页大小 (字节)', 65536],
            ['frameCount', '页框数', 32],
          ] as const).map(([key, name, max]) => (
            <label key={key}>
              {name}
              <input
                type="number"
                required
                min={1}
                max={max}
                value={Number.isNaN(params[key]) ? '' : params[key]}
                onChange={e => setParams({ ...params, [key]: e.target.valueAsNumber })}
              />
            </label>
          ))}
        </div>
        <label>
          访存指令序列
          <textarea rows={4} required aria-describedby="address-format" value={text} onChange={e => setText(e.target.value)} />
        </label>
        <p id="address-format" className="muted text-xs">
          输入虚拟字节地址，用空格或逗号分隔，最多 512 条。<code>R12</code> 表示读地址 12，<code>W1030</code> 表示写地址 1030，省略字母默认读。
        </p>
        {error && <p className="danger-text mt-2 text-sm" role="alert">{error}</p>}
        <footer>
          <button
            type="button"
            className="link mr-auto"
            onClick={() => { setParams(example); setText(format(example.instructions)); setError(''); }}
          >
            载入示例
          </button>
          <button type="button" className="btn" onClick={close}>取消</button>
          <button className="btn primary" type="submit">应用并重置</button>
        </footer>
      </form>
    </Modal>
  );
}
