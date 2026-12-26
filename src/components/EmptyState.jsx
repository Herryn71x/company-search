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
  onClearSearch,
  onClearFilters,
}) {
  if (isEmptyPrompt) {
    return (
      <section className="empty-state" aria-label="Search suggestions">
        <p>
          Search by company name, former name, or at least 4 characters of a CIN.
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
  const hasQuery = Boolean(displayQuery);

  if (hasFilters && totalBeforeFilters > 0) {
    return (
      <section className="empty-state" aria-live="polite">
        <h2>No matching companies with these filters</h2>
        <p>
          {totalBeforeFilters} {totalBeforeFilters === 1 ? 'match exists' : 'matches exist'}
          {hasQuery ? ` for “${displayQuery}”` : ''} in other states or statuses.
        </p>
        <div className="empty-actions">
          <button type="button" className="reset-btn" onClick={onClearFilters}>
            Clear filters
          </button>
          {hasQuery && (
            <button type="button" className="reset-btn" onClick={onClearSearch}>
              Clear search
            </button>
          )}
          <button
            type="button"
            className="example-chip"
            onClick={() => onSelectExample('101233')}
          >
            <span className="example-query">Try 101233</span>
            <span className="example-label">Working example</span>
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="empty-state" aria-live="polite">
      <h2>No companies found</h2>
      <p>
        No matches{hasQuery ? ` for “${displayQuery}”` : ''}.
      </p>
      <ul className="next-steps">
        <li>Check spelling or try fewer words (e.g. drop “Private Limited”).</li>
        <li>Try the last 6 digits of the CIN (e.g. 101233).</li>
        <li>Search by a former company name if it was renamed.</li>
      </ul>
      <div className="empty-actions">
        {hasQuery && (
          <button type="button" className="reset-btn" onClick={onClearSearch}>
            Clear search
          </button>
        )}
        {hasFilters && (
          <button type="button" className="reset-btn" onClick={onClearFilters}>
            Clear filters
          </button>
        )}
        <button
          type="button"
          className="example-chip"
          onClick={() => onSelectExample('Everline Food Pvt Ltd')}
        >
          <span className="example-query">Try Everline Food Pvt Ltd</span>
          <span className="example-label">Working example</span>
        </button>
      </div>
    </section>
  );
}
