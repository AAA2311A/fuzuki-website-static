import React from 'react';
import { Link, useIntl } from './presentation';
export default function HomeProductSearch() {
  const intl = useIntl();
  const en = intl.locale === 'en';
  const t = (id: string) => intl.formatMessage({ id });
  return (
    <div className="home-product-search mb-4 text-left">
      <form action="/products-list" role="search">
        <label
          htmlFor="home-product-search"
          className="mb-2 block text-sm font-semibold text-gray-700 dark:text-gray-200"
        >
          {t('customer.homeSearch')}
        </label>
        <div className="hero-query">
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
            <circle cx="10.5" cy="10.5" r="7" /><path d="m16 16 5 5" />
          </svg>
          <input
            id="home-product-search"
            name="search"
            type="search"
            maxLength={500}
            autoComplete="off"
            aria-describedby="home-search-hint"
            placeholder={t('homeSearch.placeholder')}
            className="min-w-0 flex-1"
          />
          <button type="submit" className="btn shrink-0">
            {t('homeSearch.submit')}
          </button>
        </div>
        <input name="locale" value={intl.locale} type="hidden" />
        <div id="home-search-hint">
          <span>{en ? 'Try' : '试试'}</span>
          {['MSDD08', 'MSDD90401S', 'USB'].map(term => (
            <button type="button" key={term} data-home-example={term}>{term}</button>
          ))}
          <Link to="/products-list?cutout=30mm">{en ? 'Ø30 mm cutout' : '开孔 30 mm'}</Link>
        </div>
      </form>
    </div>
  );
}
