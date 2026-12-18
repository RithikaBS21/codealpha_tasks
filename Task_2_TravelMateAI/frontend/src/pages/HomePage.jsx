import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Compass,
  Cpu,
  Database,
  MessageSquare,
  Mic,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { HeroIllustration } from '../components/HeroIllustration';
import { api } from '../services/api';
import { CATEGORY_META, POPULAR_STARTER_QUESTIONS } from '../utils/constants';

const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    title: 'Ask a travel question',
    description:
      'Type or speak your question naturally—about visas, baggage rules, passports, forex, or airport security.',
  },
  {
    step: '02',
    title: 'NLP analyses the question',
    description:
      'NLTK normalizes text, preserves negations, expands travel abbreviations, removes stopwords, and lemmatizes words.',
  },
  {
    step: '03',
    title: 'The similarity engine finds the best matching FAQ',
    description:
      'Scikit-learn converts your query into a TF-IDF vector and computes cosine similarity against all stored FAQ vectors.',
  },
  {
    step: '04',
    title: 'TravelMate AI retrieves the relevant answer',
    description:
      'The top matching FAQ, similarity score, verification note, and related questions are returned—or a safe fallback if unsupported.',
  },
];

const FEATURE_ITEMS = [
  {
    icon: Cpu,
    title: 'Real NLP & TF-IDF Retrieval',
    description:
      'Uses NLTK preprocessing, unigram/bigram TF-IDF vectors, and cosine similarity—no external LLM API keys or fake rules.',
  },
  {
    icon: Compass,
    title: 'India & Global Travel Coverage',
    description:
      'Curated travel guidance covering flights, DigiYatra, visas, Passport Seva, forex cards, customs, and safety.',
  },
  {
    icon: ShieldCheck,
    title: 'Functional Privacy Mode',
    description:
      'Toggle Private Mode to stop saving chat history in browser storage and skip backend analytics, logs, and feedback records.',
  },
  {
    icon: Mic,
    title: 'Optional Voice Input & Audio',
    description:
      'Speak questions and edit transcripts before sending, or listen to answers aloud using browser Web Speech APIs.',
  },
];

export function HomePage() {
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [health, setHealth] = useState(null);
  const [statsError, setStatsError] = useState(false);

  useEffect(() => {
    document.title = 'TravelMate AI | Travel Smarter. Ask Anything.';
    let active = true;
    Promise.all([api.getCategories(), api.getHealth()])
      .then(([catData, healthData]) => {
        if (!active) return;
        setStats(catData);
        setHealth(healthData);
      })
      .catch(() => {
        if (!active) return;
        setStatsError(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const askQuestion = (q) => {
    navigate(`/assistant?q=${encodeURIComponent(q)}`);
  };

  return (
    <div>
      {/* Hero Section */}
      <section className="border-b border-slate-200/80 bg-gradient-to-b from-white to-[#F8FAFC] dark:border-slate-800 dark:from-navy-950 dark:to-[#071324]">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-20">
          <div className="lg:col-span-6">
            <span className="inline-flex items-center gap-2 rounded-full border border-ocean/20 bg-ocean/10 px-3 py-1 text-xs font-semibold text-ocean dark:border-skyaccent/30 dark:bg-ocean/20 dark:text-skyaccent">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              NLP-Powered Travel FAQ Assistant
            </span>
            <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-navy dark:text-white sm:text-5xl sm:leading-tight">
              Travel Smarter. <span className="text-ocean dark:text-skyaccent">Ask Anything.</span>
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-600 dark:text-slate-300 sm:text-lg">
              Get instant answers to your travel questions, from flights and visas to accommodation
              and travel essentials.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                to="/assistant"
                className="inline-flex items-center gap-2 rounded-xl bg-ocean px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-ocean-700"
              >
                <MessageSquare className="h-4 w-4" aria-hidden="true" />
                Start Chatting
              </Link>
              <Link
                to="/faqs"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-navy transition hover:border-ocean hover:text-ocean dark:border-slate-700 dark:bg-navy-900 dark:text-white dark:hover:border-skyaccent"
              >
                <BookOpen className="h-4 w-4" aria-hidden="true" />
                Explore FAQs
              </Link>
            </div>
            <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
              Your Questions. Your Journey. One Assistant. • Powered locally by NLTK, TF-IDF &amp;
              Cosine Similarity.
            </p>
          </div>

          <div className="lg:col-span-6">
            <HeroIllustration />
          </div>
        </div>
      </section>

      {/* Live Knowledge Base Statistics */}
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-navy-900">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-lg font-bold text-navy dark:text-white">
                Knowledge Base Snapshot
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Live counts retrieved from the TravelMate AI SQLite knowledge base and TF-IDF index.
              </p>
            </div>
            {statsError && (
              <span className="text-xs font-medium text-amber-700 dark:text-amber-300">
                Connect backend API to view live statistics
              </span>
            )}
          </div>

          <div className="mt-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="rounded-xl bg-slate-50 p-4 dark:bg-navy-950">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Curated FAQs</p>
              <p className="mt-1 text-2xl font-bold text-navy dark:text-white">
                {stats ? stats.total_faqs : '—'}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-4 dark:bg-navy-950">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Travel Categories</p>
              <p className="mt-1 text-2xl font-bold text-ocean dark:text-skyaccent">
                {stats ? stats.categories.length : '—'}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-4 dark:bg-navy-950">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Indexed Formulations</p>
              <p className="mt-1 text-2xl font-bold text-teal-600 dark:text-teal-400">
                {health ? health.formulations_indexed : '—'}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-4 dark:bg-navy-950">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">TF-IDF Vocabulary</p>
              <p className="mt-1 text-2xl font-bold text-navy dark:text-white">
                {health ? health.vocabulary_size : '—'}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Popular Travel Question Cards */}
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-navy dark:text-white">
              Popular Travel Questions
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Click any question to launch the AI Assistant with an instant similarity match.
            </p>
          </div>
          <Link
            to="/assistant"
            className="hidden items-center gap-1 text-sm font-semibold text-ocean hover:underline dark:text-skyaccent sm:inline-flex"
          >
            Open Assistant <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {POPULAR_STARTER_QUESTIONS.map((question) => (
            <button
              key={question}
              type="button"
              onClick={() => askQuestion(question)}
              className="group flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-card transition hover:-translate-y-0.5 hover:border-ocean dark:border-slate-800 dark:bg-navy-900 dark:hover:border-skyaccent"
            >
              <span className="text-sm font-semibold text-navy group-hover:text-ocean dark:text-slate-100 dark:group-hover:text-skyaccent">
                {question}
              </span>
              <ArrowRight
                className="h-4 w-4 shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-ocean dark:group-hover:text-skyaccent"
                aria-hidden="true"
              />
            </button>
          ))}
        </div>
      </section>

      {/* Travel Categories Grid */}
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-navy dark:text-white">
              Browse by Travel Category
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              16 structured topics tailored for Indian and international travellers.
            </p>
          </div>
          <Link
            to="/faqs"
            className="hidden items-center gap-1 text-sm font-semibold text-ocean hover:underline dark:text-skyaccent sm:inline-flex"
          >
            View all FAQs <Search className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Object.entries(CATEGORY_META).map(([catName, meta]) => {
            const liveCat = stats?.categories?.find((c) => c.name === catName);
            return (
              <Link
                key={catName}
                to={`/faqs?category=${encodeURIComponent(catName)}`}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card transition hover:border-ocean dark:border-slate-800 dark:bg-navy-900 dark:hover:border-skyaccent"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`inline-block rounded-lg px-2.5 py-1 text-xs font-semibold ${meta.color}`}>
                    {meta.short}
                  </span>
                  {liveCat && (
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {liveCat.count} FAQs
                    </span>
                  )}
                </div>
                <h3 className="mt-3 text-sm font-bold text-navy dark:text-white">{catName}</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {meta.description}
                </p>
              </Link>
            );
          })}
        </div>
      </section>

      {/* How It Works */}
      <section className="border-y border-slate-200 bg-white py-14 dark:border-slate-800 dark:bg-navy-900">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold text-navy dark:text-white">How TravelMate AI Works</h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              Transparent, deterministic retrieval using Natural Language Processing and vector math.
            </p>
          </div>

          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {HOW_IT_WORKS_STEPS.map((item) => (
              <div
                key={item.step}
                className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-5 dark:border-slate-800 dark:bg-navy-950"
              >
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-ocean text-xs font-bold text-white">
                  {item.step}
                </span>
                <h3 className="mt-4 text-base font-bold text-navy dark:text-white">{item.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Feature Overview & Privacy Commitment */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          {FEATURE_ITEMS.map((feature) => {
            const Icon = feature.icon;
            return (
              <div
                key={feature.title}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-navy-900"
              >
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-ocean/10 text-ocean dark:bg-ocean/25 dark:text-skyaccent">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="mt-4 text-base font-bold text-navy dark:text-white">
                  {feature.title}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {feature.description}
                </p>
              </div>
            );
          })}
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-4 rounded-2xl border border-teal-200 bg-teal-50/70 p-6 dark:border-teal-900 dark:bg-teal-950/30 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <Database className="mt-0.5 h-5 w-5 shrink-0 text-teal-700 dark:text-teal-300" aria-hidden="true" />
            <div>
              <h3 className="text-sm font-bold text-navy dark:text-white">
                Privacy &amp; Knowledge Base Transparency
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                Ordinary chat history stays in your browser&apos;s local storage. Enabling Privacy Mode
                stops local storage saving, analytics recording, feedback logging, and question storage—while
                questions are still sent to the TravelMate backend for NLP matching.
              </p>
            </div>
          </div>
          <Link
            to="/about"
            className="shrink-0 rounded-lg bg-navy px-4 py-2 text-xs font-semibold text-white hover:bg-navy-800 dark:bg-teal-600 dark:hover:bg-teal-500"
          >
            Read Architecture
          </Link>
        </div>
      </section>
    </div>
  );
}
