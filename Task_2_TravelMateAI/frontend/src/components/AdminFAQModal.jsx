import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { CATEGORY_META } from '../utils/constants';

const CATEGORIES = Object.keys(CATEGORY_META);

export function AdminFAQModal({ open, initialFaq, prefillQuestion = '', onClose, onSave }) {
  const dialogRef = useRef(null);
  const [form, setForm] = useState({
    id: '',
    category: CATEGORIES[0],
    question: '',
    alternative_questions: '',
    answer: '',
    keywords: '',
    source_url: '',
    jurisdiction: 'General',
    verification_status: 'pending',
    last_verified: '',
  });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    if (initialFaq) {
      setForm({
        id: initialFaq.id || '',
        category: initialFaq.category || CATEGORIES[0],
        question: initialFaq.question || '',
        alternative_questions: (initialFaq.alternative_questions || []).join('\n'),
        answer: initialFaq.answer || '',
        keywords: (initialFaq.keywords || []).join(', '),
        source_url: initialFaq.source_url || '',
        jurisdiction: initialFaq.jurisdiction || 'General',
        verification_status: initialFaq.verification_status || 'pending',
        last_verified: initialFaq.last_verified || '',
      });
    } else {
      setForm({
        id: '',
        category: CATEGORIES[0],
        question: prefillQuestion || '',
        alternative_questions: '',
        answer: '',
        keywords: '',
        source_url: '',
        jurisdiction: 'General',
        verification_status: 'pending',
        last_verified: '',
      });
    }
    setError('');
  }, [initialFaq, prefillQuestion, open]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const payload = {
        category: form.category,
        question: form.question.trim(),
        alternative_questions: form.alternative_questions
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        answer: form.answer.trim(),
        keywords: form.keywords
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        source_url: form.source_url.trim() || null,
        jurisdiction: form.jurisdiction.trim() || 'General',
        verification_status: form.verification_status,
        last_verified: form.last_verified.trim() || null,
      };
      if (!initialFaq && form.id.trim()) {
        payload.id = form.id.trim().toUpperCase();
      }
      await onSave(payload, initialFaq?.id || null);
      onClose();
    } catch (err) {
      setError(err.message || 'Unable to save FAQ.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      aria-labelledby="faq-modal-title"
      className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 shadow-2xl dark:border-slate-700 dark:bg-navy-900 dark:text-slate-100"
    >
      <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
        <h1 id="faq-modal-title" className="text-lg font-bold text-navy dark:text-white">
          {initialFaq ? `Edit FAQ (${initialFaq.id})` : 'Add New Travel FAQ'}
        </h1>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-navy-800"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4 p-6">
        {error && (
          <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/50 dark:text-red-200">
            {error}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          {!initialFaq && (
            <div>
              <label htmlFor="faq-id" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                FAQ ID (optional, auto-generated if blank)
              </label>
              <input
                id="faq-id"
                type="text"
                value={form.id}
                onChange={(e) => setForm({ ...form, id: e.target.value })}
                placeholder="e.g. FAQ209"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950"
              />
            </div>
          )}

          <div>
            <label htmlFor="faq-category" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Category
            </label>
            <select
              id="faq-category"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950"
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="faq-jurisdiction" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Jurisdiction / Scope
            </label>
            <input
              id="faq-jurisdiction"
              type="text"
              required
              value={form.jurisdiction}
              onChange={(e) => setForm({ ...form, jurisdiction: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950"
            />
          </div>
        </div>

        <div>
          <label htmlFor="faq-question" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Primary Question *
          </label>
          <input
            id="faq-question"
            type="text"
            required
            minLength={5}
            value={form.question}
            onChange={(e) => setForm({ ...form, question: e.target.value })}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950"
          />
        </div>

        <div>
          <label htmlFor="faq-alts" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Alternative Question Formulations (one per line)
          </label>
          <textarea
            id="faq-alts"
            rows={3}
            value={form.alternative_questions}
            onChange={(e) => setForm({ ...form, alternative_questions: e.target.value })}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950"
          />
        </div>

        <div>
          <label htmlFor="faq-answer" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Answer *
          </label>
          <textarea
            id="faq-answer"
            rows={4}
            required
            minLength={10}
            value={form.answer}
            onChange={(e) => setForm({ ...form, answer: e.target.value })}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="faq-keywords" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Keywords (comma-separated)
            </label>
            <input
              id="faq-keywords"
              type="text"
              value={form.keywords}
              onChange={(e) => setForm({ ...form, keywords: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950"
            />
          </div>
          <div>
            <label htmlFor="faq-source" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Source URL (optional, http/https)
            </label>
            <input
              id="faq-source"
              type="url"
              value={form.source_url}
              onChange={(e) => setForm({ ...form, source_url: e.target.value })}
              placeholder="https://..."
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="faq-status" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Verification Status
            </label>
            <select
              id="faq-status"
              value={form.verification_status}
              onChange={(e) => setForm({ ...form, verification_status: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950"
            >
              <option value="pending">Pending Verification</option>
              <option value="verified">Verified</option>
              <option value="needs_review">Needs Review</option>
            </select>
          </div>
          <div>
            <label htmlFor="faq-verified-date" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Last Verified Date (YYYY-MM-DD)
            </label>
            <input
              id="faq-verified-date"
              type="date"
              value={form.last_verified}
              onChange={(e) => setForm({ ...form, last_verified: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950"
            />
          </div>
        </div>

        <div className="flex justify-end gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-navy-800"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-ocean px-5 py-2 text-sm font-semibold text-white hover:bg-ocean-700 disabled:opacity-60"
          >
            {saving ? 'Saving & Rebuilding Index...' : 'Save FAQ'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
