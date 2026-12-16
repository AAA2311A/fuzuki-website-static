import { emptyHistory, type Conversation, type History, type Message } from './conversation-state';

export const HISTORY_KEY = 'fuzuki.selection.history.v2';
export const DRAFT_KEY = 'fuzuki.selection.drafts.v2';
const LEGACY_KEY = 'fuzuki.selection.history.v1';
const TTL = 30 * 86400000;
export function legacyFollowup(content: string): string | undefined {
  const text = content.slice(0, 20000).trim();
  const markers = [
    ...text.matchAll(/(?:^|\n)[\t ]*(?:接下来确认一项：|Next detail to confirm:)[\t ]*\r?\n/g),
  ];
  const marker = markers.at(-1);
  const question = (marker ? text.slice((marker.index ?? 0) + marker[0].length) : text)
    .trim()
    .replace(/^1[.)、]\s*/, '');
  return question.length <= 150 &&
    /^[^?？\r\n]+[?？]$/.test(question) &&
    !/[。.!！]/.test(question.slice(0, -1))
    ? question
    : undefined;
}
type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;
type LegacyHistory = {
  version: 1;
  activeId: string;
  deleted: Record<string, number>;
  clearedAt: number;
  conversations: Array<{
    id: string;
    brand: string;
    createdAt: number;
    updatedAt: number;
    draft: string;
    pendingQuestion?: string;
    messages: Array<{
      role: 'user' | 'assistant';
      content: string;
      sources?: import('./conversation-state').LegacySource[];
    }>;
  }>;
};

// ──────────────────── 历史迁移与有界合并 ────────────────────

export function boundHistory(history: History, now = Date.now()): History {
  const byId = new Map<string, Conversation>();
  for (const item of history.conversations) {
    if (
      history.deleted[item.id] ||
      item.createdAt <= history.clearedAt ||
      item.updatedAt < now - TTL
    )
      continue;
    const previous = byId.get(item.id);
    if (!previous || previous.updatedAt <= item.updatedAt) {
      const messages = item.messages.slice(-100);
      while (messages[0] && messages[0].role !== 'user') messages.shift();
      byId.set(item.id, { ...item, messages });
    }
  }
  const conversations = [...byId.values()]
    .sort(
      (a, b) =>
        Number(b.id === history.activeId) - Number(a.id === history.activeId) ||
        b.updatedAt - a.updatedAt,
    )
    .slice(0, 20);
  const first = conversations[0];
  if (!first) return { ...emptyHistory(), deleted: history.deleted, clearedAt: history.clearedAt };
  let bounded: History = {
    ...history,
    activeId: first.id,
    conversations,
    deleted: Object.fromEntries(
      Object.entries(history.deleted).filter(([, time]) => time > now - TTL),
    ),
  };
  while (JSON.stringify(bounded).length > 650000) {
    if (bounded.conversations.length > 1) {
      const oldest = bounded.conversations.at(-1);
      bounded = {
        ...bounded,
        conversations: bounded.conversations.slice(0, -1),
        deleted: oldest ? { ...bounded.deleted, [oldest.id]: now } : bounded.deleted,
      };
    } else {
      const current = bounded.conversations[0];
      if (!current || current.messages.length === 0) break;
      bounded = {
        ...bounded,
        conversations: [{ ...current, messages: current.messages.slice(2) }],
      };
    }
  }
  return bounded;
}
export function mergeHistories(local: History, remote: History): History {
  const deleted = { ...local.deleted };
  for (const [id, time] of Object.entries(remote.deleted))
    deleted[id] = Math.max(deleted[id] ?? 0, time);
  const conversations = new Map(local.conversations.map((item) => [item.id, item]));
  let activeId = local.activeId;
  const incomingBranches = [...remote.conversations];
  for (const incoming of incomingBranches) {
    if (deleted[incoming.id] || incoming.createdAt <= Math.max(local.clearedAt, remote.clearedAt))
      continue;
    const current = conversations.get(incoming.id);
    if (!current) {
      conversations.set(incoming.id, incoming);
      continue;
    }
    const divergence = current.messages.findIndex(
      (message, index) => incoming.messages[index] && incoming.messages[index].id !== message.id,
    );
    const incomingWins =
      incoming.updatedAt > current.updatedAt ||
      (incoming.updatedAt === current.updatedAt &&
        (incoming.messages.at(-1)?.id ?? '') > (current.messages.at(-1)?.id ?? ''));
    const winner = incomingWins ? incoming : current;
    if (divergence >= 0) {
      const other = incomingWins ? current : incoming;
      const forkId = `${other.id}:branch:${(other.messages[divergence] as Message).id}`;
      incomingBranches.push({ ...other, id: forkId });
      if (incomingWins && activeId === current.id) activeId = forkId;
    }
    conversations.set(
      incoming.id,
      divergence < 0
        ? {
            ...winner,
            messages:
              current.messages.length > incoming.messages.length
                ? current.messages
                : incoming.messages,
          }
        : winner,
    );
  }
  return boundHistory({
    version: 2,
    activeId,
    conversations: [...conversations.values()],
    deleted,
    clearedAt: Math.max(local.clearedAt, remote.clearedAt),
  });
}
export function decodeHistory(encoded: string): History {
  const parsed = JSON.parse(encoded) as History;
  if (parsed.version !== 2) throw new Error('Unsupported history version');
  return boundHistory(parsed);
}
export function loadHistory(storage: StorageLike): {
  history: History;
  drafts: Record<string, string>;
  notice: string;
} {
  try {
    const current = storage.getItem(HISTORY_KEY);
    const drafts = JSON.parse(storage.getItem(DRAFT_KEY) ?? '{}') as Record<string, string>;
    if (current) return { history: decodeHistory(current), drafts, notice: '' };
    const legacyRaw = storage.getItem(LEGACY_KEY);
    if (!legacyRaw) return { history: emptyHistory(), drafts, notice: '' };
    const legacy = JSON.parse(legacyRaw) as LegacyHistory;
    if (legacy.version !== 1) throw new Error('Unsupported legacy version');
    const conversations = legacy.conversations.map((item): Conversation => {
      drafts[item.id] = (item.pendingQuestion ?? item.draft).slice(0, 10000);
      return {
        id: item.id,
        brand: item.brand,
        createdAt: item.createdAt,
        updatedAt: item.updatedAt,
        messages: item.messages.map((message, index): Message =>
          message.role === 'user'
            ? { id: `${item.id}-${index}`, role: 'user', content: message.content.slice(0, 10000) }
            : {
                id: `${item.id}-${index}`,
                role: 'legacy',
                content: message.content.slice(0, 20000),
                followupQuestion: legacyFollowup(message.content),
                sources: (message.sources ?? []).slice(0, 12).map((source) => ({
                  ...source,
                  title: source.title.slice(0, 400),
                  excerpt: source.excerpt?.slice(0, 700),
                })),
              },
        ),
      };
    });
    return {
      history: boundHistory({
        version: 2,
        activeId: legacy.activeId,
        conversations,
        deleted: legacy.deleted,
        clearedAt: legacy.clearedAt,
      }),
      drafts,
      notice: 'legacy',
    };
  } catch {
    return { history: emptyHistory(), drafts: {}, notice: 'unreadable' };
  }
}

export function saveHistory(storage: StorageLike, history: History, selectActive = false): void {
  const existing = storage.getItem(HISTORY_KEY);
  let merged = boundHistory(history);
  if (existing) {
    try {
      const previous = decodeHistory(existing);
      merged = mergeHistories(merged, previous);
      const content = (value: History) =>
        JSON.stringify({
          ...value,
          activeId: '',
          conversations: [...value.conversations].sort((a, b) => a.id.localeCompare(b.id)),
        });
      if (
        (!selectActive || previous.activeId === merged.activeId) &&
        content(merged) === content(previous)
      )
        return;
    } catch {
      /* Replace only the invalid v2 record; preserve the legacy source. */
    }
  }
  const encoded = JSON.stringify(merged);
  if (encoded !== existing) storage.setItem(HISTORY_KEY, encoded);
}
export function saveDrafts(
  storage: StorageLike,
  drafts: Record<string, string>,
  history: History,
): void {
  const encoded = JSON.stringify(
    Object.fromEntries(
      history.conversations.map((item) => [item.id, (drafts[item.id] ?? '').slice(0, 10000)]),
    ),
  );
  if (encoded !== storage.getItem(DRAFT_KEY)) storage.setItem(DRAFT_KEY, encoded);
}
