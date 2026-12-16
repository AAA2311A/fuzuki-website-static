import React from 'react';

import resources from './official-brand-resources.json';

/** Public references remain on the manufacturer's own site. */
export default function OfficialBrandResources({
  compact = false,
  brand = 'all',
  locale,
}: {
  compact?: boolean;
  brand?: string;
  locale: string;
}) {
  const english = locale.startsWith('en');
  const groups = resources.groups.filter(
    (group) => brand === 'all' || brand === 'fuzuki' || group.id === brand,
  );
  const title = english ? 'Murr & PATLITE official references' : '穆尔与派特莱官方资料';
  const content = (
    <>
      <p className="text-sm text-gray-600 dark:text-gray-300 leading-6 mb-4">
        {english
          ? 'Choose a product family first, then check its complete ordering code and current drawings. Catalogue editions may differ from the supplied version.'
          : '先按用途找到系列，再核对完整订货号与图纸。目录版本可能与实际供货版本不同。'}
      </p>
      <div className={compact ? 'space-y-5' : 'grid gap-4 md:grid-cols-2'}>
        {groups.map((group) => (
          <section
            key={group.id}
            className={compact ? '' : 'rounded-xl border border-gray-200 p-5 dark:border-gray-600'}
          >
            <h3 className="font-bold text-primary dark:text-white">
              {english ? group.nameEn : group.nameZh}
            </h3>
            <p className="text-sm leading-6 text-gray-600 dark:text-gray-300 my-2">
              {english ? group.descriptionEn : group.descriptionZh}
            </p>
            <ul className="space-y-1 list-none">
              {group.links.map((link) => (
                <li key={link.url}>
                  <a
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center min-h-[44px] text-sm underline underline-offset-4 text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-secondary rounded"
                  >
                    {english ? link.titleEn : link.titleZh} ↗
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <p className="text-xs text-gray-500 dark:text-gray-400 mt-4">
        {english ? 'Official reference links checked: ' : '官方资料入口核对日期：'}
        {resources.reviewedAt}
      </p>
    </>
  );
  return compact ? (
    <details className="selection-help official-brand-resources">
      <summary>{title}</summary>
      <div className="mt-3">{content}</div>
    </details>
  ) : (
    <section aria-label={title} className="my-10">
      <h2 className="text-2xl font-bold text-primary dark:text-white mb-3">{title}</h2>
      {content}
    </section>
  );
}
