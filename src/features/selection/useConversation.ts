import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { publicApi as api } from '../../lib/api';
import type { components } from '@fuzuki/api-client/public';
import {
  activeConversation,
  conversationReducer,
  emptyHistory,
  newConversation,
  type ConversationState,
} from './conversation-state';
import {
  boundHistory,
  decodeHistory,
  HISTORY_KEY,
  DRAFT_KEY,
  loadHistory,
  mergeHistories,
  saveDrafts,
  saveHistory,
} from './history-storage';


type ChatInput = components['schemas']['SelectionChatInput'];

export function useConversation(
  releaseId: string,
  locale: components['schemas']['Locale'],
  initialQuestion: string,
) {
  const [loaded] = useState(() => {
    const loaded = (() => {
      try {
        return loadHistory(localStorage);
      } catch {
        return {
          history: emptyHistory(),
          drafts: {} as Record<string, string>,
          notice: 'unavailable',
        };
      }
    })();
    if (!initialQuestion) return loaded;
    const current = activeConversation(loaded.history);
    if (
      loaded.drafts[current.id] === initialQuestion ||
      current.messages.some((item) => item.role === 'user' && item.content === initialQuestion)
    )
      return loaded;
    const conversation = newConversation();
    return {
      ...loaded,
      history: {
        ...loaded.history,
        activeId: conversation.id,
        conversations: [conversation, ...loaded.history.conversations],
      },
      drafts: { ...loaded.drafts, [conversation.id]: initialQuestion },
    };
  });
  const [state, dispatch] = useReducer(
    (previous: ConversationState, action: Parameters<typeof conversationReducer>[1]) => {
      const next = conversationReducer(previous, action);
      return next.history === previous.history
        ? next
        : { ...next, history: boundHistory(next.history) };
    },
    { history: loaded.history, drafts: loaded.drafts, request: { status: 'idle' } },
  );
  const [storageError, setStorageError] = useState(false);
  const latest = useRef(state);
  const controller = useRef<AbortController | null>(null);
  const persistedDrafts = useRef(loaded.drafts);
  latest.current = state;

  // ──────────────────── 持久化与跨标签协调 ────────────────────

  const flushDraft = useCallback(() => {
    const current = latest.current;
    const drafts =
      current.request.status === 'pending'
        ? { ...current.drafts, [current.request.conversationId]: current.request.question }
        : current.drafts;
    try {
      saveHistory(localStorage, current.history);
      const stored = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? '{}') as Record<string, string>;
      for (const [id, text] of Object.entries(drafts)) {
        if (text !== persistedDrafts.current[id]) stored[id] = text;
      }
      const history = decodeHistory(localStorage.getItem(HISTORY_KEY) as string);
      saveDrafts(localStorage, stored, history);
      persistedDrafts.current = drafts;
    } catch {
      setStorageError(true);
    }
  }, []);
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        saveHistory(localStorage, state.history);
      } catch {
        setStorageError(true);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [state.history]);
  useEffect(() => {
    const timer = setTimeout(flushDraft, 300);
    return () => clearTimeout(timer);
  }, [state.drafts, flushDraft]);
  useEffect(() => {
    const merge = (event: StorageEvent) => {
      if (event.key === DRAFT_KEY && event.newValue) {
        try {
          const incoming = JSON.parse(event.newValue) as Record<string, string>;
          const current = latest.current;
          const drafts: Record<string, string> = {};
          for (const item of current.history.conversations) {
            drafts[item.id] =
              current.drafts[item.id] !== persistedDrafts.current[item.id]
                ? (current.drafts[item.id] ?? '')
                : (incoming[item.id] ?? '');
          }
          persistedDrafts.current = incoming;
          dispatch({ type: 'draftsMerged', drafts });
        } catch {
          setStorageError(true);
        }
        return;
      }
      if (event.key !== HISTORY_KEY || !event.newValue) return;
      try {
        const history = mergeHistories(latest.current.history, decodeHistory(event.newValue));
        const request = latest.current.request;
        if (
          request.status === 'pending' &&
          !history.conversations.some((item) => item.id === request.conversationId)
        )
          controller.current?.abort();
        dispatch({ type: 'historyMerged', history });
      } catch {
        setStorageError(true);
      }
    };
    const leaving = () => {
      flushDraft();
      controller.current?.abort();
    };
    window.addEventListener('storage', merge);
    window.addEventListener('pagehide', leaving);
    return () => {
      leaving();
      window.removeEventListener('storage', merge);
      window.removeEventListener('pagehide', leaving);
    };
  }, [flushDraft]);

  // ──────────────────── 请求资源与显式会话动作 ────────────────────

  const cancel = () => {
    controller.current?.abort();
    controller.current = null;
    dispatch({ type: 'requestCancelled' });
    flushDraft();
  };
  const switchConversation = (id: string) => {
    cancel();
    dispatch({ type: 'conversationSelected', conversationId: id });
    try {
      saveHistory(localStorage, { ...latest.current.history, activeId: id }, true);
    } catch {
      setStorageError(true);
    }
  };
  const createConversation = () => {
    cancel();
    dispatch({ type: 'conversationCreated', conversation: newConversation() });
  };
  const deleteConversation = (id: string) => {
    cancel();
    dispatch({
      type: 'conversationDeleted',
      conversationId: id,
      replacement: newConversation(),
      now: Date.now(),
    });
  };
  const clearHistory = () => {
    cancel();
    const now = Date.now();
    dispatch({ type: 'historyCleared', conversation: newConversation(now + 1), now });
  };
  const send = async (question: string) => {
    const current = latest.current;
    const text = question.trim();
    if (!text || current.request.status === 'pending') return;
    const conversation = activeConversation(current.history);
    const last = conversation.messages.at(-1);
    const retry = last?.role === 'user' && last.content === text;
    const previousMessages = retry ? conversation.messages.slice(0, -1) : conversation.messages;
    const history: NonNullable<ChatInput['history']> = previousMessages
      .flatMap((message): NonNullable<ChatInput['history']> => {
        if (message.role === 'user') return [{ role: 'user', content: message.content }];
        if (message.role === 'assistant')
          return [
            { role: 'assistant', content: message.response.decision.followupQuestions[0] ?? '' },
          ];
        if (message.role === 'legacy')
          return [{ role: 'assistant', content: message.followupQuestion ?? '' }];
        return [];
      })
      .slice(-32);
    const requestId = crypto.randomUUID();
    const handle = new AbortController();
    controller.current = handle;
    flushDraft();
    dispatch({
      type: 'requestStarted',
      conversationId: conversation.id,
      requestId,
      question: text,
      now: Date.now(),
      retry,
    });
    const timeout = setTimeout(() => {
      dispatch({
        type: 'requestFailed',
        conversationId: conversation.id,
        requestId,
        error:
          locale === 'en'
            ? 'The request timed out. Your question is retained.'
            : '本次请求超时，问题已保留，可重试。',
      });
      handle.abort();
    }, 45000);
    try {
      const result = await api.POST('/public/selection/chat', {
        body: { releaseId, locale, brand: conversation.brand, message: text, history },
        signal: handle.signal,
      });
      if (handle.signal.aborted) return;
      if (!result.data) {
        dispatch({
          type: 'requestFailed',
          conversationId: conversation.id,
          requestId,
          error: result.error.message + ' · ' + result.error.requestId,
        });
        return;
      }
      dispatch({
        type: 'requestSucceeded',
        conversationId: conversation.id,
        requestId,
        response: result.data,
        now: Date.now(),
      });
    } catch {
      if (!handle.signal.aborted)
        dispatch({
          type: 'requestFailed',
          conversationId: conversation.id,
          requestId,
          error:
            locale === 'en'
              ? 'Connection failed. Your question is retained.'
              : '连接失败，问题已保留，可重试。',
        });
    } finally {
      clearTimeout(timeout);
      if (controller.current === handle) controller.current = null;
    }
  };
  return {
    state,
    conversation: activeConversation(state.history),
    dispatch,
    send,
    cancel,
    switchConversation,
    createConversation,
    deleteConversation,
    clearHistory,
    flushDraft,
    storageError,
    historyNotice: loaded.notice,
  };
}
