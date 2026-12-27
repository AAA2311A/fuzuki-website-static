import { SelectionRoutes } from './SelectionRoutes';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { publicApi as api } from '../../lib/api';
import type { components } from '@fuzuki/api-client/public';
import { conversationTitle } from './conversation-state';
import { useConversation } from './useConversation';
import { selectionAssistantEn, selectionAssistantZh } from './labels';
import OfficialBrandResources from './OfficialBrandResources';
import SelectionInquiry from './SelectionInquiry';
import { eligibleCandidates, enquiryNote, guidanceOptions, listURL, selectionName } from './selection-handoff';
import { readInquiry, saveSelectionNote } from '../catalog/journey-state';
import { canonicalProductPath } from '../catalog/product-navigation';
import './selection.css';
import './selection-handoff.css';
import { ConnectorDrawing, ExampleDrawing, SelectionIcon } from './SelectionArt';
import './selection-layout.css';

const contact = 'https://work.weixin.qq.com/ca/cawcde4d18610434ac';

type Translate = (key: string, values?: Record<string, string | number>) => string;

const Answer = lazy(() => import('./SelectionAnswer'));

// Run after the lazy answer has mounted. Scrolling the page would also move the composer.
function revealMessage(message: HTMLElement | null) {
  const log = message?.closest('.selection-transcript');
  if (message && log) {
    log.scrollTop += message.getBoundingClientRect().top - log.getBoundingClientRect().top - 6;
  }
}

export default function SelectionPanel({
  releaseId,
  locale,
  onClose,
  initialQuestion = '',
  initialBrand = 'all',
}: {
  releaseId: string;
  locale: components['schemas']['Locale'];
  onClose?: () => void;
  initialQuestion?: string;
  initialBrand?: string;
}) {
  if (!onClose && import.meta.env.SSR === false) {
    initialQuestion = new URLSearchParams(location.search).get('question') || initialQuestion;
  }
  const labels: Record<string, string> =
    locale === 'en' ? selectionAssistantEn : selectionAssistantZh;
  const t: Translate = (key, values = {}) =>
    (labels['selection.' + key] ?? key).replace(/\{(\w+)\}/g, (_, name: string) =>
      String(values[name] ?? ''),
    );
  const {
    state,
    conversation,
    dispatch,
    send,
    cancel,
    switchConversation,
    createConversation,
    deleteConversation,
    clearHistory,
    flushDraft,
    storageError,
    historyNotice,
  } = useConversation(releaseId, locale, '');
  const [historyOpen, setHistoryOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<'current' | 'all' | null>(null);
  const [entryDismissed, setEntryDismissed] = useState(false);
  const [requirementsDraft, setRequirementsDraft] = useState<string | null>(null);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [copied, setCopied] = useState<'idle' | 'copied' | 'manual'>('idle');
  const [status, setStatus] = useState<{
    mode: 'checking' | 'unavailable' | 'rules' | 'provider';
    model: string | null;
  }>({ mode: 'checking', model: null });
  const [statusRequest, setStatusRequest] = useState(0);
  const input = useRef<HTMLTextAreaElement>(null);
  const [choice, setChoice] = useState<{ answer: string; id: string } | null>(null);
  const [listError, setListError] = useState('');
  const summaryField = useRef<HTMLTextAreaElement>(null);
  const pending = state.request.status === 'pending';
  const draft = state.drafts[conversation.id] ?? '';
  const messages = conversation.messages;
  const conversations = state.history.conversations.filter(
    (item) =>
      item.messages.length > 0 ||
      Boolean(state.drafts[item.id]?.trim()) ||
      (state.request.status === 'pending' && state.request.conversationId === item.id),
  );
  const requirements = messages
    .filter((message) => message.role === 'user')
    .map((message) => message.content);
  const english = locale === 'en';
  const last = messages.at(-1);
  const latest = last?.role === 'assistant' ? last : undefined;
  const candidates = latest ? eligibleCandidates(latest.response) : [];
  const selected =
    candidates.length === 1
      ? candidates[0]
      : candidates.find(
          ({ product }) => choice?.answer === latest?.id && choice?.id === product.productId,
        );
  const note = latest ? enquiryNote(latest.response, selected, english) : '';
  const guide = (options: string[]) =>
    options.length > 0 && (
      <div
        className="selection-guidance"
        role="group"
        aria-label={english ? 'Fill in a suggestion' : '点选填入需求'}
      >
        {options.map((option) => (
          <button
            type="button"
            key={option}
            disabled={pending || draft === option || draft.length + option.length + 2 > 1200}
            onClick={() => {
              dispatch({
                type: 'draftChanged',
                text: options.includes(draft.trim())
                  ? option
                  : [draft.trim(), option].filter(Boolean).join(english ? ', ' : '，'),
              });
              input.current?.focus();
            }}
          >
            <SelectionIcon name="plus" />
            {option}
          </button>
        ))}
      </div>
    );
  const openList = () => {
    if (!latest || !selected) return;
    try {
      const quantity = latest.response.context.requirements.find(
        item => item.name === 'quantity' && item.confirmation === 'confirmed' && !item.modelRef,
      )?.value;
      const url = listURL(readInquiry(localStorage), selected, locale, latest.response.releaseId, quantity);
      if (!url) {
        setListError(
          english ? 'The list has 20 models. Remove one first.' : '清单已有 20 款，请先移除一款。',
        );
        return;
      }
      // Keep structured conditions visible for review. Never put chat or contact text in URLs.
      saveSelectionNote(sessionStorage, url, enquiryNote(latest.response, selected, english, true));
      flushDraft();
      window.location.assign(url);
    } catch {
      setListError(
        english
          ? 'Storage unavailable. Copy the summary instead.'
          : '浏览器存储不可用，可复制选型摘要。',
      );
    }
  };
  const summary = [
    locale === 'en' ? 'FUZUKI selection enquiry' : '富崎选型咨询摘要',
    note,
    ...(selected ? [selected] : candidates).map(
      ({ product }) =>
        `${selectionName(product)} · https://fuzuki.cn${canonicalProductPath(product.legacyPid ?? product.productId, locale)}`,
    ),
    ...(!latest ? requirements.slice(-1) : []),
    locale === 'en'
      ? 'Please confirm the full model, compatibility, price and lead time.'
      : '请由技术人员确认完整型号、实际适配、价格与交期。',
    'https://fuzuki.cn/selection',
  ]
    .filter(Boolean)
    .join('\n\n');
  const start = (brand = 'all', question = '') => {
    createConversation();
    dispatch({ type: 'brandChanged', brand, now: Date.now() });
    dispatch({ type: 'draftChanged', text: question });
    setHistoryOpen(false);
    setConfirmDelete(null);
    setRequirementsDraft(null);
    setSummaryOpen(false);
    setCopied('idle');
    input.current?.focus();
  };
  const copy = async () => {
    setSummaryOpen(true);
    try {
      await navigator.clipboard.writeText(summary);
      setCopied('copied');
    } catch {
      setCopied('manual');
      requestAnimationFrame(() => {
        summaryField.current?.focus();
        summaryField.current?.select();
      });
    }
  };
  useEffect(() => {
    if (onClose) input.current?.focus();
  }, [onClose]);
  useEffect(() => {
    const request = new AbortController();
    void api
      .GET('/public/selection/status', { signal: request.signal })
      .then(({ data }) => {
        if (!request.signal.aborted) setStatus(data ?? { mode: 'unavailable', model: null });
      })
      .catch(() => {
        if (!request.signal.aborted) setStatus({ mode: 'unavailable', model: null });
      });
    return () => request.abort();
  }, [statusRequest]);

  const active = messages.length > 0 || pending;
  const routes = <SelectionRoutes english={english} troubleshoot={() => start('fuzuki','接口不好插')} />;
  const examples = (
    <div className="selection-suggestions">
      {[
        {
          brand: 'fuzuki',
          key: 'Fuzuki',
          detail: english ? '2 Ethernet ports and 1 USB port' : '1 个网口和 1 个 DB9 怎么配？',
        },
        {
          brand: 'murr',
          key: 'Murr',
          detail: english ? 'Look up 4000-68713' : '核对 4000-68713 的订货号和资料',
        },
        {
          brand: 'patlite',
          key: 'Patlite',
          detail: english ? '24 V DC stack light with buzzer' : '24 V 三色信号灯，带蜂鸣器',
        },
      ].map(({ brand, key, detail }) => (
        <button
          type="button"
          key={brand}
          disabled={pending}
          onClick={() => start(brand, !english && brand==='fuzuki' ? '1网口 1DB9' : t('example' + key))}
        >
          <ExampleDrawing brand={brand} />
          <span>
            <strong>{t('example' + key + 'Label')}</strong>
            <small>{detail}</small>
          </span>
          <SelectionIcon name="arrow" />
        </button>
      ))}
    </div>
  );
  return (
    <section
      className={[
        'selection-page',
        'selection-studio',
        onClose && 'selection-page-embedded',
        historyOpen && 'selection-history-open',
        active && 'selection-active',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="container">
        {!onClose && (
          <header className="selection-heading">
            <div>
              <p className="selection-eyebrow">
                FUZUKI <span>/</span> PRODUCT SELECTOR
              </p>
              <h1>{english ? 'Product selection assistant' : '智能选型助手'}</h1>
              <h2>{t('title')}</h2>
            </div>
            {!active && <ConnectorDrawing />}
          </header>
        )}
        <div className="selection-workspace">
          <section className="selection-chat" aria-label={t('assistant')}>
            <div className="selection-chat-header">
              <fieldset disabled={pending}>
                <legend>{t('brand')}</legend>

                <div className="selection-brands">
                  {['all', 'fuzuki', 'murr', 'patlite'].map((brand) => (
                    <button
                      type="button"
                      key={brand}
                      aria-pressed={conversation.brand === brand}
                      onClick={() => start(brand)}
                    >
                      {brand === 'all' ? t('all') : brand === 'murr' ? 'Murr' : brand.toUpperCase()}
                    </button>
                  ))}
                </div>
              </fieldset>

              <div className="selection-header-actions">
                {status.mode === 'unavailable' && (
                  <button
                    type="button"
                    onClick={() => {
                      setStatus({ mode: 'checking', model: null });
                      setStatusRequest((previous) => previous + 1);
                    }}
                  >
                    {t('retryStatus')}
                  </button>
                )}
                <button
                  type="button"
                  aria-expanded={historyOpen}
                  aria-controls="selection-history"
                  onClick={() => {
                    setHistoryOpen(!historyOpen);
                    setConfirmDelete(null);
                  }}
                >
                  <SelectionIcon name="history" />
                  {t('history')}{' '}
                  <span className="selection-history-count">{conversations.length}</span>
                </button>
                <button type="button" onClick={() => start()}>
                  <SelectionIcon name="plus" />
                  {t('clear')}
                </button>
              </div>
            </div>
            {(storageError || historyNotice) && (
              <div className="selection-storage-warning" role="status">
                <p>
                  {t(
                    storageError
                      ? 'storageUnavailable'
                      : historyNotice === 'legacy'
                        ? 'historyScope'
                        : 'storageUnreadable',
                  )}
                </p>
                {storageError && (
                  <button type="button" onClick={flushDraft}>
                    {t('retryStorage')}
                  </button>
                )}
              </div>
            )}
            {initialQuestion && !entryDismissed && (
              <section className="selection-entry-draft" aria-label={t('incomingTitle')}>
                <strong>{t('incomingTitle')}</strong>
                <p>{initialQuestion}</p>
                <small>{t('incomingHint')}</small>
                <div>
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => {
                      start(initialBrand, initialQuestion);
                      setEntryDismissed(true);
                    }}
                  >
                    {t('useIncoming')}
                  </button>
                  <button type="button" onClick={() => setEntryDismissed(true)}>
                    {t('dismissIncoming')}
                  </button>
                </div>
              </section>
            )}
            {historyOpen && (
              <section
                id="selection-history"
                className="selection-history-panel"
                aria-label={t('history')}
              >
                <div className="selection-history-toolbar">
                  <p>{t('historyScope')}</p>
                  <div>
                    <button
                      type="button"
                      disabled={!messages.length && !draft && !pending}
                      onClick={() => setConfirmDelete('current')}
                    >
                      {t('deleteCurrent')}
                    </button>
                    <button
                      type="button"
                      disabled={!conversations.length}
                      onClick={() => setConfirmDelete('all')}
                    >
                      {t('deleteAll')}
                    </button>
                  </div>
                </div>
                {confirmDelete && (
                  <div className="selection-delete-confirm" role="alert">
                    <p>
                      {t(confirmDelete === 'all' ? 'deleteAllConfirm' : 'deleteCurrentConfirm')}
                    </p>
                    <div>
                      <button
                        type="button"
                        onClick={() => {
                          if (confirmDelete === 'all') clearHistory();
                          else deleteConversation(conversation.id);
                          setConfirmDelete(null);
                        }}
                      >
                        {t('confirmDelete')}
                      </button>
                      <button type="button" onClick={() => setConfirmDelete(null)}>
                        {t('cancelDelete')}
                      </button>
                    </div>
                  </div>
                )}
                <ul className="selection-history-list">
                  {conversations.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        aria-current={item.id === conversation.id ? 'true' : undefined}
                        onClick={() => {
                          switchConversation(item.id);
                          setHistoryOpen(false);
                          setRequirementsDraft(null);
                          setSummaryOpen(false);
                        }}
                      >
                        <span className="selection-history-title">
                          {conversationTitle(item) || t('untitled')}
                        </span>
                        <span className="selection-history-meta">
                          <span>
                            {item.brand === 'all' ? t('all') : item.brand.toUpperCase()}
                            {state.drafts[item.id] ? ` · ${t('draft')}` : ''}
                          </span>
                          <time dateTime={new Date(item.updatedAt).toISOString()}>
                            {new Intl.DateTimeFormat(locale, {
                              month: 'numeric',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            }).format(item.updatedAt)}
                          </time>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
                {!conversations.length && (
                  <p className="selection-history-empty">{t('historyEmpty')}</p>
                )}
              </section>
            )}
            <div
              className="selection-transcript"
              role="log"
              aria-live="polite"
              aria-relevant="additions"
              aria-busy={pending}
            >
              {!active && onClose && (
                <div className="selection-embedded-examples">
                  <h2>{t('promptTitle')}</h2>
                  {routes}
                </div>
              )}
              {messages.map((message) => (
                <Suspense
                  key={message.id}
                  fallback={
                    <p className="selection-answer">
                      {message.role === 'assistant'
                        ? message.response.summary || message.response.answer
                        : message.content}
                    </p>
                  }
                >
                  <article
                    ref={message === latest ? revealMessage : undefined}
                    className={`selection-message selection-message-${message.role === 'legacy' ? 'assistant' : message.role}`}
                  >
                    <Answer
                      message={message}
                      locale={locale}
                      t={t}
                      followup={
                        message === latest && guide(guidanceOptions(latest.response, english))
                      }
                    />
                  </article>
                </Suspense>
              ))}
              {pending && (
                <div ref={revealMessage} className="selection-message selection-message-assistant">
                  <div className="selection-message-byline">{t('assistant')}</div>
                  <p role="status">{t('sending')}</p>
                </div>
              )}
            </div>
            {requirements.length > 0 && (
              <div className="selection-journey-tools">
                {latest && candidates.length > 0 && (
                  <div className="selection-quote-model">
                    {candidates.length > 1 ? (
                      <label>
                        {english ? 'Model to enquire about' : '意向型号'}
                        <select
                          value={selected?.product.productId ?? ''}
                          onChange={(event) => {
                            setChoice({ answer: latest.id, id: event.target.value });
                            setCopied('idle');
                            setListError('');
                          }}
                        >
                          <option value="">{english ? 'Help me choose' : '请帮我选型'}</option>
                          {candidates.map(({ product }) => (
                            <option key={product.productId} value={product.productId}>
                              {product.displayName}
                            </option>
                          ))}
                        </select>
                      </label>
                    ) : (
                      <span>
                        {english ? 'Model to check' : '待核对型号'} ·{' '}
                        <b>{selected && selectionName(selected.product)}</b>
                      </span>
                    )}
                    {selected && (
                      <button type="button" onClick={openList}>
                        {english ? 'Add to enquiry list' : '加入询价清单'} ↗
                      </button>
                    )}
                    {listError && <span role="alert">{listError}</span>}
                  </div>
                )}
                <div hidden={!latest}>
                  <SelectionInquiry key={conversation.id} note={note} english={english} />
                </div>
                <details className="selection-requirements">
                  <summary>{t('requirementsTitle', { count: requirements.length })}</summary>
                  <p>{t('requirementsHint')}</p>
                  <ol>
                    {requirements.map((item, index) => (
                      <li key={index}>{item}</li>
                    ))}
                  </ol>
                  {requirementsDraft === null ? (
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => setRequirementsDraft(requirements.join('\n\n'))}
                    >
                      {t('editRequirements')}
                    </button>
                  ) : (
                    <div className="selection-requirements-editor">
                      <label htmlFor="selection-requirements">{t('revisedRequirements')}</label>
                      <textarea
                        id="selection-requirements"
                        rows={4}
                        value={requirementsDraft}
                        onChange={(event) => setRequirementsDraft(event.target.value)}
                      />
                      <small>
                        {t('requirementsEditHint')} {requirementsDraft.length}/1000
                      </small>
                      <div>
                        <button
                          type="button"
                          disabled={
                            pending || !requirementsDraft.trim() || requirementsDraft.length > 1000
                          }
                          onClick={() =>
                            start(
                              'all',
                              locale === 'en'
                                ? `My complete revised requirements are:\n${requirementsDraft.trim()}\nPlease select again using these requirements only. Do not carry over an unlisted model or condition; ask about missing details.`
                                : `本次完整需求更正为：\n${requirementsDraft.trim()}\n请根据这些要求重新选型；未写出的型号或条件不再沿用，请先确认缺失信息。`,
                            )
                          }
                        >
                          {t('useRevised')}
                        </button>
                        <button type="button" onClick={() => setRequirementsDraft(null)}>
                          {t('cancelDelete')}
                        </button>
                      </div>
                    </div>
                  )}
                </details>
                <div className="selection-summary-actions">
                  <button type="button" onClick={copy}>
                    {t('copySummary')}
                  </button>
                  <button
                    type="button"
                    aria-expanded={summaryOpen}
                    aria-controls="selection-summary"
                    onClick={() => setSummaryOpen(!summaryOpen)}
                  >
                    {t('viewSummary')}
                  </button>
                  <a href={contact} target="_blank" rel="noopener noreferrer">
                    {t(copied === 'copied' ? 'copiedContact' : 'contact')} ↗
                  </a>
                </div>
                {summaryOpen && (
                  <div id="selection-summary" className="selection-summary">
                    <p role="status">
                      {t(
                        copied === 'copied'
                          ? 'summaryCopied'
                          : copied === 'manual'
                            ? 'summaryManual'
                            : 'summaryHint',
                      )}
                    </p>
                    <label htmlFor="selection-summary-text">{t('summaryTitle')}</label>
                    <textarea
                      ref={summaryField}
                      id="selection-summary-text"
                      rows={5}
                      readOnly
                      value={summary}
                      onFocus={(event) => event.currentTarget.select()}
                    />
                  </div>
                )}
              </div>
            )}
            <form
              className="selection-composer"
              onSubmit={(event) => {
                event.preventDefault();
                setCopied('idle');
                void send(draft);
              }}
            >
              {state.request.status === 'failed' && (
                <div className="selection-error" role="alert">
                  <p>{state.request.error}</p>
                  <button
                    type="button"
                    className="selection-retry-answer"
                    disabled={pending}
                    onClick={() => {
                      if (state.request.status === 'failed') void send(state.request.question);
                    }}
                  >
                    {t('retryQuestion')}
                  </button>
                </div>
              )}
              <div className="selection-editor">
                <label htmlFor="selection-question">{t('inputLabel')}</label>
                <textarea
                  id="selection-question"
                  ref={input}
                  rows={active || onClose ? 2 : 3}
                  maxLength={1200}
                  value={draft}
                  disabled={pending}
                  onChange={(event) => dispatch({ type: 'draftChanged', text: event.target.value })}
                  placeholder={
                    active
                      ? english
                        ? 'Add details or ask another question…'
                        : '补充尺寸、数量，或继续提问…'
                      : english
                        ? 'Enter a model or describe the installation. For example, I need a CAT6 port on a 2 mm cabinet panel.'
                        : '输入型号或描述需求，例如「机柜门板厚 2 mm，需要一个六类网口，两侧都插网线」'
                  }
                  aria-describedby="selection-privacy selection-count"
                />
                <div className="selection-compose-actions">
                  {!active &&
                    ['all', 'fuzuki'].includes(conversation.brand) &&
                    guide(guidanceOptions(undefined, english))}
                  <span id="selection-count">{t('limit', { count: draft.length })}</span>
                  {pending ? (
                    <button
                      type="button"
                      onClick={(event) => {
                        event.preventDefault();
                        cancel();
                      }}
                    >
                      {t('stop')}
                    </button>
                  ) : (
                    <button type="submit" disabled={!draft.trim()}>
                      {t('send')} <SelectionIcon name="send" />
                    </button>
                  )}
                </div>
              </div>
              <div className="selection-footnote">
                <div
                  role="status"
                  className={`selection-service selection-service-${status.mode === 'rules' ? 'reference' : status.mode}`}
                >
                  <i aria-hidden="true" />
                  {status.mode === 'provider'
                    ? status.model
                    : t(status.mode === 'rules' ? 'reference' : status.mode)}
                </div>

                <details className="selection-privacy">
                  <summary>
                    <SelectionIcon name="shield" />
                    {english ? 'History & privacy' : '本机记录与隐私'}
                  </summary>
                  <p id="selection-privacy">{t('privacy')}</p>
                </details>
              </div>
            </form>
            {!active && !onClose && routes}
          </section>
          {!onClose && (
            <aside className="selection-sidebar">
              <div className="selection-examples-heading">
                <h2>{english ? 'Example questions' : '常用选型示例'}</h2>
                <span>
                  {english
                    ? 'Choose a brand or example to start a new chat.'
                    : '切换品牌或点选示例将新建对话'}
                </span>
              </div>
              {examples}
              <div className="selection-resources">
                <details className="selection-help">
                  <summary>{t('helpTitle')}</summary>
                  <p>{t('helpText')}</p>
                </details>
                <OfficialBrandResources compact brand={conversation.brand} locale={locale} />
                <div className="selection-browse">
                  <a href={`/products-list?locale=${locale}`}>
                    <SelectionIcon name="book" />
                    {t('catalog')}
                  </a>
                  <a href={`/downloads?locale=${locale}`}>
                    <SelectionIcon name="file" />
                    {t('downloads')}
                  </a>
                </div>
              </div>
            </aside>
          )}
        </div>
        <footer className="selection-contact">
          <SelectionIcon name="phone" />
          <a href={contact} target="_blank" rel="noopener noreferrer">
            {t('contact')} ↗
          </a>
          {['13961210199'].map((phone) => (
            <a href={`tel:${phone}`} key={phone}>
              {phone}
            </a>
          ))}
        </footer>
      </div>
    </section>
  );
}
