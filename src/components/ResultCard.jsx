import { useEffect, useRef } from 'react';
import { highlightText } from './highlight.jsx';

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

export default function ResultCard({
  item,
  query,
  isSelected,
  isCopied,
  onCopy,
  onSelect,
}) {
  const { company, matchedOn, matchLabel } = item;
  const cardRef = useRef(null);

  useEffect(() => {
    if (isSelected && cardRef.current) {
      cardRef.current.scrollIntoView({ block: 'nearest' });
    }
  }, [isSelected]);

  const statusClass = company.status.toLowerCase().replace(/\s+/g, '-');

  return (
    <li
      ref={cardRef}
      className={`result-card${isSelected ? ' is-selected' : ''}`}
      onClick={onSelect}
      aria-selected={isSelected}
    >
      <div className="result-header">
        <h2 className="company-name">
          {highlightText(company.name, query)}
        </h2>
        <span className={`status-badge status-${statusClass}`}>
          {company.status}
        </span>
      </div>

      {(matchLabel || company.old_name) && (
        <p className="match-note">
          {matchLabel === 'Close CIN match' ? (
            <span className="close-cin-badge">Close CIN match</span>
          ) : (
            <span>
              Formerly{' '}
              {matchedOn === 'old_name'
                ? highlightText(company.old_name, query)
                : company.old_name}
            </span>
          )}
        </p>
      )}

      <div className="result-meta">
        <div className="cin-row">
          <span className="meta-label">CIN:</span>{' '}
          <code className="cin-value">
            {matchedOn === 'company_number'
              ? highlightText(company.company_number, query)
              : company.company_number}
          </code>
          <button
            type="button"
            className={`copy-btn${isCopied ? ' is-copied' : ''}`}
            onClick={(e) => {
              e.stopPropagation();
              onCopy(company.company_number);
            }}
            aria-label={`Copy company number ${company.company_number}`}
          >
            {isCopied ? 'Copied' : 'Copy'}
          </button>
        </div>

        <div className="meta-details">
          <span>{company.state}</span>
          <span>Inc. {company.incorporated}</span>
          <span>Capital {inrFormatter.format(company.paid_up_capital_inr)}</span>
        </div>
      </div>
    </li>
  );
}
