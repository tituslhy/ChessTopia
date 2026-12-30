/** Everything the login page shows. These files and the icons are all a stranger can fetch. */
const FACES = ["gus", "mabel", "raja", "olive", "greta"] as const;
type Face = (typeof FACES)[number];
export const LOGIN_FILES = ["board.svg", "bricolage.woff2", ...FACES.map((f) => `${f}.webp`)].map(
  (f) => `/login/${f}`,
);

const NAMES: Record<Face, string> = {
  gus: "Uncle Heng",
  mabel: "Mabel",
  raja: "Raja",
  olive: "Olive",
  greta: "Greta",
};
const HELLO: [Face, string][] = [
  ["gus", "Eh, you again. Password first, kopi later."],
  ["gus", "Wah, finally. Board set up already, kopi also coming."],
  ["mabel", "Oh good, you're here. I dropped a stitch and a rook."],
  ["mabel", "Mind the cat. She's sitting on my queenside."],
  ["raja", "Boots on! Knights on the wings, king in goal."],
  ["raja", "Warm-up's over, champ. Password, then kick-off."],
  ["olive", "I have an essay due. So yes, one more game."],
  ["olive", "I came here to study. The Sicilian counts."],
  ["greta", "Forty keys, thirty-two pieces. I count them all every night."],
  ["greta", "Wipe your feet. I've just polished the dark squares."],
];
const WRONG: [Face, string][] = [
  ["gus", "Aiyo, wrong lah. Slowly type."],
  ["mabel", "Not quite. I'd blame the cat."],
  ["raja", "Off the post! Go again."],
  ["olive", "Wrong. I've had exams like that."],
  ["greta", "Wrong key. Check the label and try again."],
];

const STYLE = `
@font-face { font-family: Bricolage; src: url(/login/bricolage.woff2) format("woff2"); font-weight: 200 800; font-display: swap }
:root { color-scheme: light dark; --back: #fff; --ink: #1d1a26; --soft: #5f5a6e; --line: #8b849c; --field: #faf8fd; --go: #6b46c1; --on: #fff; --bad: #b3261e; --dim: 0 }
@media (prefers-color-scheme: dark) { :root { --back: #14131a; --ink: #f4f2fa; --soft: #b3aec2; --line: #6f6a80; --field: #1e1c27; --go: #b39bff; --on: #17131f; --bad: #ff9d94; --dim: .28 } }
* { box-sizing: border-box }
body { margin: 0; min-height: 100dvh; display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(400px, 1fr); background: var(--back); color: var(--ink); font: 18px/1.5 system-ui, sans-serif }
.scene { position: relative; overflow: hidden; background: #2b170c }
.board { position: absolute; top: 50%; left: 50%; width: max(118vh, 82vw); aspect-ratio: 1; max-width: none; transform: translate(-50%, -54%) rotate(-9deg) }
.scene::after { content: ""; position: absolute; inset: 0; background: linear-gradient(transparent 42%, rgb(28 14 6 / .88)), rgb(0 0 0 / var(--dim)) }
.crowd { position: absolute; z-index: 1; inset: auto 0 0; padding: 0 clamp(20px, 4vw, 56px) clamp(24px, 5vh, 52px) }
.says { position: relative; width: fit-content; max-width: min(100%, 30rem); margin: 0 0 20px; padding: 14px 20px 16px; border-radius: 20px; background: #fffaf0; color: #2a1a0f; box-shadow: 0 10px 30px rgb(0 0 0 / .35); font: 600 clamp(1.15rem, 1.7vw, 1.5rem)/1.3 Bricolage, system-ui, sans-serif }
.says b { display: block; margin-bottom: 2px; color: #8a4b16; font: 700 .85rem/1.4 system-ui, sans-serif }
.says::after { content: ""; position: absolute; top: 100%; left: 34px; border: 11px solid transparent; border-top-color: #fffaf0; border-bottom: 0 }
.faces { display: flex; align-items: center; gap: clamp(8px, 1vw, 14px) }
.faces img { flex: 0 1 auto; width: clamp(48px, 6vw, 78px); min-width: 0; aspect-ratio: 1; object-fit: cover; border-radius: 50%; border: 3px solid rgb(255 250 240 / .75) }
.faces img:first-child { width: clamp(76px, 9vw, 116px); border: 4px solid #fffaf0 }
main { display: grid; align-content: center; padding: clamp(28px, 5vw, 80px) }
.inner { width: 100%; max-width: 460px; margin: auto }
.logo { display: block; width: clamp(64px, 7vw, 96px); height: auto; border-radius: 24% }
h1 { margin: 22px 0 6px; font: 800 clamp(2.6rem, 5vw, 4.4rem)/1 Bricolage, system-ui, sans-serif; letter-spacing: -.035em }
p { margin: 0; color: var(--soft); font-size: 1.15rem }
form { display: grid; gap: 14px; margin-top: 36px }
label { font-weight: 650 }
input, button { width: 100%; min-height: 62px; border-radius: 16px; font: inherit; font-size: 1.15rem }
input { padding: 0 18px; border: 2px solid var(--line); background: var(--field); color: var(--ink) }
button { border: 0; background: var(--go); color: var(--on); font-weight: 750; cursor: pointer }
button:hover { filter: brightness(1.08) }
:focus-visible { outline: 3px solid var(--go); outline-offset: 3px }
.bad { margin-top: 20px; color: var(--bad); font-weight: 650 }
.name { position: absolute; width: 1px; min-height: 0; height: 1px; padding: 0; border: 0; overflow: hidden; clip-path: inset(50%) }
@media (max-width: 820px) {
  body { grid-template: minmax(270px, 46dvh) 1fr / minmax(0, 1fr) }
  .board { width: max(130vw, 76dvh) }
  .crowd { padding: 0 20px 18px }
  .says { margin-bottom: 16px; padding: 10px 16px 12px }
  main { align-content: start; padding: 24px 24px max(24px, env(safe-area-inset-bottom)) }
  .inner { max-width: 520px }
  .title { display: flex; align-items: center; gap: 14px }
  .logo { width: 52px }
  h1 { margin: 0; font-size: clamp(2.1rem, 10vw, 3rem) }
  .sub { display: none }
  form { gap: 10px; margin-top: 18px }
  .bad { margin-top: 12px }
  input, button { min-height: 56px }
}
@media (max-height: 560px) and (min-width: 560px) {
  body { grid-template: 1fr / 1fr 1fr }
  .faces img:first-child { width: 64px }
  .faces img:not(:first-child) { width: 44px }
  .crowd { padding-bottom: 16px }
  .title { display: flex; align-items: center; gap: 14px }
  .logo { width: 48px }
  h1 { margin: 0; font-size: 2.1rem }
  .sub { display: none }
  main { align-content: center; padding: 16px 28px }
  form { margin-top: 14px }
  input, button { min-height: 48px }
}`;

const pick = <T>(from: readonly T[]) => from[Math.floor(Math.random() * from.length)];

/** The only page a stranger ever sees. It needs nothing from the app itself. */
export function loginPage(status: number, message = "", form = true): Response {
  const [face, line] = pick(form && message ? WRONG : HELLO);
  const crowd = [face, ...FACES.filter((f) => f !== face)];
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>ChessTopia</title>
<link rel="icon" href="/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/icon-180.png">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="preload" href="/login/bricolage.woff2" as="font" type="font/woff2" crossorigin>
<meta name="apple-mobile-web-app-capable" content="yes">
<style>${STYLE}</style>
</head>
<body>
<div class="scene">
<img class="board" src="/login/board.svg" alt="">
<div class="crowd">
${form ? `<p class="says"><b>${NAMES[face]}</b>${line}</p>` : ""}
<div class="faces">${crowd.map((f) => `<img src="/login/${f}.webp" alt="">`).join("")}</div>
</div>
</div>
<main>
<div class="inner">
<div class="title"><img class="logo" src="/icon.svg" alt=""><h1>ChessTopia</h1></div>
<p${form ? ' class="sub"' : ""}>${form ? "Your board is set up, and it’s your move." : "Closed for now."}</p>
${message && `<p class="bad" role="alert">${message}</p>`}
${
  form
    ? `<form method="post" action="/login">
<input class="name" name="username" value="player" autocomplete="username" tabindex="-1" aria-hidden="true" readonly>
<label for="password">Password</label>
<input id="password" name="password" type="password" autocomplete="current-password" maxlength="200" required autofocus>
<button>Let me in</button>
</form>`
    : ""
}
</div>
</main>
</body>
</html>`;
  return new Response(html, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex",
      "Referrer-Policy": "same-origin",
      "Content-Security-Policy":
        "default-src 'none'; style-src 'unsafe-inline'; img-src 'self'; font-src 'self'; manifest-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
    },
  });
}
