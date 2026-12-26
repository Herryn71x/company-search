import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import './App.css';
import EmptyState from './components/EmptyState.jsx';
import Filters from './components/Filters.jsx';
import ResultCard from './components/ResultCard.jsx';
import SearchBox from './components/SearchBox.jsx';
import { fetchCompanies } from './lib/loadCompanies.js';
import { searchCompanies } from './lib/searchCompanies.js';

const PAGE_SIZE = 20;

function readUrlParams() {
  const params = new URLSearchParams(window.location.search);
  return {
    q: params.get('q') ?? '',
    state: params.get('state') ?? '',
    status: params.get('status') ?? '',
  };
}

function writeUrlParams(q, state, status) {
  const params = new URLSearchParams();
  if (q.trim()) params.set('q', q.trim());
  if (state) params.set('state', state);
  if (status) params.set('status', status);

  const search = params.toString();
  const nextUrl = search ? `${window.location.pathname}?${search}` : window.location.pathname;
  try {
    window.history.replaceState(null, '', nextUrl);
  } catch {
    // Ignore history errors in restricted contexts (e.g. sandboxed iframes)
  }
}

export default function App() {
  const initial = useMemo(() => readUrlParams(), []);

  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [query, setQuery] = useState(initial.q);
  const [selectedState, setSelectedState] = useState(initial.state);
  const [selectedStatus, setSelectedStatus] = useState(initial.status);

  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [copiedCin, setCopiedCin] = useState('');
  const [announcement, setAnnouncement] = useState('');

  const searchInputRef = useRef(null);
  const copyTimerRef = useRef(null);

  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;

    fetchCompanies()
      .then((data) => {
        if (!cancelled) {
          setCompanies(data);
          setError('');
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load companies.');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [reloadToken]);

  const handleRetry = () => {
    setLoading(true);
    setError('');
    setReloadToken((n) => n + 1);
  };

  useEffect(() => {
    const onPopState = () => {
      const next = readUrlParams();
      setQuery(next.q);
      setSelectedState(next.state);
      setSelectedStatus(next.status);
      setVisibleCount(PAGE_SIZE);
      setActiveIndex(-1);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const states = useMemo(() => {
    return [...new Set(companies.map((c) => c.state).filter(Boolean))].sort();
  }, [companies]);

  const statuses = useMemo(() => {
    return [...new Set(companies.map((c) => c.status).filter(Boolean))].sort();
  }, [companies]);

  const effectiveState =
    companies.length === 0 || states.includes(selectedState) ? selectedState : '';
  const effectiveStatus =
    companies.length === 0 || statuses.includes(selectedStatus) ? selectedStatus : '';

  useEffect(() => {
    writeUrlParams(query, effectiveState, effectiveStatus);
  }, [query, effectiveState, effectiveStatus]);

  const { results, totalBeforeFilters, isEmptyPrompt } = useMemo(() => {
    return searchCompanies(companies, query, {
      state: effectiveState,
      status: effectiveStatus,
    });
  }, [companies, query, effectiveState, effectiveStatus]);

  const visibleResults = useMemo(() => {
    return results.slice(0, visibleCount);
  }, [results, visibleCount]);

  const handleQueryChange = (nextQuery) => {
    setQuery(nextQuery);
    setVisibleCount(PAGE_SIZE);
    setActiveIndex(-1);
  };

  const handleStateChange = (nextState) => {
    setSelectedState(nextState);
    setVisibleCount(PAGE_SIZE);
    setActiveIndex(-1);
  };

  const handleStatusChange = (nextStatus) => {
    setSelectedStatus(nextStatus);
    setVisibleCount(PAGE_SIZE);
    setActiveIndex(-1);
  };

  const handleClearFilters = () => {
    setSelectedState('');
    setSelectedStatus('');
    setVisibleCount(PAGE_SIZE);
    setActiveIndex(-1);
  };

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const handleCopyCin = useCallback(async (cin) => {
    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(cin);
        copied = true;
      }
    } catch {
      copied = false;
    }

    if (!copied) {
      try {
        const el = document.createElement('textarea');
        el.value = cin;
        el.setAttribute('readonly', '');
        el.style.position = 'absolute';
        el.style.left = '-9999px';
        document.body.appendChild(el);
        el.select();
        copied = document.execCommand('copy');
        document.body.removeChild(el);
      } catch {
        copied = false;
      }
    }

    if (copied) {
      setCopiedCin(cin);
      setAnnouncement(`Copied CIN ${cin}`);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopiedCin(''), 1500);
    }
  }, []);

  const selectIndex = useCallback(
    (nextIndex) => {
      setActiveIndex(nextIndex);
      if (nextIndex >= 0 && visibleResults[nextIndex]) {
        const { company } = visibleResults[nextIndex];
        setAnnouncement(
          `Selected ${company.name}, ${company.status}, ${company.state}`
        );
      }
    },
    [visibleResults]
  );

  const handleSearchKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      if (visibleResults.length === 0) return;
      e.preventDefault();
      selectIndex(Math.min(activeIndex + 1, visibleResults.length - 1));
    } else if (e.key === 'ArrowUp') {
      if (visibleResults.length === 0) return;
      e.preventDefault();
      selectIndex(Math.max(activeIndex - 1, -1));
    } else if (e.key === 'Enter') {
      if (activeIndex >= 0 && visibleResults[activeIndex]) {
        e.preventDefault();
        handleCopyCin(visibleResults[activeIndex].company.company_number);
      }
    } else if (e.key === 'Escape') {
      if (activeIndex >= 0) {
        setActiveIndex(-1);
      } else if (query) {
        handleQueryChange('');
      }
    }
  };

  const handleSelectExample = (exampleQuery) => {
    handleQueryChange(exampleQuery);
    searchInputRef.current?.focus();
  };

  const hasFilters = Boolean(effectiveState || effectiveStatus);
  const remainingCount = Math.max(0, results.length - visibleResults.length);

  return (
    <main className="page">
      <header className="page-header">
        <h1>Company Search</h1>
        <p className="subtitle">
          600 sample companies · name, old name or CIN
        </p>
      </header>

      <section className="controls" aria-label="Search and filters">
        <SearchBox
          ref={searchInputRef}
          query={query}
          onChange={handleQueryChange}
          onClear={() => {
            handleQueryChange('');
            searchInputRef.current?.focus();
          }}
          onKeyDown={handleSearchKeyDown}
        />

        <Filters
          states={states}
          statuses={statuses}
          selectedState={effectiveState}
          selectedStatus={effectiveStatus}
          onStateChange={handleStateChange}
          onStatusChange={handleStatusChange}
          onReset={handleClearFilters}
        />
      </section>

      {loading && (
        <p className="status-message" role="status">
          Loading companies…
        </p>
      )}

      {!loading && error && (
        <div className="error-box" role="alert">
          <p>{error}</p>
          <button type="button" className="reset-btn" onClick={handleRetry}>
            Retry
          </button>
        </div>
      )}

      {!loading && !error && results.length === 0 && (
        <EmptyState
          isEmptyPrompt={isEmptyPrompt}
          query={query}
          totalBeforeFilters={totalBeforeFilters}
          hasFilters={hasFilters}
          onSelectExample={handleSelectExample}
          onClearSearch={() => {
            handleQueryChange('');
            searchInputRef.current?.focus();
          }}
          onClearFilters={handleClearFilters}
        />
      )}

      {!loading && !error && results.length > 0 && (
        <section aria-label="Search results">
          <p className="results-count" aria-live="polite">
            {results.length > visibleResults.length
              ? `Showing ${visibleResults.length} of ${results.length} results`
              : `${results.length} ${results.length === 1 ? 'result' : 'results'}`}
            <span className="keyboard-hint"> · ↑↓ to select, Enter to copy CIN</span>
          </p>

          <p className="sr-only" aria-live="polite">
            {announcement}
          </p>

          <ul className="results-list" aria-label="Matching companies">
            {visibleResults.map((item, idx) => (
              <ResultCard
                key={item.company.company_number}
                item={item}
                query={query}
                isSelected={idx === activeIndex}
                isCopied={copiedCin === item.company.company_number}
                onCopy={handleCopyCin}
                onSelect={() => selectIndex(idx)}
              />
            ))}
          </ul>

          {remainingCount > 0 && (
            <div className="show-more-wrap">
              <button
                type="button"
                className="show-more-btn"
                onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
              >
                Show More ({remainingCount} remaining)
              </button>
            </div>
          )}
        </section>
      )}
    </main>
  );
}
