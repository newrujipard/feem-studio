import type { TransitionId } from '../../src/shared/templates';
import type { TransitionDef } from './types';
import { IgPost } from './IgPost';
import { PhoneSwipe } from './PhoneSwipe';
import { TiktokScroll } from './TiktokScroll';
import { WhiteFlash, SlidePush, PixelGlitch } from './simple';

export const TRANSITIONS: Record<Exclude<TransitionId, 'cut'>, TransitionDef> = {
  igPost: IgPost, phoneSwipe: PhoneSwipe, tiktokScroll: TiktokScroll, whiteFlash: WhiteFlash, slidePush: SlidePush, pixelGlitch: PixelGlitch,
};
