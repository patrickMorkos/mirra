// UI strings. English is the default; the structure allows Arabic (RTL) and
// French dictionaries to be added later with the same keys.

export type Locale = 'en';
export const LOCALE_DIR: Record<string, 'ltr' | 'rtl'> = { en: 'ltr', fr: 'ltr', ar: 'rtl' };

const en = {
  brand: 'MIRRA',
  tagline: 'See yourself differently',
  tagline2: 'Don’t just imagine it. Try it on.',
  notice: 'Experimental demo store — products are fictional, nothing is sold or shipped, and photos never leave your device.',
  nav: { shop: 'Shop', women: 'Women', men: 'Men', fitting: 'AI Fitting Room', mirror: 'Live Mirror', how: 'How it works', bag: 'Bag', wishlist: 'Wishlist', about: 'About', privacy: 'Privacy' },
  home: {
    headline: 'The fitting room is wherever you are.',
    sub: 'Choose a piece, add a photo or open your camera, and see it placed on you in seconds — all processed privately on your phone.',
    tryOn: 'Try It On',
    explore: 'Explore Collection',
  },
  cta: { tryOn: 'AI Try-On', addToBag: 'Add to bag', notSupported: 'Try-on not available for this item yet' },
  tryLabel: 'AI-assisted clothing preview — approximate visualization',
  fitDisclaimer: 'This preview uses on-device pose detection to place an illustrated garment on your photo. It is a visual approximation, not a measurement or a fit guarantee.',
};

export type Dict = typeof en;
const dicts: Record<Locale, Dict> = { en };
let current: Locale = 'en';
export const t = () => dicts[current];
export function setLocale(l: Locale) {
  current = l;
  document.documentElement.lang = l;
  document.documentElement.dir = LOCALE_DIR[l] ?? 'ltr';
}
