import { useEffect, useRef } from 'react';
import { RANK_TIERS } from '../lib/searchCompanies.js';
import { highlightText } from './highlight.jsx';

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

const dateFormatter = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

function formatIncorporatedDate(isoDate) {
  if (!isoDate) return '';
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return dateFormatter.format(parsed);
}

export default function ResultCard({
  item,
  query,
  isSelected,
  isCopied,
  onCopy,
  onSelect,
}) {
  const { company, tier, matchedOn, matchLabel } = item;
  const cardRef = useRef(null);

  useEffect(() => {
    if (isSelected && cardRef.current) {
      cardRef.current.scrollIntoView({ block: 'nearest' });
    }
  }, [isSelected]);

  const statusClass = company.status.toLowerCase().replace(/\s+/g, '-');
  const isFuzzy = tier === RANK_TIERS.FUZZY_NAME || tier === RANK_TIERS.FUZZY_OLD_NAME;

  return (
    <li
      ref={cardRef}
      className={`result-card${isSelected ? ' is-selected' : ''}`}
      onClick={onSelect}
      aria-selected={isSelected}
    >
      <div className="result-header">
        <h2 className="company-name">
          {highlightText(company.name, query, { fuzzy: isFuzzy && matchedOn === 'name' })}
        </h2>
        <span className={`status-badge status-${statusClass}`}>
          {company.status}
        </span>
      </div>

      {(isFuzzy || matchLabel || company.old_name) && (
        <div className="match-badges">
          {isFuzzy && (
            <span className="reason-badge reason-fuzzy">Similar spelling</span>
          )}
          {matchLabel === 'Close CIN match' && (
            <span className="reason-badge reason-close-cin">Close CIN match</span>
          )}
          {company.old_name && (
            <span className="former-name">
              Formerly{' '}
              {matchedOn === 'old_name'
                ? highlightText(company.old_name, query, { fuzzy: isFuzzy })
                : company.old_name}
            </span>
          )}
        </div>
      )}

      <div className="meta-details">
        <span>{company.state}</span>
        <span>Inc. {formatIncorporatedDate(company.incorporated)}</span>
        <span>Capital {inrFormatter.format(company.paid_up_capital_inr)}</span>
      </div>

      <div className="cin-row">
        <div className="cin-group">
          <span className="meta-label">CIN</span>
          <code className="cin-value">
            {matchedOn === 'company_number'
              ? highlightText(company.company_number, query)
              : company.company_number}
          </code>
        </div>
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
    </li>
  );
}
