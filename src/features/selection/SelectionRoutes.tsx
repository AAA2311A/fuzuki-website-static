import { answers } from '../portals/technical-answers';
import { guideUrl, guides, type Guide } from '../catalog/selection-guides';
import { adviceKey } from '../../lib/selection-advice';
import type { SelectionResponse } from './conversation-state';

export function SelectionRoutes({english, troubleshoot}: {english:boolean; troubleshoot:()=>void}) {
  const t = (zh:string,en:string) => english ? en : zh;
  const lang = english ? 'en' : 'zh-CN';
  const paths = [
    ['/selection?locale='+lang+'#door-cutout',t('已有开孔','Existing cutout'),t('圆孔与矩形孔','Round or rectangular')],
    ['/configure?locale='+lang,t('组合面板','Build a panel'),t('按接口和数量匹配','Match ports and counts')],
    ['/downloads?locale='+lang+'#cad-documents',t('查型号与图纸','Find drawings'),t('规格、开孔与 CAD','Specs and CAD')],
    ['/crossref/',t('替代选型','Cross-reference'),t('按原厂料号核对','Check original part no.')],
    ['',t('安装与排障','Troubleshooting'),t('插不进、连不上','Fit or connection')],
    ['/global?locale='+lang,t('批量询价','Bulk enquiry'),t('提交采购清单','Send a parts list')],
  ] as const;
  return <nav className="advisor-routes" aria-label={t('按任务选择','Choose a task')}>
    {paths.map(([href,name,caption])=>{
      const content=<><b>{name}</b><small>{caption}</small><span aria-hidden="true">↗</span></>;
      return href ? <a href={href} key={name}>{content}</a> :
        english ? <a href="/support?locale=en#technical-answers" key={name}>{content}</a> :
        <button key={name} type="button" onClick={troubleshoot}>{content}</button>;
    })}
  </nav>;
}

const visuals: Record<string,Guide> = {
  'button-hole':'flats','round-retrofit':'flats','flat-check':'flats', 'panel-6mm':'thickness',
  'rear-clearance':'clearance','two-plugs':'termination',rectangle:'mounting',plc:'plc',usb:'usb',
};

export function AdviceLinks({response,english}:{response:SelectionResponse;english:boolean}) {
  const key=adviceKey(response.decision.ruleId);
  if(!key) return null;
  const image=visuals[key];
  const article=key==='flat-check'?'button-hole':key;
  const ports=response.context.requirements.find(r=>r.name==='application')?.value;
  const lang=english?'en':'zh-CN';
  return <div className="advisor-links">
    {!english && image && <a href={guideUrl(image)} data-image-preview={guides[image]}>看图 · {guides[image]} ↗</a>}
    {answers.some(a=>a.id===article) && <a href={'/support?locale='+lang+'#qa-'+article}>{english?'Technical Q&A':'查看技术说明'} →</a>}
    {key==='panel' && ports && /^(?:\d*(?:网口|USB|DB9) ?){2,3}$/.test(ports) &&
      <a href={'/configure?ports='+encodeURIComponent(ports)}>带入组合面板，查看接口位置 →</a>}
    {['plc','m0111-hole'].includes(key) && <a href="/products-item?pid=a1a87872f345bd93bf3f9c63e721a2b7">查看 M0111 实物与图纸 →</a>}
    {['button-hole','round-retrofit','two-plugs','dimension','door-port'].includes(key) && <a href="/selection#door-cutout">对照柜门开孔 →</a>}
  </div>;
}