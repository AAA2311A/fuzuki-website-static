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

// Never change the published source or substitute a guessed dimension.
// Apply the same presentation rules to prerendering and in-browser lookups.
export function reviewCatalog(catalog: Catalog): Catalog {
  const rows = catalog.rows.map((row) => {
    const p = row.product;
    const models = publicModels(p);
    const ambiguous = hasModelConflict(p.legacyPid ?? '');
    const cutout = models.some(hasCutoutConflict);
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
    product.purchaseUrl = undefined;
    product.specifications = holdCutout(p.specifications);
    product.configurations = p.configurations.map((c) => ({ ...c, specifications: holdCutout(c.specifications) }));
    const mentionsCutout = /开孔|切孔|CUT[- ]?OUT/i;
    product.sourceDescription = p.sourceDescription?.split('\n').filter((line) => !mentionsCutout.test(line)).join('\n');
    product.evidence = p.evidence?.filter((e) => !mentionsCutout.test(e.excerpt) && !e.kind.startsWith('cad-'));
    return { ...row, product, specs: { ...row.specs, cutout: '' } };
  });
  return { ...catalog, rows };
}
