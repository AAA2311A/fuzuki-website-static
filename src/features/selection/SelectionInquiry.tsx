import { useRef, useState } from 'react';
import { publicApi as api } from '../../lib/api';
import './SelectionInquiry.css';



export default function SelectionInquiry({ note, english }: { note: string; english: boolean }) {
  const t = (zh: string, en: string) => (english ? en : zh);
  const [draft, setDraft] = useState<string | null>(null);
  const [contact, setContact] = useState('');
  const [approvedNote, approve] = useState<string | null>(null);
  const consent = approvedNote === note;
  const setConsent = (value: boolean) => approve(value ? note : null);
  const [receipt, setReceipt] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const request = useRef({ key: '', id: '' });
  const [original, setOriginal] = useState(note);
  const text = draft ?? note;
  const stale = draft !== null && original !== note;
  const tooLong = text.length > 500;
  const pending = useRef(false);
  return (
    <details
      className="selection-intake"
      onToggle={({ currentTarget }) => {
        if (currentTarget.open && !currentTarget.closest('dialog')) {
          currentTarget.scrollIntoView({ block: 'nearest' });
        }
      }}
    >
      <summary>{t('向技术人员询价', 'Request a quote')}</summary>
      {receipt ? (
        <div role="status">
          <strong>
            {t('已受理', 'Received')} · {receipt}
          </strong>
          <button
            type="button"
            onClick={() => {
              setReceipt('');
              setConsent(false);
              setDraft(null);
              setContact('');
            }}
          >
            {t('另发询价', 'New enquiry')}
          </button>
        </div>
      ) : (
        <form
          onSubmit={async (event) => {
            event.preventDefault();
            if (pending.current || stale || !consent || tooLong || !text.trim() || !contact.trim())
              return;
            setBusy(true);
            pending.current = true;
            setError('');
            try {
              const payload = { contact: contact.trim(), note: text.trim(), consent: true };
              const key = JSON.stringify(payload);
              if (request.current.key !== key) request.current = { key, id: crypto.randomUUID() };
              const { data, response } = await api.POST('/public/selection/inquiry', {
                body: { ...payload, requestId: request.current.id },
                signal: AbortSignal.timeout(15000),
              });
              if (response.status === 201 && data && /^FZ-[A-F0-9]{16}$/.test(data.reference)) {
                setReceipt(data.reference);
                request.current = { key: '', id: '' };
              } else if (response.status === 400) {
                setError(
                  t(
                    '请核对电话或邮箱和需求说明。',
                    'Check your email or phone number and requirements.',
                  ),
                );
              } else throw new Error();
            } catch {
              setError(
                t(
                  '未收到回执，请重试或复制摘要联系企微。',
                  'No receipt yet. Retry or copy the summary for WeCom.',
                ),
              );
            } finally {
              pending.current = false;
              setBusy(false);
            }
          }}
        >

          {import.meta.env.PUBLIC_PREVIEW === '1' && <p role="status">{t('测试站仅供预览，不向销售提交。','Preview only. No inquiry will be sent.')}</p>}
          <label>
            {t('型号、需求与数量', 'Models, requirements and quantities')}
            <textarea
              required
              rows={4}
              disabled={busy || stale}
              value={text}
              onChange={(e) => {
                setOriginal(note);
                setDraft(e.target.value);
                setConsent(false);
              }}
            />
          </label>
          {stale && (
            <div role="alert">
              {t(
                '选型条件已变，请更新后再提交。',
                'Your selection changed. Refresh the note before sending.',
              )}
              <button
                type="button"
                onClick={() => {
                  setDraft(null);
                  setConsent(false);
                }}
              >
                {t('带入最新条件', 'Use latest requirements')}
              </button>
            </div>
          )}
          {tooLong && (
            <span role="alert">
              {t('请将说明缩短到 500 字以内。', 'Shorten your note to 500 characters.')}
            </span>
          )}
          <label>
            {t('电话或邮箱', 'Phone or email')}
            <input
              required
              maxLength={120}
              type="text"
              disabled={busy}
              value={contact}
              onChange={(e) => {
                setContact(e.target.value);
                setConsent(false);
              }}
            />
          </label>
          <label className="selection-intake-check">
            <input
              type="checkbox"
              required
              disabled={busy}
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
            />
            {t(
              '同意将以上内容交给弘电销售团队，仅用于本次询价。',
              'Share these details with Hongdian sales for this enquiry only.',
            )}
          </label>
          {error && <span role="alert">{error}</span>}
          <button
            type="submit"
            disabled={import.meta.env.PUBLIC_PREVIEW === '1' || !consent || !contact.trim() || !text.trim() || tooLong || busy || stale}
          >
            {busy ? t('提交中…', 'Sending…') : t('确认提交询价', 'Send enquiry')}
          </button>
        </form>
      )}
    </details>
  );
}
