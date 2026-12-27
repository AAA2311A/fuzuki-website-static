import { selectionAdvice } from './selection-advice';
import type { components } from '@fuzuki/api-client/public';
import type { Catalog, Row } from './local-request';
import { hasCutoutConflict, hasModelConflict } from './product-review';
import { checkPorts, parseQuery, partNumbers, withHistory, type Query } from './selection-query';
import { productFaq } from '../features/catalog/product-faq';
import { listItem } from './local-request';
import { answerChecks } from './selection-response';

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
  query = withHistory(query, c.rows, body.history);
  const { hits, full, cutout, panel, cableMm, ports, material, grade, code, ipRating } = query;
  const named = full.length > 0;
  const ambiguous = full.length > 1 || (named && !!code);
  // A right-angle variant must share the entire order code, including grade.
  // A title-only match is a reference for enquiry, never a purchase confirmation.
  const base = !ambiguous && full.length === 1 && full[0]?.model;
  const variants = base && query.orientation === '90°' && query.tokens.includes(base)
    ? c.rows.filter(row => row.product.specifications.orientation?.value === '90°' &&
        partNumbers(row).alias === base + '-90') : [];
  const source = query.exclusion || query.uncertainDirection ? [] : variants.length ? variants : hits.length ? hits.map(hit => hit.row)
    : !code && (ports.size || material || cutout || grade || ipRating || cableMm || query.orientation) ? c.rows : [];
  const evaluated = source.map(row => evaluate(row, query, en));
  const matches = evaluated
    .filter(m => named || (!m.unmet && !m.conflict && !m.unknownDimension))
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
  const summaryModels = [...new Set(selected.map(({ name, row }) => {
    const max = row.product.specifications.maxPanelThicknessMm?.value;
    return max == null ? name : name + say('（板厚 ≤ ', ' (panel ≤ ') + max + say(' mm）', ' mm)');
  }))];
  const family90401 = !named && selected.length > 0 &&
    selected.every(m => /^MSDD90401S-CAT(?:5E|6A)$/i.test(m.row.product.model));
  const greeting = /^(?:您好|你好|在吗|怎么选|帮我选型|hello|hi|help)[？?!！。\s]*$/i.test(text.trim());
  const panelLimits = !named && !names && panel && (cutout || hits.length) && (ports.size || grade)
    ? evaluated.filter(m => !m.pending && m.limits.length === 1 &&
      m.checks.some(check => check.ruleId === 'panelThickness' && check.comparison === 'unmet')) : [];
  const rejected = panelLimits.length === 1 ? panelLimits[0] : undefined;
  const status = greeting ? say('可以帮你选型号、核对开孔和板厚。试试输入“30mm 网口”，也可以直接发型号。',
    'I can check models, cutouts and panel thickness. Try “30 mm Ethernet” or enter a part number.')
    : rejected ? rejected.name + say(' 不适用。', ' does not fit. ') + answerChecks(rejected.checks.filter(c => c.ruleId === 'panelThickness'), en)
    : !names ? say('暂未找到符合条件的公开型号。', 'No verified match.')
    : conflict ? say('资料存在冲突，请核实型号或开孔图后再选用。', 'Conflicting data. Verify the part number or drawing before selection.')
    : unmet ? say('有型号不满足要求，请查看下方核对结果。', 'Some models do not meet your requirements. See the checks below.')
    : variants.length ? say('有对应的侧出线款，订货前请核对完整型号。', 'A side-exit variant is listed. Confirm its full order code.') + ' ' + names
    : ambiguous || selected.some(m => m.pending) ? say('以下资料仅供定位，具体规格仍需核实。', 'Possible matches only. Verify the exact specification.')
    : named ? say('找到型号 ', 'Model found · ') + names
    : (cutout || hits.length) && selected.length <= 3
      ? say('符合当前筛选条件的型号：', 'Filtered models: ') + summaryModels.join(say('、', ', '))
    : say('按已提供条件筛选，安装前请核对具体配置。', 'Filtered by your requirements. Verify the configuration before installation.');
  const faq = named && !ambiguous && selected.length === 1 ? selected[0]?.ethernetFaq : undefined;
  const notices: string[] = [];
  if (query.asksWeight) notices.push(say('净重尚未核实，请联系技术支持复核本次供货版本。',
    'Net weight is unverified. Ask technical support to check the supplied version.'));
  if (query.asksTemperature) notices.push(say('适用温度范围尚未核实，请联系技术支持复核实际工况。',
    'The temperature range is unverified. Ask technical support to check your operating conditions.'));
  if (!faq && (query.asksAccessories || query.asksConnection)) notices.push(say(
    '请提供完整型号和后缀，由技术支持核对两端接口及随附配件。',
    'Please provide the complete order code and suffix so technical support can verify the connectors and included accessories.'));
  const facts = selected.length === 1 && !conflict ? answerChecks(engineeringResults, en) : '';
  const summary = [status, facts, faq?.[en ? 'en' : 'zh'].answer, ...notices].filter(Boolean).join('\n');
  followupQuestions.push(...notices);
  if (rejected) {
    followupQuestions.push(say('需要保留这个开孔和板厚重新选型吗？请联系技术支持核对其他安装方式。',
      'If the cutout and panel thickness are fixed, ask support to check other mounting options.'));
  } else if (query.uncertainDirection) {
    followupQuestions.push(say('请确认需要 90° 侧出线还是 180° 直出线。', 'Do you need a 90° side exit or a 180° straight exit?'));
  } else if (query.exclusion) {
    followupQuestions.push(say('请列出需要保留的接口和数量，排除项请交由技术核对。', 'List the required ports and quantities. Ask support to verify excluded ports.'));
  } else if (code && !hits.length) {
    followupQuestions.push(say('请核对完整型号和后缀，可提供铭牌照片。', 'Please verify the full part number and suffix or provide a nameplate photo.'));
  } else if (!names && grade && (cutout || hits.length)) {
    followupQuestions.push(say('已保留你指定的 ', 'Kept your requested ') + grade.toUpperCase() +
      say('，请联系技术支持核对适用规格。', '. Please ask technical support to check the available options.'));
  } else if (conflict) {
    followupQuestions.push(say('能提供铭牌或当前版本的安装图吗？', 'Can you provide the nameplate or current installation drawing?'));
  } else if (family90401 && !unmet) {
    if (selected.length > 1 && !grade) followupQuestions.push(say(
      '需要超五类 CAT5E 还是超六类 CAT6A？', 'Do you need CAT5E or CAT6A?'));
    else if (!panel) followupQuestions.push(say('实际板厚是多少毫米？', 'What is the panel thickness in mm?'));
  } else if (ambiguous || (hits.length && !named) || selected.some(m => m.titleHit) || variants.length) {
    followupQuestions.push(say('请确认所需的完整订货型号和规格后缀。', 'Please confirm the complete order code and variant suffix.'));
  } else if (!named && !hits.length && !notices.length) {
    if (!ports.size && !grade) followupQuestions.push(say(
      '需要哪种接口及数量？', 'What interface types and port counts do you need?'));
    else if ([...ports.values()].includes(null)) followupQuestions.push(say(
      '每个面板需要几个接口？', 'How many ports do you need per panel?'));
    if (!cutout || cutout === '22' || !panel) followupQuestions.push(say(
      cutout === '22' ? '请确认实际孔径是否为 22 mm，并提供板厚。' :
        cutout ? '实际板厚是多少毫米？' : '面板开孔尺寸和板厚是多少毫米？',
      cutout === '22' ? 'Please verify the exact 22 mm cutout and panel thickness.' :
        cutout ? 'What is the panel thickness in mm?' : 'What are the cutout size and panel thickness in mm?'));
  }
  if (!query.exclusion && !family90401 && names && !named && ports.has('ethernet') && !query.asksConnection && !query.asksAccessories) {
    followupQuestions.push(say('网口两端都插网线（母对母），还是需要自带线缆？',
      'Do you need a female to female feedthrough or an attached cable?'));
  }
  if (selected.some(m => m.unknownCount)) followupQuestions.push(say(
    '所列资料未明确接口数量，请提供配置图核对。', 'Port counts are not documented. Please provide a configuration drawing.'));
  if (query.multipleRatings) followupQuestions.push(say(
    '检测到多个防护等级，请确认本次要求的具体等级。', 'Several IP ratings were given. Which one is required?'));
  else if (engineeringResults.some(r => r.ruleId === 'ipRating' && r.comparison === 'unknown')) followupQuestions.push(say(
    '公开资料未标明防护等级，请提供该型号的防护等级标注或向技术支持核实。', 'The IP rating is not stated. Can you provide the rating label or check with technical support?'));
  if (engineeringResults.some(r => ['cutout', 'panelThickness'].includes(r.ruleId) && r.comparison === 'unknown')) followupQuestions.push(say(
    '公开资料未标明该参数，请提供安装图核对。', 'This dimension is not documented. Can you provide the installation drawing?'));
  if (engineeringResults.some(r => r.ruleId === 'orientation' && r.comparison === 'unknown')) followupQuestions.unshift(say(
    '该型号未标明出线方向，请提供安装图核对。', 'The cable exit direction is not listed. Can you share the installation drawing?'));
  if (query.exposure) followupQuestions.unshift(say(
    '请说明使用环境和所需 IP 等级，实际防护效果还需核对安装条件。',
    'Please specify the exposure and required IP rating. Protection depends on the installation.'));

  const requirements: Result['context']['requirements'] = [];
  function requireValue(name: typeof requirements[number]['name'], value: string, unit: string | null = null) {
    requirements.push({ name, value, unit, modelRef: null, confirmation: 'confirmed', sourceTurn: body.history?.length ?? 0 });
  }
  if (cutout) requireValue('cutout', cutout, 'mm');
  if (panel) requireValue('panelThickness', panel, 'mm');
  if (query.quantity && !ambiguous) requireValue('quantity', query.quantity);
  if (ipRating) requireValue('ipRating', ipRating);
  if (query.orientation) requireValue('orientation', query.orientation);
  if (query.exposure) requireValue('environment', say('需核对使用环境与防护条件', 'Verify exposure and installation conditions'));
  if (query.connection) requireValue('connection', query.connection);
  if (cableMm !== undefined) requireValue('cable', String(cableMm), 'mm');
  else if (query.needsCable) requireValue('cable', say('需带线', 'Cable required'));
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
  const requestedFields: Result['context']['requestedFields'] = [];
  if (query.asksPanel) requestedFields.push('panelThickness');
  if (query.asksCutout) requestedFields.push('cutout');
  if (query.asksRating) requestedFields.push('ipRating');
  if (query.asksOrientation) requestedFields.push('orientation');
  if (query.asksConnection) requestedFields.push('connection');
  if (query.asksAccessories || cableMm !== undefined) requestedFields.push('cable');
  const last = body.history?.at(-1);
  const advice = await selectionAdvice(body.message, query, last?.role==='assistant' ? last.content : '', en,
    body.history?.at(-2)?.role==='user' ? body.history.at(-2)!.content : '');
  if (advice) {
    const comparison = ['round-retrofit','usb-length','flat-check'].includes(advice.id);
    const retained = requirements.filter(item =>
      !(advice.id==='usb-length' && item.name==='cable') &&
      !(['round-retrofit','button-hole'].includes(advice.id) && item.name==='cutout') &&
      !(advice.id==='panel' && item.name.startsWith('interface')));
    if (advice.gender) retained.push({name:'connection', value:'DB9 '+advice.gender, unit:null, modelRef:null,
      confirmation:'confirmed',sourceTurn:body.history?.length ?? 0});
    if (advice.panelPorts) retained.push({name:'application', value:advice.panelPorts, unit:null, modelRef:null,
      confirmation:'confirmed',sourceTurn:body.history?.length ?? 0});
    return { releaseId:c.releaseId, mode:'rules', answer:advice.summary, summary:advice.summary, needsHuman:true,
      context:{brand:body.brand||'fuzuki',intent:advice.id==='fault'?'troubleshooting':comparison?'comparison':named?'modelLookup':'requirementsSearch',
        requestedModels,requestedFields,requirements:retained},
      decision:{ruleId:'guide:'+advice.id,candidates:[],evidence:[],engineeringResults:[],unmetRequirements:[],
        followupQuestions:[advice.ask],confirmationReasons:['missingRequirements']} };
  }
  return { releaseId: c.releaseId, answer: summary, summary, mode: 'rules', needsHuman: true,
    context: { brand: body.brand || 'fuzuki', intent: named || code ? 'modelLookup' : 'requirementsSearch',
      requestedModels, requestedFields, requirements },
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
      documentedValue: disputed ? null : documented, unit: ['cutout', 'panelThickness'].includes(ruleId) ? 'mm' : null,
      evidenceRefs: comparison === 'unknown' ? [] : evidenceRefs });
    if (comparison === 'unmet') limits.push(modelRef + ' · ' + ruleId + ': ' + requested + ' / ' + documented);
  }
  if (query.asksCutout || cutoutConflict) {
    const value = specs.cutout && specs.cutout !== 'unmarked' ? specs.cutout.replace(/mm$/i, '') : null;
    check('cutout', query.cutout, value, value?.split(/[+(]/)[0] === query.cutout, conflict);
  }
  if (query.asksPanel) {
    const max = p.specifications.maxPanelThicknessMm?.value;
    const boundary = p.model.toUpperCase()==='MSDD228-CAT6' && (!query.panel || Number(query.panel)===7);
    check('panelThickness', query.panel, max == null ? null : String(max), max != null && Number(query.panel) <= max, modelConflict || boundary);
  }
  if (query.asksRating) {
    // No equivalence or ordering is inferred between different IP ratings.
    const rating = p.specifications.ipRating?.value?.trim().toUpperCase() || null;
    check('ipRating', query.ipRating, rating, rating === query.ipRating, modelConflict);
  }
  if (query.asksOrientation) {
    const direction = p.specifications.orientation?.value ?? null;
    check('orientation', query.orientation, direction, direction === query.orientation, modelConflict);
  }
  // Weight and temperature are not verified selection fields in this release.
  // Never treat an input value as a product specification.
  if (query.asksWeight) check('netWeight', undefined, null, false);
  if (query.asksTemperature) check('temperature', undefined, null, false);
  const faq = query.asksConnection || query.asksAccessories ? productFaq(p) : undefined;
  const ethernetFaq = faq?.standardRJ45 && !modelConflict && !query.orientation ? faq : undefined;
  if (query.asksConnection) {
    const pairing: Record<string, string> = { 母对母: 'Female to female', 公对母: 'Male to female', 公对公: 'Male to male' };
    const requested = en && query.connection ? pairing[query.connection] : query.connection;
    check('connection', requested, ethernetFaq ? (en ? 'Female to female' : '母对母') : null,
      query.connection === '母对母');
  }
  if (query.cableMm !== undefined) {
    const metres = p.specifications.cable?.value?.match(/^(\d+(?:\.\d+)?)\s*m$/i)?.[1];
    const length = metres ? Number(metres) * 1000 : undefined;
    const empty = ethernetFaq ? (en ? 'No cable included' : '不含网线') : null;
    check('cable', query.cableMm + ' mm', length === undefined ? empty : length + ' mm', length === query.cableMm);
  } else if (query.needsCable) {
    check('cable', en ? 'Cable required' : '需带线', ethernetFaq ? (en ? 'No cable included' : '不含网线') : null, false);
  } else if (query.asksAccessories) {
    check('includedItems', undefined, ethernetFaq ? (en ? 'Mounting screws, no Ethernet cables' : '安装螺丝，不含网线') : null, false);
  }
  const portStatus = checkPorts(row, query);
  if (portStatus === 'unmet') limits.push(name + ' · ' + (en ? 'Port requirements' : '接口要求'));
  if (query.material && specs.material !== query.material) limits.push(name + (en ? ' · Material' : ' · 材质'));
  const unknownDimension = checks.some(r => r.comparison === 'unknown' && r.requestedValue !== null &&
    ['cutout', 'panelThickness', 'cable', 'orientation'].includes(r.ruleId));
  const pending = conflict || !!titleHit || !p.model || query.exposure || query.multipleRatings || portStatus === 'unknown' || checks.some(r => r.comparison === 'unknown');
  return { row, name, titleHit, checks, evidenceRefs, conflict, pending, limits, ethernetFaq, unmet: !!limits.length,
    unknownCount: portStatus === 'unknown', unknownDimension };
}
