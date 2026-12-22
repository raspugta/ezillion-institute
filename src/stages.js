import { programs } from './content.js';

/**
 * The page is one number: `stage`. Scroll moves it from 0 to WORD, and the
 * powder, the solid objects, the backdrop and the nav all read from it.
 */
export const PAPER = '#e1ecfb';
export const INK = '#06123a';
export const WHITE = '#ffffff';

export const SPIRAL = 0;
export const BUST = 1;
export const FIRST_PROGRAM = 2;
export const DUNE = FIRST_PROGRAM + programs.length;
export const WORD = DUNE + 1;
export const STAGE_COUNT = WORD + 1;

// E Z I L L I O N
export const LETTER_COLOURS = [
  '#1a3df2', '#2fa8ff', '#0b2a9c', '#12c3ea', '#2b22a8', '#6aa8ff', '#0668d8', '#1a3df2',
];

export const stages = [
  { bg: PAPER, fg: INK },
  { bg: INK, fg: WHITE, tint: '#c3d6ff', tintAmount: 0.75 },
  ...programs.map((p) => ({ bg: p.bg, fg: p.fg, tint: p.object, accent: p.accent, tintAmount: 1 })),
  { bg: PAPER, fg: INK },
  { bg: PAPER, fg: INK },
];
