import type { Color, PieceSymbol } from 'chess.js'
import type { ReactNode } from 'react'

export const pieceSets = ['Staunton', 'Deco', 'Pocket']

type Pieces = Record<PieceSymbol, ReactNode>

// Keep the silhouette in the outline color, even when the engraving is light.
function Line({ d, width = 3 }: { d: string; width?: number }) {
  return <path d={d} fill="none" stroke="currentColor" strokeWidth={width} />
}

const staunton: Pieces = {
  p: (
    <>
      <path
        d="M42 44a13.5 13.5 0 1 1 16 0
      C65 48 68 55 67 62l-5 2Q77 71 78 87Q50 90 22 87Q23 71 38 64l-5-2C32 55 35 48 42 44Z"
      />
      <Line d="M35 63Q50 60 65 63" />
    </>
  ),
  r: (
    <>
      <path d="M17 17h13v10h13V17h14v10h13V17h13v22L71 48l2 20 7 7v5h5v9H15v-9h5v-5l7-7 2-20-12-9Z" />
      <Line d="M19 38h62M29 47h42M28 68h44M22 75h56M21 81h58" width={2.8} />
    </>
  ),
  n: (
    <>
      <path
        d="M25 82C27 66 47 63 51 45Q45 54 32 55L25 63
      Q21 67 16 62L12 57Q10 54 14 49L28 29L28 16L40 21
      Q53 6 52 19C76 23 84 51 83 82Z"
      />
      <path d="M25 80h57q4 1 4 9H20q0-8 5-9Z" />
      <Line d="M53 25Q75 33 75 74M35 34l5-2M19 54l1-2" width={3.8} />
      <Line d="M50 47l3-7M18 62l6-5" width={2.7} />
    </>
  ),
  b: (
    <>
      <path d="M49 68C38 81 23 71 12 84l3 5Q35 83 50 90Q65 83 85 89l3-5C77 71 62 81 51 68Z" />
      <path
        d="M29 61C17 44 36 30 47 22a6.5 6.5 0 1 1 6 0
      C64 30 83 44 71 61l-3 4 5 7Q50 79 27 72l5-7Z"
      />
      <Line d="M64 33L49 48M30 60Q50 55 70 60M33 66Q50 63 67 66" width={3.6} />
    </>
  ),
  q: (
    <>
      <path
        d="M14 35l20 15-3-25 13 23 6-30 6 30 13-23-3 25 20-15
      Q76 54 74 64l2 5-3 5 6 8q3 5-2 6Q50 93 23 88q-5-1-2-6l6-8-3-5 2-5Q24 54 14 35Z"
      />
      {[
        [13, 33],
        [30, 23],
        [50, 16],
        [70, 23],
        [87, 33],
      ].map(([cx, cy]) => (
        <circle key={cx} cx={cx} cy={cy} r="5.4" />
      ))}
      <Line d="M26 63Q50 54 74 63M26 69Q50 61 74 69M28 75Q50 68 72 75M23 82Q50 75 77 82" width={2.9} />
    </>
  ),
  k: (
    <>
      <path d="M50 9v19M40 16h20" strokeWidth="6" />
      <path d="M50 58C34 44 39 33 50 26C61 33 66 44 50 58Z" />
      <path
        d="M23 65C-6 38 27 20 50 55C73 20 106 38 77 65
      l-2 9 4 10Q79 91 50 91Q21 91 21 84l4-10Z"
      />
      <Line d="M23 64Q50 53 77 64M25 73Q50 64 75 73M23 83Q50 74 77 83" />
    </>
  ),
}

const plinth = (
  <>
    <path d="M24 73h52l9 10v6H15v-6Z" />
    <Line d="M24 82h52" width={3.5} />
  </>
)

const deco: Pieces = {
  p: (
    <>
      <path d="M30 86v-7l12-14v-9L31 45V32l11-11h16l11 11v13L58 56v9l12 14v7Z" />
      <Line d="M40 55h20M34 78h32" width={4} />
    </>
  ),
  r: (
    <>
      <path d="M18 18h13v12h12V18h14v12h12V18h13v25L69 56v19H31V56L18 43Z" />
      <Line d="M22 42h56M33 53h34M42 55v13M58 55v13" width={4} />
      {plinth}
    </>
  ),
  n: (
    <>
      <path d="M25 74l30-30-25 12H14V44l22-22V11l16 9h10l16 16v38Z" />
      <Line d="M56 30l11 11v23M33 38l5-4" width={4.5} />
      {plinth}
    </>
  ),
  b: (
    <>
      <path d="M25 75l11-17-12-15 26-31 26 31-12 15 11 17Z" />
      <Line d="M64 31L48 48M36 58h28" width={5} />
      {plinth}
    </>
  ),
  q: (
    <>
      <path d="M13 23l24 21 13-31 13 31 24-21-13 38v13H26V61Z" />
      <path d="M50 41l6 10-6 6-6-6Z" fill="currentColor" stroke="none" />
      <Line d="M28 63h44" width={4} />
      {plinth}
    </>
  ),
  k: (
    <>
      <path d="M45 10h10v9h10v9H55v14l18-10 13 14-15 16v12H29V62L14 46l13-14 18 10V28H35v-9h10Z" />
      <Line d="M30 62h40M36 45l14 8 14-8" width={4} />
      {plinth}
    </>
  ),
}

const face = (
  <g fill="currentColor" stroke="none">
    <ellipse cx="40" cy="60" rx="3.7" ry="5.5" />
    <ellipse cx="60" cy="60" rx="3.7" ry="5.5" />
    <ellipse cx="30" cy="66" rx="5" ry="2.8" fill="#ff918e" />
    <ellipse cx="70" cy="66" rx="5" ry="2.8" fill="#ff918e" />
  </g>
)

const pocket: Pieces = {
  p: (
    <>
      <path d="M32 69C15 56 23 27 50 27S85 56 68 69Q84 81 72 86Q50 90 28 86Q16 81 32 69Z" />
      <g transform="translate(7 -1) scale(.86)">{face}</g>
    </>
  ),
  r: (
    <>
      <path
        d="M18 43V26q0-5 5-5h7q5 0 5 5v9h7v-9q0-5 5-5h6q5 0 5 5v9h7v-9q0-5 5-5h7q5 0 5 5v17
      q0 5-5 7v20q16 16-2 18H25Q7 86 23 70V50q-5-2-5-7Z"
      />
      <Line d="M24 49h52M25 77h50" />
      {face}
    </>
  ),
  n: (
    <>
      <path d="M29 70Q2 70 17 47L32 32Q24 6 46 21Q67 3 62 23Q89 32 78 70Q90 88 73 88H27Q10 88 29 70Z" />
      <Line d="M54 29Q72 33 71 54M24 56l-1 2M29 70q9 0 13-7" width={4} />
      <ellipse cx="44" cy="45" rx="4" ry="6" fill="currentColor" stroke="none" />
      <ellipse cx="53" cy="54" rx="6" ry="3.5" fill="#ff918e" stroke="none" />
    </>
  ),
  b: (
    <>
      <path d="M24 73Q6 46 44 25a8 8 0 1 1 12 0Q94 46 76 73Q92 89 66 89H34Q8 89 24 73Z" />
      <Line d="M66 34L53 46M25 75Q50 83 75 75" width={4} />
      {face}
    </>
  ),
  q: (
    <>
      <path
        d="M24 75Q14 62 22 45L14 25Q12 17 20 21L38 33L46 15Q50 7 54 15L62 33L80 21Q88 17 86 25
      L78 45Q86 62 76 75Q91 89 67 89H33Q9 89 24 75Z"
      />
      <Line d="M23 45Q50 40 77 45" />
      {face}
    </>
  ),
  k: (
    <>
      <path d="M50 12v23M40 20h20" strokeWidth="9" />
      <path d="M23 76C1 51 19 22 50 36C81 22 99 51 77 76Q93 89 69 89H31Q7 89 23 76Z" />
      <Line d="M23 48Q50 40 77 48" />
      {face}
    </>
  ),
}

const sets = [
  {
    pieces: staunton,
    white: '#fffef9',
    black: '#22222d',
    ink: '#161620',
    detail: '#f3f1fa',
    weight: 3.8,
  },
  { pieces: deco, white: '#fff2d9', black: '#202d43', ink: '#101c33', detail: '#f4c27f', weight: 4 },
  { pieces: pocket, white: '#ffefdf', black: '#403453', ink: '#201830', detail: '#fff7f1', weight: 4.5 },
]

interface PieceProps {
  type: PieceSymbol
  color: Color
  set?: number
  className?: string
}

export default function Piece({ type, color, set = 0, className }: PieceProps) {
  const theme = sets[set] ?? sets[0]
  return (
    <svg
      viewBox="0 0 100 100"
      width="100%"
      height="100%"
      className={className}
      aria-hidden="true"
      focusable="false"
      fill={color === 'w' ? theme.white : theme.black}
      stroke={theme.ink}
      color={color === 'w' ? theme.ink : theme.detail}
      strokeWidth={theme.weight}
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      {theme.pieces[type]}
    </svg>
  )
}
