/**
 * Normalisation helpers shared between dataset indexing and user queries.
 */

const ABBREVIATION_MAP = {
  pvt: 'private',
  ltd: 'limited',
};

const STOP_WORDS = new Set(['private', 'limited', 'india']);

/**
 * Normalises a CIN / company number by uppercasing and removing spaces or dashes.
 * @param {string} value
 * @returns {string}
 */
export function normalizeCin(value) {
  return String(value ?? '')
    .toUpperCase()
    .replace(/[\s-]+/g, '')
    .trim();
}

/**
 * Treat a query as a company number search only if it contains at least one
 * digit and has at least 4 characters (after stripping spaces/dashes).
 * @param {string} query
 * @returns {boolean}
 */
export function isCompanyNumberQuery(query) {
  const cin = normalizeCin(query);
  return cin.length >= 4 && /\d/.test(cin);
}

/**
 * Normalises a company name or query:
 * - lowercases and trims
 * - converts '&' to 'and'
 * - strips punctuation and parentheses
 * - collapses extra whitespace
 * - expands 'pvt' -> 'private' and 'ltd' -> 'limited'
 * @param {string} value
 * @returns {string}
 */
export function normalizeText(value) {
  const cleaned = String(value ?? '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return '';

  return cleaned
    .split(' ')
    .map((word) => ABBREVIATION_MAP[word] ?? word)
    .join(' ');
}

/**
 * Splits a normalised string into non-empty word tokens.
 * @param {string} cleanText
 * @returns {string[]}
 */
export function tokenize(cleanText) {
  return cleanText ? cleanText.split(' ').filter(Boolean) : [];
}

/**
 * Removes common legal suffixes and optional 'india' to isolate distinctive words.
 * @param {string[]} tokens
 * @returns {string[]}
 */
export function coreTokens(tokens) {
  return tokens.filter((token) => !STOP_WORDS.has(token));
}

/**
 * Pre-computes normalised fields for a company record at load time.
 * @param {object} company
 * @returns {object}
 */
export function prepareCompany(company) {
  const cin = normalizeCin(company.company_number);
  const name = normalizeText(company.name);
  const oldName = normalizeText(company.old_name);

  const nameTokens = tokenize(name);
  const oldNameTokens = tokenize(oldName);
  const nameCore = coreTokens(nameTokens);
  const oldNameCore = coreTokens(oldNameTokens);

  return {
    ...company,
    _norm: {
      cin,
      name,
      oldName,
      nameTokens,
      oldNameTokens,
      nameCore,
      oldNameCore,
      nameJoined: nameTokens.join(''),
      nameCoreJoined: nameCore.join(''),
      oldNameJoined: oldNameTokens.join(''),
      oldNameCoreJoined: oldNameCore.join(''),
    },
  };
}
