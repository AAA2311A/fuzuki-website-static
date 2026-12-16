import type { components } from '@fuzuki/api-client/public';

export type SelectionResponse = components['schemas']['SelectionChatResponse'];
export type LegacySource = {
  id: string;
  title: string;
  url?: string;
  excerpt?: string;
  page?: string | number;
};
export type Message =
  | { id: string; role: 'user'; content: string }
  | { id: string; role: 'assistant'; response: SelectionResponse }
  | {
      id: string;
      role: 'legacy';
      content: string;
      sources: LegacySource[];
      followupQuestion?: string;
    };
export type Conversation = {
  id: string;
  brand: string;
  createdAt: number;
  updatedAt: number;
  messages: Message[];
};
export type History = {
  version: 2;
  activeId: string;
  conversations: Conversation[];
  deleted: Record<string, number>;
  clearedAt: number;
};
export type RequestState =
  | { status: 'idle' }
  | {
      status: 'pending';
      conversationId: string;
      requestId: string;
      messageId: string;
      question: string;
    }
  | { status: 'failed'; conversationId: string; question: string; error: string };
export type ConversationState = {
  history: History;
  drafts: Record<string, string>;
  request: RequestState;
};
export type Action =
  | { type: 'draftChanged'; text: string; now?: number }
  | { type: 'draftsMerged'; drafts: Record<string, string> }
  | { type: 'brandChanged'; brand: string; now: number }
  | { type: 'conversationCreated'; conversation: Conversation }
  | { type: 'conversationSelected'; conversationId: string }
  | { type: 'conversationDeleted'; conversationId: string; replacement: Conversation; now: number }
  | { type: 'historyMerged'; history: History }
  | { type: 'historyCleared'; conversation: Conversation; now: number }
  | {
      type: 'requestStarted';
      conversationId: string;
      requestId: string;
      question: string;
      now: number;
      retry: boolean;
    }
  | {
      type: 'requestSucceeded';
      conversationId: string;
      requestId: string;
      response: SelectionResponse;
      now: number;
    }
  | { type: 'requestFailed'; conversationId: string; requestId: string; error: string }
  | { type: 'requestCancelled' };

export function newConversation(now = Date.now()): Conversation {
  return { id: crypto.randomUUID(), brand: 'all', createdAt: now, updatedAt: now, messages: [] };
}
export function emptyHistory(): History {
  const conversation = newConversation();
  return {
    version: 2,
    activeId: conversation.id,
    conversations: [conversation],
    deleted: {},
    clearedAt: 0,
  };
}
export function activeConversation(history: History): Conversation {
  const conversation = history.conversations.find((item) => item.id === history.activeId);
  if (!conversation) throw new Error('Active conversation is missing');
  return conversation;
}
export function conversationTitle(conversation: Conversation): string {
  return (
    conversation.messages.find((message) => message.role === 'user')?.content.slice(0, 48) ?? ''
  );
}

// ──────────────────── 会话与请求状态转换 ────────────────────

export function conversationReducer(state: ConversationState, action: Action): ConversationState {
  const update = (change: (conversation: Conversation) => Conversation): History => ({
    ...state.history,
    conversations: state.history.conversations.map((conversation) =>
      conversation.id === state.history.activeId ? change(conversation) : conversation,
    ),
  });
  switch (action.type) {
    case 'draftChanged':
      if (state.drafts[state.history.activeId] === action.text) return state;
      return {
        ...state,
        history: update((conversation) => ({
          ...conversation,
          updatedAt: action.now ?? Date.now(),
        })),
        drafts: { ...state.drafts, [state.history.activeId]: action.text },
      };
    case 'draftsMerged':
      if (
        Object.keys(state.drafts).length === Object.keys(action.drafts).length &&
        Object.entries(action.drafts).every(([id, text]) => state.drafts[id] === text)
      )
        return state;
      return { ...state, drafts: action.drafts };
    case 'brandChanged':
      return {
        ...state,
        history: update((conversation) => ({
          ...conversation,
          brand: action.brand,
          updatedAt: action.now,
        })),
      };
    case 'conversationCreated':
      return {
        ...state,
        history: {
          ...state.history,
          activeId: action.conversation.id,
          conversations: [action.conversation, ...state.history.conversations],
        },
        request: { status: 'idle' },
      };
    case 'conversationSelected':
      return {
        ...state,
        history: { ...state.history, activeId: action.conversationId },
        request: { status: 'idle' },
      };
    case 'conversationDeleted': {
      const conversations = state.history.conversations.filter(
        (item) => item.id !== action.conversationId,
      );
      const activeId =
        state.history.activeId === action.conversationId
          ? (conversations[0]?.id ?? action.replacement.id)
          : state.history.activeId;
      return {
        ...state,
        history: {
          ...state.history,
          activeId,
          conversations: conversations.length ? conversations : [action.replacement],
          deleted: { ...state.history.deleted, [action.conversationId]: action.now },
        },
        request: { status: 'idle' },
      };
    }
    case 'historyMerged': {
      const request = state.request;
      if (request.status === 'pending') {
        if (action.history.deleted[request.conversationId])
          return { ...state, history: action.history, request: { status: 'idle' } };
        const branches = action.history.conversations.filter((item) =>
          item.messages.some((message) => message.id === request.messageId),
        );
        let branch =
          branches.find(
            (item) =>
              item.id === request.conversationId && item.messages.at(-1)?.id === request.messageId,
          ) ?? branches.find((item) => item.messages.at(-1)?.id === request.messageId);
        let history = action.history;
        if (!branch && branches.length) {
          const pending = state.history.conversations.find(
            (item) => item.id === request.conversationId,
          ) as Conversation;
          branch = { ...pending, id: `${pending.id}:request:${request.requestId}` };
          history = { ...history, conversations: [...history.conversations, branch] };
        }
        return {
          ...state,
          history: branch ? { ...history, activeId: branch.id } : history,
          drafts:
            branch && branch.id !== request.conversationId
              ? { ...state.drafts, [branch.id]: state.drafts[request.conversationId] ?? '' }
              : state.drafts,
          request: branch ? { ...request, conversationId: branch.id } : { status: 'idle' },
        };
      }
      return {
        ...state,
        history: action.history,
        request:
          request.status !== 'idle' &&
          !action.history.conversations.some((item) => item.id === request.conversationId)
            ? { status: 'idle' }
            : request,
      };
    }
    case 'historyCleared':
      return {
        history: {
          version: 2,
          activeId: action.conversation.id,
          conversations: [action.conversation],
          deleted: state.history.deleted,
          clearedAt: action.now,
        },
        drafts: {},
        request: { status: 'idle' },
      };
    case 'requestStarted':
      return {
        ...state,
        history: update((conversation) => ({
          ...conversation,
          updatedAt: action.now,
          messages: action.retry
            ? conversation.messages
            : [
                ...conversation.messages,
                { id: action.requestId, role: 'user', content: action.question },
              ],
        })),
        drafts: { ...state.drafts, [action.conversationId]: '' },
        request: {
          status: 'pending',
          conversationId: action.conversationId,
          requestId: action.requestId,
          messageId: action.retry
            ? (activeConversation(state.history).messages.at(-1) as Message).id
            : action.requestId,
          question: action.question,
        },
      };
    case 'requestSucceeded':
      if (
        state.request.status !== 'pending' ||
        state.request.requestId !== action.requestId ||
        state.history.activeId !== state.request.conversationId ||
        activeConversation(state.history).messages.at(-1)?.id !== state.request.messageId
      )
        return state;
      return {
        ...state,
        history: update((conversation) => ({
          ...conversation,
          updatedAt: action.now,
          messages: [
            ...conversation.messages,
            { id: action.requestId + '-answer', role: 'assistant', response: action.response },
          ],
        })),
        request: { status: 'idle' },
      };
    case 'requestFailed':
      if (state.request.status !== 'pending' || state.request.requestId !== action.requestId)
        return state;
      return {
        ...state,
        drafts: { ...state.drafts, [state.request.conversationId]: state.request.question },
        request: {
          status: 'failed',
          conversationId: state.request.conversationId,
          question: state.request.question,
          error: action.error,
        },
      };
    case 'requestCancelled':
      return state.request.status === 'pending'
        ? {
            ...state,
            drafts: { ...state.drafts, [state.request.conversationId]: state.request.question },
            request: { status: 'idle' },
          }
        : state;
  }
}
