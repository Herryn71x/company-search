/**
 * Splits text into plain and <mark>-highlighted segments for UI display.
 * Purely visual; does not affect search or ranking.
 */
export function highlightText(text, query) {
  const source = String(text ?? '');
  const raw = String(query ?? '').trim();
  if (!source || !raw) return source;

  // Extract alphanumeric tokens (length >= 2) from query to highlight
  const tokens = raw
    .replace(/&/g, ' and ')
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2);

  if (tokens.length === 0) return source;

  // Also include compact CIN query if it has digits
  const compact = raw.replace(/[\s-]+/g, '');
  const terms = [...new Set(compact.length >= 4 && /\d/.test(compact) ? [compact, ...tokens] : tokens)];

  // Sort longest first so longer matches take precedence
  terms.sort((a, b) => b.length - a.length);

  const escaped = terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const regex = new RegExp(`(${escaped.join('|')})`, 'gi');
  const parts = source.split(regex);

  return parts.map((part, index) => {
    if (!part) return null;
    const isMatch = terms.some((t) => t.toLowerCase() === part.toLowerCase());
    return isMatch ? <mark key={index}>{part}</mark> : part;
  });
}
