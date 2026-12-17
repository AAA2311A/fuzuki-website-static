'use strict';
const fzProductFaq = (() => {
  const entries = new Map();
  function add(models, zh, en) {
    for (const model of models) {
      const key = model.toUpperCase();
      if (!entries.has(key)) entries.set(key, []);
      entries.get(key).push({ zh, en });
    }
  }

  // The numbered references are rows in the reviewed 1,113-entry shop Q&A export.
  // Row 1112 applies to the standard female-to-female couplers only.
  add(['MSDD08-CAT5E', 'MSDD08-CAT6', 'MSDD08-CAT6A'],
    ['随货有网线和安装螺丝吗？', '这款标准转接座前后都是 RJ45 母口。随货有安装螺丝，连接两端的网线请自备。'],
    ['Are mounting screws and Ethernet cables included?', 'Both sides of this standard coupler have RJ45 female sockets. Mounting screws are included. Supply your own Ethernet cables.']);
  // MSDD08 mounting pattern only, confirmed 2026-12-14. Body sizes vary.
  add(['MSDD08-CAT5E', 'MSDD08-CAT6', 'MSDD08-CAT6A'],
    ['面板开孔和两个螺丝孔怎么定位？', 'MSDD08 系列通用矩形开孔 18.3 × 22.9 mm，另开两个 Ø4 mm 安装孔，孔中心距 29 mm。外形尺寸按具体型号核对。'],
    ['What cutout and fixing holes does this model need?', 'Use the MSDD08 rectangular opening of 18.3 × 22.9 mm and two Ø4 mm holes, 29 mm centre to centre. Confirm body dimensions for your exact model.']);
  // Rows 310 and 312, reconciled with the product record for the earlier drawing.
  add(['MSDD90401S-CAT5E'],
    ['最大板厚是 5 mm 还是 6 mm？', '现款按 Ø30 mm 开孔，背面螺母固定，最大板厚 6 mm。旧版图纸标注 5 mm，加工前请核对供货版本。'],
    ['Does this model fit a 5 mm or 6 mm panel?', 'The current version takes a Ø30 mm cutout and a rear nut, with a maximum panel thickness of 6 mm. The earlier drawing specifies 5 mm. Check the supplied revision before machining.']);
  add(['MSDD90401S-CAT6A'],
    ['这款能安装在多厚的面板上？', '标准款按 Ø30 mm 开孔，从背面用螺母固定，最大板厚 5 mm。'],
    ['What is the maximum panel thickness?', 'The standard model takes a Ø30 mm cutout, uses a rear nut and fits panels up to 5 mm thick.']);
  // Row 118 identifies the wiring of these four individual lengths.
  for (const length of ['0.5', '1', '1.5', '2']) {
    add(['MSDD90331-3.0-' + length + 'm'],
      ['柜内是 USB 插座还是公头尾线？', '面板外侧为 USB 3.0 A 型母口，座后直出 ' + length + ' 米线，柜内端是 A 型公头。'],
      ['Is the cabinet end a socket or a plug on a cable?', 'The panel face has a USB 3.0 Type-A female socket. A ' + length + ' m cable exits straight from the rear and ends in a Type-A male plug.']);
  }
  // Row 90 distinguishes this female-to-female USB coupler from cable assemblies.
  add(['MSDD227-USB3.0AA'],
    ['柜内端怎么接线？', '前后均为 USB 3.0 A 型母口，两侧分别接带 A 型公头的连接线。'],
    ['How do I connect the cabinet side?', 'Both sides are USB 3.0 Type-A female sockets. Connect a cable with a Type-A male plug on each side.']);
  // These exact catalogue entries list a metal dust cap and IP65. The catalogue
  // does not document which connection or cover state qualifies for that rating.
  add(['MSDD90401M-CAT5E', 'MSDD90401M-CAT6A'],
    ['带什么防尘盖？插线时能达到 IP65 吗？', '该型号配金属防尘盖，目录列有 IP65。资料未注明插线状态的防护等级。请说明使用时是盖合还是插线，以便核对密封条件。'],
    ['Which cap is supplied, and does IP65 apply when connected?', 'This model has a metal dust cap. The catalogue lists IP65 but does not specify a rating with a cable connected. Tell us whether the cap will be closed or a cable connected so we can confirm the sealing conditions.']);
  // Row 1107. The drawing site links the reviewed title block by document ID.
  add(['CES-BES16'],
    ['样本和 STEP 上的安装孔距为什么不同？', '2026 样本标注开孔 86 × 36 mm，四个 Ø5.8 mm 固定孔，孔距横向 103 mm、纵向 32 mm。店内 STEP 标注 Ø6 mm，孔距横向 104 mm、纵向 32 mm。加工前请按供货版本确认图纸。'],
    ['Which fixing-hole pattern should I use?', 'The 2026 catalogue shows an 86 × 36 mm cutout and four Ø5.8 mm holes on 103 mm horizontal and 32 mm vertical centres. The shop STEP model has Ø6 mm holes on 104 × 32 mm centres. Confirm the drawing for the supplied revision before machining.']);

  function forModel(model, lang) {
    if (!model) return [];
    const key = model.normalize('NFKC').trim().toUpperCase();
    return (entries.get(key) || []).map(item => lang === 'en' ? item.en : item.zh);
  }
  function append(container, model, lang = 'zh') {
    const questions = forModel(model, lang);
    if (!questions.length) return;
    const section = document.createElement('section');
    section.className = 'fz-product-faq';
    const title = document.createElement('h3');
    title.textContent = lang === 'en' ? 'Questions about this model' : '这个型号的常见问题';
    section.append(title);
    for (const [index, [question, answer]] of questions.entries()) {
      const details = document.createElement('details');
      const summary = document.createElement('summary');
      const paragraph = document.createElement('p');
      details.open = index === 0;
      summary.textContent = question;
      paragraph.textContent = answer;
      details.append(summary, paragraph);
      section.append(details);
    }
    container.append(section);
  }
  return { forModel, append };
})();
