import React from 'react';
import { Link, useIntl } from './presentation';
export default function About() {
  const en = useIntl().locale === 'en';
  return (
    <section id="about" className="fz-about">
      <div className="container">
        <div>
          <small>FUZUKI　/　{en ? 'ABOUT' : '关于我们'}</small>
          <h2>{en ? 'Connections for the cabinet door' : '专注控制柜的柜外连接'}</h2>
          <p>
            {en
              ? 'FUZUKI supplies panel-mount connectors, combination panels and cables. Start with a cutout or a list of ports, then check both sides of the connection.'
              : '富崎提供面板安装连接器、前置组合面板与连接线束。选型从柜门开孔和接口需求开始，安装前再核对柜内走线、板厚与背部空间。'}
          </p>
          <Link to="/support#technical-answers">
            {en ? 'Installation questions' : '查看安装常见问题'} →
          </Link>
        </div>
        <dl>
          {['1995', '2015'].map((year) => (
            <div key={year}>
              <dt>{year}</dt>
              <dd>
                {year === '1995'
                  ? en
                    ? 'Company founded'
                    : '公司成立'
                  : en
                    ? 'Expanded service nationwide'
                    : '服务范围拓展至全国'}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
