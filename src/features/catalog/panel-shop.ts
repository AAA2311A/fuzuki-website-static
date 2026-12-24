import records from '../../data/panel-shop-options.json' with {type:'json'};
import type {Model} from './panel-layouts';
import type {PanelOffer} from './panel-offers';

type Option = {item:string; sku:string; label:string};
type Entry = {family:string; variant:string; older:boolean; choices:Option[]};

// Public Taobao option labels and IDs only. Prefer the December export;
// retain November-only matches as references, without inferring prices or stock.
const optionsByCode:Readonly<Record<string,Entry>> = records;

export function shopOptions(model?:Model, offer?:PanelOffer) {
  if (!model || model.history || model.template || model.accessory || offer?.kind==='option') return;
  const {code, family, variant} = model;
  if (!Object.hasOwn(optionsByCode,code)) return;
  const entry = optionsByCode[code];
  if (!entry || entry.family!==family || entry.variant!==variant) return;
  const options = entry.choices.map(o=>({
    ...o, url:'https://item.taobao.com/item.htm?id='+o.item+'&skuId='+o.sku,
  }));
  return {options, older:entry.older};
}
