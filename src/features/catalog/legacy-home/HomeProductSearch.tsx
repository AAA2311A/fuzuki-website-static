import React from 'react';
import { Link, useIntl } from './presentation';
export default function HomeProductSearch() {
  const intl = useIntl();
  const en = intl.locale === 'en';
  const t = (id: string) => intl.formatMessage({ id });
  return (
    <div className="home-product-search">
      <form action="/products-list" role="search">
        <div className="cabinet-query">
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth="2"
            fill="none"
            aria-hidden="true"
          >
            <circle cx="10" cy="10" r="7" />
            <path d="m15 15 6 6" />
          </svg>
          <input
            id="home-product-search"
            name="search"
            type="search"
            maxLength={500}
            autoComplete="off"
            aria-label={t('customer.homeSearch')}
            aria-describedby="home-search-hint"
            placeholder={en ? 'Model, port or cutout' : '输入型号、接口或孔径'}
          />
          <button type="submit">{t('homeSearch.submit')}</button>
        </div>
        <input name="locale" value={intl.locale} type="hidden" />
        <p id="home-search-hint">
          {en ? 'Try' : '试试'}
          {[
            'MSDD90401S',
            en ? '30mm RJ45' : '30mm 网口',
            en ? 'USB female to female' : 'USB 母对母',
          ].map((q) => (
            <Link key={q} to={'/products-list?search=' + encodeURIComponent(q)}>
              {q}
            </Link>
          ))}
        </p>
      </form>
    </div>
  );
}
