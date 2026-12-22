// "ansh sarda" as pixels, traced from Departure Mono at its own size so the
// drawn name lands exactly on top of the typed one.

const LETTERS = {
  a: ['', '', '.###', '....#', '.####', '#...#', '#..##', '.##.#'],
  n: ['', '', '#.##', '##..#', '#...#', '#...#', '#...#', '#...#'],
  s: ['', '', '.###', '#...#', '.###', '....#', '#...#', '.###'],
  h: ['#', '#', '#.##', '##..#', '#...#', '#...#', '#...#', '#...#'],
  r: ['', '', '##.##', '.##', '.#', '.#', '.#', '####'],
  d: ['....#', '....#', '.##.#', '#..##', '#...#', '#...#', '#..##', '.##.#'],
};

export const PITCH = 7; // from one letter to the next
export const ROWS = 8;

// The filled cells of a word, as [x, y] pairs.
export function cells(word) {
  const found = [];
  [...word].forEach((letter, i) => {
    (LETTERS[letter] || []).forEach((row, y) => {
      [...row].forEach((mark, x) => { if (mark === '#') found.push([i * PITCH + x, y]); });
    });
  });
  return found;
}
