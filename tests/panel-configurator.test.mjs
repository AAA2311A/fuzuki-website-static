import { strict as assert } from 'node:assert';
import { readFileSync, existsSync } from 'node:fs';
import { test } from 'node:test';
import {
  families, PANEL_SPECS, examples, emptyPanelDraft, restoreDraft,
  changeFamily, panelErrors, panelSketch, panelSummary, reviewNotes, countsChanged, panelProducts,
} from '../src/features/catalog/panel-requirements.ts';

test('MJ shares the metal framing of AJ and KJ in the count-only sketch',()=>{
 for(const frame of ['AJ','KJ','MJ']){
  assert.match(panelSketch({...emptyPanelDraft,frame}),/#ebedf0/);
 }
 assert.doesNotMatch(panelSketch({...emptyPanelDraft,frame:'M'}),/#ebedf0/);
});

const { products } = JSON.parse(readFileSync('data/public-catalog.json', 'utf8'));
const rows = lang => products.filter(p=>p.isPublic).map(p=>({specs:p.specs,product:p.locales[lang]}));

test('series examples point to uniquely matched photos and original drawings in both catalogues', () => {
  assert.deepEqual(families, ['A','P','W','KJ','AJ','K','M','AP','AR','DK','MJ']);
  for (const lang of ['zh-CN','en']) {
    const urls = panelProducts(rows(lang));
    for (const {model,frame} of examples) {
      const item = urls[model];
      assert.ok(item, model);
      assert.match(item.image, /^\/media\/.+\.webp$/);
      assert.ok(products.some(p=>p.id===item.id && p.sku===model));
      assert.ok(existsSync('public/selection-references/fuzuki-2026/page-'+PANEL_SPECS[frame].page+'.webp'));
    }
    assert.ok(urls['KJ118-001']);
    assert.ok(!examples.some(e => e.model === 'KJ118-001'));
  }
  const changed = rows('zh-CN').filter(r=>r.product.model==='A828');
  assert.ok(!panelProducts([...changed,...changed]).A828);
  assert.ok(!panelProducts([{...changed[0],specs:{cutout:'unknown'}}]).A828);
});

test('series changes only replace untouched sample ports and preserve measured customer inputs', () => {
  const start = {...emptyPanelDraft, width:'55.2', fixed:'fixed', notes:'Test', quantity:'22'};
  const p = changeFamily(start,'P');
  assert.equal(p.layout,'power-network-usb');
  const w = changeFamily(p,'W');
  assert.equal(w.model,'MSDD30606');
  assert.deepEqual([w.network,w.usb,w.power,w.db9],['1','2','1','0']);
  const adjusted = changeFamily({...w,network:'3'},'AJ');
  assert.deepEqual([adjusted.width,adjusted.fixed,adjusted.notes,adjusted.quantity,adjusted.network],['55.2','fixed','Test','22','3']);
  assert.ok(countsChanged(adjusted));
  assert.ok(reviewNotes(w).join('').includes('98.5'));
  assert.ok(reviewNotes(adjusted,true).join('').includes('AJ828'));
  assert.equal(reviewNotes(p).some(s=>s.includes('电源位置')),false);
  assert.ok(reviewNotes({...p,layout:'network-usb-power'}).some(s=>s.includes('电源位置')));
  assert.ok(reviewNotes(changeFamily(start,'KJ')).length);
  assert.ok(reviewNotes({...start,width:'55',db25:'1'}).length);
  assert.deepEqual(reviewNotes(emptyPanelDraft),[]);
});

test('legacy drafts and untrusted values cannot introduce arbitrary product identifiers or SVG markup', () => {
  const old = restoreDraft({frame:'K',network:'2',power:'0',usb:'0',layout:'power-network-usb',notes:'<script>'});
  assert.deepEqual([old.frame,old.model,old.db9,old.db25],['K','','0','0']);
  assert.equal(restoreDraft({frame:'__proto__',model:'invented'}).frame,'undecided');
  assert.equal(restoreDraft({frame:'P',model:'AJ828'}).model,'');
  assert.ok(!panelSketch(old).includes('<script>'));
  assert.ok(!panelSketch({...old,network:'900000000'}).includes('<script>'));
  assert.match(panelSketch({...old,network:'13'},true),/First 12 of 13/);
});

test('custom requests preserve serial terminations and order without inventing order codes', () => {
  const draft = {...emptyPanelDraft,network:'0',networkType:'CAT6A',usb:'1',usbType:'Type-C',
    db9:'2',db9Type:'F/M',db25:'1',power:'1',layout:'power-network-usb',voltage:'230 V',quantity:'100'};
  const en = panelSummary(draft,true);
  assert.match(en,/Reference model · A828/);
  assert.ok(!en.includes('CAT6A'));
  assert.ok(en.indexOf('230 V') < en.indexOf('Type-C'));
  assert.match(en,/DB9 × 2\s+F\/M/);
  assert.match(en,/DB25 × 1/);
  assert.match(panelSummary(draft),/面板数量 × 100/);
  assert.ok(!panelSummary(changeFamily(draft,'custom')).includes('A828'));
  assert.ok(panelSketch(draft,true).indexOf('Power') < panelSketch(draft,true).indexOf('USB'));
});

test('the counts describe requirements only and must be bounded whole numbers', () => {
  assert.deepEqual(panelErrors(emptyPanelDraft),[]);
  const draft = {...emptyPanelDraft,network:'0',usb:'0',power:'0',db9:'0'};
  assert.deepEqual(panelErrors(draft),['empty']);
  assert.deepEqual(panelErrors({...draft,db25:'1'}),[]);
  for (const bad of ['21','0.5','-1','']) assert.ok(panelErrors({...draft,db25:bad}).includes('counts'));
  assert.ok(panelErrors({...draft,quantity:'0'}).includes('quantity'));
  assert.ok(panelErrors({...draft,width:'0'}).includes('dimensions'));
});
