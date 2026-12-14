/**
 * The app's fonts, served from the app itself (public/fonts) since the Dec 14, 2026 speed pass.
 *
 * Before, every launch fetched a stylesheet from fonts.googleapis.com that blocked the first paint
 * and opened connections to two more sites. The same five families, weights and character ranges
 * are now declared in src/styles.css (the @font-face block at the top) and listed here for the one
 * place that needs them as data: Creator Studio embeds them into exported graphics.
 *
 * Keep the two in step (tests/app-fonts.test.ts checks). Files are cached for a year, so a changed
 * font must get a NEW file name. "latin-ext" files (č, ć, ő…) download only when a name needs them.
 */
export interface AppFontFace { family: string; weight: number; file: string; subset: "latin" | "latin-ext" }

export const FONT_RANGES: Record<AppFontFace["subset"], string> = {
  latin: "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD",
  "latin-ext": "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF",
};

export const APP_FONT_FACES: AppFontFace[] = [
  { family: "Barlow", weight: 400, file: "barlow-latin-ext-400.woff2", subset: "latin-ext" },
  { family: "Barlow", weight: 400, file: "barlow-latin-400.woff2", subset: "latin" },
  { family: "Barlow", weight: 500, file: "barlow-latin-ext-500.woff2", subset: "latin-ext" },
  { family: "Barlow", weight: 500, file: "barlow-latin-500.woff2", subset: "latin" },
  { family: "Barlow", weight: 600, file: "barlow-latin-ext-600.woff2", subset: "latin-ext" },
  { family: "Barlow", weight: 600, file: "barlow-latin-600.woff2", subset: "latin" },
  { family: "Barlow", weight: 700, file: "barlow-latin-ext-700.woff2", subset: "latin-ext" },
  { family: "Barlow", weight: 700, file: "barlow-latin-700.woff2", subset: "latin" },
  { family: "Barlow Condensed", weight: 600, file: "barlow-condensed-latin-ext-600.woff2", subset: "latin-ext" },
  { family: "Barlow Condensed", weight: 600, file: "barlow-condensed-latin-600.woff2", subset: "latin" },
  { family: "Barlow Condensed", weight: 700, file: "barlow-condensed-latin-ext-700.woff2", subset: "latin-ext" },
  { family: "Barlow Condensed", weight: 700, file: "barlow-condensed-latin-700.woff2", subset: "latin" },
  { family: "Bebas Neue", weight: 400, file: "bebas-neue-latin-ext-400.woff2", subset: "latin-ext" },
  { family: "Bebas Neue", weight: 400, file: "bebas-neue-latin-400.woff2", subset: "latin" },
  { family: "Bangers", weight: 400, file: "bangers-latin-ext-400.woff2", subset: "latin-ext" },
  { family: "Bangers", weight: 400, file: "bangers-latin-400.woff2", subset: "latin" },
  { family: "JetBrains Mono", weight: 500, file: "jetbrains-mono-latin-ext-500.woff2", subset: "latin-ext" },
  { family: "JetBrains Mono", weight: 500, file: "jetbrains-mono-latin-500.woff2", subset: "latin" },
  { family: "JetBrains Mono", weight: 600, file: "jetbrains-mono-latin-ext-600.woff2", subset: "latin-ext" },
  { family: "JetBrains Mono", weight: 600, file: "jetbrains-mono-latin-600.woff2", subset: "latin" },
];

/** The two files the first screen always draws with; preloaded in the page head. */
export const PRELOAD_FONTS = ["barlow-latin-400.woff2", "bebas-neue-latin-400.woff2"] as const;

export const fontUrl = (file: string) => `/fonts/${file}`;

/** The @font-face rules as text, with each file's address passed through `src` (e.g. to inline data). */
export function fontFaceCss(src: (file: string) => string = fontUrl, faces: AppFontFace[] = APP_FONT_FACES): string {
  return faces
    .map((f) => `@font-face { font-family: "${f.family}"; font-style: normal; font-weight: ${f.weight}; font-display: swap; src: url("${src(f.file)}") format("woff2"); unicode-range: ${FONT_RANGES[f.subset]}; }`)
    .join("\n");
}
