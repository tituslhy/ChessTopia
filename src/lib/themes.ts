import { useSyncExternalStore } from "react";
export type Texture = "none" | "wood" | "marble" | "hatch" | "weave" | "scan";
export type PieceSet =
  "staunton" | "classic" | "bauhaus" | "pixel" | "token" | "neon" | "pocket" | "carved";

export interface Style {
  board: string;
  pieces: PieceSet;
  finish: string;
  /** A room's id, or "board:" and a board's id for the colours that go with it. */
  room: string;
  /** Picking a board also colours the site to go with it. On unless it's false. */
  match?: boolean;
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
  /** The site's main colour beside this board: on dark, then on light. */
  accent: [string, string];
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
    accent: ["#e8b06a", "#854c1e"],
  },
  {
    id: "tournament",
    name: "Tournament",
    light: "#ecebd0",
    dark: "#6d9150",
    frame: "#3e5a2c",
    texture: "none",
    glow: "#f8ec5a",
    accent: ["#a5cf7d", "#42652a"],
  },
  {
    id: "marble",
    name: "Marble",
    light: "#eceae6",
    dark: "#7f8a90",
    frame: "#3d464b",
    texture: "marble",
    glow: "#7fd0ff",
    accent: ["#a9c3cf", "#425d6b"],
  },
  {
    id: "harbour",
    name: "Harbour",
    light: "#dce7ee",
    dark: "#5b87a6",
    frame: "#2b4a60",
    texture: "none",
    glow: "#ffe27a",
    accent: ["#86c0e6", "#27608a"],
  },
  {
    id: "midnight",
    name: "Midnight",
    light: "#6f7aa8",
    dark: "#363d66",
    frame: "#1a1e38",
    texture: "none",
    glow: "#8ef0ff",
    accent: ["#a3b0f5", "#434f9e"],
  },
  {
    id: "blossom",
    name: "Blossom",
    light: "#fdecef",
    dark: "#e59cb0",
    frame: "#a85671",
    texture: "none",
    glow: "#fff07a",
    accent: ["#f79bb6", "#a53759"],
  },
  {
    id: "sorbet",
    name: "Sorbet",
    light: "#fff1cf",
    dark: "#ff9a76",
    frame: "#c2573a",
    texture: "none",
    glow: "#7be0c8",
    accent: ["#ffa17d", "#a63f1d"],
  },
  {
    id: "newsprint",
    name: "Newsprint",
    light: "#f2efe6",
    dark: "#d9d3c3",
    frame: "#2a2723",
    texture: "hatch",
    glow: "#ff8f6b",
    accent: ["#e3d9bd", "#5a523d"],
  },
  {
    id: "linen",
    name: "Linen",
    light: "#e9e2d0",
    dark: "#a99a7c",
    frame: "#645839",
    texture: "weave",
    glow: "#8fd6a0",
    accent: ["#d6c08a", "#68572a"],
  },
  {
    id: "terminal",
    name: "Terminal",
    light: "#1f4030",
    dark: "#0c2118",
    frame: "#04100b",
    texture: "scan",
    glow: "#50ff9f",
    accent: ["#5fe8a0", "#17653d"],
  },
  {
    id: "amethyst",
    name: "Amethyst",
    light: "#e2d8f3",
    dark: "#8d6fb8",
    frame: "#4a3370",
    texture: "none",
    glow: "#ffe066",
    accent: ["#b59aff", "#603caf"],
  },
  {
    id: "rosewood",
    name: "Rosewood",
    light: "#e8b98c",
    dark: "#7c2f2a",
    frame: "#38110f",
    texture: "wood",
    glow: "#ffcf5c",
    accent: ["#e9a66b", "#8a3a26"],
  },
];

export interface Tone {
  body: string;
  /** Darker side of the piece. */
  shade: string;
  /** Lit side of the piece. */
  shine: string;
  line: string;
  /** One flat colour, with white lines inside, for the set drawn like a book diagram. */
  flat?: string;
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
    w: { body: "#ffffff", shade: "#b9bec6", shine: "#ffffff", line: "#000000" },
    b: { body: "#2c2f36", shade: "#0c0d10", shine: "#7b818d", line: "#050506", flat: "#000000" },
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

export type Scheme = "dark" | "light";
/** What the player asked for. "auto" follows the device. */
export type Mode = Scheme | "auto";

export interface Room {
  id: string;
  name: string;
  /** Every room comes in both. */
  dark: Record<string, string>;
  light: Record<string, string>;
}

const VARS = [
  ...["--bg", "--wash", "--surface", "--raised", "--line", "--ink", "--soft"],
  ...["--accent", "--on-accent", "--good", "--bad"],
];
const palette = (colours: string) => {
  const list = colours.split(" ");
  return Object.fromEntries(VARS.map((v, i) => [v, list[i]]));
};
/** Light mode is white paper: page, panels and buttons. Thin lines and colour do the rest. */
const WHITE = "#ffffff #ffffff #ffffff #ffffff";
const room = (id: string, name: string, dark: string, light: string): Room => ({
  id,
  name,
  dark: palette(dark),
  light: palette(`${WHITE} ${light}`),
});

// In the order of VARS: dark first, then light, which starts at the line because the rest is white.
export const ROOMS: Room[] = [
  room(
    "violet",
    "Violet",
    "#13141c #13141c #1e1f2a #292a38 #373845 #f5f4fb #acaebe #b59aff #1b162d #81dcad #ff999d",
    "#e7e4f0 #201d30 #59546b #603caf #ffffff #196342 #a72c43",
  ),
  room(
    "study",
    "The study",
    "#0f1f1b #1d3b32 #172b26 #213b34 #31504699 #f1f4ea #a9bdb1 #f4bb4a #2a1a00 #7fdc9a #ff8f7d",
    "#dbe1d7 #16261f #4d6156 #8f5a00 #ffffff #1f7543 #b3301f",
  ),
  room(
    "daylight",
    "Skylight",
    "#101820 #223a4c #18242e #22323f #38506399 #edf4f9 #a3b7c6 #ff8f6b #330d00 #7bdca0 #ff9088",
    "#dae2e8 #14212c #4d6070 #b93a1a #ffffff #1d7a45 #b8261c",
  ),
  room(
    "night",
    "Night train",
    "#10121f #262b52 #191c2e #252a43 #3a406299 #eef0fb #a6adcc #93a8ff #0d1230 #7ce0b5 #ff8f9c",
    "#dcdfee #171a33 #535a80 #3f55c6 #ffffff #1b7454 #b5263c",
  ),
  room(
    "arcade",
    "Arcade",
    "#190c2b #4b1766 #26133f #371c59 #5a358299 #fbefff #c3a6dc #ff6fb0 #31001a #6ff2c0 #ffa05f",
    "#e6d9f1 #2a1140 #68497f #b81a6c #ffffff #11734f #a8430a",
  ),
  room(
    "garden",
    "Cherry garden",
    "#23121a #54213a #311a25 #452634 #6b3d5099 #ffeff4 #d6a9b9 #ff8db4 #3a0419 #8fdcaa #ff9a80",
    "#f0dadf #391a27 #7a4f5f #b52a61 #ffffff #2c7550 #a8321a",
  ),
  room(
    "ember",
    "Fireside",
    "#1d1110 #4c2016 #2b1a17 #3d2621 #62403799 #fcefe6 #cfab9c #ff8a4f #2f0f00 #a6dc80 #ff8585",
    "#edddd3 #351a10 #75523f #b0430e #ffffff #416f1c #b02a2a",
  ),
];

const mix = (a: string, b: string, share: number) =>
  "#" +
  [1, 3, 5]
    .map((i) => {
      const [x, y] = [a, b].map((c) => parseInt(c.slice(i, i + 2), 16));
      return Math.round(x + (y - x) * share)
        .toString(16)
        .padStart(2, "0");
    })
    .join("");

/* Calm greys with a hint of the board in them, so the board stands out. Light starts at the line. */
const GREYS = {
  dark: "#121317 #121317 #1d1e23 #282a30 #383a42 #f5f5f7 #b1b2ba",
  light: "#e6e6ea #1f1f25 #55555e",
};
const matched = ({ id, name, dark, accent: [onDark, onLight] }: BoardTheme): Room => {
  const greys = (scheme: Scheme) =>
    GREYS[scheme].split(" ").map((c) => mix(c, dark, scheme === "dark" ? 0.05 : 0.07));
  return room(
    `board:${id}`,
    name,
    [...greys("dark"), onDark, mix(onDark, "#000000", 0.86), "#81dcad", "#ff999d"].join(" "),
    [...greys("light"), onLight, "#ffffff", "#196342", "#a72c43"].join(" "),
  );
};
/** The site's colours for each board. Violet was drawn around Amethyst, so those two share. */
export const BOARD_ROOMS: Room[] = BOARDS.map((b) =>
  b.id === "amethyst" ? { ...ROOMS[0], id: "board:amethyst" } : matched(b),
);
export const roomFor = (board: string) => `board:${board}`;

/** Ready-made combinations. Everything in them can still be swapped separately. */
export const PRESETS: { name: string; style: Style }[] = [
  {
    name: "Violet",
    style: { board: "amethyst", pieces: "classic", finish: "tournament", room: "violet" },
  },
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

/** The style after picking a board, with the site following along if it should. */
export const withBoard = (style: Style, board: string): Style => ({
  ...style,
  board,
  room: style.match === false ? style.room : roomFor(board),
});

const find = <T extends { id: string }>(list: T[], id: string) =>
  list.find((x) => x.id === id) ?? list[0];
export const boardTheme = (id: string) => find(BOARDS, id);
export const finishTheme = (id: string) => find(FINISHES, id);
export const roomTheme = (id: string) => find([...ROOMS, ...BOARD_ROOMS], id);

export const PIECE_SETS: { id: PieceSet; name: string }[] = [
  { id: "staunton", name: "Turned wood" },
  { id: "classic", name: "Classic" },
  { id: "bauhaus", name: "Bauhaus" },
  { id: "pixel", name: "Pixel" },
  { id: "token", name: "Tokens" },
  { id: "neon", name: "Neon" },
  { id: "pocket", name: "Pocket" },
  { id: "carved", name: "Carved 3D" },
];

const pickOne = <T>(xs: T[], rng: () => number) => xs[Math.floor(rng() * xs.length)];
export const shuffleStyle = (rng: () => number = Math.random): Style => ({
  board: pickOne(BOARDS, rng).id,
  pieces: pickOne(PIECE_SETS, rng).id,
  finish: pickOne(FINISHES, rng).id,
  room: pickOne(ROOMS, rng).id,
});

const wantsLight = () => matchMedia("(prefers-color-scheme: light)");
const schemeOf = (mode: Mode): Scheme =>
  mode === "auto" ? (wantsLight().matches ? "light" : "dark") : mode;

/** The scheme on screen right now, kept fresh while it follows the device. */
export const useScheme = (mode: Mode): Scheme =>
  useSyncExternalStore(
    (tell) => {
      const device = wantsLight();
      device.addEventListener("change", tell);
      return () => device.removeEventListener("change", tell);
    },
    () => schemeOf(mode),
  );

/** Colour the whole app. Returns a clean-up that stops following the device. */
export function applyRoom(id: string, mode: Mode): () => void {
  const paint = () => {
    const scheme = schemeOf(mode);
    const vars = roomTheme(id)[scheme];
    const root = document.documentElement;
    Object.entries(vars).forEach(([k, v]) => root.style.setProperty(k, v));
    root.style.setProperty("--thumb", scheme === "light" ? "var(--surface)" : "var(--ink)");
    root.style.colorScheme = scheme;
    root.dataset.scheme = scheme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", vars["--bg"]);
  };
  paint();
  if (mode !== "auto") return () => {};
  const device = wantsLight();
  device.addEventListener("change", paint);
  return () => device.removeEventListener("change", paint);
}
