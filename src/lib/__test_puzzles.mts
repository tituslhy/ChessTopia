// Quick inline check — reads puzzles.json and calls getFullSolutionDisplay on the first entry.
import { readFileSync } from 'fs';
import { join } from 'path';

const puzzlesPath = join(process.cwd(), 'public', 'puzzles.json');
const raw = JSON.parse(readFileSync(puzzlesPath, 'utf-8'));

console.log('=== puzzles.json structure check ===');
const entry0 = raw[0];
console.log('Has `id` field:', 'id' in entry0, '→', entry0.id);
console.log('Has `puzzleId` field:', 'puzzleId' in entry0, '→', entry0.puzzleId);
console.log('Has `fen` field:', 'fen' in entry0, '→', entry0.fen.slice(0, 50) + '...');
console.log('Has `moves` field (string[]):', Array.isArray(entry0.moves), 'entries:', entry0.moves.length);
console.log('Has `rating` field:', 'rating' in entry0, '→', entry0.rating);
console.log('Has `themes` field (string[]):', Array.isArray(entry0.themes), 'entries:', entry0.themes?.length);
const hasFields = raw.every((p: any) => 
  typeof p.id === 'number' && 
  typeof p.fen === 'string' && 
  Array.isArray(p.moves) && 
  typeof p.rating === 'number'
);
console.log('All entries have required fields (id:number, fen:string, moves:string[], rating:number):', hasFields);

// Simulate mapping logic from fetchPuzzles() in puzzles.ts
const mappedEntry = {
  id: entry0.id,
  fen: entry0.fen,
  moves: entry0.moves,
  rating: entry0.rating,
  themes: entry0.themes,
  theme: undefined,
};
console.log('\n=== Mapped Puzzle[0] (after fetchPuzzles mapping) ===');
console.log('id:', mappedEntry.id);
console.log('fen:', mappedEntry.fen);
console.log('moves:', mappedEntry.moves);
console.log('rating:', mappedEntry.rating);
console.log('themes:', mappedEntry.themes);
console.log('theme (should be undefined):', mappedEntry.theme);

// Simulate getFullSolutionDisplay inline
const display = (mappedEntry as any).moves.map((m: string, i: number) => {
  const moveNumber = Math.floor(i / 2) + 1;
  return i % 2 === 0 ? `${moveNumber}. ${m}` : `${moveNumber}... ${m}`;
});
console.log('\n=== getFullSolutionDisplay for Puzzle #1 ===');
display.forEach((line: string) => console.log(' ', line));
