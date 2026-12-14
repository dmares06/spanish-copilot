// Speech recognition is evidence of intelligibility, never an acoustic score.
export const wordsOf = (text: string): string[] =>
  (text.normalize('NFC').match(/\p{L}[\p{L}\p{M}'’-]*/gu) ?? []).filter(w => w.length <= 60);

const key = (s: string) => s.normalize('NFC').toLowerCase().replaceAll('’', "'");

export function recognized(word: string, transcript: string) {
  const words = wordsOf(transcript);
  return words.length === 1 && key(words[0]) === key(word);
}

function close(target: string, guess: string) {
  if (target.length < 5 || target[0] !== guess[0] || Math.abs(target.length - guess.length) > 1) return false;
  let i = 0;
  while (i < target.length && target[i] === guess[i]) i++;
  return target.slice(i + Number(target.length >= guess.length)) === guess.slice(i + Number(guess.length >= target.length));
}

// Offer help only after the same near-match in two separate spoken turns.
export function repeatedMiss(lines: string[], targets: string[]) {
  if (lines.length < 2) return;
  const [a, b] = lines.slice(-2).map(line => wordsOf(line).map(key));
  return targets.find(word => {
    const target = key(word);
    return !a.includes(target) && !b.includes(target) && a.some(w => b.includes(w) && close(target, w));
  });
}
