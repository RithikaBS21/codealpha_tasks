import { useEffect } from 'react';
import { AlertCircle, Cpu, Database, Lock, ShieldCheck } from 'lucide-react';

export function AboutPage() {
  useEffect(() => {
    document.title = 'About & Architecture | TravelMate AI';
  }, []);

  return (
    <div className="mx-auto max-w-5xl space-y-10 px-4 py-10 sm:px-6 lg:px-8">
      <div>
        <span className="inline-block rounded-full bg-ocean/10 px-3 py-1 text-xs font-semibold text-ocean dark:bg-ocean/25 dark:text-skyaccent">
          CodeAlpha Artificial Intelligence Internship — Task 2
        </span>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-navy dark:text-white">
          About TravelMate AI
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          TravelMate AI is a <strong>retrieval-based NLP Travel FAQ Chatbot</strong>, not a
          generative AI or Large Language Model assistant. Instead of generating unverified text, it
          uses Natural Language Processing, TF-IDF vectorization, and Cosine Similarity to match
          natural-language questions against a curated travel knowledge base stored in SQLite.
        </p>
      </div>

      {/* Visual System Architecture Diagram */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-navy-900">
        <h2 className="text-lg font-bold text-navy dark:text-white">System Architecture</h2>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
          End-to-end flow from React UI through FastAPI, NLTK preprocessing, TF-IDF vector space,
          and Cosine Similarity ranking.
        </p>

        <figure className="mt-5 overflow-x-auto">
          <svg
            viewBox="0 0 820 260"
            className="min-w-[660px] w-full h-auto"
            role="img"
            aria-label="System architecture diagram connecting React frontend, FastAPI REST API, NLTK preprocessor, TF-IDF vectorizer, Cosine Similarity engine, and SQLite database"
          >
            {/* Frontend */}
            <rect x="16" y="75" width="150" height="110" rx="14" fill="#EFF6FF" stroke="#2563EB" strokeWidth="2" />
            <text x="91" y="112" textAnchor="middle" fill="#0B1F3A" fontSize="13" fontWeight="700">React + Vite UI</text>
            <text x="91" y="133" textAnchor="middle" fill="#334155" fontSize="10.5">Tailwind + Recharts</text>
            <text x="91" y="150" textAnchor="middle" fill="#334155" fontSize="10.5">Web Speech + LocalStorage</text>

            <path d="M168 130H208" stroke="#2563EB" strokeWidth="2.5" markerEnd="url(#arrow)" />

            {/* FastAPI */}
            <rect x="212" y="75" width="145" height="110" rx="14" fill="#0B1F3A" />
            <text x="284" y="112" textAnchor="middle" fill="#FFFFFF" fontSize="13" fontWeight="700">FastAPI Backend</text>
            <text x="284" y="133" textAnchor="middle" fill="#93C5FD" fontSize="10.5">Pydantic Validation</text>
            <text x="284" y="150" textAnchor="middle" fill="#93C5FD" fontSize="10.5">JWT Admin + Rate Limit</text>

            <path d="M359 130H399" stroke="#2563EB" strokeWidth="2.5" />

            {/* NLP Pipeline */}
            <rect x="403" y="30" width="195" height="88" rx="14" fill="#F0FDFA" stroke="#14B8A6" strokeWidth="2" />
            <text x="500" y="60" textAnchor="middle" fill="#0B1F3A" fontSize="12.5" fontWeight="700">NLTK Preprocessing</text>
            <text x="500" y="80" textAnchor="middle" fill="#334155" fontSize="10">Tokenize • Negations • Synonyms</text>
            <text x="500" y="96" textAnchor="middle" fill="#334155" fontSize="10">Stopwords • WordNet Lemmatizer</text>

            {/* TF-IDF + Cosine */}
            <rect x="403" y="142" width="195" height="88" rx="14" fill="#EFF6FF" stroke="#38BDF8" strokeWidth="2" />
            <text x="500" y="172" textAnchor="middle" fill="#0B1F3A" fontSize="12.5" fontWeight="700">TF-IDF &amp; Cosine Engine</text>
            <text x="500" y="192" textAnchor="middle" fill="#334155" fontSize="10">Unigrams + Bigrams Sparse Matrix</text>
            <text x="500" y="208" textAnchor="middle" fill="#334155" fontSize="10">Thresholds (0.65 / 0.35) + Dedupe</text>

            <path d="M500 118V140" stroke="#14B8A6" strokeWidth="2" />
            <path d="M600 186H645" stroke="#2563EB" strokeWidth="2.5" />

            {/* SQLite + JSON */}
            <rect x="649" y="75" width="155" height="110" rx="14" fill="#FFFFFF" stroke="#0B1F3A" strokeWidth="2" />
            <text x="726" y="110" textAnchor="middle" fill="#0B1F3A" fontSize="13" fontWeight="700">SQLite + JSON</text>
            <text x="726" y="131" textAnchor="middle" fill="#334155" fontSize="10.5">FAQs (Seeded from JSON)</text>
            <text x="726" y="148" textAnchor="middle" fill="#334155" fontSize="10.5">Analytics • Feedback</text>
            <text x="726" y="165" textAnchor="middle" fill="#334155" fontSize="10.5">Unanswered • Admin Auth</text>

            <defs>
              <marker id="arrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
                <path d="M0,0 L0,6 L7,3 z" fill="#2563EB" />
              </marker>
            </defs>
          </svg>
          <figcaption className="mt-2 text-center text-xs text-slate-500 dark:text-slate-400">
            Figure 1: TravelMate AI retrieval architecture (100% local NLP execution without external LLM APIs).
          </figcaption>
        </figure>
      </section>

      {/* NLP Methodology */}
      <section className="grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-navy-900">
          <div className="flex items-center gap-2 text-ocean dark:text-skyaccent">
            <Cpu className="h-5 w-5" aria-hidden="true" />
            <h2 className="text-lg font-bold text-navy dark:text-white">NLP &amp; Retrieval Pipeline</h2>
          </div>
          <ul className="mt-4 space-y-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            <li>
              <strong>NLTK Preprocessing:</strong> Unicode normalization, lowercasing, contraction
              expansion preserving negations (<code>not</code>, <code>no</code>, <code>without</code>),
              travel abbreviation &amp; synonym normalization, stopword removal, and POS-aware WordNet
              lemmatization.
            </li>
            <li>
              <strong>TF-IDF Vectorizer:</strong> Fits unigrams and bigrams on all FAQ questions and
              alternative formulations, caching sparse L2-normalized vectors in memory.
            </li>
            <li>
              <strong>Cosine Similarity:</strong> Computes{' '}
              <code>(A · B) / (||A|| × ||B||)</code>, deduplicates alternative formulations by FAQ
              ID, and flags ambiguous or low-similarity queries for safe fallback.
            </li>
          </ul>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-navy-900">
          <div className="flex items-center gap-2 text-teal-600 dark:text-teal-400">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            <h2 className="text-lg font-bold text-navy dark:text-white">Privacy &amp; Security</h2>
          </div>
          <ul className="mt-4 space-y-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            <li>
              <strong>Local Chat Storage:</strong> Conversations stay in your browser&apos;s{' '}
              <code>localStorage</code> and are never shared across users.
            </li>
            <li>
              <strong>Privacy Mode:</strong> Stops writing to <code>localStorage</code> and instructs
              the backend to skip persisting query analytics, unanswered logs, feedback, and message
              logs. Questions are still transmitted to the TravelMate backend for processing.
            </li>
            <li>
              <strong>Admin Protection:</strong> Admin routes require environment-configured
              credentials hashed with salted <code>scrypt</code> and expiring HS256 JWT tokens.
            </li>
          </ul>
        </div>
      </section>

      {/* Limitations */}
      <section className="rounded-2xl border border-amber-200 bg-amber-50/70 p-6 dark:border-amber-900/60 dark:bg-amber-950/30">
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700 dark:text-amber-300" aria-hidden="true" />
          <div>
            <h2 className="text-base font-bold text-navy dark:text-white">
              Knowledge Base &amp; Scope Limitations
            </h2>
            <ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              <li>
                TravelMate AI does <strong>not</strong> perform live flight tracking, ticket booking,
                or real-time visa/immigration status verification.
              </li>
              <li>
                Similarity scores measure lexical overlap with stored FAQ formulations—not factual
                probability or legal certainty.
              </li>
              <li>
                Seed FAQs carry a <code>pending</code> verification status until an administrator
                inspects and attaches an official citation URL and verification date.
              </li>
              <li>
                Browser voice input relies on the Web Speech API, which may route audio through the
                browser vendor&apos;s speech service and may not function offline.
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* Tech Stack & Developer */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-navy-900">
        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-navy dark:text-white">
              <Database className="h-4 w-4 text-ocean" aria-hidden="true" />
              Technology Stack
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              React.js, Vite, Tailwind CSS, Lucide Icons, Recharts, Web Speech API • Python, FastAPI,
              Uvicorn, Pydantic, SQLAlchemy, SQLite • NLTK, Scikit-learn, NumPy.
            </p>
          </div>
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-navy dark:text-white">
              <Lock className="h-4 w-4 text-teal-600" aria-hidden="true" />
              Developer Information
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              Developed by <strong>Rithika B S</strong> for the{' '}
              <strong>CodeAlpha Artificial Intelligence Internship (Task 2)</strong>.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
