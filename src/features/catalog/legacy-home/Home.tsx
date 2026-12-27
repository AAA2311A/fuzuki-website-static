import React from 'react';
import { LocaleContext, useIntl } from './presentation';
import './industry.css';
import Hero from './Hero';
import { specialistSites } from './specialist-sites';
import Products from './Products';
import SelectionGuide from './SelectionGuide';
import CatalogDownloads from './CatalogDownloads';
import About from './About';
import Features from './Features';
import Services from './Services';
function SpecialistServices() {
  const { formatMessage: t } = useIntl();
  return (
    <section
      id="specialist-services"
      className="home-specialist-services"
      aria-labelledby="specialist-services-title"
    >
      <div className="container">
        <h2 id="specialist-services-title">{t({ id: 'sites.label' })}</h2>
        <div className="home-specialist-links">
          {specialistSites.map(({ id, href }) => (
            <a href={href} key={id}>
              <strong>{t({ id: `sites.${id}` })}</strong>
              <small>{new URL(href, 'https://fuzuki.cn').hostname}</small>
              <span>{t({ id: `sites.${id}.description` })}</span>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}

function FAQ() {
  const { formatMessage: t, locale } = useIntl();
  return (
    <section id="faq" className="py-20 bg-gray-50 dark:bg-gray-800">
      <div className="container">
        <div className="section-title">
          <h2 className="text-3xl md:text-4xl font-bold text-primary dark:text-white mb-4">
            {t({ id: 'faq.title' })}
          </h2>
          <p className="text-base md:text-lg text-gray-700 dark:text-gray-300 max-w-2xl mx-auto">
            {t({ id: 'faq.subtitle' })}
          </p>
        </div>
        <div className="mt-12 max-w-3xl mx-auto">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="mb-4">
              <button
                type="button"
                data-faq-toggle
                aria-expanded="false"
                aria-controls={`faq-answer-${i}`}
                className="legacy-faq-button w-full p-4 text-left text-lg font-medium rounded-lg flex justify-between items-center bg-white dark:bg-gray-700 text-primary dark:text-white hover:bg-gray-50 dark:hover:bg-gray-600"
              >
                {t({ id: `faq.q${i}` })}
                <span className="flex-shrink-0 ml-2">
                  <i className="fas fa-plus text-primary dark:text-gray-400" />
                </span>
              </button>
              <div id={`faq-answer-${i}`} className="legacy-faq-answer" aria-hidden="true">
                <div className="overflow-hidden">
                  <div className="p-4 bg-white dark:bg-gray-700 rounded-b-lg border-t-0 border border-gray-100 dark:border-gray-600 text-gray-600 dark:text-gray-300">
                    {t({ id: `faq.a${i}` })}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-16 text-center">
          <p className="text-gray-700 mb-6">{t({ id: 'faq.contactPrompt' })}</p>
            <a className="inline-flex items-center min-h-[44px] font-semibold text-primary dark:text-white underline underline-offset-4"
              href={'/support?locale=' + locale + '#technical-answers'}>
              {locale === 'en' ? 'Technical Q&A · Mounting, wiring and retrofits' : '技术问答中心 · 查开孔、接线和替换方案'} →
            </a>
        </div>
      </div>
    </section>
  );
}
export default function Home({ locale }: { locale: string }) {
  return (
    <LocaleContext.Provider value={locale}>
      <Hero />
      <Products />
      <Features />
      <SelectionGuide />
      <CatalogDownloads />
      <SpecialistServices />
      <About />
      <FAQ />
      <Services />
    </LocaleContext.Provider>
  );
}
