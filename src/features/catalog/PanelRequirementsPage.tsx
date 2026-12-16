import React, { useEffect, useMemo, useState } from 'react';
import { Link } from './JourneyLink';

import CopyableSummary from './JourneySummary';
import {
  emptyPanelDraft,
  panelErrors,
  panelSummary,
  panelSketch,
  PANEL_SPECS,
  type PanelDraft,
} from './panel-requirements';
import './legacy-journey.css';

const KEY = 'fuzuki.panel-draft.v1';

export default function PanelRequirementsPage({ locale }: { locale: string }) {
  const zh = locale.startsWith('zh');
  const t = (cn: string, en: string) => (zh ? cn : en);
  const [draft, setDraft] = useState<PanelDraft>({ ...emptyPanelDraft });
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(KEY) || 'null');
      if (saved) setDraft({ ...emptyPanelDraft, ...saved });
    } catch {
      /* Keep the editable draft available. */
    }
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (!loaded) return;
    try {
      sessionStorage.setItem(KEY, JSON.stringify(draft));
    } catch {
      /* Draft stays in memory. */
    }
  }, [draft, loaded]);
  const patch = (key: keyof PanelDraft, value: string) =>
    setDraft((previous) => ({ ...previous, [key]: value }));
  const errors = panelErrors(draft);
  const summary = panelSummary(draft, !zh);
  const sketch = useMemo(() => panelSketch(draft, !zh), [draft, zh]);
  const frameSpec = PANEL_SPECS[draft.frame as keyof typeof PANEL_SPECS];
  const mismatch =
    frameSpec &&
    ((draft.width && Number(draft.width) !== frameSpec.width) ||
      (draft.height && Number(draft.height) !== frameSpec.height));
  const numberField = (
    key: keyof PanelDraft,
    cn: string,
    en: string,
    min = 0,
    max = 20,
    step = '1',
  ) => (
    <label>
      {t(cn, en)}
      <input
        type="number"
        min={min}
        max={max}
        step={step}
        inputMode={step === '1' ? 'numeric' : 'decimal'}
        name={key}
        value={draft[key]}
        onChange={(event) => patch(key, event.target.value)}
      />
    </label>
  );
  const download = () => {
    const url = URL.createObjectURL(new Blob([sketch], { type: 'image/svg+xml;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'FUZUKI-panel-requirement-sketch.svg';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <>
      <main className="journey-page" data-panel-ready={loaded}>
        <div className="container">
          <Link locale={locale} to="/products-list" className="text-sm underline">
            ← {t('返回产品目录', 'Back to products')}
          </Link>
          <p className="journey-eyebrow mt-6">FUZUKI · PANEL REQUIREMENTS</p>
          <h1>{t('把组合面板需求说明白', 'Describe your combination panel')}</h1>
          <p className="journey-lead">
            {t(
              '先填写接口数量与已有安装条件，生成需求示意和摘要，交给技术人员确认具体配置。草稿保留在当前浏览器标签页。',
              'Choose the requested connectors and existing mounting conditions. Share the sketch and summary for a confirmed configuration. This tab keeps your draft.',
            )}
          </p>
          <div className="journey-config-grid">
            <form className="journey-config-form" onSubmit={(event) => event.preventDefault()}>
              <fieldset>
                <legend>1 · {t('安装条件', 'Mounting conditions')}</legend>
                <div className="journey-fields">
                  <label>
                    {t('意向系列', 'Preferred series')}
                    <select
                      name="frame"
                      value={draft.frame}
                      onChange={(event) => patch('frame', event.target.value)}
                    >
                      <option value="undecided">{t('请技术推荐', 'Please recommend')}</option>
                      <option value="K">K · {t('分体式', 'Split frame')}</option>
                      <option value="P">P · {t('一体式', 'One-piece frame')}</option>
                      <option value="custom">{t('定制／其他', 'Custom / other')}</option>
                    </select>
                  </label>
                  <label>
                    {t('已有开孔', 'Existing hole')}
                    <select
                      name="fixed"
                      value={draft.fixed}
                      onChange={(event) => patch('fixed', event.target.value)}
                    >
                      <option value="unknown">{t('暂不确定', 'To confirm')}</option>
                      <option value="fixed">{t('不能修改', 'Cannot be changed')}</option>
                      <option value="changeable">{t('可以调整', 'Can be changed')}</option>
                    </select>
                  </label>
                  {numberField(
                    'width',
                    '开孔宽度 mm（可留空）',
                    'Cutout width mm (optional)',
                    0.1,
                    10000,
                    'any',
                  )}
                  {numberField(
                    'height',
                    '开孔高度 mm（可留空）',
                    'Cutout height mm (optional)',
                    0.1,
                    10000,
                    'any',
                  )}
                  {numberField(
                    'thickness',
                    '安装板厚 mm（可留空）',
                    'Panel thickness mm (optional)',
                    0.1,
                    10000,
                    'any',
                  )}
                  <label>
                    {t('防护要求', 'Protection requirement')}
                    <input
                      maxLength={80}
                      placeholder={t('例如 IP65，或留空待确认', 'e.g. IP65, or leave to confirm')}
                      name="protection"
                      value={draft.protection}
                      onChange={(event) => patch('protection', event.target.value)}
                    />
                  </label>
                </div>
              </fieldset>
              <fieldset>
                <legend>2 · {t('接口需求', 'Requested connectors')}</legend>
                <div className="journey-fields">
                  {numberField('network', '网口数量', 'Ethernet ports')}
                  <label>
                    {t('网口类别', 'Ethernet category')}
                    <select
                      name="networkType"
                      value={draft.networkType}
                      onChange={(event) => patch('networkType', event.target.value)}
                    >
                      {['unknown', 'CAT5E', 'CAT6', 'CAT6A'].map((value) => (
                        <option key={value} value={value}>
                          {value === 'unknown' ? t('待确认', 'To confirm') : value}
                        </option>
                      ))}
                    </select>
                  </label>
                  {numberField('usb', 'USB 数量', 'USB ports')}
                  <label>
                    {t('USB 类型', 'USB type')}
                    <select
                      name="usbType"
                      value={draft.usbType}
                      onChange={(event) => patch('usbType', event.target.value)}
                    >
                      {['unknown', 'USB2.0', 'USB3.0', 'Type-C'].map((value) => (
                        <option key={value} value={value}>
                          {value === 'unknown' ? t('待确认', 'To confirm') : value}
                        </option>
                      ))}
                    </select>
                  </label>
                  {numberField('power', '电源接口数量', 'Power connectors')}
                  <label>
                    {t('电压／插座制式', 'Voltage / socket standard')}
                    <input
                      maxLength={80}
                      name="voltage"
                      value={draft.voltage}
                      onChange={(event) => patch('voltage', event.target.value)}
                      placeholder={t('按设备要求填写', 'According to equipment requirements')}
                    />
                  </label>
                </div>
              </fieldset>
              <fieldset>
                <legend>3 · {t('数量与布局意向', 'Quantity and layout')}</legend>
                <div className="journey-fields">
                  {numberField('quantity', '面板数量', 'Panel quantity', 1, 100000)}
                  <label>
                    {t('排列意向', 'Preferred order')}
                    <select
                      name="layout"
                      value={draft.layout}
                      onChange={(event) => patch('layout', event.target.value)}
                    >
                      <option value="network-usb-power">
                        {t('网口 → USB → 电源', 'Ethernet → USB → Power')}
                      </option>
                      <option value="power-network-usb">
                        {t('电源 → 网口 → USB', 'Power → Ethernet → USB')}
                      </option>
                    </select>
                  </label>
                  <label className="journey-wide">
                    {t('其他要求', 'Other requirements')}
                    <textarea
                      rows={3}
                      maxLength={400}
                      placeholder={t(
                        '接口朝向、线长、安装空间等',
                        'Connector orientation, cable length, mounting space…',
                      )}
                      name="notes"
                      value={draft.notes}
                      onChange={(event) => patch('notes', event.target.value)}
                    />
                  </label>
                </div>
              </fieldset>
              {!!errors.length && (
                <p className="journey-error" role="alert">
                  {t(
                    '请核对：每种接口为0–20的整数，至少有1个接口；面板数量1–100000；尺寸请填大于0的毫米数或留空。',
                    'Check: 0–20 whole connectors per type, at least one connector; 1–100000 panels; positive dimensions in mm or leave blank.',
                  )}
                </p>
              )}
              <button
                type="button"
                className="text-sm underline"
                onClick={() => setDraft({ ...emptyPanelDraft })}
              >
                {t('重新填写', 'Start again')}
              </button>
            </form>
            <section className="journey-config-preview">
              <h2>{t('需求布局示意', 'Requirement sketch')}</h2>
              <img
                data-panel-sketch
                src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(sketch)}`}
                width={520}
                height={355}
                alt={t(
                  '接口数量及排列意向示意，不是加工图',
                  'Connector count and preferred order; not a fabrication drawing',
                )}
              />
              <p className="journey-config-note">
                {t(
                  '此图用于沟通接口数量，不按比例绘制。K/P系列的各项最大接口数量不能直接相加，具体组合、间距和安装深度须按最终图纸核对。',
                  'This non-scale sketch communicates counts only. Maximum options cannot simply be combined. Confirm the configuration, spacing and mounting depth against the final drawing.',
                )}
              </p>
              {frameSpec && (
                <div className="journey-config-note">
                  <p>
                    {t('样本开孔参考', 'Published cutout reference')}：{frameSpec.width} ×{' '}
                    {frameSpec.height} mm；
                    {t(
                      '宽高公差 +0.5/0 mm，四角 R2 最大。',
                      'W/H tolerance +0.5/0 mm; corner radius R2 maximum.',
                    )}
                  </p>
                  <a
                    className="underline"
                    href={frameSpec.source}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {t('查看该系列尺寸原页', 'Open the source drawing')} ↗
                  </a>
                  {mismatch && (
                    <p className="mt-2 font-semibold" data-panel-mismatch>
                      {t(
                        '你填写的开孔与样本标称尺寸不同，需核对公差和实际结构后确认。',
                        'Your cutout differs from the nominal drawing size. Check tolerance and actual structure before confirming fit.',
                      )}
                    </p>
                  )}
                </div>
              )}
              <div className="journey-actions">
                <button
                  type="button"
                  disabled={!!errors.length}
                  data-download-sketch
                  onClick={download}
                  className="btn disabled:opacity-40"
                >
                  {t('下载需求示意图', 'Download sketch')}
                </button>
                {!errors.length && (
                  <Link
                    locale={locale}
                    className="btn btn-outline"
                    data-ask-panel
                    to={`/selection?question=${encodeURIComponent(summary.slice(0, 1150))}`}
                  >
                    {t('带需求问选型助手', 'Ask the selection assistant')}
                  </Link>
                )}
              </div>
            </section>
          </div>
          {!errors.length && <CopyableSummary locale={locale} text={summary} />}
        </div>
      </main>
    </>
  );
}
