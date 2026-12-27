import React from 'react';
import { Link, useIntl } from './presentation';
import { COMPANY_WECHAT_URL, CONTACT_PHONES } from './public-links';

export default function Services() {
  const en = useIntl().locale === 'en';
  return (
    <section className="fz-contact" id="services">
      <div className="container">
        <div>
          <h2>{en ? 'Need help checking a model?' : '还不确定选哪款？'}</h2>
          <p>
            {en
              ? 'Send the full model or a photo of the opening with dimensions and quantity.'
              : '把完整型号或带尺寸的开孔照片、接口需求和数量发给我们。'}
          </p>
        </div>
        <div>
          <Link to="/global?locale=zh-CN">{en ? 'Bulk quote' : '批量询价'} →</Link>
          <a href={COMPANY_WECHAT_URL} target="_blank" rel="noopener noreferrer">
            {en ? 'WeCom' : '企业微信咨询'} ↗
          </a>
          <a href={'tel:+86' + CONTACT_PHONES[0]}>
            {en ? '+86 ' : ''}
            {CONTACT_PHONES[0]}
          </a>
        </div>
      </div>
    </section>
  );
}
