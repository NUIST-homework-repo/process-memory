import { useEffect, useState } from 'react';

// 切换算法或配置时取消旧请求，避免较慢的响应覆盖当前实验。
export function useExperimentResult<T>(url: string, config: object, failure: string): { data?: T; error?: string } {
  const [response, setResponse] = useState<{ config: object; data?: T; error?: string }>();
  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort('timeout'), 15000);
    async function run() {
      try {
        const result = await fetch(url, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(config), signal: controller.signal,
        });
        const data = await result.json();
        if (controller.signal.aborted) return;
        setResponse(result.ok ? { config, data } : { config, error: data.message || '请检查实验配置。' });
      } catch {
        if (controller.signal.reason !== 'cancel') setResponse({ config, error: failure });
      } finally {
        clearTimeout(timer);
      }
    }
    void run();
    return () => { clearTimeout(timer); controller.abort('cancel'); };
  }, [config, url, failure]);

  return response?.config === config ? response : {};
}
