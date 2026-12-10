import type React from 'react';
import type { PresetProps } from '../style';
import type { PresetId } from './presetIds';
import { HookBox } from './HookBox';
import { Typewriter } from './Typewriter';
import { PlaceTag } from './PlaceTag';
import { LookLabel } from './LookLabel';
import { StackLines } from './StackLines';
import { PopupBox } from './PopupBox';
import { ClosingCard } from './ClosingCard';
import { BigWords } from './BigWords';
import { SearchBox } from './SearchBox';
import { BeforeAfter } from './BeforeAfter';
import { PlaceTitle } from './PlaceTitle';
import { ItemLabel } from './ItemLabel';
import { TipLabel } from './TipLabel';
import { PriceFire } from './PriceFire';
import { SerifTitle } from './SerifTitle';
import { Collage } from './Collage';
import { ProductTitle } from './ProductTitle';
import { Caption } from './Caption';
import { LookWith } from './LookWith';
import { NeonFrame } from './NeonFrame';
import { BuyChannels } from './BuyChannels';

const None: React.FC<PresetProps> = () => null;

export const PRESETS: Record<PresetId, React.FC<PresetProps>> = {
  none: None, collage: Collage, hookBox: HookBox, typewriter: Typewriter, placeTag: PlaceTag, lookLabel: LookLabel,
  stackLines: StackLines, popupBox: PopupBox, closingCard: ClosingCard, bigWords: BigWords, searchBox: SearchBox,
  beforeAfter: BeforeAfter, placeTitle: PlaceTitle, itemLabel: ItemLabel, tipLabel: TipLabel, priceFire: PriceFire, serifTitle: SerifTitle,
  productTitle: ProductTitle, caption: Caption, lookWith: LookWith, neonFrame: NeonFrame, buyChannels: BuyChannels,
};
