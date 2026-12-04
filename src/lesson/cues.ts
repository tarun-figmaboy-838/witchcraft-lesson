/**
 * Finding the word of a line where a highlight happens (word-cued highlights): words are compared
 * bare — lower case, letters, digits and "/" only — so "8/11." matches "8/11" and "Five-fifths"
 * matches "five-fifths".
 */
export const bareWord = (w: string) => w.toLowerCase().replace(/[^a-z0-9/]/g, '');

/** The index of the nth occurrence of `word` among `words` (split on spaces), or -1. */
export function findCueWord(words: readonly string[], word: string, nth = 0): number {
  const target = bareWord(word);
  let seen = 0;
  for (let i = 0; i < words.length; i += 1) {
    if (bareWord(words[i]!) === target) {
      if (seen === nth) return i;
      seen += 1;
    }
  }
  return -1;
}

/** A line's words as the voice timing counts them. */
export const lineWords = (text: string) => text.trim().split(/\s+/).filter(Boolean);
