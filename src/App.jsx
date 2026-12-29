import { useEffect, useMemo, useState } from 'react'
import Fuse from 'fuse.js'
import Papa from 'papaparse'
import {
  Search, X, SlidersHorizontal, Building2, ArrowUpRight, ChevronDown,
  MapPin, CalendarDays, IndianRupee, RotateCcw, Sparkles, Database,
  ShieldCheck, Command, AlertCircle, CheckCircle2, FileSearch
} from 'lucide-react'

const STATUS_META = {
  Active: { tone: 'green', label: 'Active' },
  'Strike Off': { tone: 'gray', label: 'Strike Off' },
  Amalgamated: { tone: 'blue', label: 'Amalgamated' },
  'Under Liquidation': { tone: 'amber', label: 'Under Liquidation' },
}

const money = value => new Intl.NumberFormat('en-IN', {
  style: 'currency', currency: 'INR', maximumFractionDigits: 0
}).format(Number(value || 0))

const normalise = value => String(value ?? '')
  .normalize('NFKD')
  .replace(/[^\p{L}\p{N}]+/gu, ' ')
  .trim()
  .toLowerCase()

function CompanyCard({ company, query }) {
  const status = STATUS_META[company.status] || { tone: 'gray', label: company.status }
  const matchField = company._matchField
  const matchLabel = matchField === 'old_name'
    ? 'Matched previous name'
    : matchField === 'company_number' ? 'Company number match'
    : company._fuzzy ? 'Closest name match' : 'Name match'

  return (
    <article className="company-card">
      <div className="card-top">
        <div className="company-mark"><Building2 size={19} strokeWidth={1.8} /></div>
        <div className="card-heading">
          <div className="name-line">
            <h3>{company.name}</h3>
            <span className={`status status-${status.tone}`}><i />{status.label}</span>
          </div>
          <div className="cin-line"><span className="muted-label">CIN</span><span className="mono">{company.company_number}</span></div>
        </div>
        <span className="match-pill"><Sparkles size={12} />{matchLabel}</span>
      </div>

      {company.old_name && (
        <div className="old-name"><span>Formerly</span><strong>{company.old_name}</strong></div>
      )}

      <div className="details-grid">
        <div className="detail"><MapPin size={15}/><div><small>Registered state</small><strong>{company.state}</strong></div></div>
        <div className="detail"><CalendarDays size={15}/><div><small>Incorporated</small><strong>{new Date(`${company.incorporated}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</strong></div></div>
        <div className="detail"><IndianRupee size={15}/><div><small>Paid-up capital</small><strong>{money(company.paid_up_capital_inr)}</strong></div></div>
      </div>
    </article>
  )
}

function App() {
  const [companies, setCompanies] = useState([])
  const [loadError, setLoadError] = useState('')
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [stateFilter, setStateFilter] = useState('All states')
  const [statusFilter, setStatusFilter] = useState('All statuses')
  const [sort, setSort] = useState('relevance')
  const [showFilters, setShowFilters] = useState(false)

  useEffect(() => {
    fetch('/data/companies.csv')
      .then(response => {
        if (!response.ok) throw new Error(`CSV request failed (${response.status})`)
        return response.text()
      })
      .then(csv => {
        const parsed = Papa.parse(csv, { header: true, skipEmptyLines: 'greedy', transformHeader: h => h.trim() })
        if (parsed.errors.length) console.warn('CSV parsing warnings:', parsed.errors)
        const rows = parsed.data
          .filter(row => row.company_number && row.name)
          .map(row => ({
            ...row,
            company_number: String(row.company_number).trim(),
            name: String(row.name).trim(),
            old_name: String(row.old_name || '').trim(),
            state: String(row.state || '').trim(),
            status: String(row.status || '').trim(),
            paid_up_capital_inr: Number(row.paid_up_capital_inr || 0),
          }))
        if (!rows.length) throw new Error('The CSV loaded, but no valid company rows were found.')
        setCompanies(rows)
      })
      .catch(error => setLoadError(error.message))
      .finally(() => setLoading(false))
  }, [])

  const states = useMemo(() => [...new Set(companies.map(c => c.state).filter(Boolean))].sort(), [companies])

  const fuse = useMemo(() => new Fuse(companies, {
    includeScore: true,
    includeMatches: true,
    threshold: 0.42,
    ignoreLocation: true,
    minMatchCharLength: 2,
    keys: [
      { name: 'company_number', weight: 1.0 },
      { name: 'name', weight: 0.85 },
      { name: 'old_name', weight: 0.72 },
      { name: 'state', weight: 0.08 },
    ],
  }), [companies])

  const results = useMemo(() => {
    const q = query.trim()
    let matches
    if (!q) {
      matches = companies.map(company => ({ item: company, score: 1, matches: [] }))
    } else {
      const exactCin = normalise(q).replaceAll(' ', '')
      const exact = companies.filter(c => normalise(c.company_number).replaceAll(' ', '') === exactCin)
      matches = exact.length
        ? exact.map(item => ({ item, score: 0, matches: [{ key: 'company_number' }] }))
        : fuse.search(q)
    }

    let output = matches.map(({ item, score, matches: fields }) => {
      const key = fields?.[0]?.key || ''
      const company = { ...item, _score: score ?? 1 }
      company._matchField = key
      company._fuzzy = Boolean(q && score > 0.12 && key !== 'company_number')
      return company
    })

    if (stateFilter !== 'All states') output = output.filter(c => c.state === stateFilter)
    if (statusFilter !== 'All statuses') output = output.filter(c => c.status === statusFilter)

    if (sort === 'name') output.sort((a, b) => a.name.localeCompare(b.name))
    if (sort === 'newest') output.sort((a, b) => b.incorporated.localeCompare(a.incorporated))
    if (sort === 'capital') output.sort((a, b) => b.paid_up_capital_inr - a.paid_up_capital_inr)
    return output
  }, [companies, fuse, query, stateFilter, statusFilter, sort])

  const resetFilters = () => {
    setStateFilter('All states')
    setStatusFilter('All statuses')
    setSort('relevance')
  }
  const hasFilters = stateFilter !== 'All states' || statusFilter !== 'All statuses'
  const examples = ['Chandika Textiles', 'Everline Foods', 'U63241UP2023PTC100000']

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#" aria-label="FileSure home">
          <span className="brand-icon"><Building2 size={20}/></span>
          <span>file<span>sure</span><small>COMPANY INTELLIGENCE</small></span>
        </a>
        <div className="topbar-right"><span className="secure-label"><ShieldCheck size={14}/> Public company records</span><span className="topbar-divider" /><span className="dataset-label"><Database size={14}/>{companies.length || '—'} records</span></div>
      </header>

      <main>
        <section className="hero">
          <div className="eyebrow"><span className="eyebrow-dot"/> COMPANY REGISTRY SEARCH</div>
          <h1>Find the company.<br/><em>Know the details.</em></h1>
          <p className="hero-copy">Search Indian company records by name, previous name or CIN. Spelling not exact? We'll help you find it.</p>

          <div className="search-panel">
            <div className="search-input-wrap">
              <Search size={21} className="search-icon"/>
              <input
                aria-label="Search companies"
                value={query}
                onChange={e => setQuery(e.target.value)}
                onKeyDown={e => { if (e.key === 'Escape') setQuery('') }}
                placeholder="Enter a company name, old name or CIN..."
                maxLength={180}
              />
              {query && <button className="clear-query" onClick={() => setQuery('')} aria-label="Clear search"><X size={17}/></button>}
              <kbd>ESC</kbd>
              <button className="search-button" onClick={() => document.activeElement?.blur()}><Search size={16}/> Search</button>
            </div>
            <div className="search-hints"><span>Try a search</span>{examples.map(example => <button key={example} onClick={() => setQuery(example)}>{example}</button>)}</div>
          </div>
          <div className="hero-foot"><span><CheckCircle2 size={14}/> Typo-tolerant search</span><span><CheckCircle2 size={14}/> Previous names included</span><span><CheckCircle2 size={14}/> CIN lookup</span></div>
        </section>

        <section className="results-section">
          <div className="results-heading">
            <div><div className="section-kicker">DIRECTORY</div><h2>{query.trim() ? 'Search results' : 'Company directory'} <span className="result-count">{loading ? 'Loading…' : results.length.toLocaleString('en-IN')}</span></h2></div>
            <div className="result-actions">
              <button className={`filter-toggle ${showFilters ? 'active' : ''}`} onClick={() => setShowFilters(v => !v)}><SlidersHorizontal size={16}/> Filters {hasFilters && <b>{Number(stateFilter !== 'All states') + Number(statusFilter !== 'All statuses')}</b>}<ChevronDown size={14}/></button>
              <label className="sort-control"><span>Sort by</span><select value={sort} onChange={e => setSort(e.target.value)}><option value="relevance">Relevance</option><option value="name">Company name</option><option value="newest">Recently incorporated</option><option value="capital">Paid-up capital</option></select></label>
            </div>
          </div>

          {showFilters && <div className="filters-panel">
            <label>Registered state<select value={stateFilter} onChange={e => setStateFilter(e.target.value)}><option>All states</option>{states.map(s => <option key={s}>{s}</option>)}</select></label>
            <label>Company status<select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}><option>All statuses</option>{Object.keys(STATUS_META).map(s => <option key={s}>{s}</option>)}</select></label>
            {hasFilters && <button className="reset-button" onClick={resetFilters}><RotateCcw size={14}/> Reset filters</button>}
          </div>}

          {hasFilters && <div className="active-filters">{stateFilter !== 'All states' && <button onClick={() => setStateFilter('All states')}>{stateFilter}<X size={12}/></button>}{statusFilter !== 'All statuses' && <button onClick={() => setStatusFilter('All statuses')}>{statusFilter}<X size={12}/></button>}<button className="clear-filters" onClick={resetFilters}>Clear all</button></div>}

          {loadError ? (
            <div className="state-panel error-panel"><AlertCircle size={25}/><h3>We couldn't load the company directory</h3><p>{loadError}. Check that <code>public/data/companies.csv</code> is present, then restart the app.</p></div>
          ) : loading ? (
            <div className="state-panel"><div className="loader"/><h3>Loading company records</h3><p>Preparing the company directory…</p></div>
          ) : results.length ? (
            <>
              <div className="results-meta"><span>Showing <strong>{results.length.toLocaleString('en-IN')}</strong> {results.length === 1 ? 'company' : 'companies'}{query.trim() ? <> for <strong>“{query.trim()}”</strong></> : ''}</span><span className="meta-right">COMPANY RECORDS</span></div>
              <div className="company-list">{results.map((company, index) => <CompanyCard key={company.company_number} company={company} query={query} />)}</div>
            </>
          ) : (
            <div className="state-panel empty-panel">
              <div className="empty-icon"><FileSearch size={25}/></div>
              <h3>No companies found</h3>
              <p>We couldn't find a match{query.trim() ? <> for <strong>“{query.trim()}”</strong></> : ''}{hasFilters ? ' with the selected filters' : ''}.</p>
              <div className="suggestions"><span>Try this:</span><ul><li>Check the spelling or try fewer words.</li><li>Search using the company's CIN.</li><li>Try its previous registered name.</li><li>Remove one or more filters.</li></ul></div>
              <div className="empty-actions"><button className="primary-small" onClick={() => { setQuery(''); resetFilters() }}>Clear search and filters</button><button className="text-small" onClick={() => setQuery('')}>Try another search <ArrowUpRight size={14}/></button></div>
            </div>
          )}
        </section>
      </main>

      <footer><div className="footer-brand"><span className="brand-icon small"><Building2 size={15}/></span> filesure</div><span>Company records, made easier to find.</span><span className="footer-right">DEMO DIRECTORY <i/> {companies.length} RECORDS</span></footer>
    </div>
  )
}

export default App
