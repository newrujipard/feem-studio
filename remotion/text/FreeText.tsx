import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import type { Timeline } from '../../src/shared/timeline';

type T = NonNullable<Timeline['texts']>[number];

/** A free text layer: placed by its centre (% of the frame), fades in/out, in any loaded font. */
export const FreeTextView: React.FC<{ t: T; durationInFrames: number }> = ({ t, durationInFrames }) => {
  const frame = useCurrentFrame();
  const o = interpolate(frame, [0, 5, Math.max(6, durationInFrames - 5), Math.max(7, durationInFrames)], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const s = interpolate(frame, [0, 6], [0.92, 1], { extrapolateRight: 'clamp' });
  const stroke = Math.max(3, Math.round(t.size / 12));
  const look: React.CSSProperties =
    t.style === 'outline' ? { WebkitTextStroke: `${stroke}px rgba(0,0,0,0.85)`, paintOrder: 'stroke fill' } :
    t.style === 'box' ? { background: 'rgba(255,255,255,0.92)', color: t.color.toUpperCase() === '#FFFFFF' ? '#2B2226' : t.color, padding: '0.15em 0.45em', borderRadius: '0.3em' } :
    t.style === 'shadow' ? { textShadow: '0 4px 18px rgba(0,0,0,0.55), 0 2px 4px rgba(0,0,0,0.4)' } : {};
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <div style={{ position: 'absolute', left: `${t.x}%`, top: `${t.y}%`, transform: `translate(-50%, -50%) scale(${s})`, opacity: o, maxWidth: '90%',
        fontFamily: `"${t.font}", "Mali", sans-serif`, fontSize: t.size, fontWeight: 600, color: t.color, lineHeight: 1.2, textAlign: 'center',
        whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', ...look }} data-testid="free-text">
        {t.text}
      </div>
    </AbsoluteFill>
  );
};
