import React from 'react';
import { Composition } from 'remotion';
import { PresetPreview, type PresetPreviewProps } from './PresetPreview';
import { loadFonts } from './fonts';
import { FeemReel, calculateReelMetadata } from './FeemReel';
import { FPS } from '../src/shared/timeline';

loadFonts();

const previewDefaults: PresetPreviewProps = { presetId: 'lookLabel', fields: { brand: 'Fig & Tonka' }, index: 1, style: { bodyFont: 'Mali', accent: '#F7B8CF' } };

export const Root: React.FC = () => (
  <>
    <Composition id="PresetPreview" component={PresetPreview as React.FC<any>} width={1080} height={1920} fps={30} durationInFrames={60} defaultProps={previewDefaults} />
    <Composition id="FeemReel" component={FeemReel as React.FC<any>} width={1080} height={1920} fps={FPS} durationInFrames={1}
      calculateMetadata={calculateReelMetadata as any}
      defaultProps={{ timeline: { durationInFrames: 1, shots: [], overlays: [], transitions: [], warnings: [], audio: { keepOriginal: true, volume: 0.3 }, style: { bodyFont: 'Mali', accent: '#F7B8CF' } } }} />
  </>
);
