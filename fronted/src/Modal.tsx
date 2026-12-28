import { useLayoutEffect, useRef, type ReactNode, type FormEvent } from 'react';
import { X } from 'lucide-react';
import type { ProcessInput } from './simulation';

type Props = { title: string; close: () => void; children: ReactNode };

export function Modal({ title, close, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    dialog.querySelector('input')?.focus();
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={ref} aria-labelledby="dialog-title" onCancel={e => { e.preventDefault(); close(); }}>
      <div className="modal-header">
        <h2 id="dialog-title">{title}</h2>
        <button type="button" className="icon-btn" aria-label="关闭" onClick={close}><X size={18} /></button>
      </div>
      <div className="modal-body">{children}</div>
    </dialog>
  );
}

export function CreateDialog({ close, create, busy }: {
  close: () => void; create: (data: ProcessInput) => void; busy: boolean;
}) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    create({
      name: String(data.get('name')).trim(),
      memoryMb: Number(data.get('memoryMb')),
      totalTime: Number(data.get('totalTime')),
      priority: Number(data.get('priority')),
    });
  }

  return (
    <Modal title="新建进程" close={close}>
      <form onSubmit={submit}>
        <label>进程名称
          <input name="name" placeholder="例如：视频解码" required maxLength={24}
            pattern=".*\S.*" title="请输入非空名称" />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label>所需时间 (ticks)
            <input type="number" required name="totalTime" min={1} max={9999} defaultValue={10} />
          </label>
          <label>所需内存 (MB)
            <input type="number" required name="memoryMb" min={1} max={65536} defaultValue={128} />
          </label>
        </div>
        <label>优先级 (1–10)
          <input type="number" required name="priority" min={1} max={10} defaultValue={3} />
        </label>
        <p className="muted text-xs">数值越小优先级越高；当前模块采用 RR 队列顺序轮转。</p>
        <footer>
          <button type="button" className="btn" onClick={close}>取消</button>
          <button className="btn primary" disabled={busy}>创建进程</button>
        </footer>
      </form>
    </Modal>
  );
}
