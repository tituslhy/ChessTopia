/** The only page a stranger ever sees. It needs nothing from the app itself. */
export function loginPage(status: number, message = "", form = true): Response {
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>ChessTopia</title>
<link rel="icon" href="/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/icon-180.png">
<link rel="manifest" href="/manifest.webmanifest">
<meta name="apple-mobile-web-app-capable" content="yes">
<style>
:root { color-scheme: light dark; --back: #fff; --card: #fff; --ink: #1d1a26; --soft: #5f5a6e; --line: #dcd8e6; --go: #6b46c1; --on: #fff; --bad: #b3261e }
@media (prefers-color-scheme: dark) { :root { --back: #14131a; --card: #1e1c27; --ink: #f4f2fa; --soft: #aba6ba; --line: #353244; --go: #b39bff; --on: #17131f; --bad: #ff9d94 } }
* { box-sizing: border-box }
body { margin: 0; min-height: 100dvh; display: grid; place-items: center; padding: 24px; background: var(--back); color: var(--ink); font: 17px/1.5 system-ui, sans-serif }
main { width: min(100%, 380px); padding: 32px 28px; background: var(--card); border: 1px solid var(--line); border-radius: 22px; text-align: center }
img { width: 72px; height: 72px; border-radius: 18px }
h1 { margin: 14px 0 2px; font-size: 1.7rem; letter-spacing: -0.02em }
p { margin: 0; color: var(--soft) }
form { display: grid; gap: 12px; margin-top: 22px; text-align: left }
label { font-weight: 600; font-size: .95rem }
input, button { width: 100%; min-height: 50px; border-radius: 12px; font: inherit }
input { padding: 0 14px; border: 1px solid var(--line); background: var(--back); color: var(--ink) }
button { border: 0; background: var(--go); color: var(--on); font-weight: 700; cursor: pointer }
:focus-visible { outline: 3px solid var(--go); outline-offset: 2px }
.bad { margin-top: 14px; color: var(--bad) }
.name { position: absolute; width: 1px; min-height: 0; height: 1px; padding: 0; border: 0; overflow: hidden; clip-path: inset(50%) }
</style>
</head>
<body>
<main>
<img src="/icon.svg" alt="">
<h1>ChessTopia</h1>
<p>${form ? "The bots are waiting." : "Closed for now."}</p>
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
        "default-src 'none'; style-src 'unsafe-inline'; img-src 'self'; manifest-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
    },
  });
}
