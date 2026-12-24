import {useState} from 'react';
import {panelQuote, type PanelOffer} from './panel-offers';
import type {Model} from './panel-layouts';
import {shopOptions} from './panel-shop';
import './panel-pricing.css';

type Props = {offer?:PanelOffer; standard?:Model; quantity:string; en:boolean};

export function quoteText({offer, quantity, en}:Props) {
  const q=panelQuote(offer,quantity);
  if(!offer||!q)return '';
  const rows=[
    [en?'Ordinary invoice':'普票',q.ordinary] as const,
    [en?'Special VAT invoice':'专票',q.special] as const,
  ];
  return [
    [en?'FUZUKI reference quote (CNY)':'富崎官网参考报价（人民币）',offer.code,offer.variant,offer.date].filter(Boolean).join(' · '),
    ...rows.map(([label,r])=>label+'  ¥'+r.unit+' × '+quantity+(en?' units':' 套')+' = ¥'+r.total),
    en?'Check the option and quantity in Taobao. Final price after discounts at checkout.':'请在淘宝核对规格和数量，优惠和实付金额以结算页为准。',
    offer.url,
  ].join('\n');
}

export default function PanelPricing({offer,standard,quantity,en}:Props) {
  const t=(cn:string,english:string)=>en?english:cn;
  const q=panelQuote(offer,quantity);
  const text=quoteText({offer,quantity,en});
  const [copy,setCopy]=useState({text:'',manual:false});
  const store = shopOptions(standard, offer);
  if(store && standard) {
    const {options,older} = store;
    const single=options.length===1;
    const name=[standard.code,standard.variant].filter(Boolean).join(' · ');
    const links=options.map(o=>
      <a key={o.sku} href={o.url} data-taobao="sku" target="_blank" rel="noopener noreferrer"
        aria-label={t('查看淘宝规格','View Taobao option')+' · '+o.label+' · '+o.item}>
        <span lang="zh-CN">{o.label}</span>
        <strong>{single?t('去淘宝看规格','View on Taobao'):t('商品尾号 ','Item …')+o.item.slice(-6)} ↗</strong>
      </a>
    );
    return <section className="panel-pricing pp-skus" data-offer="sku" aria-label={t('淘宝规格','Taobao options')}>
      {single?<div className="pp-links">{links}</div>:<details key={name} onToggle={event=>{
        const menu=event.currentTarget;
        if(menu.open && menu.getBoundingClientRect().bottom>window.innerHeight-150)
          menu.scrollIntoView({block:'center'});
      }}>
        <summary>{t('查看淘宝规格','View Taobao options')} · {name} ({options.length})</summary>
        <div className="pp-links">{links}</div>
      </details>}
      <small>{older?t('仅有历史规格记录，请先确认在售情况。','Older listing. Check availability. '):''}
        {t('请核对型号、接口及随附配件，优惠和实付金额以淘宝结算页为准。','Verify the model, ports and included parts. Check discounts and final price at Taobao checkout.')}</small>
    </section>;
  }
  if(!offer)return null;
  const exact=offer.kind==='option';
  const title=[offer.code,offer.variant].filter(Boolean).join(' · ');
  const copyQuote=async()=>{
    try{await navigator.clipboard.writeText(text);setCopy({text,manual:false})}
    catch{setCopy({text,manual:true})}
  };
  return <section className="panel-pricing" data-offer={offer.kind} aria-label={t('报价与购买','Prices and purchasing')}>
    {q&&<>
      <div className="pp-head">
        <strong>{t('官网参考报价','Reference quote')} · {title}</strong>
        <button type="button" data-copy-quote onClick={copyQuote}>
          {copy.text===text&&!copy.manual?t('已复制','Copied'):t('复制报价','Copy quote')}
        </button>
      </div>
      <div className="pp-table" aria-live="polite" aria-atomic="true">
        <span>{t('票种','Invoice')}</span><span>{t('单价','Unit price')}</span><span>{t(quantity+' 套合计','Total × '+quantity)}</span>
        <span>{t('普票','Ordinary')}</span><span>¥{q.ordinary.unit}</span><strong>¥{q.ordinary.total}</strong>
        <span>{t('专票','VAT special')}</span><span>¥{q.special.unit}</span><strong>¥{q.special.total}</strong>
      </div>
      {copy.text===text&&copy.manual&&<label>{t('点击选中，手动复制报价','Select and copy the quote')}
        <textarea readOnly rows={5} value={text} onFocus={e=>e.currentTarget.select()}/>
      </label>}
    </>}
    <div className="pp-store">
      <small>{!q&&<b>{title} · {t('价格请询价','Request a quote')}<br/></b>}
        {exact?t('请在淘宝核对规格和数量，优惠和实付金额以结算页为准。','Check the option and quantity. Discounts and final price are shown at Taobao checkout.'):
          t('进入商品页后，请手动选择对应型号和数量。','Choose this model and quantity on the listing.')}
      </small>
      <a href={offer.url} target="_blank" rel="noopener noreferrer" data-taobao={offer.kind}
        aria-label={title+' · '+(exact?t('去淘宝下单','Buy on Taobao'):t('去淘宝选规格','Choose on Taobao'))}>
        {exact?t('去淘宝下单','Buy on Taobao'):t('去淘宝选规格','Choose on Taobao')} ↗
      </a>
    </div>
  </section>;
}
