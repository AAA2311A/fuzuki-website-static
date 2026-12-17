'use strict';
// Exact order numbers are the key. Site constraints can reject a candidate, never promote one.
(function (root) {
  const matchCode = match;
  const revision = '2026-12-15';
  const constraints = {
    cold:'低于 −20 °C 工作',
    ip67:'正面需达到 IP67',
    frame:'必须沿用原框'
  };
  const extraEvidence = {
    '穆尔 58627': {label:'穆尔 58627 技术数据表 · M12×1 无垫片',url:'https://shop.murrelektronik.com/index.php?anid=000000000000058627_1&cl=details&fnc=outputSpecSheet&lang=1#page=1'}
  };
  const statuses = {
    verified:'已核实 · 限适用范围', pending:'候选待核', retrofit:'需整套改造', excluded:'已排除',
    original:'仅有原厂资料', absent:'未收录', legacy:'原厂换型线索'
  };
  function evaluate(db, query, flags = [], brand = '') {
    const {row,lead,verified,mismatch} = matchCode(db, query, brand);
    const key = row ? row.brand + ' ' + row.code : '';
    const part = verified || lead || row?.excluded;
    const fit = part?.fit || (part && part.name === lead?.name ? lead.fit : null);
    const reject = fit?.reject;
    const blocked = reject && flags.includes(reject) ? constraints[reject] : '';
    let state = 'absent';
    if (row?.excluded || blocked) state = 'excluded';
    else if (verified) state = 'verified';
    else if (lead) state = fit?.retrofit ? 'retrofit' : 'pending';
    else if (key === '穆尔 7000-08101-2210060') state = 'legacy';
    else if (row) state = 'original';
    const reason = state === 'legacy' ? '原厂历史资料列出 7000-08101-2310060，供货和适配待原厂确认。'
      : (blocked ? '现场要求“' + blocked + '”。' : '') + (part?.difference || part?.scope ||
        (row ? row.title : mismatch ? '品牌与订货号冲突。' : '请核对完整料号、前导零和后缀。'));
    return {row, part, blocked, fit, state, reason, label: statuses[state], model: key || query};
  }
  function measures(fit) {
    return (fit?.measures || []).map(({label,unit,original,fuzuki})=>{
      const value=n=>Number.isFinite(n)?String(n).replace('-','−'):'待核';
      const known=Number.isFinite(original)&&Number.isFinite(fuzuki);
      // Subtract at the displayed precision. Missing figures must never be read as zero.
      const delta=known ? (Math.round(fuzuki*100)-Math.round(original*100))/100 : null;
      const difference=delta===null?'待实测':delta===0?'相同':(delta>0?'+':'')+value(delta);
      return {label,unit,original:value(original),fuzuki:value(fuzuki),delta,difference};
    });
  }
  function metricNote(fit) {
    return measures(fit).map(m=>m.label+'（'+m.unit+'）原件 '+m.original+'，富崎 '+m.fuzuki+'，差值 '+m.difference).join('。');
  }
  function parse(line) {
    const fields = line.normalize('NFKC').trim().replace(/[‐‑–—−]/g,'-').split(/\t|,|×|\*|\s+[xX](?=\s*\d+\s*$)/);
    if (fields.length > 2 || !fields[0].trim()) throw Error('请每行输入一个型号，可在后面加逗号和数量。');
    const qty = fields.length === 1 ? '1' : fields[1].trim();
    if (!/^\d{1,6}$/.test(qty) || Number(qty)<1 || Number(qty)>100000) throw Error('数量应为 1 至 100000 的整数。');
    const query = fields[0].trim();
    if (query.length > 90 || !/^[\p{L}\d][\p{L}\d .+_()\/:-]*$/u.test(query) || !/\d/.test(query)) {
      throw Error('请只填写品牌和完整料号，保留字母、数字和后缀。');
    }
    return {query,quantity:Number(qty)};
  }
  function batch(db, raw, flags = []) {
    const result = [];
    for (const [i, line] of raw.split(/\r\n?|\n/).entries()) {
      if (!line.trim()) continue;
      if (result.length === 20) throw Error('单次最多核对 20 行，请分批粘贴。');
      try {
        const entry = parse(line);
        result.push({...entry, ...evaluate(db, entry.query, flags)});
      } catch (err) { throw Error('第 ' + (i+1) + ' 行，' + err.message); }
    }
    if (!result.length) throw Error('请先输入原厂订货号。');
    return result;
  }
  function request(rows, flags) {
    const notes = flags.map(key=>constraints[key]).join('、');
    return {kind:'crossref', needs:flags, items:rows.map(({model,quantity})=>({model,quantity})),
      note:'请按原厂料号逐行核对富崎选型。' + (notes ? '本批现场要求为' + notes + '。' : '') +
        '清单仅为核对需求，候选需确认，已排除的对应请另选。'};
  }
  function track(entry) { root.FZTrack('search',entry.row?.code); }
  // The output is only used for editable suggestions. No automatic lookup or telemetry.
  function readCodes(db, text) {
    const picks = new Set();
    for (const raw of text.normalize('NFKC').toUpperCase().replace(/[‐‑–—−]/g,'-').split(/\r?\n/)) {
      const line = raw.trim().replace(/^(?:(?:ART(?:ICLE)?|ORDER|PART|ITEM|MODEL|TYPE|NO|NR|P\/N|CAT|MURR(?:ELEKTRONIK)?|HARTING|SCHNEIDER(?: ELECTRIC)?)[.:#\s]+)+/,'');
      if (/(?:S\/N|SERIAL|@|HTTP|TEL|PHONE)/.test(line)) continue;
      const compact = line.replace(/\s+/g,'');
      const exact = matchCode(db,compact).row;
      if (exact) {picks.add(exact.code); continue;}
      if (/^[A-Z0-9][A-Z0-9.-]{4,34}$/.test(compact) && /\d/.test(compact) &&
          (/^[0-9]{4}-\d{5}-\d{7}$|^\d{11}$|^\d{16}$/.test(compact) || /[A-Z]/.test(compact))) picks.add(compact);
    }
    return Array.from(picks).sort((a,b)=>Number(!!matchCode(db,b).row)-Number(!!matchCode(db,a).row)).slice(0,8);
  }
  const api = {batch, evaluate, measures, metricNote, request, track, readCodes, revision, extraEvidence, constraints};
  root.FZReview=api;
})(window);
