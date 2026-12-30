import type { components } from '@fuzuki/api-client/public';
import { M0111_PID } from './product-navigation';

// Only the published three-interface panel. Do not inherit this copy on a
// similarly named variant or if the catalogue changes the connector set.
export function m0111Content(product: components['schemas']['ProductDetail'] | undefined, locale: string) {
  if (product?.legacyPid !== M0111_PID || product.model !== 'M0111' || product.brandKey !== 'fuzuki') return;
  const ports = product.specifications.interfaces;
  if (ports?.verification === 'conflict' || ports?.value?.length !== 3 ||
      !['ethernet', 'usb', 'serial'].every(port => ports.value?.includes(port))) return;
  const t = (zh: string, en: string) => locale === 'en' ? en : zh;
  return {
    detail: {
      catalogueNote: 'FUZUKI 2026 catalogue, p. 12. The M0111 has a polycarbonate frame (GE PC945A-116) and rotating retaining blocks. The catalogue lists RoHS and IP65. Confirm the assembly conditions for the IP rating. Check the approved cutout drawing and allow space behind the door for the blocks to turn.',
      title: t('富崎 M0111 控制柜前置接口面板｜RJ45 网口、USB、串口',
               'FUZUKI M0111 Control Cabinet Service Panel | RJ45, USB & Serial'),
      name: t('M0111 控制柜前置接口面板', 'M0111 Control Cabinet Service Panel'),
      connectors: t('RJ45 网口、USB、串口', 'RJ45 Ethernet, USB and serial ports'),
      description: t(
        '富崎 M0111 把 RJ45 网口、USB 和串口集中在控制柜门上，方便从柜外连接调试电脑、传输数据或维护设备。选型前请核对设备端接口和串口引脚。',
        'The FUZUKI M0111 brings RJ45 Ethernet, USB and serial ports to the cabinet door for commissioning, data transfer and maintenance. Check the serial pinout before ordering.',
      ),
    },
    support: {
      title: t('M0111 控制柜面板开孔与安装', 'M0111 Panel Cutout and Mounting'),
      description: t(
        '对照 M0111 的开孔宽度和高度，测量门板厚度，确认背部留有挡块转动和线缆弯曲的空间。加工前请按本次供货确认图核对公差和安装方向。',
        'Check the M0111 cutout width and height, door thickness and rear clearance for the retaining blocks and cable bends. Confirm tolerances and orientation on the approved drawing before machining.',
      ),
    },
    buy: {
      title: t('M0111 淘宝规格与购买渠道', 'M0111 Store Options and Ordering'),
      description: t(
        '选购 M0111 时，请在店铺规格中同时核对型号、网口、USB 和串口。若选项变更或接口组合不同，请先向客服确认。',
        'Select M0111 on Taobao and check that the option lists Ethernet, USB and serial ports. Contact the store if the option has changed or the ports differ.',
      ),
    },
  };
}
