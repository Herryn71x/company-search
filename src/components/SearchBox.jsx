import { forwardRef } from 'react';

const SearchBox = forwardRef(function SearchBox(
  { query, onChange, onClear, onKeyDown },
  ref
) {
  return (
    <div className="search-box">
      <label htmlFor="company-search-input" className="sr-only">
        Search by company name, former name, or CIN
      </label>
      <input
        ref={ref}
        id="company-search-input"
        type="text"
        inputMode="search"
        value={query}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        placeholder="Search company name, old name, or CIN…"
        autoComplete="off"
        spellCheck="false"
        aria-label="Search by company name, former name, or CIN"
      />
      {query && (
        <button
          type="button"
          className="clear-btn"
          onClick={onClear}
          aria-label="Clear search"
        >
          Clear
        </button>
      )}
    </div>
  );
});

export default SearchBox;
