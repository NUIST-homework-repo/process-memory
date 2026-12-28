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
    // 仅滚动容器内部，避免长序列回放时带动整个页面抖动。
    grid.current?.querySelectorAll<HTMLElement>('.memory-scroll').forEach(container => {
      const target = container.querySelector<HTMLElement>('tr.current, [data-current="true"]');
      if (!target) container.scrollTop = 0;
      else {
        const headerHeight = container.querySelector('thead')?.offsetHeight ?? 0;
        const top = target.offsetTop - headerHeight;
        const bottom = target.offsetTop + target.offsetHeight - container.clientHeight;
        if (top < container.scrollTop) container.scrollTop = top;
        else if (bottom > container.scrollTop) container.scrollTop = bottom;
      }
    });
  }, [position, result]);
  return grid;
}
