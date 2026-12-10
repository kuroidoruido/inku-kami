/**
 * The 12 selectable colors of the "Couleurs" section (/settings): saturated and easily
 * distinguishable from each other, readable as a filled circle on both the light and the
 * dark theme. Grey is deliberately NOT in the palette: it is reserved for "no color set".
 */
export const COLOR_PALETTE: readonly string[] = [
  '#e6194b', // red
  '#f58231', // orange
  '#ffe119', // yellow
  '#bfef45', // lime
  '#3cb44b', // green
  '#42d4f4', // cyan
  '#4363d8', // blue
  '#911eb4', // violet
  '#f032e6', // magenta
  '#9a6324', // brown
  '#800000', // dark red
  '#469990', // teal
];

/** The grey circle shown for a type with no color set. */
export const NO_COLOR = '#9e9e9e';
