import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../services/api';
import { STORAGE_KEYS, WELCOME_MESSAGE } from '../utils/constants';

const ChatContext = createContext(null);

function createId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function createWelcomeMessage() {
  return {
    id: createId(),
    role: 'assistant',
    content: WELCOME_MESSAGE,
    timestamp: new Date().toISOString(),
    isWelcome: true,
  };
}

function createEmptyConversation(title = 'New Travel Chat') {
  const now = new Date().toISOString();
  return {
    id: createId(),
    title,
    createdAt: now,
    updatedAt: now,
    messages: [createWelcomeMessage()],
  };
}

function deriveTitleFromQuestion(text) {
  const trimmed = text.trim();
  return trimmed.length > 48 ? `${trimmed.slice(0, 48)}...` : trimmed;
}

export function ChatProvider({ children }) {
  const [storageWarning, setStorageWarning] = useState(null);

  const [privacyMode, setPrivacyModeState] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.PRIVACY_MODE) === 'true';
    } catch {
      return false;
    }
  });

  const [conversations, setConversations] = useState(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.CHAT_HISTORY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch {
      // Fall back to clean in-memory state if localStorage is blocked or corrupted
    }
    return [createEmptyConversation()];
  });

  const [activeConversationId, setActiveConversationId] = useState(() => conversations[0]?.id);
  const [isSending, setIsSending] = useState(false);

  // Sync ordinary conversations to localStorage ONLY when Privacy Mode is OFF
  useEffect(() => {
    if (privacyMode) return;
    try {
      const persistentConvs = conversations.filter((c) => !c.isPrivateSession);
      if (persistentConvs.length > 0) {
        localStorage.setItem(STORAGE_KEYS.CHAT_HISTORY, JSON.stringify(persistentConvs));
      } else {
        localStorage.removeItem(STORAGE_KEYS.CHAT_HISTORY);
      }
      setStorageWarning(null);
    } catch {
      setStorageWarning(
        'Browser local storage is restricted or full. Chat history will remain available for this tab session only.'
      );
    }
  }, [conversations, privacyMode]);

  const setPrivacyMode = useCallback((enabled) => {
    setPrivacyModeState(enabled);
    try {
      localStorage.setItem(STORAGE_KEYS.PRIVACY_MODE, String(enabled));
    } catch {
      // Ignore storage error
    }
    if (enabled) {
      // Start a clean ephemeral session that is never persisted to localStorage
      const privateConv = {
        ...createEmptyConversation('Private Session'),
        isPrivateSession: true,
      };
      setConversations((prev) => [privateConv, ...prev.filter((c) => !c.isPrivateSession)]);
      setActiveConversationId(privateConv.id);
    } else {
      setConversations((prev) => {
        const nonPrivate = prev.filter((c) => !c.isPrivateSession);
        if (nonPrivate.length > 0) {
          setActiveConversationId(nonPrivate[0].id);
          return nonPrivate;
        }
        const fresh = createEmptyConversation();
        setActiveConversationId(fresh.id);
        return [fresh];
      });
    }
  }, []);

  const activeConversation =
    conversations.find((c) => c.id === activeConversationId) || conversations[0];

  const startNewChat = useCallback(() => {
    const fresh = {
      ...createEmptyConversation(privacyMode ? 'Private Session' : 'New Travel Chat'),
      isPrivateSession: privacyMode,
    };
    setConversations((prev) => [fresh, ...prev]);
    setActiveConversationId(fresh.id);
    return fresh.id;
  }, [privacyMode]);

  const selectConversation = useCallback((id) => {
    setActiveConversationId(id);
  }, []);

  const renameConversation = useCallback((id, newTitle) => {
    const cleaned = newTitle.trim();
    if (!cleaned) return;
    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, title: cleaned } : c))
    );
  }, []);

  const deleteConversation = useCallback(
    (id) => {
      setConversations((prev) => {
        const remaining = prev.filter((c) => c.id !== id);
        if (remaining.length === 0) {
          const fresh = {
            ...createEmptyConversation(privacyMode ? 'Private Session' : 'New Travel Chat'),
            isPrivateSession: privacyMode,
          };
          setActiveConversationId(fresh.id);
          return [fresh];
        }
        if (id === activeConversationId) {
          setActiveConversationId(remaining[0].id);
        }
        return remaining;
      });
    },
    [activeConversationId, privacyMode]
  );

  const clearAllHistory = useCallback(() => {
    try {
      localStorage.removeItem(STORAGE_KEYS.CHAT_HISTORY);
    } catch {
      // Ignore
    }
    const fresh = {
      ...createEmptyConversation(privacyMode ? 'Private Session' : 'New Travel Chat'),
      isPrivateSession: privacyMode,
    };
    setConversations([fresh]);
    setActiveConversationId(fresh.id);
  }, [privacyMode]);

  const sendMessage = useCallback(
    async (rawText, targetConversationId = null) => {
      const text = rawText.trim();
      if (!text || isSending) return;

      const convId = targetConversationId || activeConversation?.id;
      if (!convId) return;

      const userMsgId = createId();
      const now = new Date().toISOString();

      const userMessage = {
        id: userMsgId,
        role: 'user',
        content: text,
        timestamp: now,
      };

      setConversations((prev) =>
        prev.map((conv) => {
          if (conv.id !== convId) return conv;
          const isDefaultTitle =
            conv.title === 'New Travel Chat' || conv.title === 'Private Session';
          return {
            ...conv,
            title: isDefaultTitle && !privacyMode ? deriveTitleFromQuestion(text) : conv.title,
            updatedAt: now,
            messages: [...conv.messages, userMessage],
          };
        })
      );

      setIsSending(true);
      try {
        const response = await api.sendChat({
          message: text,
          sessionId: privacyMode ? null : convId,
          privacyMode,
        });

        const assistantMessage = {
          id: createId(),
          role: 'assistant',
          content: response.answer,
          timestamp: new Date().toISOString(),
          meta: response,
          feedbackGiven: null,
        };

        setConversations((prev) =>
          prev.map((conv) =>
            conv.id === convId
              ? {
                  ...conv,
                  updatedAt: new Date().toISOString(),
                  messages: [...conv.messages, assistantMessage],
                }
              : conv
          )
        );
      } catch (err) {
        const errorMessage = {
          id: createId(),
          role: 'assistant',
          isError: true,
          retryText: text,
          content: err.message || 'Unable to process your question right now.',
          timestamp: new Date().toISOString(),
        };

        setConversations((prev) =>
          prev.map((conv) =>
            conv.id === convId
              ? {
                  ...conv,
                  updatedAt: new Date().toISOString(),
                  messages: [...conv.messages, errorMessage],
                }
              : conv
          )
        );
      } finally {
        setIsSending(false);
      }
    },
    [activeConversation?.id, isSending, privacyMode]
  );

  const retryFailedMessage = useCallback(
    async (convId, errorMsgId, retryText) => {
      setConversations((prev) =>
        prev.map((c) =>
          c.id === convId
            ? { ...c, messages: c.messages.filter((m) => m.id !== errorMsgId) }
            : c
        )
      );
      await sendMessage(retryText, convId);
    },
    [sendMessage]
  );

  const markMessageFeedback = useCallback((convId, msgId, rating) => {
    setConversations((prev) =>
      prev.map((conv) =>
        conv.id === convId
          ? {
              ...conv,
              messages: conv.messages.map((m) =>
                m.id === msgId ? { ...m, feedbackGiven: rating } : m
              ),
            }
          : conv
      )
    );
  }, []);

  return (
    <ChatContext.Provider
      value={{
        conversations: privacyMode
          ? conversations.filter((c) => c.isPrivateSession)
          : conversations.filter((c) => !c.isPrivateSession),
        activeConversation,
        privacyMode,
        isSending,
        storageWarning,
        setPrivacyMode,
        startNewChat,
        selectConversation,
        renameConversation,
        deleteConversation,
        clearAllHistory,
        sendMessage,
        retryFailedMessage,
        markMessageFeedback,
      }}
    >
      {children}
    </ChatContext.Provider>
  );
}

export function useChat() {
  const ctx = useContext(ChatContext);
  if (!ctx) throw new Error('useChat must be used inside ChatProvider');
  return ctx;
}
