import { continueRender, delayRender, staticFile } from 'remotion';

const THAI = 'U+0E00-0E7F, U+200C-200D, U+25CC';
const LATIN = 'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD, U+2726';

const FACES: [family: string, file: string, weight: string, style: string, range: string][] = [
  ['Mali', 'mali-thai-400-normal', '400', 'normal', THAI],
  ['Mali', 'mali-latin-400-normal', '400', 'normal', LATIN],
  ['Mali', 'mali-thai-600-normal', '500 700', 'normal', THAI],
  ['Mali', 'mali-latin-600-normal', '500 700', 'normal', LATIN],
  ['IBM Plex Sans Thai Looped', 'ibm-plex-sans-thai-looped-thai-400-normal', '400', 'normal', THAI],
  ['IBM Plex Sans Thai Looped', 'ibm-plex-sans-thai-looped-latin-400-normal', '400', 'normal', LATIN],
  ['IBM Plex Sans Thai Looped', 'ibm-plex-sans-thai-looped-thai-600-normal', '500 700', 'normal', THAI],
  ['IBM Plex Sans Thai Looped', 'ibm-plex-sans-thai-looped-latin-600-normal', '500 700', 'normal', LATIN],
  ['Feem Serif', 'noto-serif-thai-thai-400-normal', '400', 'normal', THAI],
  ['Feem Serif', 'noto-serif-thai-thai-700-normal', '500 700', 'normal', THAI],
  ['Feem Serif', 'playfair-display-latin-400-normal', '400', 'normal', LATIN],
  ['Feem Serif', 'playfair-display-latin-400-italic', '400', 'italic', LATIN],
  ['Feem Serif', 'playfair-display-latin-700-normal', '500 700', 'normal', LATIN],
  ['Feem Serif', 'playfair-display-latin-700-italic', '500 700', 'italic', LATIN],
];

let loading: Promise<void> | null = null;
/** Registers the bundled fonts once; render waits until they are ready. */
export function loadFonts(): Promise<void> {
  if (loading || typeof document === 'undefined') return loading ?? Promise.resolve();
  const handle = delayRender('Loading fonts');
  loading = Promise.all(FACES.map(async ([family, file, weight, style, unicodeRange]) => {
    const face = new FontFace(family, `url(${staticFile(`fonts/${file}.woff2`)}) format('woff2')`, { weight, style, unicodeRange });
    document.fonts.add(await face.load());
  })).then(() => continueRender(handle), e => { console.error(e); continueRender(handle); });
  return loading;
}
