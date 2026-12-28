export type PidColor = {
  solid: string;
  soft: string;
  text: string;
  border: string;
};

export const PID_COLORS: PidColor[] = [
  { solid: '#0d9488', soft: 'rgba(13, 148, 136, 0.12)', text: '#0f766e', border: 'rgba(13, 148, 136, 0.35)' },
  { solid: '#4f46e5', soft: 'rgba(79, 70, 229, 0.12)', text: '#4338ca', border: 'rgba(79, 70, 229, 0.35)' },
  { solid: '#d97706', soft: 'rgba(217, 119, 6, 0.13)', text: '#b45309', border: 'rgba(217, 119, 6, 0.38)' },
  { solid: '#7c3aed', soft: 'rgba(124, 58, 237, 0.12)', text: '#6d28d9', border: 'rgba(124, 58, 237, 0.35)' },
  { solid: '#0284c7', soft: 'rgba(2, 132, 199, 0.12)', text: '#0369a1', border: 'rgba(2, 132, 199, 0.35)' },
  { solid: '#e11d48', soft: 'rgba(225, 29, 72, 0.11)', text: '#be123c', border: 'rgba(225, 29, 72, 0.34)' },
  { solid: '#059669', soft: 'rgba(5, 150, 105, 0.12)', text: '#047857', border: 'rgba(5, 150, 105, 0.35)' },
  { solid: '#ea580c', soft: 'rgba(234, 88, 12, 0.12)', text: '#c2410c', border: 'rgba(234, 88, 12, 0.35)' },
];

export const PID_COLORS_DARK: PidColor[] = [
  { solid: '#14b8a6', soft: 'rgba(45, 212, 191, 0.16)', text: '#5eead4', border: 'rgba(45, 212, 191, 0.4)' },
  { solid: '#6366f1', soft: 'rgba(129, 140, 248, 0.16)', text: '#a5b4fc', border: 'rgba(129, 140, 248, 0.4)' },
  { solid: '#f59e0b', soft: 'rgba(251, 191, 36, 0.16)', text: '#fcd34d', border: 'rgba(251, 191, 36, 0.4)' },
  { solid: '#8b5cf6', soft: 'rgba(167, 139, 250, 0.16)', text: '#c4b5fd', border: 'rgba(167, 139, 250, 0.4)' },
  { solid: '#38bdf8', soft: 'rgba(56, 189, 248, 0.16)', text: '#7dd3fc', border: 'rgba(56, 189, 248, 0.4)' },
  { solid: '#fb7185', soft: 'rgba(251, 113, 133, 0.16)', text: '#fda4af', border: 'rgba(251, 113, 133, 0.4)' },
  { solid: '#10b981', soft: 'rgba(52, 211, 153, 0.16)', text: '#6ee7b7', border: 'rgba(52, 211, 153, 0.4)' },
  { solid: '#fb923c', soft: 'rgba(251, 146, 60, 0.16)', text: '#fdba74', border: 'rgba(251, 146, 60, 0.4)' },
];

export function pidColor(pid: number): PidColor {
  const index = Math.abs(pid - 1) % PID_COLORS.length;
  return {
    solid: `var(--pid-${index}-solid)`,
    soft: `var(--pid-${index}-soft)`,
    text: `var(--pid-${index}-text)`,
    border: `var(--pid-${index}-border)`,
  };
}
