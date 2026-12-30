/**
 * Draws the board on the login page, which can't use anything from the app itself.
 *   npx tsx scripts/build-login.tsx
 */
import { writeFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { Piece, type PieceType } from "../src/components/Piece";
import { boardTheme } from "../src/lib/themes";

const FEN = "r2q1rk1/pb1nbppp/1p2pn2/2p5/2BP4/P1N1PN2/1P2QPPP/R1BR2K1";
const { light, dark } = boardTheme("walnut");
const squares: string[] = [];
const pieces: string[] = [];
const kinds = new Map<string, string>();
FEN.split("/").forEach((row, y) => {
  let x = 0;
  for (const c of row) {
    if (/\d/.test(c)) {
      x += Number(c);
      continue;
    }
    const color = c === c.toLowerCase() ? "b" : "w";
    const type = c.toLowerCase() as PieceType;
    if (!kinds.has(c)) {
      const svg = renderToStaticMarkup(
        <Piece type={type} color={color} set="classic" finish="tournament" />,
      );
      kinds.set(c, svg.replace(/^<svg[^>]*>/, "").replace(/<\/svg>$/, ""));
    }
    pieces.push(`<use href="#${color}${type}" x="${x * 45}" y="${y * 45}"/>`);
    x++;
  }
});
for (let i = 0; i < 64; i++)
  if (((i >> 3) + i) % 2) squares.push(`M${(i % 8) * 45} ${(i >> 3) * 45}h45v45h-45z`);
const symbols = [...kinds].map(([c, inner]) => {
  const id = (c === c.toLowerCase() ? "b" : "w") + c.toLowerCase();
  return `<g id="${id}">${inner}</g>`;
});
writeFileSync(
  "public/login/board.svg",
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 360"><defs><filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".013 .35" numOctaves="4" seed="7"/><feColorMatrix values="0 0 0 0 .32 0 0 0 0 .16 0 0 0 0 .06 1.5 0 0 0 -.5"/></filter>${symbols.join("")}</defs><path fill="${light}" d="M0 0h360v360H0z"/><path fill="${dark}" d="${squares.join("")}"/><path d="M0 0h360v360H0z" filter="url(#grain)" opacity=".5"/>${pieces.join("")}</svg>\n`,
);
