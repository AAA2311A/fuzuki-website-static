import React from 'react';
import { Link, useIntl } from './presentation';

export default function Products() {
  const intl = useIntl();
  const zh = intl.locale.startsWith('zh');
  const productList = [
    {
      key: 'adapter',
      img: '/assets/adapter-home.0a91cefcd283.webp',
      detail: zh ? '网口、USB 与信号转接' : 'RJ45, USB and signal adapters',
    },
    {
      key: 'panel',
      img: '/assets/panel-home.4f8231c88413.webp',
      detail: zh ? '电源与数据接口组合' : 'Combined power and data access',
    },
    {
      key: 'wire',
      img: '/assets/wire-home.d6b4773f26bd.webp',
      detail: zh ? '柜门外接与设备连接' : 'Panel access and device connections',
    },
    {
      key: 'other',
      img: '/assets/other-home.a5ab42acc4b8.webp',
      detail: zh ? '安装与接口配套产品' : 'Mounting and interface accessories',
    },
  ];
  return (
    <section id="products" className="home-categories">
      <div className="container">
        <div className="home-section-heading">
          <h2>{zh ? '产品中心' : 'Products'}</h2>
          <a href="#features" className="home-text-link product-scenario-link">{zh ? '行业应用' : 'Applications'} ↓</a>
          <Link to="/products-list" className="home-text-link">
            {zh ? '查看全部产品' : 'View all products'} <span aria-hidden="true">→</span>
          </Link>
        </div>
        <div className="home-category-grid">
          {productList.map((product) => (
            <Link
              key={product.key}
              to={`/products-list?type=${product.key}`}
              className="home-category-card"
            >
              <div className="home-category-image">
                <img
                  src={product.img}
                  alt={intl.formatMessage({ id: `products.${product.key}` })}
                  loading="lazy"
                  decoding="async"
                  width={800}
                  height={800}
                />
              </div>
              <div className="home-category-copy">
                <h3>
                  {product.key === 'other'
                    ? zh
                      ? '安装及配套产品'
                      : 'Accessories'
                    : intl.formatMessage({ id: `products.${product.key}` })}
                  <span aria-hidden="true">↗</span>
                </h3>
                <p>{product.detail}</p>
              </div>
            </Link>
          ))}
        </div>
        <Link to="/downloads" className="home-text-link home-catalog-link">
          {zh ? '查看产品样本与图纸' : 'Browse catalogues and drawings'}{' '}
          <span aria-hidden="true">→</span>
        </Link>
      </div>
    </section>
  );
}
