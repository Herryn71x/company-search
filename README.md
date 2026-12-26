# Company Search

A fast, client-side company search web app built with React and Vite for CAs, lawyers, and business owners. It searches **600 sample Indian companies** by current name, former name, or CIN—even when the query has spelling mistakes, old abbreviations, spacing errors, or only part of the company number.

**Live demo:** https://company-search-hjit.vercel.app/

---

## How the Link (Shareable URL) Works

The current search query and active filters are stored in the URL query string (`?q=...&state=...&status=...`):

- **On load:** The app reads `q`, `state`, and `status` from `window.location.search` and immediately runs the search.
- **As you type or filter:** The URL updates in place using `window.history.replaceState` (empty parameters are omitted to keep links clean).
- **Browser navigation:** A `popstate` listener keeps Back/Forward navigation in sync.
- **Sharing:** Copying the URL from the address bar shares the exact same search results and filters.

---

## Features

- **Tolerant search:** Matches current `name`, `old_name`, and `company_number` (CIN), handling:
  - Abbreviations (`Pvt` ↔ `Private`, `Ltd` ↔ `Limited`, `&` ↔ `and`)
  - Punctuation and parentheses (`Girnar Infra (India) Limited` ↔ `Girnar Infra India Ltd`)
  - Omitted words (`Bluepeak Infra Limited` → `Bluepeak Infra India Limited`)
  - Spacing mistakes (`Blue Peak` → `Bluepeak`, `Bluepeakchemicals` → `Bluepeak Chemicals`)
  - Misspellings (word-level Damerau-Levenshtein edit distance)
  - Partial CINs (e.g. last 6 digits `101233`) and 21-char CINs with 1 wrong or swapped character (`Close CIN match`)
- **State & Status filters:** Filter by any of the 10 states and 4 statuses (`Active`, `Amalgamated`, `Strike Off`, `Under Liquidation`).
- **Clear match explanations & highlighting:** Highlights matched terms (`<mark>`), including fuzzy-matched words, and labels results with `Formerly ...`, `Similar spelling`, or `Close CIN match`.
- **Disambiguation-ready cards:** Shows company name, status badge, state, incorporation date (`28 September 1991`), paid-up capital (`₹` in Indian format), and CIN with a one-tap **Copy** button.
- **Pagination:** Shows total result count, renders 20 results at a time with a **Show More** button, and resets to 20 when query or filters change.
- **Keyboard navigation (desktop):** `↑` / `↓` selects a result, `Enter` copies its CIN, and `Escape` clears selection or search.
- **Helpful empty & no-match states:** Clickable example searches on the start screen; on no-match, truncates long queries, reports how many matches exist outside active filters, and offers **Clear search**, **Clear filters**, and a working example.
- **Mobile-first 360px layout:** Side-by-side filters, compact cards, no horizontal overflow, and `44px` minimum tap targets.

---

## Why There Is No Backend

The dataset (`public/data/companies.csv`) has **600 rows** (~61 KB). Fetching and pre-normalising 600 records once in the browser takes a few milliseconds, and every search runs in under 2 ms on the client. With zero server or database:

- There is no network latency while typing.
- Hosting is completely static (Vercel) with zero backend maintenance or database cost.

---

## How Ranking Works

1. **Company number rule:** A query is treated as a company number (CIN) search only if it contains at least **1 digit** and has at least **4 characters** (after stripping spaces and dashes).
2. **Ranking tiers (highest to lowest):**
   1. Exact `company_number`
   2. Partial `company_number` (prefix > suffix, e.g. last 6 digits > middle substring)
   - *Close CIN match (tier 2.5):* Full 21-character CIN with 1 wrong or swapped character (labelled `Close CIN match`)
   3. Exact current `name`
   4. Exact `old_name` (labelled `Formerly ...`)
   5. Partial current `name` (prefix/phrase, all words, `India`-omitted, or joined/split spacing)
   6. Partial `old_name`
   7. Fuzzy current `name`
   8. Fuzzy `old_name`
3. **Typo budget (Damerau-Levenshtein):**
   - `1–3` characters: `0` typos (prevents short words from matching unrelated names)
   - `4–6` characters: `1` typo
   - `7+` characters: `2` typos
   - When a query word has `5+` characters, the budget uses the longer of the query word and target word (so dropped letters in long words like `Chndka` → `Chandika` still match).
4. **Tie-breakers within the same tier:**
   - In fuzzy tiers, **fewer typos** rank first.
   - **`Active`** status ranks first, without hiding `Strike Off`, `Amalgamated`, or `Under Liquidation` companies.
   - Alphabetical by company name, then CIN.

---

## Project Structure

```text
company-search/
├── public/
│   └── data/
│       └── companies.csv          # 600 sample companies
├── src/
│   ├── lib/                       # Pure search & data modules (no UI code)
│   │   ├── editDistance.js        # Damerau-Levenshtein distance & typo budgets
│   │   ├── loadCompanies.js       # CSV parser & browser loader
│   │   ├── normalize.js           # CIN/text cleaning & pre-computed tokens
│   │   └── searchCompanies.js     # 8-tier matching, ranking, and filtering
│   ├── components/
│   │   ├── EmptyState.jsx         # Start examples & no-match recovery actions
│   │   ├── Filters.jsx            # State & Status dropdowns
│   │   ├── ResultCard.jsx         # Scannable company card & Copy CIN button
│   │   ├── SearchBox.jsx          # Search input & clear button
│   │   └── highlight.jsx          # Visual <mark> highlighting (exact & fuzzy)
│   ├── App.jsx                    # State, URL sync, pagination & keyboard nav
│   ├── App.css                    # 360px-first layout & component styles
│   ├── index.css                  # Base typography & highlight styles
│   └── main.jsx                   # React entry point
├── tests/
│   └── search.test.js             # 15 automated tests against companies.csv
├── PLAN.md                        # Project plan & evaluation cases
└── package.json
```

---

## How to Run Locally

**Prerequisites:** Node.js (v20+ recommended; built and tested with Node v24).

```bash
# 1. Install dependencies
npm install

# 2. Start the local dev server
npm run dev

# 3. Run the search test suite (15 tests)
node --test tests/search.test.js

# 4. Run ESLint
npm run lint

# 5. Build for production
npm run build
```

---

## Known Limitations

- **Sample data only:** Uses 600 fictional/sample companies from `public/data/companies.csv`, not live MCA/ROC filings.
- **Client-side scale:** Built for small datasets (hundreds to a few thousand rows). Scaling to millions of live entities would require a server-side search index.
- **Single former name:** Each record stores at most one `old_name`, rather than a full multi-rename history.
- **Combined spacing + heavy typos:** Handles spacing mistakes without typos (`Blue Peak`, `Bluepeakchemicals`) and word-level typos up to 2 edits, but not heavy phonetic rewrites or combined spacing + multi-character typos.
- **Repeated query words:** Partial and fuzzy word matching checks each query word independently without consuming target word indices, so a repeated query like `"agro agro"` can match a company that only contains `"agro"` once.
- **Zero-dependency custom search:** Uses custom Damerau-Levenshtein matching in `src/lib/` instead of an external library like `fuse.js` so the 8 ranking tiers stay strict and predictable.
