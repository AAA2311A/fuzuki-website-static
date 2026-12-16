'use strict';
const drawingSearch = (() => {
  // Keep decimal points in lengths. A search for 15 m must never find a 1.5 m suffix.
  const upper = text => text.normalize('NFKC').toUpperCase().replace(/[\u2010-\u2015−]/g, '-');
  const key = text => upper(text).replace(/(\d)\s*米/g, '$1M').replace(/[\s_()°-]|度/g, '');
  const index = new WeakMap();
  const models = new Set(), files = new Set();
  const bores = new Set(Object.values(dimensions).map(r => r[0]).filter(v => typeof v === 'number'));
  for (const doc of catalog) {
    const model = key(doc.model);
    const tags = (doc.tags || '').split(/\s+/).filter(Boolean).map(key);
    if (model==='MSDD08USBAB') tags.push('MSDD08USB2.0AB');
    if (model==='0812TV') tags.push('MSDD0812','MSDD08有线电视TV');
    if (!doc.series) models.add(model);
    for (const tag of tags) if (/^(?:MSDD|[KC]?X5RJ45|CESBES)\d*[A-Z0-9]/.test(tag)) models.add(tag);
    if (is08(doc)) tags.push('MSDD08');
    const file = upper(doc.fileName), id = upper(doc.id);
    files.add(file); files.add(id);
    index.set(doc, {model, tags, file, id});
  }

  // Do not infer a cutout from a filename, a preview, a related model or a sample.
  const rectangle = /(?:矩形(?:开孔)?|方孔|开孔(?:尺寸)?)?\s*(?<![A-Z0-9.])(\d+(?:\.\d+)?)\s*(?:MM|毫米)?\s*[X×*✕]\s*(\d+(?:\.\d+)?)\s*(?:MM|毫米)?(?![0-9.])/g;
  const round = /(?:开孔(?:直径|尺寸)?|圆孔|孔径|直径)\s*Ø?\s*(\d+(?:\.\d+)?)\s*(?:MM|毫米)?|Ø\s*(\d+(?:\.\d+)?)\s*(?:MM|毫米)?|(?<![A-Z0-9.])(\d+(?:\.\d+)?)\s*(?:MM|毫米)/g;
  const formats = {
    PDF: d => d.format === 'PDF', DWG: d => d.format === 'DWG',
    CAD: d => d.format === 'DWG' || model3D(d),
    STEP: d => model3D(d), STP: d => model3D(d),
    '3D': d => model3D(d), '2D': d => isDrawing(d),
    '图纸': d => isDrawing(d) || d.format === 'DWG',
    '开孔': d => hasCutout(d) && !drawingReview.onHold(d),
    '矩形': d => rectangular(getSize(d)) && !drawingReview.onHold(d),
    '圆孔': d => typeof getSize(d)?.[0] === 'number' && !drawingReview.onHold(d)
  };
  // Isolate the longest known model from a query with extra tags (e.g. MSDD08 CAT6A RJ45).
  function exactModel(words) {
    let best = '';
    for (let i = 0; i < words.length; i++) {
      let part = '';
      for (let j = i; j < words.length; j++) {
        part += words[j];
        if (part.length > best.length && models.has(part)) best = part;
      }
    }
    return best;
  }
  function parse(term) {
    const original = upper(term.trim());
    if (!original || files.has(original)) return {original};
    const sizes = [], tests = [], words = [];
    const text = original.replace(/[ΦФ⌀∅]/g, 'Ø').replace(/[,，、:;]+|型号/g, ' ')
      .replace(/\.(PDF|DWG|STP|STEP)$/, ' $1')
      .replace(rectangle, (_, width, height) => { sizes.push(Number(width) + ' × ' + Number(height)); return ' '; })
      .replace(round, (_, a, b, c) => { sizes.push(Number(a || b || c)); return ' '; })
      .replace(/(?:STEP\/STP|STP\/STEP|三维|3D)(?:模型)?/g, ' 3D ')
      .replace(/二维(?:尺寸图)?|尺寸图/g, ' 2D ')
      .replace(/开孔(?:图|尺寸)?(?!待核)/g, ' 开孔 ').replace(/方孔/g, ' 矩形 ')
      .replace(/\b(PDF|CAD|DWG|STEP|STP)(?:图纸|图)?\b/g, ' $1 ').replace(/图纸/g, ' 图纸 ');
    for (const token of text.trim().split(/\s+/)) {
      if (Object.hasOwn(formats, token)) tests.push(formats[token]);
      else if (key(token)) words.push(key(token));
    }
    // Bare diameters are useful shortcuts, but the 24 in CES-BES 24 belongs to the model.
    const exact = exactModel(words);
    if (!sizes.length && !models.has(words.join(''))) {
      const at = words.findIndex(w => /^\d+(?:\.\d+)?$/.test(w) && bores.has(Number(w)) && !exact.endsWith(w));
      if (at !== -1) sizes.push(Number(words.splice(at, 1)[0]));
    }
    const target = words.join('');
    return {original, sizes, tests, words, target, exact};
  }

  let last, query;
  function rank(doc, term) {
    if (term !== last || !query) { query = parse(term); last = term; }
    const {original, sizes, tests, words, target, exact} = query;
    const {model, tags, file, id} = index.get(doc);
    if (!original || file === original || id === original) return 0;
    if (!words) return Infinity;
    if (sizes.length && (drawingReview.onHold(doc) || !hasCutout(doc) ||
        !sizes.every(value => getSize(doc)?.[0] === value))) return Infinity;
    if (!tests.every(test => test(doc))) return Infinity;
    if (!target) return 0;
    if (model === target) return 0;
    // The plain USB3.0AA model and -90 plug cannot use the right-angle USB body.
    if (is08(doc) && ['MSDD0890','MSDD08USB3.0AA'].includes(target)) return Infinity;
    if (tags.includes(target)) return 1;
    if (exact && model !== exact && !tags.includes(exact)) return Infinity;
    const fields = [model, ...tags, key(file), key(kind(doc)), model3D(doc) ? '三维模型' : ''];
    // Individual tokens may be mixed with topics. CAT6 and CAT6A are distinct.
    if (!words.every(word => fields.some(value => word === 'CAT6' ? /CAT6(?!A)/.test(value) : value.includes(word)))) {
      return Infinity;
    }
    return model.startsWith(target) ? 1 : 2;
  }

  return {matches: (doc, term) => rank(doc, term) !== Infinity, rank};
})();
