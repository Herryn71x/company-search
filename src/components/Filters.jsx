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
      <div className="filter-field">
        <label htmlFor="state-filter">State</label>
        <select
          id="state-filter"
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
        <label htmlFor="status-filter">Status</label>
        <select
          id="status-filter"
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

      {hasFilters && (
        <button type="button" className="reset-btn" onClick={onReset}>
          Clear filters
        </button>
      )}
    </div>
  );
}
