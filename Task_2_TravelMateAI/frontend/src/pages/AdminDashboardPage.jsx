import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BarChart,
  Bar,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CheckCircle2,
  Download,
  LogOut,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { AdminFAQModal } from '../components/AdminFAQModal';
import { useAuth } from '../context/AuthContext';
import { useDebounce } from '../hooks/useDebounce';
import { api } from '../services/api';
import { CATEGORY_META } from '../utils/constants';

const CHART_COLORS = ['#2563EB', '#14B8A6', '#38BDF8', '#F59E0B', '#EF4444'];

function EmptyChartState({ message }) {
  return (
    <div className="flex h-56 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-navy-950 dark:text-slate-400">
      {message}
    </div>
  );
}

export function AdminDashboardPage() {
  const navigate = useNavigate();
  const { token, username, isAuthenticated, logout } = useAuth();

  const [tab, setTab] = useState('analytics');
  const [analytics, setAnalytics] = useState(null);
  const [faqsData, setFaqsData] = useState({ items: [], total: 0, page: 1, total_pages: 1 });
  const [unanswered, setUnanswered] = useState([]);

  const [faqQuery, setFaqQuery] = useState('');
  const [faqCategory, setFaqCategory] = useState('All');
  const [faqPage, setFaqPage] = useState(1);
  const debouncedFaqQuery = useDebounce(faqQuery, 280);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingFaq, setEditingFaq] = useState(null);
  const [prefillQuestion, setPrefillQuestion] = useState('');
  const [pendingDeleteFaq, setPendingDeleteFaq] = useState(null);
  const deleteDialogRef = useRef(null);
  const fileInputRef = useRef(null);

  const [banner, setBanner] = useState({ type: '', text: '' });
  const [loadingAnalytics, setLoadingAnalytics] = useState(true);

  useEffect(() => {
    document.title = 'Admin Dashboard | TravelMate AI';
    if (!isAuthenticated) {
      navigate('/admin/login', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  const showBanner = (type, text) => {
    setBanner({ type, text });
    setTimeout(() => setBanner({ type: '', text: '' }), 4500);
  };

  const handleAuthError = useCallback(
    async (err) => {
      if (err?.status === 401) {
        await logout();
        navigate('/admin/login', { replace: true });
        return true;
      }
      return false;
    },
    [logout, navigate]
  );

  const loadAnalyticsAndUnanswered = useCallback(async () => {
    if (!token) return;
    setLoadingAnalytics(true);
    try {
      const [analyticsRes, unansweredRes] = await Promise.all([
        api.adminGetAnalytics(token),
        api.adminGetUnanswered('all', token),
      ]);
      setAnalytics(analyticsRes);
      setUnanswered(unansweredRes.items || []);
    } catch (err) {
      if (!(await handleAuthError(err))) {
        showBanner('error', err.message || 'Failed to load analytics.');
      }
    } finally {
      setLoadingAnalytics(false);
    }
  }, [token, handleAuthError]);

  const loadFaqs = useCallback(async () => {
    try {
      const res = await api.getFaqs({
        q: debouncedFaqQuery,
        category: faqCategory,
        page: faqPage,
        pageSize: 10,
      });
      setFaqsData(res);
    } catch (err) {
      showBanner('error', err.message || 'Failed to load FAQs.');
    }
  }, [debouncedFaqQuery, faqCategory, faqPage]);

  useEffect(() => {
    if (isAuthenticated) {
      loadAnalyticsAndUnanswered();
    }
  }, [isAuthenticated, loadAnalyticsAndUnanswered]);

  useEffect(() => {
    if (isAuthenticated) {
      loadFaqs();
    }
  }, [isAuthenticated, loadFaqs]);

  const handleSaveFaq = async (payload, existingId) => {
    if (existingId) {
      await api.adminUpdateFaq(existingId, payload, token);
      showBanner('success', `Updated ${existingId} and rebuilt TF-IDF index.`);
    } else {
      const created = await api.adminCreateFaq(payload, token);
      showBanner('success', `Created ${created.id} and rebuilt TF-IDF index.`);
    }
    await Promise.all([loadFaqs(), loadAnalyticsAndUnanswered()]);
  };

  const confirmDelete = (faq) => {
    setPendingDeleteFaq(faq);
    deleteDialogRef.current?.showModal();
  };

  const handleDeleteConfirmed = async () => {
    if (!pendingDeleteFaq) return;
    try {
      await api.adminDeleteFaq(pendingDeleteFaq.id, token);
      showBanner('success', `Deleted ${pendingDeleteFaq.id} and rebuilt TF-IDF index.`);
      setPendingDeleteFaq(null);
      await Promise.all([loadFaqs(), loadAnalyticsAndUnanswered()]);
    } catch (err) {
      if (!(await handleAuthError(err))) {
        showBanner('error', err.message || 'Failed to delete FAQ.');
      }
    }
  };

  const handleExportJson = async () => {
    try {
      const allFaqs = await api.adminExportFaqs(token);
      const blob = new Blob([JSON.stringify(allFaqs, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `travelmate_faqs_${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showBanner('success', `Exported ${allFaqs.length} FAQs as JSON.`);
    } catch (err) {
      if (!(await handleAuthError(err))) {
        showBanner('error', err.message || 'Failed to export FAQs.');
      }
    }
  };

  const handleImportFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const list = Array.isArray(parsed) ? parsed : parsed?.faqs;
      if (!Array.isArray(list) || list.length === 0) {
        throw new Error('JSON file must contain a non-empty array of FAQ objects.');
      }
      const res = await api.adminImportFaqs(list, true, token);
      showBanner(
        'success',
        `Imported ${res.imported_count} FAQs (${res.skipped_count} duplicates skipped). Total: ${res.total_faqs}.`
      );
      await Promise.all([loadFaqs(), loadAnalyticsAndUnanswered()]);
    } catch (err) {
      if (!(await handleAuthError(err))) {
        showBanner('error', err.message || 'Invalid JSON import file.');
      }
    }
  };

  const handleUpdateUnanswered = async (id, statusValue) => {
    try {
      await api.adminUpdateUnansweredStatus(id, statusValue, token);
      await loadAnalyticsAndUnanswered();
    } catch (err) {
      if (!(await handleAuthError(err))) {
        showBanner('error', err.message || 'Failed to update status.');
      }
    }
  };

  if (!isAuthenticated) return null;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 dark:border-slate-800 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold text-navy dark:text-white sm:text-3xl">
            Admin Dashboard
          </h1>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            Signed in as <strong>{username}</strong> • Live analytics &amp; knowledge base
            management
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setEditingFaq(null);
              setPrefillQuestion('');
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-ocean px-4 py-2 text-xs font-semibold text-white hover:bg-ocean-700"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add FAQ
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-navy-900 dark:text-slate-200"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            Import JSON
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportFile}
            className="hidden"
            aria-label="Import FAQs JSON file"
          />

          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-navy-900 dark:text-slate-200"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Export JSON
          </button>

          <button
            type="button"
            onClick={async () => {
              await logout();
              navigate('/admin/login', { replace: true });
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Logout
          </button>
        </div>
      </div>

      {banner.text && (
        <div
          role="alert"
          className={[
            'mt-4 rounded-xl border px-4 py-2.5 text-xs font-medium',
            banner.type === 'error'
              ? 'border-red-200 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200',
          ].join(' ')}
        >
          {banner.text}
        </div>
      )}

      {/* Tabs */}
      <div className="mt-6 flex flex-wrap gap-2">
        {[
          { id: 'analytics', label: 'Analytics Overview' },
          { id: 'faqs', label: `Manage FAQs (${analytics?.total_faqs ?? faqsData.total})` },
          {
            id: 'unanswered',
            label: `Unanswered Review (${unanswered.filter((u) => u.review_status === 'pending').length})`,
          },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={[
              'rounded-xl px-4 py-2 text-xs font-semibold transition',
              tab === t.id
                ? 'bg-navy text-white dark:bg-ocean'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-navy-900 dark:text-slate-200',
            ].join(' ')}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* ANALYTICS TAB */}
      {tab === 'analytics' && (
        <div className="mt-6 space-y-6">
          {loadingAnalytics && !analytics ? (
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-24 animate-pulse rounded-2xl bg-white dark:bg-navy-900" />
              ))}
            </div>
          ) : analytics && (
            <>
              {/* KPI Cards */}
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-navy-900">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total FAQs / Categories</p>
                  <p className="mt-1 text-2xl font-bold text-navy dark:text-white">
                    {analytics.total_faqs} <span className="text-sm font-medium text-slate-500">/ {analytics.total_categories}</span>
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    {analytics.verified_faqs} verified • {analytics.pending_faqs} pending
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-navy-900">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Recorded Queries</p>
                  <p className="mt-1 text-2xl font-bold text-ocean dark:text-skyaccent">
                    {analytics.total_queries}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    {analytics.successful_matches} matched • {analytics.unanswered_queries} fallback
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-navy-900">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Average Similarity</p>
                  <p className="mt-1 text-2xl font-bold text-teal-600 dark:text-teal-400">
                    {(analytics.average_similarity_score * 100).toFixed(1)}%
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">Mean cosine score</p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-navy-900">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Positive Feedback Rate</p>
                  <p className="mt-1 text-2xl font-bold text-navy dark:text-white">
                    {analytics.positive_feedback_rate}%
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    {analytics.total_feedback_count} total ratings
                  </p>
                </div>
              </div>

              {/* Charts Grid */}
              <div className="grid gap-6 lg:grid-cols-2">
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-navy-900">
                  <h2 className="mb-4 text-sm font-bold text-navy dark:text-white">
                    Queries Over Time
                  </h2>
                  {analytics.queries_over_time.length === 0 ? (
                    <EmptyChartState message="No non-private queries recorded yet. Ask questions in the AI Assistant to populate this chart." />
                  ) : (
                    <ResponsiveContainer width="100%" height={240}>
                      <LineChart data={analytics.queries_over_time}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#94a3b833" />
                        <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Legend />
                        <Line type="monotone" dataKey="matched" name="Matched" stroke="#2563EB" strokeWidth={2} />
                        <Line type="monotone" dataKey="unmatched" name="Fallback" stroke="#EF4444" strokeWidth={2} />
                      </LineChart>
                    </ResponsiveContainer>
                  )}
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-navy-900">
                  <h2 className="mb-4 text-sm font-bold text-navy dark:text-white">
                    Most Popular Travel Categories
                  </h2>
                  {analytics.category_popularity.length === 0 ? (
                    <EmptyChartState message="No matched category queries recorded yet." />
                  ) : (
                    <ResponsiveContainer width="100%" height={240}>
                      <BarChart data={analytics.category_popularity} layout="vertical" margin={{ left: 20 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#94a3b833" />
                        <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                        <YAxis dataKey="category" type="category" width={135} tick={{ fontSize: 10 }} />
                        <Tooltip />
                        <Bar dataKey="count" name="Queries" fill="#2563EB" radius={[0, 6, 6, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-navy-900">
                  <h2 className="mb-4 text-sm font-bold text-navy dark:text-white">
                    Matched vs Unmatched Questions
                  </h2>
                  {analytics.matched_vs_unmatched.length === 0 ? (
                    <EmptyChartState message="No query outcomes recorded yet." />
                  ) : (
                    <ResponsiveContainer width="100%" height={240}>
                      <PieChart>
                        <Pie
                          data={analytics.matched_vs_unmatched}
                          dataKey="count"
                          nameKey="category"
                          cx="50%"
                          cy="50%"
                          outerRadius={80}
                          label
                        >
                          {analytics.matched_vs_unmatched.map((_, idx) => (
                            <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  )}
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-navy-900">
                  <h2 className="mb-4 text-sm font-bold text-navy dark:text-white">
                    Similarity Score Distribution
                  </h2>
                  {analytics.similarity_distribution.length === 0 ? (
                    <EmptyChartState message="No similarity score samples recorded yet." />
                  ) : (
                    <ResponsiveContainer width="100%" height={240}>
                      <BarChart data={analytics.similarity_distribution}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#94a3b833" />
                        <XAxis dataKey="bucket" tick={{ fontSize: 11 }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Bar dataKey="count" name="Queries" fill="#14B8A6" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-navy-900 lg:col-span-2">
                  <h2 className="mb-4 text-sm font-bold text-navy dark:text-white">
                    Feedback Distribution &amp; Top Matched FAQs
                  </h2>
                  <div className="grid gap-6 md:grid-cols-2">
                    <div>
                      {analytics.feedback_distribution.length === 0 ? (
                        <EmptyChartState message="No thumbs-up or thumbs-down feedback recorded yet." />
                      ) : (
                        <ResponsiveContainer width="100%" height={220}>
                          <BarChart data={analytics.feedback_distribution}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#94a3b833" />
                            <XAxis dataKey="rating" tick={{ fontSize: 11 }} />
                            <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                            <Tooltip />
                            <Bar dataKey="count" name="Count" fill="#38BDF8" radius={[6, 6, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      )}
                    </div>

                    <div>
                      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Frequently Matched FAQs
                      </h3>
                      {analytics.frequently_asked_questions.length === 0 ? (
                        <EmptyChartState message="No frequently asked FAQs yet." />
                      ) : (
                        <ul className="space-y-2 text-xs">
                          {analytics.frequently_asked_questions.map((item) => (
                            <li
                              key={item.faq_id}
                              className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 dark:bg-navy-950"
                            >
                              <span className="truncate font-medium text-navy dark:text-slate-200">
                                {item.question}
                              </span>
                              <span className="shrink-0 rounded-md bg-ocean/10 px-2 py-0.5 font-bold text-ocean dark:text-skyaccent">
                                {item.hits}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Recent Feedback Table */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-navy-900">
                <h2 className="mb-3 text-sm font-bold text-navy dark:text-white">
                  Recent User Feedback
                </h2>
                {analytics.recent_feedback.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    No feedback submissions recorded yet.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <caption className="visually-hidden">Recent user feedback</caption>
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                          <th scope="col" className="py-2 pr-4">Rating</th>
                          <th scope="col" className="py-2 pr-4">FAQ</th>
                          <th scope="col" className="py-2 pr-4">Comment</th>
                          <th scope="col" className="py-2">Time</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {analytics.recent_feedback.map((fb) => (
                          <tr key={fb.id}>
                            <td className="py-2.5 pr-4 font-semibold">
                              {fb.rating === 'up' ? 'Helpful' : 'Needs Work'}
                            </td>
                            <td className="py-2.5 pr-4">{fb.question || fb.faq_id || 'General'}</td>
                            <td className="py-2.5 pr-4 text-slate-600 dark:text-slate-300">
                              {fb.comment || '—'}
                            </td>
                            <td className="py-2.5 text-slate-500">
                              {new Date(fb.timestamp).toLocaleString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* MANAGE FAQS TAB */}
      {tab === 'faqs' && (
        <div className="mt-6 space-y-4">
          <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-navy-900 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <input
                type="search"
                value={faqQuery}
                onChange={(e) => {
                  setFaqQuery(e.target.value);
                  setFaqPage(1);
                }}
                placeholder="Search FAQs by ID, question, or answer..."
                aria-label="Search FAQs"
                className="w-full rounded-xl border border-slate-300 bg-[#F8FAFC] py-2 pl-9 pr-3 text-sm dark:border-slate-700 dark:bg-navy-950"
              />
            </div>
            <select
              value={faqCategory}
              onChange={(e) => {
                setFaqCategory(e.target.value);
                setFaqPage(1);
              }}
              aria-label="Filter FAQs by category"
              className="rounded-xl border border-slate-300 bg-[#F8FAFC] px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950"
            >
              <option value="All">All Categories</option>
              {Object.keys(CATEGORY_META).map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-card dark:border-slate-800 dark:bg-navy-900">
            <table className="w-full text-left text-xs">
              <caption className="visually-hidden">Managed travel FAQs</caption>
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-navy-950 dark:text-slate-300">
                  <th scope="col" className="px-4 py-3">ID</th>
                  <th scope="col" className="px-4 py-3">Question</th>
                  <th scope="col" className="px-4 py-3">Category</th>
                  <th scope="col" className="px-4 py-3">Status</th>
                  <th scope="col" className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {faqsData.items.map((faq) => (
                  <tr key={faq.id}>
                    <td className="px-4 py-3 font-mono font-semibold text-navy dark:text-skyaccent">
                      {faq.id}
                    </td>
                    <td className="max-w-md px-4 py-3 font-medium text-slate-800 dark:text-slate-100">
                      {faq.question}
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{faq.category}</td>
                    <td className="px-4 py-3">
                      <span
                        className={[
                          'rounded-md px-2 py-0.5 font-semibold',
                          faq.verification_status === 'verified'
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
                        ].join(' ')}
                      >
                        {faq.verification_status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingFaq(faq);
                            setPrefillQuestion('');
                            setModalOpen(true);
                          }}
                          aria-label={`Edit ${faq.id}`}
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:border-ocean hover:text-ocean dark:border-slate-700 dark:text-slate-300"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => confirmDelete(faq)}
                          aria-label={`Delete ${faq.id}`}
                          className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {faqsData.total_pages > 1 && (
            <div className="flex items-center justify-center gap-3 text-xs">
              <button
                type="button"
                disabled={faqPage <= 1}
                onClick={() => setFaqPage((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-slate-300 px-3 py-1.5 disabled:opacity-40 dark:border-slate-700"
              >
                Prev
              </button>
              <span>
                Page {faqsData.page} of {faqsData.total_pages}
              </span>
              <button
                type="button"
                disabled={faqPage >= faqsData.total_pages}
                onClick={() => setFaqPage((p) => Math.min(faqsData.total_pages, p + 1))}
                className="rounded-lg border border-slate-300 px-3 py-1.5 disabled:opacity-40 dark:border-slate-700"
              >
                Next
              </button>
            </div>
          )}
        </div>
      )}

      {/* UNANSWERED QUESTIONS TAB */}
      {tab === 'unanswered' && (
        <div className="mt-6 space-y-3">
          {unanswered.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-navy-900 dark:text-slate-400">
              No unanswered questions recorded yet.
            </div>
          ) : (
            unanswered.map((item) => (
              <div
                key={item.id}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-navy-900 sm:flex-row sm:items-center"
              >
                <div>
                  <p className="text-sm font-bold text-navy dark:text-white">{item.question}</p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Top similarity: {(item.similarity_score * 100).toFixed(1)}% •{' '}
                    {new Date(item.timestamp).toLocaleString()} • Status:{' '}
                    <strong>{item.review_status}</strong>
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingFaq(null);
                      setPrefillQuestion(item.question);
                      setModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-ocean px-3 py-1.5 text-xs font-semibold text-white hover:bg-ocean-700"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Create FAQ
                  </button>
                  {item.review_status !== 'resolved' && (
                    <button
                      type="button"
                      onClick={() => handleUpdateUnanswered(item.id, 'resolved')}
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 dark:border-emerald-900 dark:text-emerald-300"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Resolve
                    </button>
                  )}
                  {item.review_status !== 'dismissed' && (
                    <button
                      type="button"
                      onClick={() => handleUpdateUnanswered(item.id, 'dismissed')}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                    >
                      Dismiss
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Add/Edit FAQ Native Modal */}
      <AdminFAQModal
        open={modalOpen}
        initialFaq={editingFaq}
        prefillQuestion={prefillQuestion}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveFaq}
      />

      {/* Delete Confirmation Native Dialog */}
      <dialog
        ref={deleteDialogRef}
        aria-labelledby="delete-faq-title"
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl dark:border-slate-700 dark:bg-navy-900 dark:text-slate-100"
      >
        <h1 id="delete-faq-title" className="text-lg font-bold text-navy dark:text-white">
          Delete {pendingDeleteFaq?.id}?
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
          This will permanently remove &ldquo;{pendingDeleteFaq?.question}&rdquo; and rebuild the
          TF-IDF similarity index.
        </p>
        <form method="dialog" className="mt-6 flex justify-end gap-3">
          <button
            value="cancel"
            autoFocus
            onClick={() => setPendingDeleteFaq(null)}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 dark:border-slate-700 dark:text-slate-200"
          >
            Cancel
          </button>
          <button
            value="delete"
            onClick={handleDeleteConfirmed}
            className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
          >
            Delete FAQ
          </button>
        </form>
      </dialog>
    </div>
  );
}
