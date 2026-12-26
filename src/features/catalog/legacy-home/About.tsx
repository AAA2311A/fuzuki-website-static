import React from 'react';
import { useIntl } from './presentation';
import { companyPaths, companyName } from '../company';

export default function About() {
  const en = useIntl().locale === 'en';
  return (
    <section id="about" className="fz-about">
      <div className="container">
        <div>
          <small>FUZUKI　/　{en ? 'ABOUT US' : '关于富崎'}</small>
          <h2>{en ? 'Industrial connections from Changzhou' : companyName}</h2>
          <p>
            {en
              ? 'Founded in 1995 in Changzhou, China, our team helps you choose panel adapters, service panels and cable assemblies for your equipment.'
              : '弘电成立于 1995 年。富崎为自动化设备提供面板转接器、前置组合面板和线束，支持按开孔选型、接口组合与图纸核对。'}
          </p>
          <a href={companyPaths[en ? 'en' : 'zh-CN']}>
            {en ? 'About FUZUKI and contact details' : '了解富崎与联系方式'} →
          </a>
        </div>
        <img src="/assets/industry/company.webp" alt="" width="1680" height="952" loading="lazy" />
      </div>
    </section>
  );
}
