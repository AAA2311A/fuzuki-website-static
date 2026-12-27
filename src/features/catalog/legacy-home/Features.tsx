import React from 'react';
import { Link, useIntl } from './presentation';
import { M0111_PID } from '../product-navigation';

export default function Features() {
  const en = useIntl().locale === 'en';
  const t = (zh: string, english: string) => (en ? english : zh);
  const filters = [
    t('全部', 'All'),
    t('设备集成', 'Machine design'),
    t('改造与维护', 'Retrofits'),
    t('接线与防护', 'Wiring & sealing'),
  ];
  const scenarios = [
    [
      1,
      'station',
      t('自动化控制柜', 'Control cabinets'),
      t('柜门已经开孔，哪款网口能装？', 'Which port fits an existing cutout?'),
      t('按孔形选网口', 'Match the opening'),
      '/selection#door-cutout',
    ],
    [
      1,
      'robot',
      t('机器人工作站', 'Robotic cells'),
      t('把网口和 DB9 串口放在同一块面板上。', 'Combine RJ45 and DB9 in one panel.'),
      t('查接口组合', 'Match interfaces'),
      '/configure?ports=1RJ45%201DB9',
    ],
    [
      1,
      'cnc',
      t('CNC 数控机床', 'CNC machines'),
      t(
        '需要德标插座和两个网口？先核对布局。',
        'Check the layout for a Schuko socket and two RJ45 ports.',
      ),
      'K4500004',
      '/configure?model=K4500004',
    ],
    [
      1,
      'packaging',
      t('自动化包装线', 'Packaging lines'),
      t(
        '维护时要接网线，也要用 USB 导出数据。',
        'Connect a network cable and export data via USB.',
      ),
      t('查网口和 USB 组合', 'Find RJ45 + USB'),
      '/configure?ports=1RJ45%201USB',
    ],
    [
      2,
      'support',
      t('PLC 柜外调试', 'PLC servicing'),
      t('关着柜门，电脑从哪里接入？', 'How can I connect a laptop with the door closed?'),
      'M0111',
      '/products-item?pid=' + M0111_PID,
    ],
    [
      2,
      'retrofit',
      t('旧设备改造', 'Machine retrofits'),
      t('原来装按钮的孔，能直接换网口吗？', 'Can a former pushbutton opening take an RJ45 port?'),
      t('核对止转平边', 'Check the flats'),
      '/support#qa-button-hole',
    ],
    [
      3,
      'washdown',
      t('潮湿与粉尘环境', 'Moisture and dust'),
      t('插上线后，防护条件有什么变化？', 'What changes when a cable is plugged in?'),
      t('核对插合状态', 'Check sealing conditions'),
      '/support#qa-mated-protection',
    ],
    [
      3,
      'network',
      t('工业网络通信', 'Industrial Ethernet'),
      t(
        '两端已有水晶头，柜内还要重新接线吗？',
        'Both cables have plugs. Do I need to reterminate them?',
      ),
      t('看 MSDD08 接法', 'Check MSDD08 wiring'),
      '/support#qa-two-plugs',
    ],
  ] as const;
  return (
    <section className="fz-applications" id="features" aria-labelledby="industry-title">
      <div className="container">
        <div className="industry-head">
          <h2 id="industry-title">{t('行业应用', 'Industrial applications')}</h2>
          <div
            data-industry-filters=""
            hidden
            role="group"
            aria-label={t('按应用筛选', 'Filter applications')}
          >
            {filters.map((name, i) => (
              <button type="button" key={name} data-group={i} aria-pressed={i === 0}>
                {name}
              </button>
            ))}
          </div>
        </div>
        <div className="industry-grid">
          {scenarios.map(([group, img, title, note, label, href]) => (
            <Link key={img} to={href} data-industry={group}>
              <div>
                <img
                  src={'/assets/industry/' + img + '.webp'}
                  alt=""
                  width="720"
                  height="408"
                  loading="lazy"
                  decoding="async"
                />
              </div>
              <h3>{title}</h3>
              <p>{note}</p>
              <strong>
                {label} <span aria-hidden="true">→</span>
              </strong>
            </Link>
          ))}
        </div>
        <small>
          {t(
            '场景图为 AI 示意。安装与接线请以对应型号的技术资料为准。',
            'AI illustrations of applications. Refer to the exact model documentation for installation and wiring.',
          )}
        </small>
      </div>
    </section>
  );
}
