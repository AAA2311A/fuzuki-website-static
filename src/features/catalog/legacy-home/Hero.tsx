import React from 'react';
import { Link, useIntl } from './presentation';
import HomeProductSearch from './HomeProductSearch';

export default function Hero() {
  const en = useIntl().locale === 'en';
  const products = [
    {
      family: 'MSDD90401S', name: en ? 'RJ45 adapters' : '网口转接器',
      image: '/assets/MSDD90401S-home.0c9b74bb0f58.webp',
      to: '/products-list?type=adapter&search=MSDD90401S',
    },
    {
      family: 'MSDD90341F', name: en ? 'USB adapters' : 'USB 转接器',
      image: '/assets/MSDD90341F-home.07106c2d9ff1.webp',
      to: '/products-list?type=adapter&search=MSDD90341F',
    },
    {
      family: en ? 'Panels' : '组合面板', name: en ? 'Front access' : '前置组合面板',
      image: '/assets/panel-home.4f8231c88413.webp', to: '/products-list?type=panel',
    },
  ];
  const shortcuts = [
    {to:'/selection', title:en ? 'Selection assistant' : '智能选型', detail:en ? 'Describe your requirements' : '按接口和使用需求找型号',
     path:'M3 8h10m4 0h4M3 16h4m4 0h10M17 8a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM11 16a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z'},
    {to:'/downloads', title:en ? 'Drawings & STP' : '图纸与资料', detail:en ? 'CAD, 3D files and catalogues' : '下载开孔图、STP 和样本',
     path:'M5 3h10l4 4v14H5zM14 3v5h5m-7 3v6m-3-3 3 3 3-3'},
    {to:'/configure', title:en ? 'Configure a panel' : '组合面板定制', detail:en ? 'Choose ports and quantities' : '按接口类型和数量配置',
     path:'M2 5h20v14H2zM6 9h5v6H6zM15 10h3m-3 4h3'},
    {to:'/global', title:en ? 'Bulk enquiry' : '批量询价', detail:en ? 'Send your purchasing list' : '提交多型号采购清单',
     path:'M4 3h16v18H4zM8 8h.5m3 0H16M8 12h.5m3 0H16M8 16h.5m3 0H16'},
  ];
  return (
    <section className="company-hero" aria-labelledby="company-hero-title">
      <div className="container company-hero-grid">
        <div className="company-hero-copy">
          <p className="hero-kicker">{en ? 'FUZUKI' : '富崎 FUZUKI'} <span>Industrial connectivity</span></p>
          <h1 id="company-hero-title">{en ? 'Industrial interfaces and panels' : '工业接口与组合面板'}</h1>
          <p className="company-hero-intro">
            {en ? 'Find panel-mount RJ45 and USB adapters, combination panels and cables by model or cutout.'
              : '按型号、接口或开孔尺寸，查规格、价格和图纸。'}
          </p>
          <HomeProductSearch />
        </div>
        <div className="hero-showcase" role="group" aria-label={en ? 'Product families' : '产品系列'}>
          <div className="hero-stage" aria-live="polite">
            {products.map((item, index) => (
              <Link className="hero-product" to={item.to} key={item.family} hidden={index !== 0}>
                <img src={item.image} alt={item.name} width={640} height={640}
                  loading={index === 0 ? 'eager' : 'lazy'} decoding="async" />
                <span className="hero-model">{item.family}<span aria-hidden="true">↗</span></span>
              </Link>
            ))}
          </div>
          <div className="hero-switch" hidden>
            {products.map((item, index) => (
              <button type="button" key={item.family} aria-pressed={index === 0}>{item.name}</button>
            ))}
          </div>
        </div>
      </div>
      <nav className="hero-services" aria-label={en ? 'Product services' : '选型与采购服务'}>
        <div className="container">
          {shortcuts.map(item => (
            <Link key={item.to} to={item.to}>
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={item.path}/></svg>
              <span><strong>{item.title}</strong><small>{item.detail}</small></span>
              <span aria-hidden="true">→</span>
            </Link>
          ))}
        </div>
      </nav>
    </section>
  );
}
