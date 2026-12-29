export type Texture = "none" | "wood" | "marble" | "hatch" | "weave" | "scan";
export type PieceSet = "staunton" | "classic" | "bauhaus" | "pixel" | "token" | "neon";

export interface Style {
  board: string;
  pieces: PieceSet;
  finish: string;
  room: string;
}

export interface BoardTheme {
  id: string;
  name: string;
  light: string;
  dark: string;
  /** The rim around the board. */
  frame: string;
  texture: Texture;
  /** Tint for the last move and the selected square. */
  glow: string;
}

export const BOARDS: BoardTheme[] = [
  {
    id: "walnut",
    name: "Walnut",
    light: "#e6c798",
    dark: "#9a6238",
    frame: "#4b2a17",
    texture: "wood",
    glow: "#ffd34d",
  },
  {
    id: "tournament",
    name: "Tournament",
    light: "#ecebd0",
    dark: "#6d9150",
    frame: "#3e5a2c",
    texture: "none",
    glow: "#f8ec5a",
  },
  {
    id: "marble",
    name: "Marble",
    light: "#eceae6",
    dark: "#7f8a90",
    frame: "#3d464b",
    texture: "marble",
    glow: "#7fd0ff",
  },
  {
    id: "harbour",
    name: "Harbour",
    light: "#dce7ee",
    dark: "#5b87a6",
    frame: "#2b4a60",
    texture: "none",
    glow: "#ffe27a",
  },
  {
    id: "midnight",
    name: "Midnight",
    light: "#6f7aa8",
    dark: "#363d66",
    frame: "#1a1e38",
    texture: "none",
    glow: "#8ef0ff",
  },
  {
    id: "blossom",
    name: "Blossom",
    light: "#fdecef",
    dark: "#e59cb0",
    frame: "#a85671",
    texture: "none",
    glow: "#fff07a",
  },
  {
    id: "sorbet",
    name: "Sorbet",
    light: "#fff1cf",
    dark: "#ff9a76",
    frame: "#c2573a",
    texture: "none",
    glow: "#7be0c8",
  },
  {
    id: "newsprint",
    name: "Newsprint",
    light: "#f2efe6",
    dark: "#d9d3c3",
    frame: "#2a2723",
    texture: "hatch",
    glow: "#ff8f6b",
  },
  {
    id: "linen",
    name: "Linen",
    light: "#e9e2d0",
    dark: "#a99a7c",
    frame: "#645839",
    texture: "weave",
    glow: "#8fd6a0",
  },
  {
    id: "terminal",
    name: "Terminal",
    light: "#1f4030",
    dark: "#0c2118",
    frame: "#04100b",
    texture: "scan",
    glow: "#50ff9f",
  },
  {
    id: "amethyst",
    name: "Amethyst",
    light: "#e2d8f3",
    dark: "#8d6fb8",
    frame: "#4a3370",
    texture: "none",
    glow: "#ffe066",
  },
  {
    id: "rosewood",
    name: "Rosewood",
    light: "#e8b98c",
    dark: "#7c2f2a",
    frame: "#38110f",
    texture: "wood",
    glow: "#ffcf5c",
  },
];

export interface Tone {
  body: string;
  /** Darker side of the piece. */
  shade: string;
  /** Lit side of the piece. */
  shine: string;
  line: string;
}
export interface Finish {
  id: string;
  name: string;
  w: Tone;
  b: Tone;
}

export const FINISHES: Finish[] = [
  {
    id: "boxwood",
    name: "Boxwood & ebony",
    w: { body: "#f3dcae", shade: "#b98a4a", shine: "#fff6dd", line: "#4a2f14" },
    b: { body: "#43302a", shade: "#1a100d", shine: "#8a6a5c", line: "#120a08" },
  },
  {
    id: "tournament",
    name: "Black & white",
    w: { body: "#ffffff", shade: "#b9bec6", shine: "#ffffff", line: "#1d2026" },
    b: { body: "#2c2f36", shade: "#0c0d10", shine: "#7b818d", line: "#050506" },
  },
  {
    id: "gold",
    name: "Gold & onyx",
    w: { body: "#f4c542", shade: "#a26a0c", shine: "#fff3b8", line: "#4b2f02" },
    b: { body: "#262433", shade: "#08070d", shine: "#77729a", line: "#050409" },
  },
  {
    id: "crimson",
    name: "Bone & crimson",
    w: { body: "#f6ecdc", shade: "#bda98a", shine: "#ffffff", line: "#463826" },
    b: { body: "#b0232f", shade: "#560a14", shine: "#ff8379", line: "#33040b" },
  },
  {
    id: "ice",
    name: "Ice & deep sea",
    w: { body: "#e4f6ff", shade: "#86b7d1", shine: "#ffffff", line: "#17405a" },
    b: { body: "#1c4a7a", shade: "#081d38", shine: "#73b4ea", line: "#04101f" },
  },
  {
    id: "mint",
    name: "Mint & forest",
    w: { body: "#d6f7df", shade: "#83bd97", shine: "#ffffff", line: "#1c4a30" },
    b: { body: "#1d5b41", shade: "#07251a", shine: "#6cc49b", line: "#03140d" },
  },
  {
    id: "candy",
    name: "Lemon & grape",
    w: { body: "#ffe66b", shade: "#d99a1c", shine: "#fffbd6", line: "#5d3c00" },
    b: { body: "#7a3fc0", shade: "#33106a", shine: "#c9a0ff", line: "#1e0642" },
  },
  {
    id: "volt",
    name: "Cyan & magenta",
    w: { body: "#5ef2ff", shade: "#118da6", shine: "#e6feff", line: "#033640" },
    b: { body: "#ff3f9f", shade: "#8a0a4e", shine: "#ffb1da", line: "#3d0122" },
  },
];

export interface Room {
  id: string;
  name: string;
  scheme: "dark" | "light";
  vars: Record<string, string>;
}

const room = (
  id: string,
  name: string,
  scheme: Room["scheme"],
  [bg, wash, surface, raised, line, ink, soft, accent, onAccent, good, bad]: string[],
): Room => ({
  id,
  name,
  scheme,
  vars: {
    "--bg": bg,
    "--wash": wash,
    "--surface": surface,
    "--raised": raised,
    "--line": line,
    "--ink": ink,
    "--soft": soft,
    "--accent": accent,
    "--on-accent": onAccent,
    "--good": good,
    "--bad": bad,
  },
});

export const ROOMS: Room[] = [
  room("study", "The study", "dark", [
    "#0f1f1b",
    "#1d3b32",
    "#172b26",
    "#213b34",
    "#31504699",
    "#f1f4ea",
    "#a9bdb1",
    "#f4bb4a",
    "#2a1a00",
    "#7fdc9a",
    "#ff8f7d",
  ]),
  room("daylight", "Daylight", "light", [
    "#e6edf2",
    "#ffffff",
    "#f8fbfd",
    "#ffffff",
    "#c3d0da",
    "#14212c",
    "#4d6070",
    "#cf4422",
    "#ffffff",
    "#1d7a45",
    "#b8261c",
  ]),
  room("night", "Night train", "dark", [
    "#10121f",
    "#262b52",
    "#191c2e",
    "#252a43",
    "#3a406299",
    "#eef0fb",
    "#a6adcc",
    "#93a8ff",
    "#0d1230",
    "#7ce0b5",
    "#ff8f9c",
  ]),
  room("arcade", "Arcade", "dark", [
    "#190c2b",
    "#4b1766",
    "#26133f",
    "#371c59",
    "#5a358299",
    "#fbefff",
    "#c3a6dc",
    "#ff6fb0",
    "#31001a",
    "#6ff2c0",
    "#ffa05f",
  ]),
  room("garden", "Cherry garden", "light", [
    "#f7e6ea",
    "#fffafb",
    "#fff6f8",
    "#ffffff",
    "#e6c3cc",
    "#391a27",
    "#7a4f5f",
    "#b52a61",
    "#ffffff",
    "#2c7550",
    "#a8321a",
  ]),
  room("ember", "Fireside", "dark", [
    "#1d1110",
    "#4c2016",
    "#2b1a17",
    "#3d2621",
    "#62403799",
    "#fcefe6",
    "#cfab9c",
    "#ff8a4f",
    "#2f0f00",
    "#a6dc80",
    "#ff8585",
  ]),
];

/** Ready-made combinations. Everything in them can still be swapped separately. */
export const PRESETS: { name: string; style: Style }[] = [
  {
    name: "Grandmaster's study",
    style: { board: "walnut", pieces: "staunton", finish: "boxwood", room: "study" },
  },
  {
    name: "Weekend open",
    style: { board: "tournament", pieces: "classic", finish: "tournament", room: "daylight" },
  },
  {
    name: "Night train",
    style: { board: "midnight", pieces: "staunton", finish: "ice", room: "night" },
  },
  {
    name: "Insert coin",
    style: { board: "amethyst", pieces: "pixel", finish: "candy", room: "arcade" },
  },
  {
    name: "Cherry garden",
    style: { board: "blossom", pieces: "staunton", finish: "crimson", room: "garden" },
  },
  {
    name: "Neon alley",
    style: { board: "terminal", pieces: "neon", finish: "volt", room: "arcade" },
  },
  {
    name: "Design school",
    style: { board: "newsprint", pieces: "bauhaus", finish: "crimson", room: "daylight" },
  },
  {
    name: "Whisky & rain",
    style: { board: "rosewood", pieces: "token", finish: "gold", room: "ember" },
  },
];

export const DEFAULT_STYLE: Style = PRESETS[0].style;

const find = <T extends { id: string }>(list: T[], id: string) =>
  list.find((x) => x.id === id) ?? list[0];
export const boardTheme = (id: string) => find(BOARDS, id);
export const finishTheme = (id: string) => find(FINISHES, id);
export const roomTheme = (id: string) => find(ROOMS, id);

export const PIECE_SETS: { id: PieceSet; name: string }[] = [
  { id: "staunton", name: "Turned wood" },
  { id: "classic", name: "Classic" },
  { id: "bauhaus", name: "Bauhaus" },
  { id: "pixel", name: "Pixel" },
  { id: "token", name: "Tokens" },
  { id: "neon", name: "Neon" },
];

const pickOne = <T>(xs: T[], rng: () => number) => xs[Math.floor(rng() * xs.length)];
export const shuffleStyle = (rng: () => number = Math.random): Style => ({
  board: pickOne(BOARDS, rng).id,
  pieces: pickOne(PIECE_SETS, rng).id,
  finish: pickOne(FINISHES, rng).id,
  room: pickOne(ROOMS, rng).id,
});

export function applyRoom(id: string) {
  const r = roomTheme(id);
  const root = document.documentElement;
  Object.entries(r.vars).forEach(([k, v]) => root.style.setProperty(k, v));
  root.style.colorScheme = r.scheme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", r.vars["--bg"]);
}
