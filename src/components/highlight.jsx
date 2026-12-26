import { damerauLevenshtein, maxTyposForLength } from '../lib/editDistance.js';

/**
 * Splits text into plain and <mark>-highlighted segments for UI display.
 * Supports both exact token/CIN substrings and fuzzy-matched words (for typos).
 * Purely visual; does not affect search or ranking.
 */
export function highlightText(text, query, { fuzzy = false } = {}) {
  const source = String(text ?? '');
  const raw = String(query ?? '').trim();
  if (!source || !raw) return source;

  const tokens = raw
    .replace(/&/g, ' and ')
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2);

  if (tokens.length === 0) return source;

  const compact = raw.replace(/[\s-]+/g, '');
  const terms = new Set(
    compact.length >= 4 && /\d/.test(compact) ? [compact, ...tokens] : tokens
  );

  // For fuzzy matches, also highlight words in the source that are within the typo budget
  if (fuzzy) {
    const sourceWords = source.match(/[a-zA-Z0-9]+/g) ?? [];
    for (const qWord of tokens) {
      const qLower = qWord.toLowerCase();
      for (const sWord of sourceWords) {
        const sLower = sWord.toLowerCase();
        const effectiveLen =
          qLower.length >= 5 ? Math.max(qLower.length, sLower.length) : qLower.length;
        const budget = maxTyposForLength(effectiveLen);
        if (
          budget > 0 &&
          Math.abs(sLower.length - qLower.length) <= budget &&
          damerauLevenshtein(qLower, sLower) <= budget
        ) {
          terms.add(sWord);
        }
      }
    }
  }

  const sortedTerms = [...terms].sort((a, b) => b.length - a.length);
  const escaped = sortedTerms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const regex = new RegExp(`(${escaped.join('|')})`, 'gi');
  const parts = source.split(regex);

  return parts.map((part, index) => {
    if (!part) return null;
    const isMatch = sortedTerms.some((t) => t.toLowerCase() === part.toLowerCase());
    return isMatch ? <mark key={index}>{part}</mark> : part;
  });
}
