export default function Filters({
  states,
  statuses,
  selectedState,
  selectedStatus,
  onStateChange,
  onStatusChange,
  onReset,
}) {
  const hasFilters = Boolean(selectedState || selectedStatus);

  return (
    <div className="filters" aria-label="Filter companies">
      <div className="filter-row">
        <div className="filter-field">
          <label htmlFor="state-filter" className="sr-only">
            State
          </label>
          <select
            id="state-filter"
            aria-label="Filter by state"
            value={selectedState}
            onChange={(e) => onStateChange(e.target.value)}
          >
            <option value="">All states</option>
            {states.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        <div className="filter-field">
          <label htmlFor="status-filter" className="sr-only">
            Status
          </label>
          <select
            id="status-filter"
            aria-label="Filter by status"
            value={selectedStatus}
            onChange={(e) => onStatusChange(e.target.value)}
          >
            <option value="">All statuses</option>
            {statuses.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
        </div>
      </div>

      {hasFilters && (
        <button type="button" className="reset-btn" onClick={onReset}>
          Clear filters
        </button>
      )}
    </div>
  );
}
