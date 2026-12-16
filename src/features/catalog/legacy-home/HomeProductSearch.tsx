import React from 'react';
import { useIntl } from './presentation';
export default function HomeProductSearch() {
  const intl = useIntl();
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
        <div className="flex gap-2">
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
        <p id="home-search-hint">{t('homeSearch.hint')}</p>
      </form>
    </div>
  );
}
