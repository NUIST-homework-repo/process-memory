import { useState } from 'react';
import { FileJson, Upload } from 'lucide-react';
import { Modal } from './Modal';
import { pidLabel, type ProcessConfig } from './simulation';

const endpoint = '/api/processes/config';

export async function downloadConfig(): Promise<string | undefined> {
  const response = await fetch(endpoint, { cache: 'no-store', signal: AbortSignal.timeout(8000) });
  const data = await response.json();
  if (!response.ok) return data.message || '无法导出配置';
  const file = new Blob([JSON.stringify(data, null, 2) + '\n'], { type: 'application/json' });
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'processes.json';
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

type Props = {
  count: number;
  busy: boolean;
  close: () => void;
  apply: (config: ProcessConfig) => void;
};

export function ImportDialog({ count, busy, close, apply }: Props) {
  const [fileName, setFileName] = useState('');
  const [preview, setPreview] = useState<ProcessConfig>();
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState('');

  async function selectFile(file: File) {
    setFileName(file.name);
    setPreview(undefined);
    setError('');
    if (!file.name.toLowerCase().endsWith('.json')) return setError('请选择扩展名为 .json 的配置文件。');
    if (!file.size || file.size > 1024 * 1024) return setError('文件不能为空，大小不能超过 1 MB。');
    setChecking(true);
    try {
      // 直接发送文件内容，让预览和正式导入使用同一套字段与类型校验。
      const response = await fetch(endpoint + '/preview', {
        method: 'POST', body: file, headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(8000),
      });
      const data = await response.json();
      if (response.ok) setPreview(data);
      else setError(data.message || '配置文件格式错误，请重新选择。');
    } catch {
      setError('无法校验配置，请检查后端连接后重新选择文件。');
    } finally {
      setChecking(false);
    }
  }

  return <Modal title="导入进程配置" close={() => { if (!busy) close(); }}>
    <label className="file-picker">
      <input type="file" accept=".json,application/json" aria-label="选择 JSON 文件"
        disabled={busy || checking} onChange={event => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = '';
          if (file) void selectFile(file);
        }}/>
      <FileJson size={26}/>
      <span className="truncate max-w-full">{fileName || '选择 JSON 文件'}</span>
      <span className="muted text-xs">{checking ? '正在校验…' : fileName ? '点击重新选择' : '最多 100 个进程，文件不超过 1 MB'}</span>
    </label>
    {error && <p className="danger-text" role="alert">{error}</p>}
    {!preview && !checking && <p className="text-sm mt-2">可使用「导出配置」生成模板。每个进程需填写名称、优先级、所需时间和内存。</p>}
    {preview && <>
      <h3 className="font-semibold mb-2" aria-live="polite">将导入 {preview.processes.length} 个进程</h3>
      <ol className="preview-list" tabIndex={0} aria-label="进程配置预览">
        {preview.processes.map((p, i) => <li key={i}>
          <span className="font-mono muted">{pidLabel(i + 1)}</span>
          <div className="min-w-0">
            <strong className="wrap-anywhere">{p.name}</strong>
            <p className="text-xs muted">优先级 {p.priority} · {p.totalTime} ticks · {p.memoryMb} MB</p>
          </div>
        </li>)}
      </ol>
      <p className="mt-3 text-sm">{count > 0 && <b>将覆盖当前 {count} 个进程及日志。</b>}按文件顺序重新分配 PID，模拟时钟和进度归零。</p>
    </>}
    <footer>
      <button className="btn" disabled={busy} onClick={close}>取消</button>
      <button className="btn primary" disabled={!preview || busy} onClick={() => preview && apply(preview)}>
        <Upload/>{busy ? '请稍候' : '确认导入'}
      </button>
    </footer>
  </Modal>;
}
