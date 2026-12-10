export type ReviewType = 'fashion' | 'clinic' | 'food';

export interface Clip {
  id: string; sourceName: string; kind: 'video' | 'still';
  durationSec: number; width: number; height: number;
  normalizedPath: string; proxyPath: string; thumbPath: string;
}

export interface Placement { clipId: string; inSec: number; outSec: number | null; mirror: boolean }

export interface SectionState {
  sectionId: string; enabled: boolean; presetId: string;
  placements: Placement[]; fields: Record<string, string>;
}

export type BodyFont = 'Mali' | 'IBM Plex Sans Thai Looped';

export interface Project {
  id: string; name: string; reviewType: ReviewType;
  createdAt: string; updatedAt: string; clips: Clip[]; sections: SectionState[];
  audio: { keepOriginal: boolean; volume: number };
  style: { bodyFont: BodyFont; accent: string };
}

export const DEFAULT_ACCENT = '#F7B8CF';
