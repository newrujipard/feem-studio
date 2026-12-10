import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import type { Style } from './style';
import { PRESETS } from './text/registry';
import type { PresetId } from './text/presetIds';

export interface PresetPreviewProps { presetId: PresetId; fields: Record<string, string>; index: number; style: Style }

/** One preset over a neutral photo-like background; used for design checks and preset thumbnails. */
export const PresetPreview: React.FC<PresetPreviewProps> = ({ presetId, fields, index, style }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const P = PRESETS[presetId];
  return (
    <AbsoluteFill style={{ background: 'linear-gradient(160deg,#cdb8a8 0%,#8f7a70 55%,#4d3f3c 100%)' }}>
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 48%, rgba(255,240,230,0.55), transparent 55%)' }} />
      <P fields={fields} index={index} frame={frame} durationInFrames={durationInFrames} style={style} />
    </AbsoluteFill>
  );
};
