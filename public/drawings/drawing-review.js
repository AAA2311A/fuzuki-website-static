'use strict';
const drawingReview = (() => {
  const byId = id => document.getElementById(id);
  const onHold = doc => doc.cutoutOnHold === true;
  const oldCat5e = doc => doc.id === 'msdd90401s-cat5e-drawing' &&
    doc.sha256 === '763af27d35f387e07d571073ac93d2b43a0a6986aeccf03ae72ab2edcc0379ec';
  // A printed title-block date is not a revision. Only display dates for the files inspected.
  const titleDates = {
    '328c1504': '22.11.1',
    '89f32507': '22.10.31',
    '758aa3b0': '22.10.31',
    '086161f6': '22.10.28',
    '60a7a1af': '23.02.14',
    '7d3bc33d': '23.02.14',
    'b81b4e0c': '23.02.02',
    '395703da': '23.02.14',
    '8d90052d': '23.02.14',
    '763af27d': '22.11.02',
    '6029c5f1': '23.11.02',
    'b843a6b8': '23.11.02',
    '67640308': '22.11.01'
  };
  // Only these reviewed footers say 第 1 版. 第 1 张 denotes the sheet count.
  const firstRevisions = new Set(['328c1504', '086161f6', '763af27d', '6029c5f1', 'b843a6b8', '67640308']);

  function versionNoteFor(doc) {
    if (legacy08(doc)) return '历史原图仅供核对产品外形。面板开孔以通用图为准。';
    if (is08(doc)) return 'MSDD08 全系列共用面板开孔。外形、接口与装配深度请按具体型号核对。';
    if (doc.model === 'HD0043') return '仅供核对转接器本体，未标注开孔。30 mm 是安装孔中心距。';
    if (doc.model === 'MSDD90322-SC') return '此款仅供光纤穿线，无法对接。请按实物和本批次图纸确认。';
    if (doc.model === 'MSDD90325-CAT6-PCB') return '目录与二维图纸的开孔标注有差异，未确认前请勿按三维模型开孔。';
    if (doc.model === 'AJ828') return '整板外形参考。背面、出线及开孔请另索 AJ828 加工图，勿套用 A828。';
    if (/^MSDD90325-2USB3\.0AA-(0\.5|1)M$/i.test(doc.model)) return '旧规格书和目录的开孔标注不同，请先确认供货版本。';
    if (doc.model === 'MSDD28') return '框架外形参考，安装开窗尺寸请按当前供货图核对。';
    if (['MSDD20686','MSDD20687'].includes(doc.model)) return '明盒外形参考，开窗及安装尺寸请按当前供货图核对。';
    if (doc.packed || doc.localPdf) return '装配参考，供货版次待核。加工前请确认本款正式图纸。';
    if (oldCat5e(doc)) {
      return '旧图第 1 版（图框日期 2022-11-02）标注板厚 ≤5 mm，现款上限 6 mm。仅供参考，加工请以本批次工程签核图为准。';
    }
    if (doc.model === 'A828') return '仅供 A828 核对。AJ828 需另索背面与开孔图。';
    if (doc.series) return '系列资料仅供参考。请核对接口、后缀和线长后索取本款加工图。';
    if (catalogBores[doc.model]) return '目录与图纸的开孔标注有差异，请核对供货版本。';
    return '与现供版本的差异待核，请按完整型号和批次确认。';
  }

  function showPack(doc) {
    const link = byId('pack');
    const pack = drawingPacks[doc.model];
    link.hidden = true;
    link.removeAttribute('href');
    if (!pack || onHold(doc) || !Object.hasOwn(pack.members, doc.id)) return;
    const counts = new Map();
    for (const [id, digest] of Object.entries(pack.members)) {
      const file = catalog.find(item => item.id === id);
      if (!file || file.model !== doc.model || file.sha256 !== digest) return;
      counts.set(file.format, (counts.get(file.format) || 0) + 1);
    }
    const contents = [...counts].map(([format, count]) => format + ' × ' + count);
    link.textContent = '下载参考包 · ' + contents.join('、');
    link.href = './packs/' + pack.file;
    link.download = pack.file;
    link.hidden = false;
  }

  async function copyRequest(text) {
    try {
      await navigator.clipboard.writeText(text);
      toast('已复制索图文字');
    } catch {
      window.prompt('请复制索图文字', text);
    }
  }

  function request(model, format, reference) {
    const lines = ['请提供 ' + model + ' 的' + format + '。'];
    if (reference) lines.push(reference);
    if (clean(model) === 'HD0043') lines.push('请确认本体对应的订货后缀和开孔尺寸，安装孔中心距不能作为开孔尺寸。');
    if (clean(model) === 'AJ828') lines.push('请附 AJ828 整板的开盖正面、背面与出线方向照片。');
    if (is08(model)) lines.push('MSDD08 面板开孔 ' + opening08[0] + ' mm，安装孔 ' + opening08[2] + ' mm。');
    lines.push('请注明适用物料、供货批次、图号、版次和较旧图的变更。');
    return lines.join('\n');
  }

  function revisionFor(doc) {
    const digest = doc.sha256.slice(0, 8);
    const printed = titleDates[digest];
    const revision = firstRevisions.has(digest) ? '第 1 版' : '待核';
    return (legacy08(doc) || oldCat5e(doc) ? '历史原图 ' : '') + revision + (printed ? ' · 图框日期 ' + printed : '');
  }

  function show(doc) {
    const row = byId('drawingReview');
    row.classList.toggle('needsCheck', onHold(doc));
    byId('revisionNote').textContent = versionNoteFor(doc);
    const generic = doc.series;
    byId('scope').textContent = doc.model + (generic ? ' · 系列参考' : legacy08(doc) ? ' · 历史原图' : is08(doc) ? ' · 全系列通用开孔' : ' · 批次待核');
    byId('drawingNo').textContent = '待核';
    const fileDate = drawingFileDates[doc.sha256];
    byId('revision').textContent = revisionFor(doc) + (fileDate ? ' · 入库更新 ' + fileDate : '');
    const input = byId('fullModel');
    input.value = '';
    input.hidden = !generic;
    const copy = byId('requestDrawing');
    copy.textContent = onHold(doc) ? '复制开孔核对请求' : '复制加工图申请';
    copy.onclick = () => {
      const model = generic ? input.value.trim() : doc.model;
      if (!model) {
        input.focus();
        toast('请填写所需的完整型号及后缀');
        return;
      }
      const reference = '参考资料 ' + doc.model + ' · ' + doc.format +
        ' · ' + new URL('./', location.href).href + '?file=' + encodeURIComponent(doc.id);
      copyRequest(request(model, '加工图及安装公差', reference));
    };
    showPack(doc);
  }

  function missing(model, mode, fileId, inputText='') {
    const formats = {all: '加工图及安装公差', pdf: 'PDF 图纸', dwg: 'DWG 图纸',
      hole: '开孔图（PDF）', '3d': 'STEP / STP 三维模型'};
    const reference = fileId ? '原文件标识 ' + fileId.slice(0, 200) : inputText?'原始搜索词 '+inputText:'';
    const contents = request(model || '［完整型号及后缀］', formats[mode], reference);
    const key = clean(model);
    const message = key === 'AJ828' ? '请索取 AJ828 整板背面与开孔图。A828 尺寸不可套用。' :
      '请核对完整型号和后缀，也可以向工程师索取图纸。';
    byId('missingNote').textContent = message;
    byId('copyMissing').onclick = () => copyRequest(contents);
    byId('ask').href = 'mailto:hongdian@126.com?subject=' +
      encodeURIComponent('申请富崎图纸 ' + model) + '&body=' + encodeURIComponent(contents);
  }

  return { onHold, oldCat5e, show, missing, revisionFor, versionNoteFor };
})();
