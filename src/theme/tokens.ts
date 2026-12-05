/**
 * JavaGem coffee-shop token set, ported from parent-app/src/index.css.
 *
 * On the web every rule read colour through a CSS variable, so dark mode was a
 * single `:root` override. React Native has no cascade, so the same token names
 * live here as two frozen palettes and components read them off `useTheme()`.
 * Keep editing colour HERE rather than in components -- that was the rule on
 * the web build and it is the only thing keeping the two apps visually in sync.
 */

export type Palette = {
  ink: string;        // titles
  slate: string;      // body text
  mist: string;       // captions, placeholders
  mistDeep: string;   // small labels
  paper: string;      // page canvas
  card: string;
  line: string;       // borders
  lineSoft: string;   // dividers, tracks
  chip: string;       // inactive category chip
  accent: string;
  accentDeep: string; // pressed caramel
  accentSoft: string;
  accentMid: string;
  dark: string;       // gradient start on dark surfaces
  dark2: string;      // gradient end on dark surfaces
  darkField: string;  // inputs on dark
  darkText: string;   // text on dark
  onDarkDim: string;
  success: string;
  successSoft: string;
  warn: string;
  warnSoft: string;
  danger: string;
  dangerSoft: string;
};

export const light: Palette = {
  ink: "#242424",
  slate: "#313131",
  mist: "#A2A2A2",
  mistDeep: "#909090",
  paper: "#F9F9F9",
  card: "#FFFFFF",
  line: "#E3E3E3",
  lineSoft: "#EDEDED",
  chip: "rgba(237, 237, 237, 0.35)",
  accent: "#C67C4E",
  accentDeep: "#B06A3F",
  accentSoft: "#F9F2ED",
  accentMid: "#EDD6C8",
  dark: "#111111",
  dark2: "#313131",
  darkField: "#2A2A2A",
  darkText: "#D8D8D8",
  onDarkDim: "#A2A2A2",
  success: "#2E7D4F",
  successSoft: "rgba(46, 125, 79, 0.10)",
  warn: "#B45309",
  warnSoft: "rgba(180, 83, 9, 0.10)",
  danger: "#ED5151",
  dangerSoft: "rgba(237, 81, 81, 0.10)",
};

export const dark: Palette = {
  ink: "#F2F0EE",
  slate: "#D3D0CC",
  mist: "#8F8B86",
  mistDeep: "#9C9790",
  paper: "#141312",
  card: "#1D1B19",
  line: "#322F2C",
  lineSoft: "#262422",
  chip: "rgba(255, 255, 255, 0.06)",
  accent: "#DD9566",
  accentDeep: "#C67C4E",
  accentSoft: "rgba(221, 149, 102, 0.14)",
  accentMid: "rgba(221, 149, 102, 0.26)",
  dark: "#0B0B0A",
  dark2: "#241F1C",
  darkField: "#262320",
  darkText: "#EDEAE6",
  onDarkDim: "#9C9790",
  success: "#55B57E",
  successSoft: "rgba(85, 181, 126, 0.14)",
  warn: "#E0A664",
  warnSoft: "rgba(224, 166, 100, 0.14)",
  danger: "#F17B7B",
  dangerSoft: "rgba(241, 123, 123, 0.14)",
};

/** --r / --rs / --rxs, plus the 24 the tab bar used on its top corners. */
export const radius = { card: 16, input: 12, chip: 8, bar: 24 } as const;

/** Sora, loaded by the root layout from @expo-google-fonts/sora. */
export const font = {
  light: "Sora_300Light",
  regular: "Sora_400Regular",
  semibold: "Sora_600SemiBold",
} as const;

/**
 * --dark-gradient was `linear-gradient(233deg, --dark, --dark-2)`. CSS angles
 * run clockwise from "up"; expo-linear-gradient takes unit-square start/end
 * points, so 233deg lands as this diagonal.
 */
export const darkGradient = { start: { x: 0.93, y: 0 }, end: { x: 0.07, y: 1 } } as const;

/** --shadow-lift / --shadow-bar, as RN elevation+shadow pairs. */
export const shadowLift = {
  shadowColor: "#242424",
  shadowOpacity: 0.28,
  shadowRadius: 16,
  shadowOffset: { width: 0, height: 12 },
  elevation: 8,
} as const;
