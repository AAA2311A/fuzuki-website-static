import type { components } from '@fuzuki/api-client/public';
import type { Catalog } from './local-request';

type Product = components['schemas']['ProductDetail'];
type Resource = components['schemas']['Resource'];
type Specifications = components['schemas']['Specifications'];

const cutoutReview = new Set([
  'MSDD90325-CAT6',
  'MSDD90325-CAT6A',
  'MSDD90325L-CAT6A',
  'MSDD90325L-USB3.0AA',
]);
const normalize = (text: string) => text.normalize('NFKC').trim().toUpperCase();

// Review the specific PDF, not every file in the family or a future revision.
export function drawingRevisionNote(digest: string | undefined, en: boolean) {
  if (digest !== '763af27d35f387e07d571073ac93d2b43a0a6986aeccf03ae72ab2edcc0379ec') return '';
  return en
    ? 'MSDD90401S-CAT5E · Historical drawing, Rev. 1 (2022-11-02). This PDF shows ≤5 mm. The current panel limit is 6 mm. Use the engineering-approved drawing for your shipment before machining.'
    : 'MSDD90401S-CAT5E · 旧图第 1 版（图框日期 2022-11-02）。图中板厚 ≤5 mm，现款上限 6 mm。加工前请索取本批次工程签核图。';
}

export function hasCutoutConflict(model: string): boolean {
  return cutoutReview.has(normalize(model));
}

export function hasModelConflict(id: string): boolean {
  return id === '17512738d707f154587e9f326f6a591d';
}

// File purpose is independent of format: a PDF can also be a certificate or manual.
export function documentFormat(file: Resource): string {
  const mime = file.mimeType.toLowerCase();
  const name = normalize(file.displayName);
  if (mime.includes('pdf') || name.endsWith('.PDF')) return 'PDF';
  if (mime.includes('step') || /\.(STP|STEP)$/.test(name)) return 'STEP';
  if (mime.includes('dwg') || name.endsWith('.DWG')) return 'DWG';
  if (mime.includes('dxf') || name.endsWith('.DXF')) return 'DXF';
  return mime.startsWith('image/') ? 'IMAGE' : 'LINK';
}

export function documentGroup(file: Resource): string {
  if (
    file.relationKind === 'certificate' ||
    /证书|认证|专利|CERTIFICATE|PATENT|ROHS|ROSH|(?:^|[^A-Z])CE(?:$|[^A-Z])/i.test(file.displayName)
  ) return 'CERTIFICATE';
  if (/说明书|手册|样本|目录|MANUAL|CATALOG|DATASHEET/i.test(file.displayName)) return 'OTHER';
  const format = documentFormat(file);
  if (format === 'DWG' || format === 'DXF') return 'CAD';
  return format === 'PDF' || format === 'STEP' ? format : 'OTHER';
}

const isImage = (file: Resource) => ['image', 'image-variant'].includes(file.relationKind);

// Compare explicit part numbers only. A series reference cannot establish a
// match for a different family, interface or ordering suffix.
function publicModels(p: Product): string[] {
  // Some listings have a title only, or a second model in parentheses.
  const title = normalize(p.displayName).replace(/-TYPE C\b/, '-TYPEC')
    .replace(/-USB ([AB]{2})\b/, '-USB-$1').replace(/(\dM)DUAL\b/, '$1 ');
  const alias = title.match(/^[A-Z0-9.-]+\((MSDD[A-Z0-9.-]+)/)?.[1];
  return [normalize(p.model), title.match(/^[A-Z0-9.-]+/)?.[0] ?? '', alias ?? ''].filter(Boolean);
}

function conflictingCandidate(models: string[], file: Resource): boolean {
  const name = normalize(file.displayName);
  if (file.associationState === 'confirmed') return false;
  if (name.includes('MSDD90341F-3.0AA') && documentFormat(file) === 'PDF') return true;
  const part = name.replace(/\.[A-Z0-9]+$/, '').replace(/-模型.*$/, '')
    .match(/(?:K?MSDD\d+[A-Z]?|[KC]?X5RJ45|[KP]-?\d{5})(?:-[\dA-Z.]+)*/)?.[0];
  if (!part || !models.length) return false;
  const key = (text: string) => text.replace(/^([KP])-(?=\d)/, '$1');
  const code = key(part);
  return !models.some((model) => {
    const productCode = key(model);
    if (productCode === code || productCode.startsWith(code + '-')) return true;
    if (code === 'MSDD08-90' && name.includes('(USB3.0)')) return /^MSDD08-USB3\.0\w*-90/.test(productCode);
    if (name.includes('USB2.0和3.0')) return /^MSDD08-USB[23]\.0/.test(productCode);
    return false;
  });
}

function reviewedFiles(product: Product, models: string[], cutout: boolean, ambiguous: boolean) {
  const versions = new Map<string, string>();
  const duplicates = new Set<string>();
  for (const file of product.resources) {
    if (file.visibility !== 'public' || isImage(file)) continue;
    const name = normalize(file.displayName);
    if (versions.has(name) && versions.get(name) !== file.digest) duplicates.add(name);
    versions.set(name, file.digest);
  }
  return product.resources.filter((file) => {
    if (file.visibility !== 'public') return false;
    if (isImage(file)) return true;
    if (ambiguous || duplicates.has(normalize(file.displayName))) return false;
    if (cutout && documentGroup(file) !== 'CERTIFICATE') return false;
    return !conflictingCandidate(models, file);
  });
}

function holdCutout(spec: Specifications): Specifications {
  const copy = { ...spec };
  for (const key of ['cutout', 'cutoutDiameterMm', 'cutoutWidthMm', 'cutoutHeightMm', 'cutoutTolerance'] as const) {
    if (key === 'cutout' || copy[key]) {
      copy[key] = { value: null, unit: null, verification: 'conflict', evidenceRefs: [] };
    }
  }
  return copy;
}

// The single USB 3.0 lead table (2026 catalogue p. 27) and the two store
// options agree on the order codes. Scope the correction to the old titles
// and product IDs, never to a length substring or to a dual-port variant.
const singleLeadOptions = new Map([
  ['ca100062d55fc5e20c63f6c57257f553', { metres: 3, sku: '6003644626850' }],
  ['898ff2a386dd7793d3fe0990034f123d', { metres: 5, sku: '6003644626851' }],
]);
const singleLeadListing = 'https://item.taobao.com/item.htm?id=940038806043';

// A verified cable length does not resolve the separate mounting-hole question.
export function isReviewedUsbLead(p: Product) {
  const option = singleLeadOptions.get(p.legacyPid ?? '');
  return !!option && p.brandKey === 'fuzuki' && p.model === 'MSDD90325-USB3.0-' + option.metres + 'm'
    && p.purchaseUrl === singleLeadListing + '&skuId=' + option.sku;
}

export function reviewUsbLead(row: Catalog['rows'][number], locale: string) {
  const p = row.product;
  const option = singleLeadOptions.get(p.legacyPid ?? '');
  if (!option || p.model || p.brandKey !== 'fuzuki') return row;
  const { metres, sku } = option;
  const optionUrl = singleLeadListing + '&skuId=' + sku;
  const en = locale === 'en';
  const oldName = 'MSDD90325-USB3.0-3mUSB' + (en ? ' with ' + metres + ' m Cable' : '带' + metres + '米电缆');
  if (p.displayName !== oldName) return row;
  const model = 'MSDD90325-USB3.0-' + metres + 'm';
  const displayName = model + (en ? ' · USB 3.0 with ' + metres + ' m cable' : ' · USB 3.0 带' + metres + '米电缆');
  const evidenceId = 'msdd90325-single-usb-' + metres + 'm-p27';
  const evidence: NonNullable<Product['evidence']> = [{
    evidenceId, kind: 'reviewed-catalogue', verification: 'reviewed', page: 27,
    url: 'https://fuzuki.cn/catalogs/zh-hant.pdf#page=27',
    title: en ? 'FUZUKI 2026 · Single USB 3.0 cable' : '富崎 2026 样本 · 单 USB 3.0 线',
    excerpt: model + ' · ' + metres + ' m',
  }];
  // Retain the independent material, mounting and IP sources, not obsolete
  // title quotations, the old 22 mm bore or a candidate 0.5 m STEP file.
  for (const e of p.evidence ?? []) {
    if (e.kind === 'model-review' || /MSDD90325-USB3\.0-|开孔尺寸/.test(e.excerpt)) continue;
    evidence.push(e.kind === 'product-description' ? { ...e, title: model } : e);
  }
  const specifications = holdCutout(p.specifications);
  if (specifications.interfaces) specifications.interfaces = { ...specifications.interfaces, evidenceRefs: [evidenceId] };
  specifications.cable = { value: metres + ' m', displayLabel: metres + ' m', unit: null,
    verification: 'reviewed', evidenceRefs: [evidenceId] };
  const summary = en ? 'Male-to-female USB connector. Confirm the cutout with engineering before machining.'
    : '公转母 USB 连接器。开孔资料有差异，加工前请索取工程签核图。';
  const product: Product = {
    ...p, model, displayName, specifications, evidence, summary, documentBundle: undefined,
    sourceDescription: [displayName, summary, p.sourceDescription?.replace(/^.*?(?=\n| 品牌:)/, '')
      .replace(/(?:开孔尺寸|Cutout dimensions)\s*:\s*22mm\s*/i, '')
      .replace(/ 品牌:FUZUKI /, ' Brand: FUZUKI\n').replace('安装方式: Rear-nut', 'Mounting: Rear-nut')
      .replace('厂家材质核对:2026-11-23', en ? 'Material checked on 2026-11-23' : '厂家材质核对:2026-11-23')
      .replace('材质出处: FUZUKI 2026综合产品样本第27页', 'Source: FUZUKI 2026 catalogue, p. 27').trim()].join('\n'),
    resources: p.resources.filter(f => !/0\.5M.*\.ST(E)?P$/i.test(f.displayName)),
    purchaseUrl: p.purchaseUrl === singleLeadListing || p.purchaseUrl === optionUrl ? optionUrl : undefined,
  };
  return { ...row, product, specs: { ...row.specs, cutout: '' } };
}

// Never change the published source or substitute a guessed dimension.
// Apply the same presentation rules to prerendering and in-browser lookups.
// These legacy pages were for an MSDD08 coupler or a different socket.
// Only replace the known stale URL on the exact product, never a later update.
export function correctedPanelTarget(pid:string, previousUrl?:string) {
  const base = 'https://item.taobao.com/item.htm?id=';
  const option = (model:string,item:string,sku:string,zh:string,en:string) => ({
    model, kind:'option' as const, url:base+item+'&skuId='+sku, source:{url:base+item},
    optionLabel:{zh:model+' '+zh,en:model+' '+en},
  });
  if (previousUrl === base + '611465463169') {
    if (pid === '9ffd069c9f90a2a614f12b3eb47bf873')
      return option('P-11110-808','544466180335','4156075920636','万用插座网口USB串口','Universal socket, RJ45, USB, serial');
    if (pid === '0095205775fa5da85822362b722c08bc')
      return option('P309-BB1m-FM','563742896693','5327006034234','五孔国标USB打印机口插座在上部','CN 5-pin socket at top, USB printer port');
  }
  if (previousUrl === base + '563742896693' && pid === 'b1737fc166080ef406f651f9630208b6')
    return {model:'P-11105-803',kind:'listing' as const,url:base+'556117183471',source:null,optionLabel:null};
}

function reviewPanelLink(row: Catalog['rows'][number]) {
  const p = row.product;
  if (p.categoryId !== 'panel' || !p.legacyPid) return row;
  const target = correctedPanelTarget(p.legacyPid,p.purchaseUrl);
  return target && target.model===p.model ? {...row, product:{...p, purchaseUrl:target.url}} : row;
}

// These two lead photos conflict with their option labels. Only suppress the
// reviewed originals, never swap siblings or overwrite a future corrected photo.
function reviewPanelPhoto(row: Catalog['rows'][number]) {
  const p = row.product;
  const ff = p.legacyPid === '007f8b169b8a2ca73e5f705c36ccdfed';
  if (!ff && p.legacyPid !== '5b0bdc1784b3127b2e5aa10cef08612f') return row;
  const digest = ff ? '71040df606d5b694e11242d99b170c859f1d3f972c9d26159b454c556dea1bc9'
    : '4a9756df1bfccadf80569788f983a43928ba7a118e174dd062b5a12ac6610fba';
  if (!p.resources.some(file => file.relationKind === 'image' && file.digest === digest)) return row;
  const thumbnail = ff || !p.thumbnail ? null : {
    ...p.thumbnail, url: '/selection-references/panels/P11100FM.webp', width: 800, height: 800, variants: [],
  };
  return { ...row, product: { ...p, thumbnail, resources: p.resources.filter(file =>
    file.digest !== digest && file.relationKind !== 'image-variant'), documentBundle: undefined } };
}

// The public dimensions disagree with the drawings. Keep the exact SKU and
// enquiry route available, without suggesting a machining size for either panel.
const pendingPanels = new Set(['32138de2e5daa63cfa883b025324b1c3', '6b5886c4125e79ff4a95605a0d6cf81c']);

export function reviewCatalog(catalog: Catalog): Catalog {
  const rows = catalog.rows.map((input) => {
    const row = reviewPanelPhoto(reviewPanelLink(reviewUsbLead(input, catalog.locale)));
    const p = row.product;
    const models = publicModels(p);
    const ambiguous = hasModelConflict(p.legacyPid ?? '');
    const pendingPanel = pendingPanels.has(p.legacyPid ?? '');
    const cutout = pendingPanel || models.some(hasCutoutConflict);
    const resources = reviewedFiles(p, models, cutout, ambiguous);
    if (!ambiguous && !cutout && resources.length === p.resources.length) return row;

    // A prebuilt ZIP cannot be assumed to exclude the withheld references.
    const product: Product = { ...p, resources, documentBundle: undefined };
    if (ambiguous) {
      const pending = catalog.locale === 'en' ? 'Confirm model with support' : '请联系技术确认型号';
      product.displayName = p.model + ' / ' + p.displayName + ' · ' + pending;
      product.summary = pending;
      product.publicPrice = undefined;
      product.purchaseUrl = undefined;
      product.specifications = {};
      product.configurations = [];
      product.skus = [];
      product.evidence = [];
      product.sourceDescription = pending;
      return { ...row, product, specs: { cutout: '', material: '', mounting: '', interfaces: [] } };
    }
    if (!cutout) return { ...row, product };

    // The detail, series and purchase views must not offer an unresolved option.
    if (!pendingPanel) product.purchaseUrl = undefined;
    product.specifications = holdCutout(p.specifications);
    product.configurations = p.configurations.map((c) => ({ ...c, specifications: holdCutout(c.specifications) }));
    const mentionsCutout = /开孔|切孔|CUT[- ]?OUT/i;
    product.sourceDescription = p.sourceDescription?.split('\n').filter((line) => !mentionsCutout.test(line)).join('\n');
    product.evidence = p.evidence?.filter((e) => !mentionsCutout.test(e.excerpt) && !e.kind.startsWith('cad-'));
    if (pendingPanel) {
      product.specifications.outsideDimensions = { value: null, unit: null, verification: 'conflict', evidenceRefs: [] };
      product.sourceDescription = undefined;
      product.evidence = [];
    }
    return { ...row, product, specs: { ...row.specs, cutout: '' } };
  });
  return { ...catalog, rows };
}
