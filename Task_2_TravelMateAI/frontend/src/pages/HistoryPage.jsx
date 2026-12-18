import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Check,
  Download,
  ExternalLink,
  Pencil,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { useChat } from '../context/ChatContext';

export function HistoryPage() {
  const navigate = useNavigate();
  const {
    conversations,
    privacyMode,
    storageWarning,
    selectConversation,
    renameConversation,
    deleteConversation,
    clearAllHistory,
  } = useChat();

  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const confirmDialogRef = useRef(null);

  useEffect(() => {
    document.title = 'Chat History | TravelMate AI';
  }, []);

  const filtered = conversations.filter((conv) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      conv.title.toLowerCase().includes(q) ||
      conv.messages.some((m) => m.content.toLowerCase().includes(q))
    );
  });

  const handleExportTxt = (conv) => {
    const lines = [
      `TravelMate AI Conversation Export`,
      `Title: ${conv.title}`,
      `Updated: ${new Date(conv.updatedAt).toLocaleString()}`,
      `--------------------------------------------------`,
      '',
      ...conv.messages.map((m) => {
        const speaker = m.role === 'user' ? 'Traveller' : 'TravelMate AI';
        const time = new Date(m.timestamp).toLocaleTimeString();
        return `[${time}] ${speaker}:\n${m.content}\n`;
      }),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${conv.title.replace(/[^a-z0-9-_]+/gi, '_').slice(0, 40) || 'chat'}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-navy dark:text-white">
            Chat History
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Stored locally in your browser&apos;s storage. Other users cannot view your history.
          </p>
        </div>

        {!privacyMode && conversations.length > 0 && (
          <button
            type="button"
            onClick={() => confirmDialogRef.current?.showModal()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Clear All History
          </button>
        )}
      </div>

      {privacyMode && (
        <div className="mt-6 flex items-start gap-3 rounded-2xl border border-teal-200 bg-teal-50 p-4 text-sm text-teal-900 dark:border-teal-900 dark:bg-teal-950/40 dark:text-teal-200">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-bold">Privacy Mode is enabled</p>
            <p className="mt-0.5 text-xs">
              Conversations in Privacy Mode are kept only in memory for your current session and are
              never written to browser local storage.
            </p>
          </div>
        </div>
      )}

      {storageWarning && (
        <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          {storageWarning}
        </div>
      )}

      <div className="mt-6">
        <search>
          <label htmlFor="history-search" className="visually-hidden">
            Search saved conversations
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="history-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search conversations by title or message content..."
              className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 dark:border-slate-700 dark:bg-navy-900 dark:text-white"
            />
          </div>
        </search>
      </div>

      <div className="mt-6 space-y-3">
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-navy-900">
            <p className="text-sm font-semibold text-navy dark:text-white">
              No matching conversations found.
            </p>
          </div>
        ) : (
          filtered.map((conv) => (
            <div
              key={conv.id}
              className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-navy-900 sm:flex-row sm:items-center"
            >
              <div className="min-w-0 flex-1">
                {editingId === conv.id ? (
                  <form
                    className="flex items-center gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      renameConversation(conv.id, editTitle);
                      setEditingId(null);
                    }}
                  >
                    <label htmlFor={`rename-${conv.id}`} className="visually-hidden">
                      Conversation title
                    </label>
                    <input
                      id={`rename-${conv.id}`}
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="flex-1 rounded-lg border border-ocean px-2.5 py-1 text-sm dark:bg-navy-950"
                      autoFocus
                    />
                    <button
                      type="submit"
                      aria-label="Save title"
                      className="rounded-lg bg-ocean p-1.5 text-white"
                    >
                      <Check className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label="Cancel rename"
                      onClick={() => setEditingId(null)}
                      className="rounded-lg border border-slate-300 p-1.5 text-slate-600 dark:border-slate-700 dark:text-slate-300"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </form>
                ) : (
                  <h2 className="truncate text-base font-bold text-navy dark:text-white">
                    {conv.title}
                  </h2>
                )}
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {new Date(conv.updatedAt).toLocaleString()} • {conv.messages.length} messages
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    selectConversation(conv.id);
                    navigate('/assistant');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-ocean px-3 py-1.5 text-xs font-semibold text-white hover:bg-ocean-700"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  Open
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(conv.id);
                    setEditTitle(conv.title);
                  }}
                  aria-label={`Rename ${conv.title}`}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-navy-800"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  Rename
                </button>
                <button
                  type="button"
                  onClick={() => handleExportTxt(conv)}
                  aria-label={`Export ${conv.title} as text`}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-navy-800"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  Export
                </button>
                <button
                  type="button"
                  onClick={() => deleteConversation(conv.id)}
                  aria-label={`Delete ${conv.title}`}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-400 dark:hover:bg-rose-950/40"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Delete
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Native confirmation modal for clearing all conversations */}
      <dialog
        ref={confirmDialogRef}
        aria-labelledby="clear-history-title"
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl dark:border-slate-700 dark:bg-navy-900 dark:text-slate-100"
      >
        <h1 id="clear-history-title" className="text-lg font-bold text-navy dark:text-white">
          Clear all local chat history?
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
          This permanently removes all saved conversations from your browser&apos;s local storage.
        </p>
        <form method="dialog" className="mt-6 flex justify-end gap-3">
          <button
            value="cancel"
            autoFocus
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-navy-800"
          >
            Cancel
          </button>
          <button
            value="confirm"
            onClick={clearAllHistory}
            className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
          >
            Clear All
          </button>
        </form>
      </dialog>
    </div>
  );
}
