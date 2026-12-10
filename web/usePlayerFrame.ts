import { useEffect, useState } from 'react';
import type { PlayerRef } from '@remotion/player';

/** The frame the preview is showing, kept in step with the player. */
export function usePlayerFrame(ref: React.RefObject<PlayerRef>, ready: boolean): number {
  const [frame, setFrame] = useState(0);
  useEffect(() => {
    const p = ref.current;
    if (!p) return;
    const f = (e: any) => setFrame(e.detail.frame);
    p.addEventListener('frameupdate', f);
    p.addEventListener('seeked', f);
    return () => { p.removeEventListener('frameupdate', f); p.removeEventListener('seeked', f); };
  }, [ref, ready]);
  return frame;
}
