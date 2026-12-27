import { AdviceLinks } from './SelectionRoutes';
import { productGuides, guideUrl, guides } from '../catalog/selection-guides';
import type { components } from '@fuzuki/api-client/public';
import { type Message } from './conversation-state';
import { legacySourceCard, sourceCard, type SourceCard } from './source-card';
import { useProductDetails } from './useProductDetails';
import ProductEvidence from './ProductEvidence';
import { productLink, productReferenceLink } from '../catalog/product-navigation';
import { canOfferPurchase } from './selection-handoff';
import SelectionChecks from './SelectionChecks';
import {
  comparisonFields,
  specificationLabel,
  specificationValue,
} from '../catalog/specification-view';
const contact = 'https://work.weixin.qq.com/ca/cawcde4d18610434ac';
type Translate = (key: string, values?: Record<string, string | number>) => string;

// ──────────────────── 答复与引用展示 ────────────────────

function Source({ source, number, t, locale }: { source: SourceCard; number: number; t: Translate; locale: string }) {
  return (
    <div className="selection-source">
      <div className="selection-source-body">
        <div className="selection-source-heading">
          <span className="selection-source-number">[{number}]</span>
          <strong>{source.title}</strong>
        </div>
        <div className="selection-source-meta">
          {source.status}
          {source.page && <span>{t('page', { page: source.page })}</span>}
        </div>
        {source.excerpt && (
          <details className="selection-source-excerpt">
            <summary>{t('sourceExcerpt')}</summary>
            <p>{source.excerpt}</p>
          </details>
        )}
        {source.href ? (
          <a href={productReferenceLink(source.href, locale)} target="_blank" rel="noopener noreferrer">
            {t('openSource')} ↗
          </a>
        ) : (
          <span className="selection-source-unlinked">{t('sourceNoLink')}</span>
        )}
      </div>
    </div>
  );
}

export default function Answer({
  message,
  locale,
  t,
  followup,
}: {
  followup?: React.ReactNode;
  message: Message;
  locale: components['schemas']['Locale'];
  t: Translate;
}) {
  const response = message.role === 'assistant' ? message.response : undefined;
  const decision = response?.decision;
  // Some limits are also emitted as plain-text copies of the per-model checks.
  const shownLimits = new Set(
    decision?.engineeringResults
      .filter(
        (row) =>
          row.comparison === 'unmet' &&
          decision.candidates.some(({ product }) => product.model === row.modelRef || product.productId === row.modelRef),
      )
      .map(
        (row) =>
          `${row.modelRef} · ${row.ruleId}: ${row.requestedValue ?? ''} / ${row.documentedValue ?? ''}`,
      ),
  );
  const limits = decision?.unmetRequirements.filter((item) => !shownLimits.has(item)) ?? [];
  const details = useProductDetails(
    response?.releaseId,
    locale,
    response?.decision.candidates.map(({ product }) => product.productId).join(',') ?? '',
  );
  const sources = response
    ? response.decision.evidence.map(sourceCard)
    : message.role === 'legacy'
      ? message.sources.map(legacySourceCard)
      : [];
  return (
    <>
      <div className="selection-message-byline">
        {t(message.role === 'user' ? 'you' : 'assistant')}
        {response && <span>{t(response.mode === 'rules' ? 'reference' : 'assistant')}</span>}
      </div>
      <p className="selection-answer">
        {response
          ? response.summary || response.answer
          : message.role !== 'assistant'
            ? message.content
            : ''}
      </p>
      {response && (
        <span className="selection-intent">
          {t(
            'intent_' +
              {
                modelLookup: 'model',
                requirementsSearch: 'selection',
                comparison: 'comparison',
                documentLookup: 'drawing',
                troubleshooting: 'troubleshooting',
              }[response.context.intent],
          )}
        </span>
      )}
      {response?.decision.followupQuestions
        .filter((question) => !response.summary.includes(question))
        .map((question) => (
          <p key={question} className="selection-answer">
            {question}
          </p>
        ))}
      {followup}
      {response && <AdviceLinks response={response} english={locale==='en'} />}
      {decision && <SelectionChecks decision={decision} locale={locale} />}
      {limits.length > 0 && (
        <div className="selection-answer-limits">
          <strong>{t('keepInView')}</strong>
          {limits.map((item) => (
            <p key={item}>{item}</p>
          ))}
        </div>
      )}
      {response && response.summary && response.summary !== response.answer && (
        <details className="selection-answer-evidence">
          <summary>{t('answerEvidence')}</summary>
          <p className="selection-answer">{response.answer}</p>
        </details>
      )}
      {details.products.length > 1 && (
        <section className="selection-comparison" aria-label={t('compareTitle')}>
          <h3>{t('compareTitle')}</h3>
          <p>{t('compareScope')}</p>
          <div
            className="selection-comparison-scroll"
            role="region"
            aria-label={t('compareTitle')}
            tabIndex={0}
          >
            <table>
              <thead>
                <tr>
                  <th scope="col">{t('compareField')}</th>
                  {details.products.map((product) => (
                    <th scope="col" key={product.productId}>
                      {product.displayName}
                      {decision?.candidates.some(
                        (item) =>
                          item.product.productId === product.productId && item.match === 'unmet',
                      ) && (
                        <span className="selection-compare-unmet">
                          {locale === 'en' ? 'Not recommended' : '不推荐'}
                        </span>
                      )}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {comparisonFields
                  .filter(
                    (field) =>
                      !['cutoutWidthMm', 'cutoutHeightMm', 'cutoutDiameterMm'].includes(field),
                  )
                  .map((field) => (
                    <tr key={field}>
                      <th scope="row">{specificationLabel(field, locale)}</th>
                      {details.products.map((product) => (
                        <td key={product.productId}>
                          {specificationValue(product.specifications[field], locale)}
                        </td>
                      ))}
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      {response && response.decision.candidates.length > 0 && (
        <div className="selection-sources">
          <h3>{t('relatedTitle')}</h3>
          <p className="selection-source-caution">{t('relatedScope')}</p>
          {response.decision.candidates.map(({ product, match }) => {
            const detail = details.products.find((item) => item.productId === product.productId);
            const thumbnail = detail?.thumbnail ?? product.thumbnail;
            return (
              <div className="selection-source selection-product-source" key={product.productId}>
                {thumbnail && (
                  <div className="selection-source-image">
                    <img src={thumbnail.url} alt={product.displayName} loading="lazy" />
                  </div>
                )}
                <div className="selection-source-body">
                  <div className="selection-source-heading">
                    <strong>{product.displayName}</strong>
                  </div>
                  <p>{product.summary}</p>
                  {match !== "unmet" && productGuides(product.legacyPid ?? product.productId, locale).map(key => (
                    <p key={key}><a href={guideUrl(key)} data-image-preview={guides[key]}>看图核对 · {guides[key]} ↗</a></p>
                  ))}
                  {match === 'unmet' && (
                    <p className="selection-source-warning">
                      {locale === 'en'
                        ? 'Not recommended for the stated requirements.'
                        : '不满足本次要求，不建议选用。'}
                    </p>
                  )}
                  {detail && (
                    <ProductEvidence
                      product={detail}
                      showPurchase={canOfferPurchase(response, product.productId)}
                      locale={locale}
                      releaseId={response.releaseId}
                    />
                  )}
                  {details.failed && (
                    <p className="selection-source-warning">
                      {locale === 'en'
                        ? 'Product details could not be loaded. Open the product page to retry.'
                        : '暂时无法读取完整资料，请打开产品页重试。'}
                    </p>
                  )}
                  <a
                    href={productLink(product.legacyPid ?? product.productId, locale, response.releaseId)}
                  >
                    {t('openProduct')} →
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}
      {sources.length > 0 && (
        <div className="selection-sources">
          <h3>{t('sources')}</h3>
          {sources.slice(0, 3).map((source, index) => (
          <Source key={source.id} source={source} number={index + 1} t={t} locale={locale} />
          ))}
          {sources.length > 3 && (
            <details className="selection-more-sources">
              <summary>{t('moreSources', { count: sources.length - 3 })}</summary>
              {sources.slice(3).map((source, index) => (
              <Source key={source.id} source={source} number={index + 4} t={t} locale={locale} />
              ))}
            </details>
          )}
        </div>
      )}
      {response?.needsHuman && (
        <div className="selection-handoff">
          <p>{t('handoff')}</p>
          <a href={contact} target="_blank" rel="noopener noreferrer">
            {t('contact')} ↗
          </a>
        </div>
      )}
    </>
  );
}
