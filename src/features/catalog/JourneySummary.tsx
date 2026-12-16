import React, { useEffect, useState } from 'react';

import './legacy-journey.css';

const COMPANY_WECHAT_URL = 'https://work.weixin.qq.com/ca/cawcde4d18610434ac';

export default function CopyableSummary({
  text,
  title,
  locale,
}: {
  text: string;
  title?: string;
  locale: string;
}) {
  const zh = locale.startsWith('zh');
  const [state, setState] = useState<'idle' | 'copied' | 'manual'>('idle');
  useEffect(() => setState('idle'), [text]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setState('copied');
    } catch {
      setState('manual');
    }
  };
  return (
    <section className="journey-summary">
      <h2>{title || (zh ? '把需求交给技术人员' : 'Share your requirements with our team')}</h2>
      <p>
        {zh
          ? '复制以下摘要，打开企业微信后粘贴发送。'
          : 'Copy this summary, then paste and send it in WeCom.'}
      </p>
      <textarea
        data-summary
        readOnly
        aria-label={zh ? '可复制的需求摘要' : 'Requirement summary'}
        value={text}
        rows={7}
        onFocus={(event) => event.currentTarget.select()}
      />
      <div className="journey-actions">
        <button type="button" data-copy-summary className="btn" onClick={copy}>
          {zh ? '复制摘要' : 'Copy summary'}
        </button>
        <a
          className="btn btn-outline"
          href={COMPANY_WECHAT_URL}
          target="_blank"
          rel="noopener noreferrer"
        >
          {zh ? '联系企业微信' : 'Contact via WeCom'} ↗
        </a>
      </div>
      <p role="status">
        {state === 'copied'
          ? zh
            ? '已复制，请在企业微信中粘贴。'
            : 'Copied. Paste the summary in WeCom.'
          : state === 'manual'
            ? zh
              ? '浏览器未允许复制，可点击上面的摘要全选后手动复制。'
              : 'Clipboard access is unavailable. Select the summary above and copy it manually.'
            : ''}
      </p>
    </section>
  );
}
