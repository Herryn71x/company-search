import { damerauLevenshtein, maxTyposForLength } from './editDistance.js';
import {
  coreTokens,
  isCompanyNumberQuery,
  normalizeCin,
  normalizeText,
  tokenize,
} from './normalize.js';

export const RANK_TIERS = {
  EXACT_CIN: 1,
  PARTIAL_CIN: 2,
  CLOSE_CIN: 2.5,
  EXACT_NAME: 3,
  EXACT_OLD_NAME: 4,
  PARTIAL_NAME: 5,
  PARTIAL_OLD_NAME: 6,
  FUZZY_NAME: 7,
  FUZZY_OLD_NAME: 8,
};

const CIN_FULL_LENGTH = 21;
const MAX_QUERY_LENGTH = 200;

/**
 * Evaluates whether a query is a partial match against a normalised name target.
 * Returns a sub-score (lower is better) or null if no partial match.
 */
function matchPartialName(cleanQuery, qTokens, qCore, qJoined, qCoreJoined, target, targetTokens, targetCore, targetJoined, targetCoreJoined) {
  if (!target) return null;

  // 1. Direct prefix or substring of the normalised name
  if (target.startsWith(cleanQuery)) return 0;
  if (target.includes(cleanQuery)) return 1;

  // 2. All query words appear in target tokens (exact word or prefix for 3+ char words)
  if (
    qTokens.length > 0 &&
    qTokens.every((qt) =>
      targetTokens.some((tt) => tt === qt || (qt.length >= 3 && tt.startsWith(qt)))
    )
  ) {
    return 2;
  }

  // 3. All distinctive core words match (handles omitting 'India' or legal suffix)
  if (
    qCore.length > 0 &&
    qCore.every((qc) =>
      targetCore.some((tc) => tc === qc || (qc.length >= 3 && tc.startsWith(qc)))
    )
  ) {
    return 3;
  }

  // 4. Spacing mistakes (e.g. "Blue Peak" -> "bluepeak", "Bluepeakchemicals" -> "bluepeak chemicals")
  if (
    (qJoined.length >= 4 &&
      (targetJoined.includes(qJoined) || targetCoreJoined.includes(qJoined))) ||
    (qCoreJoined.length >= 4 && targetCoreJoined.includes(qCoreJoined))
  ) {
    return 4;
  }

  return null;
}

/**
 * Evaluates fuzzy (typo-tolerant) matching against a company's tokens.
 * Returns total edit distance (lower is better) or null if outside typo budget.
 */
function matchFuzzyName(qTokens, qCore, qCoreJoined, targetTokens, targetCoreJoined) {
  if (targetTokens.length === 0) return null;

  const queryWords = qCore.length > 0 ? qCore : qTokens;
  if (queryWords.length === 0) return null;

  let totalEdits = 0;

  for (const qw of queryWords) {
    let bestWordDist = Infinity;

    for (const tw of targetTokens) {
      // Only use the longer of (query word, target word) when query word has 5+ chars
      // so missing letters in long words (e.g. "chndka" -> "chandika") still get 2 edits,
      // while short words (<= 4 chars) stay tightly bounded.
      const effectiveLen = qw.length >= 5 ? Math.max(qw.length, tw.length) : qw.length;
      const budget = maxTyposForLength(effectiveLen);

      if (Math.abs(tw.length - qw.length) > budget) continue;
      const dist = damerauLevenshtein(qw, tw);
      if (dist <= budget && dist < bestWordDist) {
        bestWordDist = dist;
      }
      if (bestWordDist === 0) break;
    }

    if (bestWordDist === Infinity) {
      // Fallback: single joined word with a typo vs joined core name
      if (
        queryWords.length === 1 &&
        qCoreJoined.length >= 7 &&
        targetCoreJoined &&
        Math.abs(targetCoreJoined.length - qCoreJoined.length) <= 2
      ) {
        const joinedDist = damerauLevenshtein(qCoreJoined, targetCoreJoined);
        if (joinedDist <= 2) {
          return joinedDist;
        }
      }
      return null;
    }

    totalEdits += bestWordDist;
  }

  return totalEdits;
}

/**
 * Classifies a single company into its highest-priority matching tier.
 * @returns {object|null}
 */
function scoreCompany(company, ctx) {
  const { _norm: norm } = company;
  const { isNum, cleanCin, cleanText, qTokens, qCore, qJoined, qCoreJoined } = ctx;

  // Tier 1 & 2 & 2.5: Company number (CIN) matches
  if (isNum) {
    if (norm.cin === cleanCin) {
      return { tier: RANK_TIERS.EXACT_CIN, subScore: 0, matchedOn: 'company_number', matchLabel: '' };
    }
    if (norm.cin.includes(cleanCin)) {
      const subScore = norm.cin.startsWith(cleanCin) ? 0 : norm.cin.endsWith(cleanCin) ? 1 : 2;
      return { tier: RANK_TIERS.PARTIAL_CIN, subScore, matchedOn: 'company_number', matchLabel: '' };
    }
    if (
      cleanCin.length === CIN_FULL_LENGTH &&
      norm.cin.length === CIN_FULL_LENGTH &&
      damerauLevenshtein(norm.cin, cleanCin) === 1
    ) {
      return {
        tier: RANK_TIERS.CLOSE_CIN,
        subScore: 1,
        matchedOn: 'company_number',
        matchLabel: 'Close CIN match',
      };
    }
  }

  if (!cleanText || qTokens.length === 0) return null;

  // Tier 3: Exact current name
  if (norm.name === cleanText) {
    return { tier: RANK_TIERS.EXACT_NAME, subScore: 0, matchedOn: 'name', matchLabel: '' };
  }

  // Tier 4: Exact old name
  if (norm.oldName && norm.oldName === cleanText) {
    return {
      tier: RANK_TIERS.EXACT_OLD_NAME,
      subScore: 0,
      matchedOn: 'old_name',
      matchLabel: `Formerly ${company.old_name}`,
    };
  }

  // Tier 5: Partial current name
  const partialNameScore = matchPartialName(
    cleanText,
    qTokens,
    qCore,
    qJoined,
    qCoreJoined,
    norm.name,
    norm.nameTokens,
    norm.nameCore,
    norm.nameJoined,
    norm.nameCoreJoined
  );
  if (partialNameScore !== null) {
    return { tier: RANK_TIERS.PARTIAL_NAME, subScore: partialNameScore, matchedOn: 'name', matchLabel: '' };
  }

  // Tier 6: Partial old name
  const partialOldScore = matchPartialName(
    cleanText,
    qTokens,
    qCore,
    qJoined,
    qCoreJoined,
    norm.oldName,
    norm.oldNameTokens,
    norm.oldNameCore,
    norm.oldNameJoined,
    norm.oldNameCoreJoined
  );
  if (partialOldScore !== null) {
    return {
      tier: RANK_TIERS.PARTIAL_OLD_NAME,
      subScore: partialOldScore,
      matchedOn: 'old_name',
      matchLabel: `Formerly ${company.old_name}`,
    };
  }

  // Tier 7: Fuzzy current name (fewer typos ranks first)
  const fuzzyNameEdits = matchFuzzyName(
    qTokens,
    qCore,
    qCoreJoined,
    norm.nameTokens,
    norm.nameCoreJoined
  );
  if (fuzzyNameEdits !== null) {
    return { tier: RANK_TIERS.FUZZY_NAME, subScore: fuzzyNameEdits, matchedOn: 'name', matchLabel: '' };
  }

  // Tier 8: Fuzzy old name (fewer typos ranks first)
  if (norm.oldName) {
    const fuzzyOldEdits = matchFuzzyName(
      qTokens,
      qCore,
      qCoreJoined,
      norm.oldNameTokens,
      norm.oldNameCoreJoined
    );
    if (fuzzyOldEdits !== null) {
      return {
        tier: RANK_TIERS.FUZZY_OLD_NAME,
        subScore: fuzzyOldEdits,
        matchedOn: 'old_name',
        matchLabel: `Formerly ${company.old_name}`,
      };
    }
  }

  return null;
}

function compareMatches(a, b) {
  if (a.tier !== b.tier) return a.tier - b.tier;
  if (a.subScore !== b.subScore) return a.subScore - b.subScore;

  // Tie-breaker: Active status first, without hiding other statuses
  const aActive = a.company.status === 'Active' ? 0 : 1;
  const bActive = b.company.status === 'Active' ? 0 : 1;
  if (aActive !== bActive) return aActive - bActive;

  const nameCmp = a.company.name.localeCompare(b.company.name);
  if (nameCmp !== 0) return nameCmp;

  return a.company.company_number.localeCompare(b.company.company_number);
}

function applyFilters(items, filters) {
  const { state = '', status = '' } = filters;
  return items.filter((item) => {
    const company = item.company ?? item;
    if (state && company.state !== state) return false;
    if (status && company.status !== status) return false;
    return true;
  });
}

/**
 * Searches, ranks, and filters companies.
 * @param {object[]} companies - Prepared company objects from parseCompaniesCsv
 * @param {string} rawQuery - User search input
 * @param {{ state?: string, status?: string }} filters
 * @returns {{ results: object[], totalBeforeFilters: number, isEmptyPrompt: boolean }}
 */
export function searchCompanies(companies, rawQuery = '', filters = {}) {
  const trimmed = String(rawQuery ?? '').trim().slice(0, MAX_QUERY_LENGTH);
  const hasFilters = Boolean(filters.state || filters.status);

  // Empty query + no filters -> prompt with example searches
  if (!trimmed && !hasFilters) {
    return { results: [], totalBeforeFilters: 0, isEmptyPrompt: true };
  }

  // Empty query + active filters -> return filtered list (Active first)
  if (!trimmed && hasFilters) {
    const filtered = applyFilters(companies, filters)
      .map((company) => ({
        company,
        tier: 0,
        subScore: 0,
        matchedOn: 'filter',
        matchLabel: '',
      }))
      .sort(compareMatches);

    return { results: filtered, totalBeforeFilters: companies.length, isEmptyPrompt: false };
  }

  const cleanCin = normalizeCin(trimmed);
  const isNum = isCompanyNumberQuery(trimmed);
  const cleanText = normalizeText(trimmed);
  const qTokens = tokenize(cleanText);
  const qCore = coreTokens(qTokens);

  const ctx = {
    isNum,
    cleanCin,
    cleanText,
    qTokens,
    qCore,
    qJoined: qTokens.join(''),
    qCoreJoined: qCore.join(''),
  };

  const matched = [];
  for (const company of companies) {
    const scored = scoreCompany(company, ctx);
    if (scored) {
      matched.push({ company, ...scored });
    }
  }

  matched.sort(compareMatches);
  const totalBeforeFilters = matched.length;
  const results = hasFilters ? applyFilters(matched, filters) : matched;

  return { results, totalBeforeFilters, isEmptyPrompt: false };
}
