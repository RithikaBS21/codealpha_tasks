import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  MessageSquare,
  Search,
} from 'lucide-react';
import { api } from '../services/api';
import { useDebounce } from '../hooks/useDebounce';
import { CATEGORY_META } from '../utils/constants';

export function ExploreFaqsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [category, setCategory] = useState(searchParams.get('category') || 'All');
  const [verificationFilter, setVerificationFilter] = useState('All');
  const [page, setPage] = useState(1);

  const [data, setData] = useState({ items: [], total: 0, page: 1, total_pages: 1 });
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const debouncedQuery = useDebounce(query, 280);

  useEffect(() => {
    document.title = 'Explore FAQs | TravelMate AI';
    api
      .getCategories()
      .then((res) => setCategories(res.categories || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    setPage(1);
  }, [debouncedQuery, category, verificationFilter]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    api
      .getFaqs({
        q: debouncedQuery,
        category,
        verificationStatus: verificationFilter,
        page,
        pageSize: 12,
      })
      .then((res) => {
        if (!active) return;
        setData(res);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || 'Failed to load travel FAQs.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [debouncedQuery, category, verificationFilter, page]);

  const handleCategoryChange = (nextCat) => {
    setCategory(nextCat);
    const params = {};
    if (nextCat !== 'All') params.category = nextCat;
    if (query.trim()) params.q = query.trim();
    setSearchParams(params, { replace: true });
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="max-w-3xl">
        <h1 className="text-3xl font-extrabold tracking-tight text-navy dark:text-white">
          Explore Travel Knowledge Base
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          Browse curated travel FAQs by topic or keyword. Click &ldquo;Ask AI&rdquo; on any item to
          open it directly in the TravelMate AI Assistant.
        </p>
      </div>

      {/* Search & Filters */}
      <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-navy-900">
        <search>
          <div className="grid gap-3 md:grid-cols-12">
            <div className="relative md:col-span-6">
              <label htmlFor="faq-search" className="visually-hidden">
                Search travel FAQs
              </label>
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="faq-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search questions, answers, or keywords (e.g., DigiYatra, forex, transit visa)..."
                className="w-full rounded-xl border border-slate-300 bg-[#F8FAFC] py-2.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-ocean focus:outline-none dark:border-slate-700 dark:bg-navy-950 dark:text-white"
              />
            </div>

            <div className="md:col-span-3">
              <label htmlFor="faq-category-filter" className="visually-hidden">
                Filter by category
              </label>
              <select
                id="faq-category-filter"
                value={category}
                onChange={(e) => handleCategoryChange(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-[#F8FAFC] px-3 py-2.5 text-sm text-slate-800 dark:border-slate-700 dark:bg-navy-950 dark:text-white"
              >
                <option value="All">All Categories</option>
                {(categories.length > 0
                  ? categories.map((c) => c.name)
                  : Object.keys(CATEGORY_META)
                ).map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <label htmlFor="faq-verification-filter" className="visually-hidden">
                Filter by verification status
              </label>
              <select
                id="faq-verification-filter"
                value={verificationFilter}
                onChange={(e) => setVerificationFilter(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-[#F8FAFC] px-3 py-2.5 text-sm text-slate-800 dark:border-slate-700 dark:bg-navy-950 dark:text-white"
              >
                <option value="All">All Verification Statuses</option>
                <option value="verified">Verified Only</option>
                <option value="pending">Pending Verification</option>
                <option value="needs_review">Needs Review</option>
              </select>
            </div>
          </div>
        </search>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span>
            Showing <strong>{data.items.length}</strong> of <strong>{data.total}</strong> matching
            FAQs
          </span>
          {(query || category !== 'All' || verificationFilter !== 'All') && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                handleCategoryChange('All');
                setVerificationFilter('All');
              }}
              className="font-semibold text-ocean hover:underline dark:text-skyaccent"
            >
              Reset Filters
            </button>
          )}
        </div>
      </div>

      {/* Results */}
      {error && (
        <div role="alert" className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
          {error}
        </div>
      )}

      {loading ? (
        <div className="mt-6 space-y-3">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-24 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-navy-900"
            />
          ))}
        </div>
      ) : data.items.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-navy-900">
          <p className="text-base font-bold text-navy dark:text-white">No matching FAQs found</p>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Try another keyword, clear category filters, or ask the TravelMate AI Assistant directly.
          </p>
          {query.trim() && (
            <button
              type="button"
              onClick={() => navigate(`/assistant?q=${encodeURIComponent(query.trim())}`)}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-ocean px-4 py-2 text-sm font-semibold text-white hover:bg-ocean-700"
            >
              <MessageSquare className="h-4 w-4" aria-hidden="true" />
              Ask AI: &ldquo;{query.trim()}&rdquo;
            </button>
          )}
        </div>
      ) : (
        <section aria-label="Travel FAQ list" className="mt-6 space-y-3">
          {data.items.map((faq) => {
            const meta = CATEGORY_META[faq.category] || {
              color: 'text-slate-700 bg-slate-100 dark:bg-slate-800 dark:text-slate-300',
            };
            return (
              <details
                key={faq.id}
                className="group rounded-2xl border border-slate-200 bg-white shadow-card transition open:border-ocean/50 dark:border-slate-800 dark:bg-navy-900"
              >
                <summary className="flex cursor-pointer items-start justify-between gap-4 p-5">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${meta.color}`}>
                        {faq.category}
                      </span>
                      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        {faq.id} • {faq.jurisdiction}
                      </span>
                      {faq.verification_status !== 'verified' ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
                          <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                          Unverified / Pending
                        </span>
                      ) : (
                        <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
                          Verified
                        </span>
                      )}
                    </div>
                    <span className="block text-base font-bold text-navy dark:text-white">
                      {faq.question}
                    </span>
                  </div>
                  <ChevronDown
                    className="mt-1 h-5 w-5 shrink-0 text-slate-400 transition-transform group-open:rotate-180"
                    aria-hidden="true"
                  />
                </summary>

                <div className="border-t border-slate-100 px-5 pb-5 pt-4 text-sm leading-relaxed text-slate-700 dark:border-slate-800 dark:text-slate-300">
                  <p>{faq.answer}</p>

                  {faq.verification_status !== 'verified' && (
                    <p className="mt-3 rounded-lg bg-amber-50/70 px-3 py-2 text-xs text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
                      Note: This answer has not yet been externally verified against an inspected
                      official citation. Confirm time-sensitive visa, customs, or airline rules
                      with official providers before travel.
                    </p>
                  )}

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                      {faq.last_verified && <span>Last verified: {faq.last_verified}</span>}
                      {faq.source_url && (
                        <a
                          href={faq.source_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-ocean hover:underline dark:text-skyaccent"
                        >
                          Official Source <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      )}
                      {faq.related_faq_ids?.length > 0 && (
                        <span>Related: {faq.related_faq_ids.join(', ')}</span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => navigate(`/assistant?q=${encodeURIComponent(faq.question)}`)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-ocean px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-ocean-700"
                    >
                      <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                      Ask AI
                    </button>
                  </div>
                </div>
              </details>
            );
          })}
        </section>
      )}

      {/* Pagination */}
      {data.total_pages > 1 && (
        <div className="mt-8 flex items-center justify-center gap-3">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-navy-900 dark:text-slate-200"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            Previous
          </button>
          <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
            Page {data.page} of {data.total_pages}
          </span>
          <button
            type="button"
            disabled={page >= data.total_pages}
            onClick={() => setPage((p) => Math.min(data.total_pages, p + 1))}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-navy-900 dark:text-slate-200"
          >
            Next
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
