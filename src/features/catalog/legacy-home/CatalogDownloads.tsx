import React from 'react';
import { Link, useIntl } from './presentation';

export default function CatalogDownloads() {
  const intl = useIntl();
  return (
    <section id="catalog-downloads" className="bg-gray-50 dark:bg-gray-800 py-10 md:py-14">
      <div className="container">
        <div className="rounded-2xl border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-900 p-6 md:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <p className="text-secondary dark:text-gray-300 font-semibold text-sm mb-2">
              FUZUKI 2026 · PDF
            </p>
            <h2 className="text-2xl font-bold text-primary dark:text-white mb-3">
              {intl.formatMessage({ id: 'catalogs.homeTitle' })}
            </h2>
            <p className="text-gray-600 dark:text-gray-300">
              {intl.formatMessage({ id: 'catalogs.homeDescription' })}
            </p>
          </div>
          <Link to="/downloads" className="btn shrink-0 text-center">
            {intl.formatMessage({ id: 'catalogs.homeAction' })}
          </Link>
        </div>
      </div>
    </section>
  );
}
