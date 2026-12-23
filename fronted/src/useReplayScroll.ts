import { useEffect, useRef } from 'react';

export function useSequenceScroll(position: number) {
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = strip.current;
    if (!node) return;
    const current = node.querySelector<HTMLElement>('[aria-current="step"]');
    if (!current) node.scrollLeft = 0;
    else if (current.offsetLeft < node.scrollLeft || current.offsetLeft + current.offsetWidth > node.scrollLeft + node.clientWidth) {
      node.scrollLeft = current.offsetLeft - node.clientWidth / 3;
    }
  }, [position]);
  return strip;
}

export function useRowScroll(position: number, result: object) {
  const grid = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // 只滚动表格内部，避免长序列回放时把操作区推离屏幕。
    grid.current?.querySelectorAll<HTMLElement>('.memory-scroll').forEach(container => {
      const row = container.querySelector<HTMLElement>('tr.current');
      if (!row) container.scrollTop = 0;
      else {
        const top = row.offsetTop - (container.querySelector('thead')?.offsetHeight ?? 0);
        const bottom = row.offsetTop + row.offsetHeight - container.clientHeight;
        if (top < container.scrollTop) container.scrollTop = top;
        else if (bottom > container.scrollTop) container.scrollTop = bottom;
      }
    });
  }, [position, result]);
  return grid;
}
