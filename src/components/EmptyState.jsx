const EXAMPLES = [
  { query: '101233', label: 'Partial CIN' },
  { query: 'Everline Food Pvt Ltd', label: 'Old name' },
  { query: 'Udayan Health Limited', label: 'Incomplete name' },
  { query: 'Chandka Textile', label: 'Try a misspelling' },
  { query: 'BluePeek', label: 'Try a misspelling' },
];

function truncateQuery(text, maxLen = 40) {
  const trimmed = String(text ?? '').trim();
  if (trimmed.length <= maxLen) return trimmed;
  return `${trimmed.slice(0, maxLen)}…`;
}

export default function EmptyState({
  isEmptyPrompt,
  query,
  totalBeforeFilters,
  hasFilters,
  onSelectExample,
  onClearFilters,
}) {
  if (isEmptyPrompt) {
    return (
      <section className="empty-state" aria-label="Search suggestions">
        <p>
          Search 600 sample companies by name, former name, or at least 4 characters of a CIN.
        </p>
        <div className="examples-list">
          {EXAMPLES.map((ex) => (
            <button
              key={ex.query}
              type="button"
              className="example-chip"
              onClick={() => onSelectExample(ex.query)}
            >
              <span className="example-query">{ex.query}</span>
              <span className="example-label">{ex.label}</span>
            </button>
          ))}
        </div>
      </section>
    );
  }

  const displayQuery = truncateQuery(query);

  if (hasFilters && totalBeforeFilters > 0) {
    return (
      <section className="empty-state" aria-live="polite">
        <h2>No matching companies with these filters</h2>
        <p>
          {totalBeforeFilters} {totalBeforeFilters === 1 ? 'match exists' : 'matches exist'}
          {displayQuery ? ` for “${displayQuery}”` : ''} in other states or statuses.
        </p>
        <button type="button" className="reset-btn" onClick={onClearFilters}>
          Clear filters
        </button>
      </section>
    );
  }

  return (
    <section className="empty-state" aria-live="polite">
      <h2>No companies found</h2>
      <p>
        No matches{displayQuery ? ` for “${displayQuery}”` : ''}.
      </p>
      <ul className="next-steps">
        <li>Check spelling or try fewer words (e.g. drop “Private Limited”).</li>
        <li>Try the last 6 digits of the CIN (e.g. 101233).</li>
        <li>Search by a former company name if it was renamed.</li>
      </ul>
    </section>
  );
}
