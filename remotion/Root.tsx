import React from 'react';
import { Composition } from 'remotion';
import { PresetPreview, type PresetPreviewProps } from './PresetPreview';
import { loadFonts } from './fonts';

loadFonts();

const previewDefaults: PresetPreviewProps = { presetId: 'lookLabel', fields: { brand: 'Fig & Tonka' }, index: 1, style: { bodyFont: 'Mali', accent: '#F7B8CF' } };

export const Root: React.FC = () => (
  <>
    <Composition id="PresetPreview" component={PresetPreview as React.FC<any>} width={1080} height={1920} fps={30} durationInFrames={60} defaultProps={previewDefaults} />
  </>
);
