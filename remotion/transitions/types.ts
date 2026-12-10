import type React from 'react';
import type { Style } from '../style';
export interface TransitionDef {
  /** style applied to the whole video+overlay layer at progress p (0→1, cut happens at 0.5) */
  layer: (p: number) => React.CSSProperties;
  /** background shown behind the layer while it is shrunk */
  backdrop?: string;
  /** drawn above the layer */
  Decor?: React.FC<{ p: number; style: Style }>;
}
export const bump = (p: number) => Math.sin(Math.PI * Math.min(1, Math.max(0, p)));
