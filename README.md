# FileSure — Company Search

A responsive company-directory search built with React, Vite, Fuse.js and PapaParse.

## Features
- Search current company names, previous names and company numbers.
- Typo-tolerant fuzzy matching with weighted fields.
- Exact CIN lookup is prioritised.
- Filter by registered state and company status.
- Sort by relevance, company name, incorporation date or paid-up capital.
- Result cards show CIN, state, incorporation date, status, previous name and paid-up capital.
- Helpful empty, loading, error and no-results states.
- Responsive desktop and mobile layouts.
- CSV is loaded locally from `public/data/companies.csv`; no backend or external data service is required.

## Run locally
Requirements: Node.js 18 or newer.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite.

## Production build
```bash
npm run build
npm run preview
```

## Deploy to Vercel
1. Push this repository to a public GitHub repository.
2. Import the repository at [https://vercel.com/new](https://filesure-company-search-blond.vercel.app)].
3. Framework preset: Vite.
4. Build command: `npm run build`.
5. Output directory: `dist`.
6. Deploy. The CSV is included in the static build under `/data/companies.csv`.

## Dataset
The supplied 600-row CSV is stored at `public/data/companies.csv`.

Observed fields:
- `company_number`
- `name`
- `old_name`
- `state`
- `incorporated`
- `status`
- `paid_up_capital_inr`

The supplied file has 600 rows, 10 states, 4 statuses, 90 non-empty previous names, no missing company numbers and no duplicate company numbers. Company names are not unique in the supplied data, so CIN is used as the stable React key.

## Search design
Fuse.js uses weighted keys: company number (1.00), current name (0.85), previous name (0.72), state (0.08). Exact normalised CIN matches are handled before fuzzy search. State and status filters are applied after search.

## Before submission
- Run the test checklist against real records and typo cases.
- Verify the live URL in a private/incognito window and on a phone.
- Add the unedited AI conversation exports to `ai-chats/`.
- Replace this README's repository/live URLs with your actual links if you add them.
