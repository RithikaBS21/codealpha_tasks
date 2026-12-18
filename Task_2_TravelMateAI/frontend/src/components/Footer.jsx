import { Link } from 'react-router-dom';
import { Lock, ShieldCheck } from 'lucide-react';
import { Logo } from './Logo';

export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-navy-950">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-3">
          <div>
            <div className="flex items-center gap-2.5">
              <Logo className="h-8 w-8" />
              <span className="text-base font-bold text-navy dark:text-white">
                TravelMate <span className="text-ocean dark:text-skyaccent">AI</span>
              </span>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Your Questions. Your Journey. One Assistant. Retrieval-based travel FAQ platform powered
              by NLTK preprocessing, TF-IDF vectorization, and Cosine Similarity.
            </p>
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Platform
            </h2>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link to="/assistant" className="text-slate-600 hover:text-ocean dark:text-slate-300 dark:hover:text-skyaccent">
                  AI Assistant
                </Link>
              </li>
              <li>
                <Link to="/faqs" className="text-slate-600 hover:text-ocean dark:text-slate-300 dark:hover:text-skyaccent">
                  Explore Knowledge Base
                </Link>
              </li>
              <li>
                <Link to="/history" className="text-slate-600 hover:text-ocean dark:text-slate-300 dark:hover:text-skyaccent">
                  Chat History
                </Link>
              </li>
              <li>
                <Link to="/about" className="text-slate-600 hover:text-ocean dark:text-slate-300 dark:hover:text-skyaccent">
                  NLP Architecture &amp; About
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Trust &amp; Administration
            </h2>
            <p className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-tealaccent" aria-hidden="true" />
              <span>
                Answers are retrieved from a curated static travel FAQ knowledge base. Always confirm
                live visa, customs, and airline rules with official authorities.
              </span>
            </p>
            <div className="mt-4">
              <Link
                to="/admin/login"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-ocean hover:text-ocean dark:border-slate-700 dark:text-slate-300 dark:hover:border-skyaccent dark:hover:text-skyaccent"
              >
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                Admin Portal
              </Link>
            </div>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-center justify-between gap-2 border-t border-slate-200 pt-6 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400 sm:flex-row">
          <p>CodeAlpha Artificial Intelligence Internship — Task 2 (TravelMate AI)</p>
          <p>Built by Rithika B S • No external generative AI API required</p>
        </div>
      </div>
    </footer>
  );
}
