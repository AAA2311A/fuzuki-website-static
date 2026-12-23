import React from 'react';
import { Link, useIntl } from './presentation';
import HomeProductSearch from './HomeProductSearch';

const panelImage = '/assets/panel-home.4f8231c88413.webp';
const ethernetImage = '/assets/MSDD90401S-home.0c9b74bb0f58.webp';
const usbImage = '/assets/MSDD90341F-home.07106c2d9ff1.webp';

export default function Hero() {
  const english = useIntl().locale.startsWith('en');
  const text = english
    ? {
        title: 'FUZUKI',
        accent: 'Industrial interfaces & combination panels',
        intro:
          'RJ45 and USB adapters, front-access combination panels and connecting cables, with product selection and drawing support.',
        shortcuts: 'Find products and drawings',
        cutout: 'Which RJ45 port fits my cabinet cutout?',
        files: 'Drawings / STP',
        configure: 'Custom panels',
        products: 'Explore FUZUKI products',
        panel: 'Combination panels',
        ethernet: 'RJ45 adapters',
        usb: 'USB adapters',
        panelAlt: 'FUZUKI combination panel with an open cover',
        ethernetAlt: 'FUZUKI panel-mount RJ45 adapters with protective caps',
        usbAlt: 'FUZUKI panel-mount USB adapters with protective caps',
      }
    : {
        title: '富崎 FUZUKI',
        accent: '工业接口与组合面板',
        intro: '网口、USB 转接器、前置组合面板与连接线缆，提供选型和图纸资料支持。',
        shortcuts: '查找产品与图纸',
        cutout: '柜门上已有孔，怎么选网口？',
        files: '下载图纸 / STP',
        configure: '组合面板定制',
        products: '查看富崎产品',
        panel: '前置组合面板',
        ethernet: '网口转接器',
        usb: 'USB 转接器',
        panelAlt: '富崎前置组合面板产品实图，防护盖开启状态',
        ethernetAlt: '富崎带防护盖的面板安装网口转接器实拍',
        usbAlt: '富崎带防护盖的面板安装 USB 转接器实拍',
      };

  return (
    <section className="company-hero" aria-labelledby="company-hero-title">
      <div className="container company-hero-grid">
        <div className="company-hero-copy">
          <h1 id="company-hero-title">
            {text.title}
            <span>{text.accent}</span>
          </h1>
          <p className="company-hero-intro">{text.intro}</p>
          <HomeProductSearch />
          <nav className="company-hero-shortcuts" aria-label={text.shortcuts}>
            <Link to="/selection#door-cutout">
              <span>{text.cutout}</span>
              <span aria-hidden="true">→</span>
            </Link>
            <Link to="/downloads">
              <span>{text.files}</span>
              <span aria-hidden="true">→</span>
            </Link>
            <Link to="/configure">
              <span>{text.configure}</span>
              <span aria-hidden="true">→</span>
            </Link>
          </nav>
        </div>
        <nav className="company-hero-visual" aria-label={text.products}>
          <Link to="/products-list?type=panel" className="company-hero-product company-hero-panel">
            <div className="company-hero-photo">
              <img
                src={panelImage}
                alt={text.panelAlt}
                width={800}
                height={800}
                loading="eager"
                decoding="async"
              />
            </div>
            <span className="company-hero-caption">
              {text.panel}
              <span aria-hidden="true">↗</span>
            </span>
          </Link>
          <Link
            to="/products-list?type=adapter&search=MSDD90401S"
            className="company-hero-product company-hero-ethernet"
          >
            <div className="company-hero-photo">
              <img
                src={ethernetImage}
                alt={text.ethernetAlt}
                width={1280}
                height={1280}
                loading="eager"
                decoding="async"
              />
            </div>
            <span className="company-hero-caption">
              {text.ethernet}
              <span aria-hidden="true">↗</span>
            </span>
          </Link>
          <Link
            to="/products-list?type=adapter&search=MSDD90341F"
            className="company-hero-product company-hero-usb"
          >
            <div className="company-hero-photo">
              <img
                src={usbImage}
                alt={text.usbAlt}
                width={1024}
                height={1024}
                loading="eager"
                decoding="async"
              />
            </div>
            <span className="company-hero-caption">
              {text.usb}
              <span aria-hidden="true">↗</span>
            </span>
          </Link>
        </nav>
      </div>
    </section>
  );
}
