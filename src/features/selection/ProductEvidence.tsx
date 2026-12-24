import { useId, useState } from 'react';
import type { components } from '@fuzuki/api-client/public';
import { purchaseTargets } from '../../data/site-references.json';
import { correctedPanelTarget } from '../../lib/product-review';
import { displayTerm, fileDescription } from '../catalog/presentation';
import { productLink, productReferenceLink } from '../catalog/product-navigation';
import './ProductEvidence.css';

export interface ProductEvidenceProps {
  product: components['schemas']['ProductDetail'];
  locale: string;
  releaseId: string;
  compact?: boolean;
  showPurchase: boolean;
}
type Specifications = components['schemas']['Specifications'];
type Field = { key: keyof Specifications | 'rearClearance'; label: string; note?: string };

export function ProductEvidence({
  product,
  locale,
  releaseId,
  compact = false,
  showPurchase,
}: ProductEvidenceProps) {
  const english = locale === 'en';
  const t = (zh: string, en: string) => (english ? en : zh);
  const statusId = useId();
  const [visualOpen, setVisualOpen] = useState(false);
  const [imageIndex, setImageIndex] = useState(0);
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'manual'>('idle');
  const productUrl = productLink(product.legacyPid ?? product.productId, locale, releaseId);
  const targets = purchaseTargets as Record<
    string,
    { kind: string; url: string; optionLabel: { zh: string; en: string } | null }
  >;
  const original = product.legacyPid ? targets[product.legacyPid] : undefined;
  const target = correctedPanelTarget(product.legacyPid ?? '',original?.url) ?? original;
  const reviewed =
    target?.url === product.purchaseUrl && target?.kind === 'option' ? target : undefined;
  const purchaseUrl = product.purchaseUrl || 'https://shop72851379.taobao.com';
  const images = product.resources
    .filter((resource) => resource.relationKind === 'image')
    .map((resource) => ({ url: resource.url, label: resource.displayName }));
  if (product.thumbnail && !images.some((image) => image.url === product.thumbnail?.url))
    images.unshift({ url: product.thumbnail.url, label: product.displayName });
  const currentImage = images[imageIndex] ?? images[0];
  const connectors: Field[] = [
    { key: 'connection', label: t('接口公母', 'Connector genders') },
    { key: 'orientation', label: t('接口方向', 'Connector orientation') },
    { key: 'cable', label: t('线长', 'Cable length') },
    { key: 'includedItems', label: t('随附配件', 'Included accessories') },
  ];
  const installation: Field[] = [
    { key: 'cutout', label: t('开孔尺寸', 'Cutout dimensions') },
    {
      key: 'maxPanelThicknessMm',
      label: t('安装板厚上限', 'Maximum mounting-plate thickness'),
      note: t(
        '安装钢板厚度；上限不代表完整适用范围。',
        'Thickness of the mounting plate; an upper limit does not establish the full usable range.',
      ),
    },
    { key: 'outsideDimensions', label: t('产品外形尺寸', 'Product overall dimensions') },
    {
      key: 'rearClearance',
      label: t('板后安装空间', 'Clearance behind the plate'),
      note: t(
        '需结合插头、出线及弯曲空间核对，不能用产品外形厚度代替。',
        'Check the actual plug, cable exit and bend space. Overall product thickness does not establish rear clearance.',
      ),
    },
  ];
  const factFor = (field: Field) =>
    field.key === 'rearClearance' ? undefined : product.specifications[field.key];
  const valueFor = (field: Field) => {
    const fact = factFor(field);
    if (fact?.value == null) return t('未标注，待确认', 'Not documented; confirm');
    if (fact.displayLabel) return fact.displayLabel;
    return `${field.key === 'maxPanelThicknessMm' ? '≤ ' : ''}${[fact.value]
      .flat()
      .map((value) => displayTerm(String(value), locale))
      .join(' / ')}${fact.unit ? ` ${fact.unit}` : ''}`;
  };
  const statusFor = (field: Field) => {
    const fact = factFor(field);
    return fact?.value == null ? 'unknown' : fact.verification;
  };
  const statusText = (status: string) =>
    ({
      reviewed: t('已核对', 'Reviewed'),
      unreviewed: t('原文记录，适用条件待核对', 'Source statement; applicability to confirm'),
      conflict: t('来源存在冲突，请核对原图', 'Conflicting sources; check the original drawing'),
      unknown: t('未标注，待确认', 'Not documented; confirm'),
    })[status];
  const fields = (rows: Field[]) => (
    <dl className="spe-fields">
      {rows.map((field) => {
        const fact = factFor(field);
        return (
          <div key={field.key} data-evidence-status={statusFor(field)}>
            <dt>{field.label}</dt>
            <dd>{valueFor(field)}</dd>
            <dd className="spe-field-note">{statusText(statusFor(field))}</dd>
            {field.note && <dd className="spe-field-note">{field.note}</dd>}
            {fact?.evidenceRefs.map((ref) => {
              const source = product.evidence?.find((item) => item.evidenceId === ref);
              const resource = product.resources.find(
                (item) => item.fileVersionId === ref || item.assetId === ref,
              );
              return source ? (
                <dd key={ref}>
                  <a className="spe-source" href={productReferenceLink(source.url, locale)} target="_blank" rel="noreferrer">
                    {source.title} ↗
                  </a>
                </dd>
              ) : resource ? (
                <dd key={ref}>
                  <a className="spe-source" href={resource.url} target="_blank" rel="noreferrer">
                    {resource.displayName} ↗
                  </a>
                </dd>
              ) : null;
            })}
          </div>
        );
      })}
    </dl>
  );
  const documents = product.resources.filter(
    (resource) => resource.relationKind !== 'image' && resource.relationKind !== 'image-variant',
  );
  const resourceScope = (resource: components['schemas']['Resource']) =>
    resource.relationKind === 'series-cad'
      ? t('系列资料 · 后缀需核对', 'Series reference · check the suffix')
      : resource.associationState === 'confirmed'
        ? t('型号关联已核对', 'Model association reviewed')
        : t(
            '参考资料 · 完整型号与配置关联待核对',
            'Reference document · complete model and configuration to confirm',
          );
  const bundleScope = t(
    '系列和目录参考保留适用范围；机械参考仅保留原公开CAD登记关系，完整订货后缀与配置尚未独立核对。',
    'Series and catalogue references retain their scope. Mechanical references preserve the public CAD registry association; the complete ordering suffix and configuration are not independently verified.',
  );
  const summaryText = [
    product.displayName,
    `${t('完整型号', 'Full model')}: ${product.model || t('待确认', 'To confirm')}`,
    ...[...connectors, ...installation].map(
      (field) =>
        `${field.label}: ${valueFor(field)} · ${statusText(statusFor(field))}${field.note ? ` · ${field.note}` : ''}`,
    ),
    t('产品页面', 'Product page') +
      ': ' +
      new URL(productUrl, globalThis.location?.origin ?? 'https://fuzuki.cn').href,
    ...(product.evidence?.map((source) => `${source.title}: ${source.url}`) ?? []),
    ...documents.map(
      (resource) => `${resource.displayName} · ${resourceScope(resource)}: ${resource.url}`,
    ),
    ...(product.documentBundle
      ? [
          `${t('本型号资料包', 'Product document bundle')}: ${new URL(product.documentBundle.url, globalThis.location?.origin ?? 'https://fuzuki.cn').href}`,
          bundleScope,
        ]
      : []),
    `${t('购买入口', 'Purchase listing')}: ${purchaseUrl}`,
    t(
      '下单前核对完整型号、所选规格、配件及数量。',
      'Before ordering, recheck the full model, selected option, accessories and quantity.',
    ),
  ].join('\n');
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(summaryText);
      setCopyState('copied');
    } catch {
      setCopyState('manual');
    }
  };
  return (
    <section
      className={`selection-product-evidence${compact ? ' is-compact' : ''}`}
      aria-label={t('本型号选型资料', 'Selection evidence for this model')}
    >
      {!showPurchase && (
        <a
          className="spe-button"
          href={'/support?' + new URLSearchParams({ locale, pid: product.legacyPid ?? product.productId })}
        >
          {t('带型号咨询技术支持', 'Check this model with technical support')} →
        </a>
      )}
      {showPurchase && <div className="spe-purchase">
        <p className="spe-status">
          {reviewed
            ? t('淘宝规格已对应', 'Taobao option matched')
            : product.purchaseUrl
              ? t('商品页内选规格', 'Choose an option on the listing')
              : t('店铺确认购买规格', 'Confirm the option with the store')}
        </p>
        {reviewed?.optionLabel && (
          <>
            <p className="spe-option">
              {t('规格', 'Option')}：{english ? reviewed.optionLabel.en : reviewed.optionLabel.zh}
            </p>
            {english && (
              <details className="spe-note">
                <summary>Original Taobao option label</summary>
                <p>{reviewed.optionLabel.zh}</p>
              </details>
            )}
          </>
        )}
        <div className="spe-actions">
          <a className="spe-button spe-primary" href={purchaseUrl} target="_blank" rel="noreferrer">
            {product.purchaseUrl
              ? t('打开淘宝商品页', 'Open Taobao listing')
              : t('咨询官方淘宝店', 'Ask the official Taobao store')}{' '}
            ↗
          </a>
          <button className="spe-button" type="button" aria-describedby={statusId} onClick={copy}>
            {t('复制本款资料', 'Copy product details')}
          </button>
        </div>
        <p className="spe-note">
          {reviewed
            ? t(
                '下单前核对完整型号、淘宝所选规格、配件及数量。',
                'Before ordering, recheck the full model, selected option, accessories and quantity.',
              )
            : t(
                '未确认具体选项，请按完整型号核对；相似名称不代表同一配置。',
                'The exact option is unverified. Check the full model; similar names do not establish the same configuration.',
              )}
        </p>
        <p id={statusId} role="status" className="spe-copy-status">
          {copyState === 'copied'
            ? t(
                '已复制型号、已知参数、待确认项与来源链接。',
                'Model, documented fields, unknowns and source links copied.',
              )
            : copyState === 'manual'
              ? t('请选中下方内容，手动复制。', 'Select the text below and copy it manually.')
              : ''}
        </p>
        {copyState === 'manual' && (
          <textarea
            className="spe-copy-text"
            rows={8}
            readOnly
            value={summaryText}
            aria-label={t('本款资料（手动复制）', 'Product details for manual copying')}
            onFocus={(event) => event.currentTarget.select()}
          />
        )}
      </div>}
      <details
        className="spe-section"
        onToggle={(event) => setVisualOpen(event.currentTarget.open)}
      >
        <summary>{t('看接口图片与配置', 'Connector images and configuration')}</summary>
        {visualOpen && (
          <div className="spe-section-body">
            {currentImage ? (
              <figure className="spe-visual">
                <img
                  className="spe-main-image"
                  src={currentImage.url}
                  alt={`${product.displayName} · ${currentImage.label}`}
                  loading="lazy"
                />
                <figcaption>
                  <strong>{currentImage.label}</strong>
                  <span>
                    {t(
                      '产品图片参考；视图编号不代表接口或配件数量，也不代表正反面。',
                      'Product image reference. View numbers are not connector/accessory counts or front/rear labels.',
                    )}
                  </span>
                </figcaption>
              </figure>
            ) : (
              <p className="spe-note">
                {t(
                  '暂无本款可用图片，请提供产品实拍或联系技术人员。',
                  'No product image is available. Supply a photo or contact our technical team.',
                )}
              </p>
            )}
            {images.length > 1 && (
              <div
                className="spe-thumbnails"
                role="group"
                aria-label={t('选择产品视图', 'Select a product view')}
              >
                {images.map((image, index) => (
                  <button
                    type="button"
                    key={image.url}
                    aria-pressed={index === imageIndex}
                    aria-label={`${t('视图', 'View')} ${index + 1} · ${product.displayName}`}
                    onClick={() => setImageIndex(index)}
                  >
                    <img src={image.url} alt="" loading="lazy" className="spe-thumbnail-image" />
                    <span>
                      {t('视图', 'View')} {index + 1}
                    </span>
                  </button>
                ))}
              </div>
            )}
            {fields(connectors)}
          </div>
        )}
      </details>
      <details className="spe-section">
        <summary>{t('分别核对安装条件', 'Check installation conditions separately')}</summary>
        <div className="spe-section-body">
          <p className="spe-note">
            {t(
              '开孔、安装板厚、外形和板后空间是不同尺寸，请按实际安装情况核对。',
              'Cutout, plate thickness, overall size and rear clearance are separate dimensions. Check each against the actual installation.',
            )}
          </p>
          {fields(installation)}
        </div>
      </details>
      <details className="spe-section">
        <summary>{t('图纸与资料下载', 'Drawings and document downloads')}</summary>
        <div className="spe-section-body">
          {product.documentBundle && (
            <div className="spe-bundle">
              <a
                className="spe-button"
                href={product.documentBundle.url}
                download={`${product.model || product.productId}.zip`}
              >
                {t('下载本型号资料包 ZIP', 'Download product ZIP bundle')} ·{' '}
                {fileDescription('application/zip', product.documentBundle.byteSize, locale)}
              </a>
              <p className="spe-note">{bundleScope}</p>
            </div>
          )}
          {documents.length ? (
            <ul className="spe-documents">
              {documents.map((resource) => (
                <li key={resource.fileVersionId}>
                  <strong>{resource.displayName}</strong>
                  <p className="spe-note">
                    {resourceScope(resource)} ·{' '}
                    {fileDescription(resource.mimeType, resource.byteSize, locale)}
                  </p>
                  {resource.associationEvidence && (
                    <p className="spe-note">{resource.associationEvidence}</p>
                  )}
                  <a href={resource.url} download>
                    {t('下载', 'Download')} ↓
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <p className="spe-note">
              {t(
                '暂无与完整型号直接对应的单份图纸；请带完整型号联系技术人员，或查看资料包内的参考范围。',
                'No individual drawing is associated with this full model. Contact our technical team with the exact model, or check the applicability notes in an available bundle.',
              )}
            </p>
          )}
        </div>
      </details>
    </section>
  );
}
export default ProductEvidence;
