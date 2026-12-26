/**
 * Computes the Damerau-Levenshtein (Optimal String Alignment) edit distance
 * between two strings.
 *
 * Why Damerau-Levenshtein instead of plain Levenshtein:
 * - Standard Levenshtein counts swapping two adjacent characters (e.g.
 *   "agor" -> "agro" or two transposed digits in a CIN) as 2 edits
 *   (one deletion + one insertion).
 * - Damerau-Levenshtein counts an adjacent transposition as 1 single edit,
 *   alongside single-character insertions, deletions, and substitutions.
 *
 * How it works:
 * - Builds a (lenA + 1) x (lenB + 1) dynamic programming table where dp[i][j]
 *   is the minimum edits to transform a[0..i-1] into b[0..j-1].
 * - Checks substitution/match (dp[i-1][j-1] + cost), deletion (dp[i-1][j] + 1),
 *   insertion (dp[i][j-1] + 1), and adjacent swap (dp[i-2][j-2] + 1 when
 *   a[i-1] === b[j-2] and a[i-2] === b[j-1]).
 *
 * @param {string} a
 * @param {string} b
 * @returns {number} Minimum edit distance between a and b
 */
export function damerauLevenshtein(a, b) {
  if (a === b) return 0;
  const lenA = a.length;
  const lenB = b.length;
  if (lenA === 0) return lenB;
  if (lenB === 0) return lenA;

  // Allocate a (lenA + 1) x (lenB + 1) matrix initialized with base costs.
  const dp = Array.from({ length: lenA + 1 }, () => new Array(lenB + 1).fill(0));

  for (let i = 0; i <= lenA; i += 1) dp[i][0] = i;
  for (let j = 0; j <= lenB; j += 1) dp[0][j] = j;

  for (let i = 1; i <= lenA; i += 1) {
    for (let j = 1; j <= lenB; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;

      let best = Math.min(
        dp[i - 1][j] + 1,      // deletion
        dp[i][j - 1] + 1,      // insertion
        dp[i - 1][j - 1] + cost // substitution / exact match
      );

      // Adjacent transposition (e.g. "ab" <-> "ba") costs 1 edit.
      if (
        i > 1 &&
        j > 1 &&
        a[i - 1] === b[j - 2] &&
        a[i - 2] === b[j - 1]
      ) {
        best = Math.min(best, dp[i - 2][j - 2] + 1);
      }

      dp[i][j] = best;
    }
  }

  return dp[lenA][lenB];
}

/**
 * Returns the maximum allowed typo edits for a word of a given length:
 * - 1-3 chars: 0 typos (prevents short words from matching unrelated names)
 * - 4-6 chars: 1 typo
 * - 7+ chars:  2 typos
 * @param {number} length
 * @returns {number}
 */
export function maxTyposForLength(length) {
  if (length <= 3) return 0;
  if (length <= 6) return 1;
  return 2;
}
