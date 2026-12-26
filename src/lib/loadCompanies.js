import { prepareCompany } from './normalize.js';

/**
 * Parses a single RFC-4180 CSV line into fields, respecting quoted values.
 * @param {string} line
 * @returns {string[]}
 */
function parseCsvLine(line) {
  const fields = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      fields.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }

  fields.push(current.trim());
  return fields;
}

/**
 * Parses CSV text into prepared company objects with pre-computed search fields.
 * @param {string} csvText
 * @returns {object[]}
 */
export function parseCompaniesCsv(csvText) {
  const lines = String(csvText ?? '')
    .trim()
    .split(/\r?\n/)
    .filter((line) => line.trim().length > 0);

  if (lines.length < 2) return [];

  const headers = parseCsvLine(lines[0]);
  const companies = [];

  for (let i = 1; i < lines.length; i += 1) {
    const values = parseCsvLine(lines[i]);
    const record = {};
    for (let j = 0; j < headers.length; j += 1) {
      record[headers[j]] = values[j] ?? '';
    }
    record.paid_up_capital_inr = Number(record.paid_up_capital_inr) || 0;
    companies.push(prepareCompany(record));
  }

  return companies;
}

/**
 * Fetches and parses the companies CSV in the browser.
 * @param {string} url
 * @returns {Promise<object[]>}
 */
export async function fetchCompanies(url = '/data/companies.csv') {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to load companies data (${response.status})`);
  }
  const csvText = await response.text();
  return parseCompaniesCsv(csvText);
}
