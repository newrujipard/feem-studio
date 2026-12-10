import React from 'react';
import { AbsoluteFill } from 'remotion';
import type { ShotLook } from '../src/shared/types';

/** Zoom/position as a transform, brightness/contrast/saturation as a CSS filter. */
export function lookStyle(look?: ShotLook): { transform: string; filter?: string } {
  if (!look) return { transform: '' };
  const t = `translate(${look.x}%, ${look.y}%) scale(${look.scale})`;
  const f = [look.brightness !== 1 && `brightness(${look.brightness})`, look.contrast !== 1 && `contrast(${look.contrast})`,
    look.saturation !== 1 && `saturate(${look.saturation})`].filter(Boolean).join(' ');
  return { transform: t, filter: f || undefined };
}

/** Warm (orange) or cool (blue) tint over the picture. */
export const WarmthLayer: React.FC<{ look?: ShotLook }> = ({ look }) => {
  if (!look || !look.warmth) return null;
  const c = look.warmth > 0 ? '255,140,40' : '40,120,255';
  return <AbsoluteFill style={{ background: `rgba(${c},${Math.min(0.35, Math.abs(look.warmth) * 0.35)})`, mixBlendMode: 'soft-light' }} />;
};

/** Ready-made colour looks (like CapCut filters), named in Thai. */
export const FILTERS: { name: string; look: Omit<ShotLook, 'scale' | 'x' | 'y'> }[] = [
  { name: 'ปกติ', look: { brightness: 1, contrast: 1, saturation: 1, warmth: 0 } },
  { name: 'สดใส', look: { brightness: 1.04, contrast: 1.06, saturation: 1.25, warmth: 0.05 } },
  { name: 'ละมุน', look: { brightness: 1.06, contrast: 0.92, saturation: 0.92, warmth: 0.25 } },
  { name: 'ขาวใส', look: { brightness: 1.12, contrast: 0.95, saturation: 0.95, warmth: -0.05 } },
  { name: 'อุ่นแดด', look: { brightness: 1.02, contrast: 1.04, saturation: 1.1, warmth: 0.5 } },
  { name: 'เย็นมินิมอล', look: { brightness: 1.05, contrast: 0.96, saturation: 0.85, warmth: -0.35 } },
  { name: 'ฟิล์ม', look: { brightness: 0.98, contrast: 0.88, saturation: 0.8, warmth: 0.3 } },
  { name: 'ขาวดำ', look: { brightness: 1.02, contrast: 1.1, saturation: 0, warmth: 0 } },
];
