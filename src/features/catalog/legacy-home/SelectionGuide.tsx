import React from 'react';
import { Link, useIntl } from './presentation';
import { M0111_PID } from '../product-navigation';
import { panelPhotoUrl, photos } from '../panel-photos';

export default function SelectionGuide() {
  const en = useIntl().locale === 'en';
  const t = (zh: string, english: string) => (en ? english : zh);
  const models = [
    [
      'MSDD90401S',
      t('30 mm 圆孔网口', '30 mm RJ45 port'),
      '/assets/MSDD90401S-home.0c9b74bb0f58.webp',
      '/products-list?search=MSDD90401S',
    ],
    [
      'MSDD90341F',
      t('柜门 USB 转接器', 'Panel-mount USB'),
      '/assets/MSDD90341F-home.07106c2d9ff1.webp',
      '/products-list?search=MSDD90341F',
    ],
    [
      'K4500004',
      t('德标电源与双网口', 'Schuko + dual RJ45'),
      panelPhotoUrl(photos['K4500004']!),
      '/configure?model=K4500004',
    ],
    [
      'W06000',
      t('六网口组合面板', 'Six-port panel'),
      panelPhotoUrl(photos['W06000']!),
      '/configure?model=W06000',
    ],
  ] as const;
  return (
    <section id="product-selection" className="fz-picks" aria-labelledby="home-selection-title">
      <div className="container">
        <div className="industry-head">
          <h2 id="home-selection-title">{t('常用系列与型号', 'Series and models')}</h2>
          <Link className="home-text-link" to="/selection#selection-assistant">
            {t('问选型助手', 'Ask the selection assistant')} →
          </Link>
        </div>
        <div className="pick-models">
          {models.map(([model, description, image, to]) => (
            <Link key={model} to={to}>
              <img alt="" src={image} width="72" height="72" loading="lazy" />
              <span>
                <b>{model}</b>
                {description}
              </span>
              <span aria-hidden="true">↗</span>
            </Link>
          ))}
        </div>
        <div className="panel-story">
          <div>
            <small>FUZUKI　/　{t('面板定制', 'PANEL DESIGN')}</small>
            <h2>{t('一个网口，一个串口，怎么排？', 'How will RJ45 and DB9 fit?')}</h2>
            <p>
              {t(
                '先选接口组合，再点面板上的位置，核对可选器件和对应型号。',
                'Start with the ports, then select a position to check available modules and models.',
              )}
            </p>
            <Link to="/configure?ports=1RJ45%201DB9">
              {t('试配网口和 DB9', 'Try RJ45 + DB9')} →
            </Link>
            <Link to="/configure">{t('浏览全部系列', 'Explore families')} ↗</Link>
          </div>
        </div>
        <div className="industry-head">
          <h2>{t('安装前，先核对这三件事', 'Before installation')}</h2>
          <Link className="home-text-link" to="/support#technical-answers">
            {t('技术问答中心', 'Technical Q&A')} →
          </Link>
        </div>
        <div className="pick-checks">
          <Link to="/support#qa-panel-6mm">
            <b>01</b>
            {t('6 mm 厚的门板能装哪款网口？', 'Which RJ45 port fits a 6 mm panel?')} ↗
          </Link>
          <Link to="/support#qa-rear-clearance">
            <b>02</b>
            {t('关门后，网线会顶到线槽吗？', 'Will the cable clear the duct?')} ↗
          </Link>
          <Link to={'/products-item?pid=' + M0111_PID}>
            <b>03</b>
            {t('M0111 的调试接口在哪里？', 'Where are the M0111 service ports?')} ↗
          </Link>
        </div>
      </div>
    </section>
  );
}
