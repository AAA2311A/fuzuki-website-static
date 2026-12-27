import React from 'react';
import { Link, useIntl } from './presentation';
import HomeProductSearch from './HomeProductSearch';

export default function Hero() {
  const en = useIntl().locale === 'en';
  const products = [
    {
      name: en ? 'Panel-mount RJ45' : '柜门网口转接器',
      series: 'MSDD90401S',
      to: '/products-list?type=adapter&search=MSDD90401S',
      img: 'MSDD90401S-home.0c9b74bb0f58.webp',
    },
    {
      name: en ? 'Combination panels' : '前置组合面板',
      series: en ? 'Power & data' : '电源与数据接口',
      to: '/products-list?type=panel',
      img: 'panel-home.4f8231c88413.webp',
    },
    {
      name: en ? 'Panel-mount USB' : '柜门 USB 转接器',
      series: 'MSDD90341F',
      to: '/products-list?type=adapter&search=MSDD90341F',
      img: 'MSDD90341F-home.07106c2d9ff1.webp',
    },
  ];
  const actions = [
    {
      to: '/selection#door-cutout',
      title: en ? 'Find a port by cutout' : '柜门上已有孔，怎么选网口？',
      sub: en ? '22.5 mm, 30 mm or rectangular' : '圆孔 22.5 / 30 mm 或矩形孔',
      icon: (
        <>
          <circle cx="16" cy="16" r="10" />
          <path d="M16 2v8m0 12v8M2 16h8m12 0h8" />
        </>
      ),
    },
    {
      to: '/configure',
      title: en ? 'Custom panels' : '组合面板定制',
      sub: en ? 'Combine power, USB, RJ45 and serial' : '选择电源、网口、USB 和串口',
      icon: (
        <>
          <rect x="4" y="5" width="24" height="22" rx="2" />
          <path d="M16 5v22M4 16h12m-8-5h4m-4 10h4m8-12h4v14h-4z" />
        </>
      ),
    },
    {
      to: '/downloads',
      title: en ? 'Drawings & STP' : '下载图纸 / STP',
      sub: en ? 'Look up technical files by model' : '按型号查尺寸图、三维模型和样本',
      icon: <path d="M6 3h13l7 7v18H6zM18 3v8h8m-10 2v10m-4-4 4 4 4-4" />,
    },
  ];
  return (
    <section className="company-hero" aria-labelledby="company-hero-title">
      <div className="cabinet-scene">
        <img
          className="cabinet-floor"
          src="/assets/cabinet-floor.webp"
          width="1920"
          height="1088"
          alt=""
          fetchPriority="high"
        />
        <div className="container cabinet-content">
          <div className="cabinet-copy">
            <p className="cabinet-brand">
              {en ? 'FUZUKI  /  INDUSTRIAL CONNECTIVITY' : 'FUZUKI　富崎工业连接'}
            </p>
            <h1 id="company-hero-title">
              {en ? 'Industrial interfaces & combination panels' : '工业接口与组合面板'}
            </h1>
            <p className="cabinet-summary">
              {en
                ? 'Connect to your PLC from outside the cabinet. Find a port or build a custom panel.'
                : '不用打开柜门，就能连接 PLC、调试设备。'}
            </p>
            <HomeProductSearch />
          </div>
          <nav className="cabinet-showcase" aria-label={en ? 'Featured products' : '产品推荐'}>
            <div aria-live="polite">
              {products.map(({ name, series, to, img }, index) => (
                <Link key={img} to={to} hidden={index !== 0} data-featured-product="">
                  <img src={'/assets/' + img} alt="" width="76" height="76" />
                  <span>
                    <strong>{series}</strong>
                    {name} ↗
                  </span>
                </Link>
              ))}
            </div>
            <div className="cabinet-controls" hidden>
              {[-1, 1].map((step) => (
                <button
                  key={step}
                  type="button"
                  data-step={step}
                  aria-label={
                    step < 0 ? (en ? 'Previous product' : '上一款') : en ? 'Next product' : '下一款'
                  }
                >
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 18 18"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    aria-hidden="true"
                  >
                    <path d={step < 0 ? 'M11 3L5 9l6 6' : 'M7 3l6 6-6 6'} />
                  </svg>
                </button>
              ))}
            </div>
          </nav>
        </div>
      </div>
      <nav
        className="container cabinet-actions"
        aria-label={en ? 'Selection and drawings' : '选型与图纸'}
      >
        {actions.map(({ to, title, sub, icon }) => (
          <Link to={to} key={to}>
            <svg
              width="36"
              height="36"
              viewBox="0 0 32 32"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinejoin="round"
              strokeLinecap="round"
              aria-hidden="true"
            >
              {icon}
            </svg>
            <span>
              <strong>{title}</strong>
              <small>{sub}</small>
            </span>
            <span aria-hidden="true">→</span>
          </Link>
        ))}
      </nav>
    </section>
  );
}
