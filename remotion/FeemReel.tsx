import React from 'react';
import { AbsoluteFill, Freeze, Img, OffthreadVideo, Sequence, continueRender, delayRender, interpolate, useCurrentFrame, type CalculateMetadataFunction } from 'remotion';
import { FreeTextView } from './text/FreeText';
import { lookStyle, WarmthLayer } from './look';
import type { Shot, Timeline } from '../src/shared/timeline';
import { PRESETS } from './text/registry';
import type { PresetId } from './text/presetIds';
import { TRANSITIONS } from './transitions/registry';

export interface FeemReelProps { timeline: Timeline; [k: string]: unknown }

const ShotView: React.FC<{ shot: Shot; volume: number }> = ({ shot, volume }) => {
  const frame = useCurrentFrame();
  const flip = shot.mirror ? 'scaleX(-1)' : '';
  const { transform, filter } = lookStyle(shot.look);
  if (shot.kind === 'still') {
    const z = interpolate(frame, [0, shot.durationInFrames], [1, 1.03]);
    return <AbsoluteFill style={{ filter }}><Img src={shot.src} style={{ width: '100%', height: '100%', objectFit: 'cover', transform: `${transform} ${flip} scale(${z})` }} /><WarmthLayer look={shot.look} /></AbsoluteFill>;
  }
  const video = (
    <OffthreadVideo src={shot.src} startFrom={shot.trimStartFrame} volume={shot.freeze ? 0 : volume} playbackRate={shot.playbackRate ?? 1}
      style={{ width: '100%', height: '100%', objectFit: 'cover', transform: `${transform} ${flip}` }} />
  );
  return (
    <AbsoluteFill style={{ filter, overflow: 'hidden' }}>
      {shot.freeze ? <Freeze frame={0}>{video}</Freeze> : video}
      <WarmthLayer look={shot.look} />
    </AbsoluteFill>
  );
};

/** Fonts the user added on this Mac: loaded before the frame is drawn. */
const loaded = new Set<string>();
const UserFonts: React.FC<{ fonts?: Timeline['fonts'] }> = ({ fonts }) => {
  const [handle] = React.useState(() => (fonts?.some(f => !loaded.has(f.src)) ? delayRender('Loading user fonts') : null));
  React.useEffect(() => {
    if (handle === null) return;
    Promise.all((fonts ?? []).filter(f => !loaded.has(f.src)).map(async f => {
      const face = new FontFace(f.family, `url("${f.src}")`);
      document.fonts.add(await face.load());
      loaded.add(f.src);
    })).catch(e => console.error(e)).finally(() => continueRender(handle));
  }, [handle, fonts]);
  return null;
};

export const FeemReel: React.FC<FeemReelProps> = ({ timeline }) => {
  const frame = useCurrentFrame();
  const volume = timeline.audio.keepOriginal ? timeline.audio.volume : 0;
  const active = timeline.transitions.find(t => frame >= t.atFrame && frame < t.atFrame + t.durationInFrames);
  const def = active && active.id !== 'cut' ? TRANSITIONS[active.id] : undefined;
  const p = active ? (frame - active.atFrame + 0.5) / active.durationInFrames : 0;
  return (
    <AbsoluteFill style={{ background: def?.backdrop ?? 'black' }}>
      <AbsoluteFill style={{ overflow: 'hidden', ...(def ? def.layer(p) : {}) }}>
        {timeline.shots.map((s, i) => (
          <Sequence key={i} from={s.fromFrame} durationInFrames={s.durationInFrames}>
            <ShotView shot={s} volume={s.volume !== undefined && timeline.audio.keepOriginal ? s.volume : volume} />
          </Sequence>
        ))}
        {timeline.overlays.map((o, i) => {
          const P = PRESETS[o.presetId as PresetId] ?? PRESETS.none;
          return (
            <Sequence key={`o${i}`} from={o.fromFrame} durationInFrames={o.durationInFrames}>
              <OverlayView P={P} o={o} style={timeline.style} />
            </Sequence>
          );
        })}
      </AbsoluteFill>
      {def?.Decor && <def.Decor p={p} style={timeline.style} />}
      <UserFonts fonts={timeline.fonts} />
      {(timeline.texts ?? []).map(t => (
        <Sequence key={t.id} from={t.fromFrame} durationInFrames={t.durationInFrames}>
          <FreeTextView t={t} durationInFrames={t.durationInFrames} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};

const OverlayView: React.FC<{ P: React.FC<any>; o: Timeline['overlays'][number]; style: Timeline['style'] }> = ({ P, o, style }) => {
  const frame = useCurrentFrame();
  return <P fields={o.fields} index={o.index} frame={frame} durationInFrames={o.durationInFrames} style={style} />;
};

export const calculateReelMetadata: CalculateMetadataFunction<FeemReelProps> = ({ props }) => ({
  durationInFrames: Math.max(1, props.timeline.durationInFrames),
});
