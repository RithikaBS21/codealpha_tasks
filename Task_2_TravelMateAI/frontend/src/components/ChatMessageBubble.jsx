import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  ExternalLink,
  HelpCircle,
  RefreshCw,
  ThumbsDown,
  ThumbsUp,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { formatMatchPercent } from '../utils/constants';
import { isSpeechSynthesisSupported } from '../utils/speech';

function formatTime(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export function ChatMessageBubble({
  message,
  isSpeaking,
  onToggleSpeak,
  onCopy,
  onFeedback,
  onSelectSuggestion,
  onRetry,
  privacyMode,
}) {
  const [copied, setCopied] = useState(false);
  const [commentOpen, setCommentOpen] = useState(false);
  const [commentText, setCommentText] = useState('');

  const isUser = message.role === 'user';
  const meta = message.meta;
  const ttsSupported = isSpeechSynthesisSupported();

  const handleCopy = () => {
    onCopy(message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  if (isUser) {
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] sm:max-w-[75%]">
          <div className="rounded-2xl rounded-br-sm bg-ocean px-4 py-3 text-sm leading-relaxed text-white shadow-sm">
            <p className="whitespace-pre-wrap break-words">{message.content}</p>
          </div>
          <p className="mt-1 text-right text-[11px] text-slate-500 dark:text-slate-400">
            {formatTime(message.timestamp)}
          </p>
        </div>
      </div>
    );
  }

  const matchPercent = meta ? formatMatchPercent(meta.similarity_score) : null;
  const matchBadgeStyle =
    meta?.match_level === 'high'
      ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
      : meta?.match_level === 'moderate'
        ? 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800'
        : 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';

  return (
    <div className="flex justify-start">
      <div className="max-w-[92%] sm:max-w-[82%]">
        <div
          className={[
            'rounded-2xl rounded-bl-sm border px-4 py-3.5 text-sm shadow-card',
            message.isError
              ? 'border-red-200 bg-red-50 text-red-900 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200'
              : 'border-slate-200 bg-white text-slate-800 dark:border-slate-800 dark:bg-navy-900 dark:text-slate-100',
          ].join(' ')}
        >
          {/* Metadata Header for matched FAQ answers */}
          {meta && !meta.fallback && (
            <div className="mb-2.5 flex flex-wrap items-center gap-2">
              {meta.category && (
                <span className="inline-flex items-center rounded-full bg-ocean/10 px-2.5 py-0.5 text-xs font-semibold text-ocean dark:bg-ocean/25 dark:text-sky-300">
                  {meta.category}
                </span>
              )}
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${matchBadgeStyle}`}
                title="Cosine similarity measures lexical overlap with stored FAQ text; it is not calibrated accuracy."
              >
                FAQ Match: {matchPercent}%
              </span>
              {meta.verification_status !== 'verified' && (
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-navy-800 dark:text-slate-300">
                  <AlertTriangle className="h-3 w-3 text-amber-500" aria-hidden="true" />
                  Verification pending
                </span>
              )}
            </div>
          )}

          {/* Fallback / Low-match header */}
          {meta?.fallback && (
            <div className="mb-2 flex items-center gap-2">
              <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${matchBadgeStyle}`}>
                <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                {meta.unsupported_language ? 'English Only' : `Low Match (${matchPercent}%)`}
              </span>
            </div>
          )}

          {/* Matched question title */}
          {meta?.matched_question && !meta.fallback && (
            <p className="mb-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
              Matched FAQ: {meta.matched_question}
            </p>
          )}

          {/* Main answer body */}
          <p className="whitespace-pre-wrap break-words leading-relaxed">{message.content}</p>

          {/* Retry button on network/server failure */}
          {message.isError && message.retryText && (
            <div className="mt-3">
              <button
                type="button"
                onClick={() => onRetry(message.id, message.retryText)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Retry Question
              </button>
            </div>
          )}

          {/* Similarity disclaimer + source info */}
          {meta && !meta.fallback && (
            <div className="mt-3 border-t border-slate-100 pt-2.5 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400 space-y-1">
              <p>
                Match score ({matchPercent}%) reflects TF-IDF textual similarity to the FAQ, not
                factual certainty. Always verify time-sensitive rules with official providers.
              </p>
              <div className="flex flex-wrap items-center gap-3">
                {meta.jurisdiction && <span>Scope: {meta.jurisdiction}</span>}
                {meta.last_verified && <span>Last verified: {meta.last_verified}</span>}
                {meta.source_url && (
                  <a
                    href={meta.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-ocean hover:underline dark:text-skyaccent"
                  >
                    Official Source
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                )}
              </div>
            </div>
          )}

          {/* Ambiguity clarification options */}
          {meta?.ambiguous && meta.clarification_options?.length > 1 && (
            <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50/70 p-3 dark:border-amber-900/60 dark:bg-amber-950/30">
              <p className="text-xs font-semibold text-amber-900 dark:text-amber-200">
                Multiple close topics found. Did you mean one of these?
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {meta.clarification_options.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onSelectSuggestion(opt.question)}
                    className="rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-left text-xs font-medium text-slate-800 hover:border-ocean hover:text-ocean dark:border-amber-800 dark:bg-navy-900 dark:text-slate-200"
                  >
                    {opt.question} ({formatMatchPercent(opt.similarity_score)}%)
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Related Questions / Fallback Categories */}
          {meta?.related_questions?.length > 0 && (
            <div className="mt-3">
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Related questions:
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {meta.related_questions.map((rel) => (
                  <button
                    key={rel.id}
                    type="button"
                    onClick={() => onSelectSuggestion(rel.question)}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-left text-xs font-medium text-slate-700 transition hover:border-ocean hover:bg-ocean/5 hover:text-ocean dark:border-slate-700 dark:bg-navy-800 dark:text-slate-200 dark:hover:border-skyaccent"
                  >
                    {rel.question}
                  </button>
                ))}
              </div>
            </div>
          )}

          {meta?.fallback && meta.suggested_categories?.length > 0 && (
            <div className="mt-3">
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Try asking about:
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {meta.suggested_categories.map((cat) => (
                  <span
                    key={cat}
                    className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 dark:bg-navy-800 dark:text-slate-300"
                  >
                    {cat}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Action Toolbar: Copy, TTS, Feedback */}
          {!message.isError && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2 dark:border-slate-800">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleCopy}
                  aria-label="Copy response text"
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-navy-800"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      Copy
                    </>
                  )}
                </button>

                {ttsSupported && (
                  <button
                    type="button"
                    onClick={() => onToggleSpeak(message.id, message.content)}
                    aria-label={isSpeaking ? 'Stop reading answer aloud' : 'Read answer aloud'}
                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-navy-800"
                  >
                    {isSpeaking ? (
                      <>
                        <VolumeX className="h-3.5 w-3.5 text-ocean" aria-hidden="true" />
                        Stop
                      </>
                    ) : (
                      <>
                        <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Listen
                      </>
                    )}
                  </button>
                )}
              </div>

              {meta && !message.isWelcome && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={Boolean(message.feedbackGiven)}
                    onClick={() => onFeedback(message.id, meta.faq_id, 'up')}
                    aria-label="Mark answer helpful"
                    className={[
                      'inline-flex h-7 w-7 items-center justify-center rounded-md transition',
                      message.feedbackGiven === 'up'
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300'
                        : 'text-slate-500 hover:bg-slate-100 disabled:opacity-40 dark:text-slate-400 dark:hover:bg-navy-800',
                    ].join(' ')}
                  >
                    <ThumbsUp className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(message.feedbackGiven)}
                    onClick={() => {
                      if (!privacyMode) {
                        setCommentOpen(true);
                      } else {
                        onFeedback(message.id, meta.faq_id, 'down');
                      }
                    }}
                    aria-label="Mark answer not helpful"
                    className={[
                      'inline-flex h-7 w-7 items-center justify-center rounded-md transition',
                      message.feedbackGiven === 'down'
                        ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/50 dark:text-rose-300'
                        : 'text-slate-500 hover:bg-slate-100 disabled:opacity-40 dark:text-slate-400 dark:hover:bg-navy-800',
                    ].join(' ')}
                  >
                    <ThumbsDown className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Optional Feedback Note when thumbs down clicked */}
          {commentOpen && !message.feedbackGiven && (
            <form
              className="mt-2 flex flex-col gap-2 rounded-lg bg-slate-50 p-2.5 dark:bg-navy-800"
              onSubmit={(e) => {
                e.preventDefault();
                onFeedback(message.id, meta?.faq_id, 'down', commentText);
                setCommentOpen(false);
              }}
            >
              <label htmlFor={`fb-${message.id}`} className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Optional: Tell us what was missing
              </label>
              <div className="flex gap-2">
                <input
                  id={`fb-${message.id}`}
                  type="text"
                  maxLength={300}
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Short feedback (optional)"
                  className="flex-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-900 dark:border-slate-700 dark:bg-navy-900 dark:text-white"
                />
                <button
                  type="submit"
                  className="rounded-md bg-ocean px-3 py-1 text-xs font-semibold text-white hover:bg-ocean-700"
                >
                  Send
                </button>
              </div>
            </form>
          )}
        </div>

        <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
          {formatTime(message.timestamp)}
        </p>
      </div>
    </div>
  );
}
