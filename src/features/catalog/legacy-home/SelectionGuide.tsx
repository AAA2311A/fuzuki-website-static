import React from 'react';
import { Link, useIntl } from './presentation';
import { COMPANY_WECHAT_URL, TAOBAO_URL } from './public-links';

export default function SelectionGuide() {
  const intl = useIntl();
  const english = intl.locale.startsWith('en');
  const text = english
    ? {
        eyebrow: 'PRODUCT SELECTION',
        title: 'Ready to find the right product?',
        intro:
          'Search a model, check the panel opening, or put together your panel requirements. Compare the product drawings before ordering.',
        model: 'I have a model',
        modelHelp: 'Find pictures, specifications and files',
        cutout: 'Select by panel opening',
        cutoutHelp: 'Start with 30 mm, then adjust the filter',
        configure: 'Plan a combination panel',
        configureHelp: 'Choose interfaces and prepare a request',
        check: 'Three things to check',
        steps: [
          ['Interface', 'RJ45, USB, power — and the required connection at both ends.'],
          ['Installation', 'Panel opening, plate thickness and the space behind it.'],
          [
            'Operating conditions',
            'Environment and sealing requirements when connected or capped.',
          ],
        ],
        unsure: 'Need help narrowing it down?',
        assistant: 'Ask the selection assistant',
        contact: 'Contact our team on WeCom',
        files: 'Product catalogues and language editions',
      }
    : {
        eyebrow: '产品选型',
        title: '从型号或需求开始，找到适合的产品',
        intro:
          '已有型号直接搜索；不确定型号，从开孔和使用需求开始。产品图片、参数和图纸放在一起，方便核对。',
        model: '已有型号',
        modelHelp: '查图片、参数和产品资料',
        cutout: '按开孔找产品',
        cutoutHelp: '从 30 mm 开孔开始，可改筛选',
        configure: '组合面板需求',
        configureHelp: '选接口、填尺寸，整理定制需求',
        check: '选型先确认这三件事',
        steps: [
          ['接口连接', '网口、USB 或电源，两端需要怎样连接。'],
          ['安装尺寸', '开孔尺寸、安装板厚，以及面板背后的空间。'],
          ['使用环境', '安装场景，以及连接或盖帽状态下的防护要求。'],
        ],
        unsure: '不确定怎么选？',
        assistant: '让选型助手帮你缩小范围',
        contact: '企业微信联系技术人员',
        files: '查看产品样本与各语言资料',
      };
  const entries = [
    { title: text.model, help: text.modelHelp, href: '/products-list', icon: '⌕' },
    { title: text.cutout, help: text.cutoutHelp, href: '/products-list?cutout=30mm', icon: '⌀' },
    { title: text.configure, help: text.configureHelp, href: '/configure', icon: '▦' },
  ];
  return (
    <section
      id="product-selection"
      aria-labelledby="home-selection-title"
      className="relative bg-light py-10 dark:bg-gray-800 md:py-16"
    >
      <div className="container relative grid items-center gap-8 lg:grid-cols-[1.35fr_1fr] lg:gap-14">
        <div className="min-w-0">
          <p className="mb-3 text-sm font-semibold tracking-wide text-gray-600 dark:text-gray-300">
            {text.eyebrow}
          </p>
          <h2
            id="home-selection-title"
            className="mb-5 max-w-2xl text-2xl font-bold leading-tight text-primary dark:text-white sm:text-3xl"
          >
            {text.title}
          </h2>
          <p className="mb-6 max-w-xl text-base leading-relaxed text-gray-600 dark:text-gray-300">
            {text.intro}
          </p>
          <nav
            aria-label={english ? 'Start your product selection' : '开始产品选型'}
            className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-3"
          >
            {entries.map((entry) => (
              <Link
                key={entry.href}
                to={entry.href}
                className="flex min-h-[76px] items-center gap-3 rounded-xl border border-gray-200 bg-white p-3 transition-colors hover:border-gray-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-secondary dark:border-gray-600 dark:bg-gray-900 sm:block"
              >
                <span
                  aria-hidden="true"
                  className="text-xl font-semibold text-secondary dark:text-gray-300"
                >
                  {entry.icon}
                </span>
                <span>
                  <strong className="block text-sm text-gray-900 dark:text-white sm:mt-2">
                    {entry.title}
                  </strong>
                  <span className="mt-1 block text-xs leading-relaxed text-gray-500 dark:text-gray-300">
                    {entry.help}
                  </span>
                </span>
              </Link>
            ))}
          </nav>
          <a
            href={TAOBAO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-5 inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-gray-300 bg-white px-5 py-3 text-sm font-semibold text-gray-800 hover:bg-gray-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary dark:border-gray-600 dark:bg-gray-900 dark:text-gray-200"
          >
            {intl.formatMessage({ id: 'shop.buy' })} · {intl.formatMessage({ id: 'taobao' })}
            <span aria-hidden="true">↗</span>
          </a>
          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-3 text-sm">
            <Link to="/downloads" className="underline underline-offset-4 dark:text-gray-200">
              {text.files}
            </Link>
            <a
              href={COMPANY_WECHAT_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-4 dark:text-gray-200"
            >
              {text.contact} ↗
            </a>
          </div>
        </div>
        <aside className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-600 dark:bg-gray-900 lg:p-8">
          <h2 className="mb-5 text-lg font-semibold text-gray-900 dark:text-white">{text.check}</h2>
          <ol className="space-y-5">
            {text.steps.map(([title, help], index) => (
              <li key={title} className="flex gap-3">
                <span
                  aria-hidden="true"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gray-100 text-sm font-semibold text-gray-800 dark:bg-gray-800 dark:text-gray-200"
                >
                  {index + 1}
                </span>
                <div>
                  <h3 className="font-semibold text-gray-800 dark:text-gray-100">{title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-gray-500 dark:text-gray-300">
                    {help}
                  </p>
                </div>
              </li>
            ))}
          </ol>
          <div className="mt-6 border-t border-gray-200 pt-5 dark:border-gray-700">
            <p className="mb-2 text-sm text-gray-500 dark:text-gray-300">{text.unsure}</p>
            <Link
              to="/selection"
              className="inline-flex min-h-[44px] items-center text-sm font-semibold text-gray-800 underline underline-offset-4 dark:text-gray-200"
            >
              {text.assistant} →
            </Link>
          </div>
        </aside>
      </div>
    </section>
  );
}
