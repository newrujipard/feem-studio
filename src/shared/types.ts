export type ReviewType = 'fashion' | 'clinic' | 'food' | 'product' | 'lifestyle';

export interface Clip {
  id: string; sourceName: string; kind: 'video' | 'still';
  durationSec: number; width: number; height: number;
  normalizedPath: string; proxyPath: string; thumbPath: string;
  /** shown on the clip tile, e.g. HDR converted without tone-mapping */
  warning?: string;
  /** shots found inside a long clip (scene cuts at import, or picked by hand on the filmstrip) */
  segments?: Segment[];
  /** measured candidate shots, used by autocut and by "เปลี่ยนช็อต" suggestions */
  candidates?: Candidate[];
}

/** A stretch of footage that could become one shot, with what we measured about it. */
export interface Candidate {
  clipId: string; inSec: number; outSec: number;
  /** typical (median) RGB of the middle of the frame — mostly the outfit */
  color: [number, number, number];
  /** edge strength: higher = sharper */
  sharp: number;
  /** frame-to-frame change: higher = shakier / more movement */
  motion: number;
  /** mean loudness in dB (−90 = silent) */
  loud: number;
  /** share of the frame centre that is one colour (0–1): high = an outfit filling the frame, low = racks/scenery */
  dom?: number;
}

export interface Segment { inSec: number; outSec: number; thumbPath: string; manual?: boolean }

export interface Placement { clipId: string; inSec: number; outSec: number | null; mirror: boolean;
  /** when placed from a segment: the shot may not run past this second of the clip */
  limitSec?: number }

export interface SectionNotes { shots: string[]; vo: string; visual: string[] }

export interface SectionState {
  sectionId: string; enabled: boolean; presetId: string;
  placements: Placement[]; fields: Record<string, string>;
  /** name shown on the timeline, taken from the script (e.g. "LOOK 1 · Shenzhen Top") */
  label?: string;
  /** from the script: shot checklist, voice-over and visual direction for this part */
  notes?: SectionNotes;
  /** seconds this section should last (set from the voice-over); its shots share this time */
  targetSec?: number | null;
}

export type BodyFont = 'Mali' | 'IBM Plex Sans Thai Looped';

export interface Project {
  id: string; name: string; reviewType: ReviewType;
  createdAt: string; updatedAt: string; clips: Clip[]; sections: SectionState[];
  audio: { keepOriginal: boolean; volume: number };
  style: { bodyFont: BodyFont; accent: string };
  script?: { text: string; caption: string };
}

export const DEFAULT_ACCENT = '#F7B8CF';
