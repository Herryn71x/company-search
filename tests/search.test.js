import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import { damerauLevenshtein, maxTyposForLength } from '../src/lib/editDistance.js';
import { parseCompaniesCsv } from '../src/lib/loadCompanies.js';
import { isCompanyNumberQuery } from '../src/lib/normalize.js';
import { RANK_TIERS, searchCompanies } from '../src/lib/searchCompanies.js';

const csvPath = path.resolve('public/data/companies.csv');
const companies = parseCompaniesCsv(fs.readFileSync(csvPath, 'utf8'));

test('loads all 600 companies from public/data/companies.csv', () => {
  assert.equal(companies.length, 600);
});

test('company number rule requires at least one digit and 4+ characters', () => {
  assert.equal(isCompanyNumberQuery('101233'), true);
  assert.equal(isCompanyNumberQuery('mh1991'), true);
  assert.equal(isCompanyNumberQuery('100'), false);
  assert.equal(isCompanyNumberQuery('U63'), false);
  assert.equal(isCompanyNumberQuery('ABCD'), false);
});

test('Tier 1 & 2: exact CIN, last-6-digit suffix, and lowercase partial CIN', () => {
  const exact = searchCompanies(companies, 'U61825MH1991PTC101233');
  assert.equal(exact.results[0].company.company_number, 'U61825MH1991PTC101233');
  assert.equal(exact.results[0].tier, RANK_TIERS.EXACT_CIN);

  const suffix = searchCompanies(companies, '101233');
  assert.equal(suffix.results[0].company.company_number, 'U61825MH1991PTC101233');
  assert.equal(suffix.results[0].tier, RANK_TIERS.PARTIAL_CIN);

  const partial = searchCompanies(companies, 'mh1991ptc101233');
  assert.equal(partial.results[0].company.company_number, 'U61825MH1991PTC101233');
  assert.equal(partial.results[0].tier, RANK_TIERS.PARTIAL_CIN);
});

test('Tier 2.5: full CIN with 1 wrong or swapped character is found and labelled close match', () => {
  // Wrong last digit: ...101233 -> ...101239
  const oneWrong = searchCompanies(companies, 'U61825MH1991PTC101239');
  const matchWrong = oneWrong.results.find(
    (r) => r.company.company_number === 'U61825MH1991PTC101233'
  );
  assert.ok(matchWrong, 'Expected U61825MH1991PTC101233 to be found with 1 wrong char');
  assert.equal(matchWrong.tier, RANK_TIERS.CLOSE_CIN);
  assert.equal(matchWrong.matchLabel, 'Close CIN match');

  // Swapped adjacent chars: ...101233 -> ...101233 with '23' swapped to '32' -> ...101323
  const oneSwapped = searchCompanies(companies, 'U61825MH1991PTC101323');
  const matchSwapped = oneSwapped.results.find(
    (r) => r.company.company_number === 'U61825MH1991PTC101233'
  );
  assert.ok(matchSwapped, 'Expected U61825MH1991PTC101233 to be found with 1 swapped pair');
  assert.equal(matchSwapped.tier, RANK_TIERS.CLOSE_CIN);
  assert.equal(matchSwapped.matchLabel, 'Close CIN match');
});

test('normalises Pvt Ltd, punctuation, and (India) parentheses', () => {
  const pvt = searchCompanies(companies, 'Quillon Agro India Pvt Ltd');
  assert.equal(pvt.results[0].company.company_number, 'U91543WB1991PTC100411');
  assert.equal(pvt.results[0].tier, RANK_TIERS.EXACT_NAME);

  const parens = searchCompanies(companies, 'Girnar Infra India Ltd');
  assert.equal(parens.results[0].company.company_number, 'U75355DL2019PLC103562');
  assert.equal(parens.results[0].tier, RANK_TIERS.EXACT_NAME);
});

test('matches when India is omitted, ranked below complete matches', () => {
  const res = searchCompanies(companies, 'Bluepeak Infra Limited');
  const target = res.results.find(
    (r) => r.company.company_number === 'U26441RJ1988PLC100137'
  );
  assert.ok(target, 'Expected Bluepeak Infra India Limited to match');
  assert.equal(target.tier, RANK_TIERS.PARTIAL_NAME);
});

test('Tier 4 exact old_name beats partial/fuzzy current names (Everline Foods Pvt Ltd)', () => {
  const res = searchCompanies(companies, 'Everline Foods Pvt Ltd');
  assert.equal(res.results[0].company.company_number, 'U91543WB1991PTC100411');
  assert.equal(res.results[0].tier, RANK_TIERS.EXACT_OLD_NAME);
  assert.equal(res.results[0].matchLabel, 'Formerly Everline Foods Pvt Ltd');
});

test('Tier 3 exact current name beats Tier 4 exact old name on collision (Udayan Healthcare Limited)', () => {
  const res = searchCompanies(companies, 'Udayan Healthcare Limited');
  const exactCurrents = res.results.filter((r) => r.tier === RANK_TIERS.EXACT_NAME);
  assert.ok(exactCurrents.length > 1, 'Expected multiple exact current-name matches');
  assert.ok(
    exactCurrents.some((r) => r.company.company_number === 'U42279DL2015PLC104384'),
    'Expected U42279DL2015PLC104384 among Tier 3 exact current-name matches'
  );

  const oldMatchIdx = res.results.findIndex(
    (r) => r.company.company_number === 'U86586MH2014PLC102740'
  );
  assert.ok(oldMatchIdx !== -1);
  assert.equal(res.results[oldMatchIdx].tier, RANK_TIERS.EXACT_OLD_NAME);
  assert.equal(res.results[oldMatchIdx].matchLabel, 'Formerly Udayan Healthcare Limited');

  const lastExactCurrentIdx = res.results.findLastIndex(
    (r) => r.tier === RANK_TIERS.EXACT_NAME
  );
  assert.ok(
    lastExactCurrentIdx < oldMatchIdx,
    'Every Tier 3 exact current-name match must rank above Tier 4 exact old-name matches'
  );
});

test('typo budget by length group: 1-3 (0), 4-6 (1), 7+ (2)', () => {
  assert.equal(maxTyposForLength(3), 0);
  assert.equal(maxTyposForLength(5), 1);
  assert.equal(maxTyposForLength(8), 2);
  assert.equal(damerauLevenshtein('agor', 'agro'), 1);

  // Short word (3 chars) must NOT fuzzy-match Agro or Foods
  const shortNoMatch = searchCompanies(companies, 'agx');
  assert.equal(shortNoMatch.results.length, 0);

  // 4-6 char group (1 typo): "Agor" -> "Agro", "Fods" -> "Foods", "Girnr" -> "Girnar"
  const agroTypo = searchCompanies(companies, 'Agor');
  assert.ok(agroTypo.results.some((r) => r.company.name.includes('Agro')));

  const foodsTypo = searchCompanies(companies, 'Fods');
  assert.ok(foodsTypo.results.some((r) => r.company.name.includes('Foods')));

  const girnarTypo = searchCompanies(companies, 'Girnr');
  assert.ok(girnarTypo.results.some((r) => r.company.name.includes('Girnar')));

  // 7+ char group (1-2 typos): "Vasundhara" (10 -> 9), "Bluepeek" (8), "Chndka" (6 -> 8, 2 edits)
  const vasundhra = searchCompanies(companies, 'Vasundhara Agro');
  assert.ok(vasundhra.results.some((r) => r.company.name.includes('Vasundhra Agro')));

  const bluepeak = searchCompanies(companies, 'Bluepeek Chemicals');
  assert.ok(bluepeak.results.some((r) => r.company.name.includes('Bluepeak Chemicals')));

  const chandika2 = searchCompanies(companies, 'Chndka Textiles');
  assert.ok(chandika2.results.some((r) => r.company.name.includes('Chandika Textiles')));
});

test('in fuzzy tiers, fewer typos ranks first, then Active status', () => {
  // "Bluepeek" (1 typo from Bluepeak) vs "Blupeek" (2 typos from Bluepeak)
  const oneTypo = searchCompanies(companies, 'Bluepeek Chemicals');
  assert.ok(oneTypo.results.length > 0);
  assert.equal(oneTypo.results[0].tier, RANK_TIERS.FUZZY_NAME);
  assert.equal(oneTypo.results[0].subScore, 1);

  // Verify Active ranks before non-Active when typo count is equal
  const activeIdx = oneTypo.results.findIndex((r) => r.company.status === 'Active');
  const inactiveIdx = oneTypo.results.findIndex((r) => r.company.status !== 'Active');
  if (activeIdx !== -1 && inactiveIdx !== -1) {
    assert.ok(activeIdx < inactiveIdx);
  }
});

test('handles spacing mistakes: split ("Blue Peak") and joined ("Bluepeakchemicals")', () => {
  const split = searchCompanies(companies, 'Blue Peak');
  assert.ok(split.results.some((r) => r.company.name.startsWith('Bluepeak')));

  const joined = searchCompanies(companies, 'Bluepeakchemicals');
  assert.ok(
    joined.results.some((r) => r.company.name === 'Bluepeak Chemicals Private Limited')
  );
});

test('duplicate names rank Active first without hiding other statuses', () => {
  const res = searchCompanies(companies, 'Manthan Logistics Private Limited');
  const exacts = res.results.filter((r) => r.tier === RANK_TIERS.EXACT_NAME);
  assert.equal(exacts.length, 5);
  assert.equal(exacts[0].company.status, 'Active');
});

test('filters preserve totalBeforeFilters for no-match screen', () => {
  const res = searchCompanies(companies, 'Chandika Textiles Private Limited', {
    state: 'Uttar Pradesh',
    status: 'Active',
  });
  // U63241UP2023PTC100000 is Strike Off in Uttar Pradesh
  assert.equal(res.results.length, 0);
  assert.ok(res.totalBeforeFilters > 0);
});

test('empty, gibberish, punctuation-only, and very long inputs behave gracefully', () => {
  const emptyPrompt = searchCompanies(companies, '');
  assert.equal(emptyPrompt.isEmptyPrompt, true);
  assert.equal(emptyPrompt.results.length, 0);

  const emptyWithFilter = searchCompanies(companies, '', { state: 'Karnataka' });
  assert.equal(emptyWithFilter.isEmptyPrompt, false);
  assert.equal(emptyWithFilter.results.length, 62);

  assert.equal(searchCompanies(companies, 'zzzzzz').results.length, 0);
  assert.equal(searchCompanies(companies, '@@@').results.length, 0);
  assert.equal(searchCompanies(companies, 'a'.repeat(300)).results.length, 0);
});

test('negative fuzzy tests: short words and unrelated words do not match', () => {
  // 1-3 char words get 0 typo budget
  assert.equal(searchCompanies(companies, 'agx').results.length, 0);
  assert.equal(searchCompanies(companies, 'cat').results.length, 0);

  // 4-char word with 2 typos (exceeds 1-typo budget for length 4)
  assert.equal(searchCompanies(companies, 'agxx').results.length, 0);

  // Unrelated 5+ char words (even with 2-typo budget against 7+ char targets)
  assert.equal(searchCompanies(companies, 'zebra').results.length, 0);
  assert.equal(searchCompanies(companies, 'quantum').results.length, 0);
});

test('empty query with zero-match filters preserves totalBeforeFilters > 0', () => {
  const subset = companies.filter((c) => !(c.state === 'Delhi' && c.status === 'Strike Off'));
  const res = searchCompanies(subset, '', { state: 'Delhi', status: 'Strike Off' });
  assert.equal(res.isEmptyPrompt, false);
  assert.equal(res.results.length, 0);
  assert.equal(res.totalBeforeFilters, subset.length);
  assert.ok(res.totalBeforeFilters > 0);
});
