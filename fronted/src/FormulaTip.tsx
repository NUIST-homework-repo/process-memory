import { useEffect, useState, type ReactNode } from 'react';

type FormulaTipProps = {
  formula: string;
  detail: string;
  children: ReactNode;
};

export function FormulaTip({ formula, detail, children }: FormulaTipProps) {
  const [pos, setPos] = useState<{ x: number; y: number }>();

  useEffect(() => {
    if (!pos) return;
    const hide = () => setPos(undefined);
    window.addEventListener('scroll', hide, true);
    return () => window.removeEventListener('scroll', hide, true);
  }, [pos]);

  function show(el: HTMLElement) {
    const rect = el.getBoundingClientRect();
    const margin = Math.min(170, window.innerWidth / 2 - 8);
    const x = Math.min(Math.max(rect.left + rect.width / 2, margin), window.innerWidth - margin);
    setPos({ x, y: rect.top });
  }

  return <>
    <span
      className="formula-trigger"
      tabIndex={0}
      onMouseEnter={e => show(e.currentTarget)}
      onFocus={e => show(e.currentTarget)}
      onMouseLeave={() => setPos(undefined)}
      onBlur={() => setPos(undefined)}
    >{children}</span>
    {pos && <span className="formula-tip" role="tooltip" style={{ left: pos.x, top: pos.y }}>
      <strong>{formula}</strong>
      <span>{detail}</span>
    </span>}
  </>;
}
