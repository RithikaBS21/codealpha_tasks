import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Eraser,
  Menu,
  Mic,
  MicOff,
  Plus,
  Send,
  Shield,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { ChatMessageBubble } from '../components/ChatMessageBubble';
import { useChat } from '../context/ChatContext';
import { api } from '../services/api';
import { CATEGORY_META, POPULAR_STARTER_QUESTIONS } from '../utils/constants';
import {
  getAvailableEnglishVoices,
  getSpeechRecognitionConstructor,
  isSpeechRecognitionSupported,
  isSpeechSynthesisSupported,
  speakText,
  stopSpeaking,
} from '../utils/speech';

export function AssistantPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    conversations,
    activeConversation,
    privacyMode,
    isSending,
    storageWarning,
    setPrivacyMode,
    startNewChat,
    selectConversation,
    clearAllHistory,
    sendMessage,
    retryFailedMessage,
    markMessageFeedback,
  } = useChat();

  const [input, setInput] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [suggestions, setSuggestions] = useState([]);
  const [isListening, setIsListening] = useState(false);
  const [speechError, setSpeechError] = useState('');
  const [speakingMsgId, setSpeakingMsgId] = useState(null);
  const [voices, setVoices] = useState([]);
  const [selectedVoiceURI, setSelectedVoiceURI] = useState('');
  const [feedbackNotice, setFeedbackNotice] = useState('');

  const messagesEndRef = useRef(null);
  const recognitionRef = useRef(null);
  const consumedQueryRef = useRef('');

  const speechInputSupported = isSpeechRecognitionSupported();
  const ttsSupported = isSpeechSynthesisSupported();

  useEffect(() => {
    document.title = 'AI Assistant | TravelMate AI';
  }, []);

  // Load TTS voices
  useEffect(() => {
    if (!ttsSupported) return;
    const loadVoices = () => {
      const list = getAvailableEnglishVoices();
      setVoices(list);
      if (list.length > 0 && !selectedVoiceURI) {
        setSelectedVoiceURI(list[0].voiceURI);
      }
    };
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
    return () => {
      stopSpeaking();
    };
  }, [ttsSupported, selectedVoiceURI]);

  // Load category suggestions from backend
  useEffect(() => {
    let active = true;
    api
      .getSuggestions(selectedCategory, 6)
      .then((res) => {
        if (active) setSuggestions(res.suggestions || []);
      })
      .catch(() => {
        if (active) {
          setSuggestions(
            POPULAR_STARTER_QUESTIONS.map((q, idx) => ({
              id: `starter-${idx}`,
              question: q,
              category: 'Popular',
            }))
          );
        }
      });
    return () => {
      active = false;
    };
  }, [selectedCategory]);

  // Handle incoming ?q= parameter from Explore FAQs or Home Page
  useEffect(() => {
    const q = searchParams.get('q');
    if (q && q.trim() && consumedQueryRef.current !== q) {
      consumedQueryRef.current = q;
      setSearchParams({}, { replace: true });
      sendMessage(q.trim());
    }
  }, [searchParams, setSearchParams, sendMessage]);

  // Auto-scroll to latest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeConversation?.messages?.length, isSending]);

  const handleSend = async (e) => {
    e?.preventDefault();
    if (!input.trim() || isSending) return;
    const text = input;
    setInput('');
    await sendMessage(text);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleToggleVoiceInput = () => {
    setSpeechError('');
    if (!speechInputSupported) {
      setSpeechError('Speech recognition is not supported in this browser. Please type your question.');
      return;
    }

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    const Recognition = getSpeechRecognitionConstructor();
    const recognition = new Recognition();
    recognition.lang = 'en-IN';
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => setIsListening(true);
    recognition.onresult = (event) => {
      let transcript = '';
      for (let i = 0; i < event.results.length; i += 1) {
        transcript += event.results[i][0].transcript;
      }
      // Put recognized text in input box so user can review/edit before submitting
      setInput(transcript.trim());
    };
    recognition.onerror = (event) => {
      setIsListening(false);
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setSpeechError(
          'Microphone permission was denied. Enable microphone access in browser settings or type your question.'
        );
      } else if (event.error === 'no-speech') {
        setSpeechError('No speech was detected. Please try again or type your question.');
      } else {
        setSpeechError(`Voice recognition unavailable (${event.error}). You can continue typing normally.`);
      }
    };
    recognition.onend = () => setIsListening(false);

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      setIsListening(false);
      setSpeechError('Could not start microphone recording. Check browser permissions.');
    }
  };

  const handleToggleSpeak = (msgId, content) => {
    if (speakingMsgId === msgId) {
      stopSpeaking();
      setSpeakingMsgId(null);
      return;
    }
    speakText(content, {
      voiceURI: selectedVoiceURI,
      onStart: () => setSpeakingMsgId(msgId),
      onEnd: () => setSpeakingMsgId(null),
      onError: () => setSpeakingMsgId(null),
    });
  };

  const handleFeedback = async (msgId, faqId, rating, comment = null) => {
    markMessageFeedback(activeConversation.id, msgId, rating);
    try {
      const res = await api.submitFeedback({
        faqId,
        rating,
        comment,
        privacyMode,
      });
      setFeedbackNotice(res.message);
      setTimeout(() => setFeedbackNotice(''), 3000);
    } catch {
      setFeedbackNotice('Could not reach server to save feedback.');
      setTimeout(() => setFeedbackNotice(''), 3000);
    }
  };

  const sidebarContent = (
    <div className="flex h-full flex-col gap-4 p-4">
      <button
        type="button"
        onClick={() => {
          startNewChat();
          setSidebarOpen(false);
        }}
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-ocean px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-ocean-700"
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
        New Chat
      </button>

      {/* Privacy Mode Switch */}
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-navy-950">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-xs font-bold text-navy dark:text-white">
            {privacyMode ? (
              <ShieldCheck className="h-4 w-4 text-teal-600 dark:text-teal-400" aria-hidden="true" />
            ) : (
              <Shield className="h-4 w-4 text-slate-500" aria-hidden="true" />
            )}
            Privacy Mode
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={privacyMode}
            onClick={() => setPrivacyMode(!privacyMode)}
            className={[
              'relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors',
              privacyMode ? 'bg-teal-600' : 'bg-slate-300 dark:bg-slate-700',
            ].join(' ')}
          >
            <span className="visually-hidden">Toggle Privacy Mode</span>
            <span
              className={[
                'pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow transition-transform',
                privacyMode ? 'translate-x-5' : 'translate-x-0',
              ].join(' ')}
            />
          </button>
        </div>
        <p className="mt-2 text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
          {privacyMode
            ? 'Active: No chat history, logs, feedback, or unanswered questions are saved. Queries are still sent to the TravelMate backend for NLP matching.'
            : 'Off: Chats are saved only in your browser local storage.'}
        </p>
      </div>

      {/* Chat History List */}
      <div className="flex-1 overflow-y-auto">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Conversations
          </h2>
          {!privacyMode && conversations.length > 0 && (
            <button
              type="button"
              onClick={clearAllHistory}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-600 hover:underline dark:text-rose-400"
            >
              <Trash2 className="h-3 w-3" aria-hidden="true" />
              Clear
            </button>
          )}
        </div>
        <ul className="space-y-1">
          {conversations.map((conv) => {
            const active = conv.id === activeConversation?.id;
            return (
              <li key={conv.id}>
                <button
                  type="button"
                  onClick={() => {
                    selectConversation(conv.id);
                    setSidebarOpen(false);
                  }}
                  className={[
                    'w-full truncate rounded-lg px-3 py-2 text-left text-xs font-medium transition',
                    active
                      ? 'bg-ocean/10 text-ocean font-semibold dark:bg-ocean/25 dark:text-skyaccent'
                      : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-navy-800',
                  ].join(' ')}
                >
                  {conv.title}
                </button>
              </li>
            );
          })}
        </ul>

        {/* Travel Category Prompts */}
        <div className="mt-5">
          <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Prompt Topics
          </h2>
          <label htmlFor="sidebar-category" className="visually-hidden">
            Filter suggested questions by travel category
          </label>
          <select
            id="sidebar-category"
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-navy-900 dark:text-slate-200"
          >
            <option value="All">All Travel Categories</option>
            {Object.keys(CATEGORY_META).map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );

  return (
    <div className="mx-auto flex h-[calc(100dvh-65px)] max-w-7xl overflow-hidden">
      {/* Desktop Left Sidebar */}
      <aside
        aria-label="Chat Controls"
        className="hidden w-72 shrink-0 border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-navy-900 lg:block"
      >
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-navy/50"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-white shadow-2xl dark:bg-navy-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
              <span className="text-sm font-bold text-navy dark:text-white">Assistant Menu</span>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                aria-label="Close sidebar"
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-navy-800"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Chat Area */}
      <div className="flex flex-1 flex-col bg-[#F8FAFC] dark:bg-[#071324]">
        {/* Chat Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-navy-900">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open conversations sidebar"
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 lg:hidden"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>
            <div>
              <h1 className="text-sm font-bold text-navy dark:text-white sm:text-base">
                TravelMate AI Assistant
              </h1>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                TF-IDF + Cosine Similarity FAQ Retrieval
              </p>
            </div>
          </div>

          {ttsSupported && voices.length > 0 && (
            <div className="flex items-center gap-2">
              <label htmlFor="tts-voice" className="hidden text-xs text-slate-500 dark:text-slate-400 sm:inline">
                Voice:
              </label>
              <select
                id="tts-voice"
                value={selectedVoiceURI}
                onChange={(e) => setSelectedVoiceURI(e.target.value)}
                className="max-w-[160px] rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 dark:border-slate-700 dark:bg-navy-950 dark:text-slate-200"
              >
                {voices.slice(0, 12).map((v) => (
                  <option key={v.voiceURI} value={v.voiceURI}>
                    {v.name} ({v.lang})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Notices */}
        {(storageWarning || feedbackNotice || speechError) && (
          <div className="space-y-1 px-4 pt-2">
            {storageWarning && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                {storageWarning}
              </div>
            )}
            {speechError && (
              <div role="alert" className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                {speechError}
              </div>
            )}
            {feedbackNotice && (
              <div aria-live="polite" className="rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs text-teal-800 dark:border-teal-900 dark:bg-teal-950/40 dark:text-teal-200">
                {feedbackNotice}
              </div>
            )}
          </div>
        )}

        {/* Messages Feed */}
        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-5 sm:px-6">
          {activeConversation?.messages?.map((msg) => (
            <ChatMessageBubble
              key={msg.id}
              message={msg}
              isSpeaking={speakingMsgId === msg.id}
              onToggleSpeak={handleToggleSpeak}
              onCopy={(text) => navigator.clipboard?.writeText(text)}
              onFeedback={handleFeedback}
              onSelectSuggestion={(q) => sendMessage(q)}
              onRetry={(errorMsgId, retryText) =>
                retryFailedMessage(activeConversation.id, errorMsgId, retryText)
              }
              privacyMode={privacyMode}
            />
          ))}

          {/* Starter Suggestions when conversation has only welcome message */}
          {activeConversation?.messages?.length <= 1 && suggestions.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-navy-900">
              <p className="flex items-center gap-1.5 text-xs font-bold text-navy dark:text-white">
                <Sparkles className="h-3.5 w-3.5 text-ocean dark:text-skyaccent" aria-hidden="true" />
                Suggested Travel Questions ({selectedCategory})
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {suggestions.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => sendMessage(s.question)}
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-left text-xs font-medium text-slate-700 transition hover:border-ocean hover:bg-ocean/5 hover:text-ocean dark:border-slate-700 dark:bg-navy-950 dark:text-slate-200 dark:hover:border-skyaccent"
                  >
                    {s.question}
                  </button>
                ))}
              </div>
            </div>
          )}

          {isSending && (
            <div className="flex justify-start" aria-live="polite">
              <div className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs font-medium text-slate-600 shadow-card dark:border-slate-800 dark:bg-navy-900 dark:text-slate-300">
                <span className="h-2 w-2 animate-pulse rounded-full bg-ocean" />
                Analysing question with NLP &amp; cosine similarity...
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Bottom Input Area */}
        <div className="border-t border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-navy-900 sm:px-6">
          <form onSubmit={handleSend} className="mx-auto max-w-4xl">
            <div className="flex items-end gap-2 rounded-2xl border border-slate-300 bg-[#F8FAFC] p-2 focus-within:border-ocean dark:border-slate-700 dark:bg-navy-950">
              <label htmlFor="chat-input" className="visually-hidden">
                Ask a travel question
              </label>
              <textarea
                id="chat-input"
                rows={2}
                maxLength={500}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask a travel question (e.g., What is a transit visa?)..."
                className="max-h-36 flex-1 resize-none bg-transparent px-2 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-white"
              />

              <div className="flex items-center gap-1.5">
                {input && (
                  <button
                    type="button"
                    onClick={() => setInput('')}
                    aria-label="Clear input"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-200 dark:text-slate-400 dark:hover:bg-navy-800"
                  >
                    <Eraser className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleToggleVoiceInput}
                  aria-label={isListening ? 'Stop voice recording' : 'Start voice input'}
                  aria-pressed={isListening}
                  className={[
                    'inline-flex h-9 w-9 items-center justify-center rounded-xl transition',
                    isListening
                      ? 'bg-rose-600 text-white animate-pulse'
                      : speechInputSupported
                        ? 'text-slate-600 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-navy-800'
                        : 'text-slate-400 opacity-60',
                  ].join(' ')}
                >
                  {isListening ? (
                    <MicOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Mic className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>

                <button
                  type="submit"
                  disabled={!input.trim() || isSending}
                  aria-label="Send question"
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-ocean px-4 text-xs font-semibold text-white transition hover:bg-ocean-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Send</span>
                </button>
              </div>
            </div>

            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
              <span>
                Enter to send • Shift + Enter for new line
                {isListening && ' • Listening (review text before sending)...'}
              </span>
              <span>
                {speechInputSupported
                  ? 'Browser voice input uses browser-provider speech services and may require internet.'
                  : 'Voice input unavailable in this browser; text chat works fully offline/locally.'}{' '}
                ({input.length}/500)
              </span>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
