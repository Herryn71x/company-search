# Company Search

## Objective
A production-quality search page over 600 fictional companies that returns the
right company even when the query does not match the registered name.
Target quality: ready to ship on filesure.in.

## Users
CAs, lawyers and business owners, on laptop or phone, with no instructions.

## Functional requirements
- Search by name, old name or company number, tolerant of spelling mistakes
- Show enough detail to distinguish similar companies
- Filter by state and status
- When nothing matches, say so clearly and suggest next steps

## Quality requirements
- Clear layout, typography, spacing and colour
- Fully usable on phone and laptop
- Graceful handling of empty, invalid and very long input

## Data
Source: `public/data/companies.csv` (600 rows, verified)

Columns: company_number, name, old_name, state, incorporated, status,
paid_up_capital_inr

Verified against the full 600-row dataset:
- `company_number`: All 600 rows are 21-character Indian CINs (`[UL]\d{5}[A-Z]{2}\d{4}[A-Z]{3}\d{6}`). Zero company names contain digits.
- `old_name`: 90 rows have an `old_name` (510 blank); 35 use `Pvt Ltd`, 42 use `Private Limited`, 13 use `Limited`. Some `old_name` values match another company's current `name`.
- `name`: 506 end with `Private Limited`, 94 end with `Limited`. 20 include `(India)` in parentheses; 191 include `India` without parentheses.
- Duplicate names: Only 424 unique names across 600 rows (132 repeated names, up to 5 companies sharing the exact same name across different states/statuses).
- `status`: Active (339), Amalgamated (91), Strike Off (85), Under Liquidation (85).
- `state`: 10 states (Delhi, Gujarat, Karnataka, Kerala, Maharashtra, Rajasthan, Tamil Nadu, Telangana, Uttar Pradesh, West Bengal).

## Architecture
React + Vite, JavaScript, client-side search, no backend, deployed on Vercel.

- `src/lib/`: data loading, normalisation, matching and ranking (no UI code)
- `src/components/`: SearchBox, Filters, ResultCard, EmptyState
- `tests/`: search tests

## Search approach
### Normalisation (applied to both dataset at load time and user query)
- Ignore case, punctuation (including parentheses around `(India)`), and extra whitespace
- Treat `Pvt`/`Private`, `Ltd`/`Limited`, and `&`/`and` as equivalent
- Strip or normalize spaces/dashes in CIN queries
- Treat a query as a company number search only if it contains a digit and has at least 4 characters

### Ranking tiers (highest to lowest)
1. Exact `company_number` (CIN)
2. Partial `company_number` (prefix, suffix such as last 6 digits, or substring)
3. Exact current `name`
4. Exact `old_name`
5. Partial current `name` (including queries omitting `India` / `(India)`)
6. Partial `old_name`
7. Fuzzy current `name` (typo-tolerant)
8. Fuzzy `old_name` (typo-tolerant)

Tie-breaker within the same match tier: `Active` status ranks first, without hiding `Strike Off`, `Amalgamated`, or `Under Liquidation` results.

### States, filters & UX
- **Empty query + no filters**: Show a short prompt with clickable example searches (e.g. partial CIN, old name, typo, common name).
- **Empty query + active filter(s)**: Show the filtered list of companies.
- **Old-name matches**: Label clearly as `Formerly <old_name>`.
- **Disambiguation**: Show `company_number`, `state`, `status`, `incorporated` date, and `paid_up_capital_inr` on every result card so identical names are easy to tell apart.
- **No-match screen**: Keep pre-filter match counts so when filters hide results, the screen tells the user how many matches exist outside the active filters (with a one-click "Clear filters" action) and suggests next steps.

## Evaluation
- Automated golden test suite in `tests/` run against `public/data/companies.csv` covering:
  - Exact CIN, last-6-digit suffix, and lowercase/partial CINs
  - Legal suffix variations (`Pvt Ltd` vs `Private Limited`) and `(India)` / `India` omissions
  - Realistic spelling mistakes (e.g. `Vasundhara` vs `Vasundhra`, `Bluepeek` vs `Bluepeak`)
  - Exact `old_name` beating partial/fuzzy current-name matches (e.g. `Everline Foods Pvt Ltd`)
  - Current-name vs old-name collisions (e.g. `Udayan Healthcare Limited`)
  - Duplicate-name tie-breaking (`Active` first) and pre-filter no-match counts
  - Empty, gibberish, and very long inputs

## Milestones
1. Project structure and initial deployment
2. Data loading, normalisation and search, with tests
3. Filters, match highlighting, shareable URL, keyboard navigation
4. Visual design, mobile first
5. Testing on real devices and with edge-case input
6. Documentation and release

## Working agreement
- Complete one milestone at a time and stop for review
- Propose changes before writing code, with trade-offs
- Ask when requirements are unclear; do not assume
- Prefer simple, readable code
- Justify any new dependency
- Explain key decisions in plain language