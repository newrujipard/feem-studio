import React from 'react';
import { Player, type PlayerRef } from '@remotion/player';
import { FeemReel } from '../../remotion/FeemReel';
import { FPS, type Timeline } from '../../src/shared/timeline';

export const PreviewPane: React.FC<{ timeline: Timeline; playerRef: React.RefObject<PlayerRef>; children?: React.ReactNode }> = ({ timeline, playerRef, children }) => (
  <aside className="col preview">
    <h3>พรีวิว</h3>
    <div className="player" data-testid="preview">
      {timeline.durationInFrames > 0
        ? <Player ref={playerRef} component={FeemReel as any} inputProps={{ timeline }} durationInFrames={timeline.durationInFrames}
            compositionWidth={1080} compositionHeight={1920} fps={FPS} controls style={{ width: '100%', aspectRatio: '9 / 16' }} acknowledgeRemotionLicense />
        : <div className="empty">ใส่ช็อตแล้วพรีวิวจะขึ้นตรงนี้</div>}
    </div>
    <p className="len">ยาว {(timeline.durationInFrames / FPS).toFixed(1)} วิ <span className="muted">(เป้า 40–60)</span></p>
    {timeline.warnings.length > 0 && <ul className="warnings">{timeline.warnings.map(w => <li key={w}>{w}</li>)}</ul>}
    {children}
  </aside>
);
