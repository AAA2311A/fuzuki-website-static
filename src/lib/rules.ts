import type { components } from '@fuzuki/api-client/public';
import type { Catalog, Row } from './local-request';
import { hasCutoutConflict, hasModelConflict } from './product-review';
import { checkPorts, parseQuery, partNumbers, type Query } from './selection-query';
import { listItem } from './local-request';

type Input=components['schemas']['SelectionChatInput'];
type Result=components['schemas']['SelectionChatResponse'];

export async function selectLocal(c:Catalog,body:Input):Promise<Result> {
  const en=c.locale==='en';
  let query = parseQuery(body.message, c.rows);
  const { text, tokens } = query;
  const brand=body.brand?.toLowerCase();
  if(brand==='murr'||brand==='patlite'||(!query.hits.length && /murr|patlite|穆尔|派特莱/i.test(text))) {
    const {default:references}=await import('../data/selection-references.json');
    const wanted=brand==='murr'||brand==='patlite'?brand:(/murr|穆尔/i.test(text)?'murr':'patlite');
    const reference=references.find(r=>r.brand===wanted && [...r.models,...r.lookupAliases].some(name=>tokens.some(token=>name.toLowerCase()===token)));
    const answer=reference ? [reference.title,reference.verification==='reviewed'&&!en?reference.text.slice(0,360):'',
      en?'Reference only. Check current documentation and mounting requirements with the manufacturer.':'资料仅供定位，具体配置与安装要求请复核厂商现行文档。'].filter(Boolean).join('\\n') :
      (en?'Please enter an exact part number for this brand.':'请补充该品牌完整型号，以便核对公开资料。');
    return {releaseId:c.releaseId,mode:'rules',answer,summary:answer,needsHuman:true,
      context:{intent:'modelLookup',brand:wanted,requestedModels:reference?.models??[],requestedFields:[],requirements:[]},
      decision:{candidates:[],evidence:[],unmetRequirements:[],followupQuestions:[],confirmationReasons:['sourcePolicy'],engineeringResults:[]}};
  }
  // Only carry forward the most recent user turn for a supplemental installation requirement.
  // A new model, port or material query starts a new search.
  const previous = body.history?.filter(turn => turn.role === 'user').at(-1);
  if (previous && !/本次完整需求更正|my complete revised requirements/.test(text) && !query.hits.length && !query.code && !query.ports.size &&
      !query.material && !query.grade && (query.panel || query.cutout || query.asksRating || /板厚|开孔|thickness|cutout/.test(text))) {
    query = parseQuery(text + ' ' + previous.content, c.rows);
  }
  const { hits, full, cutout, panel, ports, material, grade, code, ipRating } = query;
  const named = full.length > 0;
  const ambiguous = full.length > 1 || (named && !!code);
  const source = query.exclusion ? [] : hits.length ? hits.map(hit => hit.row)
    : !code && (ports.size || material || cutout || grade || ipRating) ? c.rows : [];
  const matches = source.map(row => evaluate(row, query, en))
    .filter(m => named || (!m.unmet && !m.conflict && !m.unknownCutout))
    .sort((a, b) => Number(a.pending) - Number(b.pending));
  const selected = matches.filter(m => named || matches[0]?.pending || !m.pending).slice(0, 5);
  const candidates: Result['decision']['candidates'] = selected.map(({ row, unmet, pending, evidenceRefs }) => ({
    product: listItem(row.product), configurationId: null, evidenceRefs,
    match: unmet ? 'unmet' : named && !ambiguous && !pending ? 'exact' : 'candidate',
  }));
  const engineeringResults = selected.flatMap(m => m.checks);
  const followupQuestions: string[] = [];
  const say = (cn: string, english: string) => en ? english : cn;
  const conflict = selected.some(m => m.conflict);
  const unmet = selected.some(m => m.unmet);
  const names = [...new Set(selected.map(m => m.name))].join(', ');
  const summary = !names ? say('暂未找到符合条件的公开型号。', 'No verified match.')
    : conflict ? say('资料存在冲突，请核实型号或开孔图后再选用。', 'Conflicting data. Verify the part number or drawing before selection.')
    : unmet ? say('有型号不满足要求，请查看下方核对结果。', 'Some models do not meet your requirements. See the checks below.')
    : ambiguous || selected.some(m => m.pending) ? say('以下资料仅供定位，具体规格仍需核实。', 'Possible matches only. Verify the exact specification.')
    : named ? say('找到型号 ', 'Model found · ') + names
    : say('按已提供条件筛选，安装前请核对具体配置。', 'Filtered by your requirements. Verify the configuration before installation.');
  if (query.exclusion) {
    followupQuestions.push(say('请列出需要保留的接口和数量，排除项请交由技术核对。', 'List the required ports and quantities. Ask support to verify excluded ports.'));
  } else if (code && !hits.length) {
    followupQuestions.push(say('请核对完整型号和后缀，可提供铭牌照片。', 'Please verify the full part number and suffix or provide a nameplate photo.'));
  } else if (conflict) {
    followupQuestions.push(say('能提供铭牌或当前版本的安装图吗？', 'Can you provide the nameplate or current installation drawing?'));
  } else if (ambiguous || (hits.length && !named) || selected.some(m => m.titleHit)) {
    followupQuestions.push(say('请确认所需的完整订货型号和规格后缀。', 'Please confirm the complete order code and variant suffix.'));
  } else if (!named && !hits.length) {
    if ((!ports.size && !grade) || [...ports.values()].includes(null)) followupQuestions.push(say(
      '需要哪种接口及数量？', 'What interface types and port counts do you need?'));
    if (!cutout || cutout === '22' || !panel) followupQuestions.push(say(
      cutout === '22' ? '请确认实际孔径是否为 22 mm，并提供板厚。' :
        cutout ? '实际板厚是多少毫米？' : '面板开孔尺寸和板厚是多少毫米？',
      cutout === '22' ? 'Please verify the exact 22 mm cutout and panel thickness.' :
        cutout ? 'What is the panel thickness in mm?' : 'What are the cutout size and panel thickness in mm?'));
  }
  if (!query.exclusion && !named && ports.has('ethernet') && !/(母对母|公对母|母转母|带线|female to female|male to female)/.test(query.residual)) {
    followupQuestions.push(say('网口两端都插网线（母对母），还是需要自带线缆？',
      'Do you need a female to female feedthrough or an attached cable?'));
  }
  if (selected.some(m => m.unknownCount)) followupQuestions.push(say(
    '所列资料未明确接口数量，请提供配置图核对。', 'Port counts are not documented. Please provide a configuration drawing.'));
  if (query.multipleRatings) followupQuestions.push(say(
    '检测到多个防护等级，请确认本次要求的具体等级。', 'Several IP ratings were given. Which one is required?'));
  else if (engineeringResults.some(r => r.ruleId === 'ipRating' && r.comparison === 'unknown')) followupQuestions.push(say(
    '公开资料未标明防护等级，请提供该型号的防护等级标注或向技术支持核实。', 'The IP rating is not stated. Can you provide the rating label or check with technical support?'));
  if (engineeringResults.some(r => r.ruleId !== 'ipRating' && r.comparison === 'unknown')) followupQuestions.push(say(
    '公开资料未标明该参数，请提供安装图核对。', 'This dimension is not documented. Can you provide the installation drawing?'));

  const requirements: Result['context']['requirements'] = [];
  function requireValue(name: typeof requirements[number]['name'], value: string, unit: string | null = null) {
    requirements.push({ name, value, unit, modelRef: null, confirmation: 'confirmed', sourceTurn: body.history?.length ?? 0 });
  }
  if (cutout) requireValue('cutout', cutout, 'mm');
  if (panel) requireValue('panelThickness', panel, 'mm');
  if (ipRating) requireValue('ipRating', ipRating);
  if (material) requireValue('material', material);
  if (grade) requireValue('interfaceOption', grade.toUpperCase());
  if (!query.exclusion) for (const [key, n] of ports) requireValue(n === null ? 'interface' : 'interfaceCount', (key === 'video' ? 'hdmi' : key) + ':' + (n ?? 'present'));
  const reasons: Result['decision']['confirmationReasons'] = candidates.length ? ['unreviewedEvidence'] : ['noCandidate'];
  if (conflict) reasons.push('conflictingEvidence');
  if (unmet) reasons.push('unmetRequirements');
  if (followupQuestions.length) reasons.push('missingRequirements');
  const requestedModels = [...new Set(full.map(({ alias, alternative, row }) =>
    query.tokens.includes(alternative) ? alternative.toUpperCase() :
      query.tokens.includes(alias) ? alias.toUpperCase() : row.product.model))];
  return { releaseId: c.releaseId, answer: summary, summary, mode: 'rules', needsHuman: true,
    context: { brand: body.brand || 'fuzuki', intent: named || code ? 'modelLookup' : 'requirementsSearch',
      requestedModels, requestedFields: [], requirements },
    decision: { candidates, evidence: selected.flatMap(m => m.row.product.evidence ?? []),
      unmetRequirements: selected.flatMap(m => m.limits), followupQuestions, confirmationReasons: reasons,
      engineeringResults, ruleId: 'local-catalog' } };
}

function evaluate(row: Row, query: Query, en: boolean) {
  const { product: p, specs } = row;
  const { alias, alternative } = partNumbers(row);
  const titleHit = [alias, alternative].find(part => part && query.tokens.includes(part));
  const name = titleHit?.toUpperCase() || p.model || p.displayName;
  const evidenceRefs = (p.evidence ?? []).map(e => e.evidenceId);
  const modelConflict = hasModelConflict(p.legacyPid ?? '');
  const cutoutConflict = hasCutoutConflict(p.model) || (!!alias && hasCutoutConflict(alias));
  const conflict = modelConflict || cutoutConflict;
  const checks: Result['decision']['engineeringResults'] = [];
  const limits: string[] = [];
  // A family code can cover different physical variants. Keep their checks separate.
  const modelRef = p.model && !alias && !alternative ? p.model : p.productId;
  function check(ruleId: string, requested: string | undefined, documented: string | null, fits: boolean, disputed = false) {
    const comparison = disputed ? 'conflict' : !documented ? 'unknown' : !requested ? 'documented' : fits ? 'satisfied' : 'unmet';
    checks.push({ ruleId, modelRef, comparison, requestedValue: requested ?? null,
      documentedValue: disputed ? null : documented, unit: ruleId === 'ipRating' ? null : 'mm', evidenceRefs });
    if (comparison === 'unmet') limits.push(modelRef + ' · ' + ruleId + ': ' + requested + ' / ' + documented);
  }
  if (query.cutout || cutoutConflict || /开孔|孔径|cutout|diameter/.test(query.residual)) {
    const value = specs.cutout && specs.cutout !== 'unmarked' ? specs.cutout.replace(/mm$/i, '') : null;
    check('cutout', query.cutout, value, value?.split(/[+(]/)[0] === query.cutout, conflict);
  }
  if (query.panel || /板厚|门厚|厚度|thickness/.test(query.residual)) {
    const max = p.specifications.maxPanelThicknessMm?.value;
    check('panelThickness', query.panel, max == null ? null : String(max), max != null && Number(query.panel) <= max, modelConflict);
  }
  if (query.asksRating) {
    // No equivalence or ordering is inferred between different IP ratings.
    const rating = p.specifications.ipRating?.value?.trim().toUpperCase() || null;
    check('ipRating', query.ipRating, rating, rating === query.ipRating, modelConflict);
  }
  const portStatus = checkPorts(row, query);
  if (portStatus === 'unmet') limits.push(name + ' · ' + (en ? 'Port requirements' : '接口要求'));
  if (query.material && specs.material !== query.material) limits.push(name + (en ? ' · Material' : ' · 材质'));
  const unknownCutout = !!query.cutout && checks.some(r => r.ruleId === 'cutout' && r.comparison === 'unknown');
  const pending = conflict || !!titleHit || query.multipleRatings || portStatus === 'unknown' || checks.some(r => r.comparison === 'unknown');
  return { row, name, titleHit, checks, evidenceRefs, conflict, pending, limits, unmet: !!limits.length,
    unknownCount: portStatus === 'unknown', unknownCutout };
}
