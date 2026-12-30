// Exact standard RJ45 variants from the public catalogue. The sheet coordinates
// show only the cutout detail from the checked preview, never a sibling's body.
export const doorCutouts = [
  {
    series: 'MSDD228',
    diameter: 22.5,
    dimensions: 'Ø22.5 mm',
    cutout: '22.5mm',
    grades: ['CAT5E', 'CAT6'],
    sheet: 'fz-msdd228-cat5e-pdf',
    reference: 'MSDD228-CAT5E',
    imageSize: [1546, 2000],
    viewBox: '177 1147 537 256',
  },
  {
    series: 'MSDD90401S',
    diameter: 30,
    dimensions: 'Ø30 mm',
    cutout: '30mm',
    grades: ['CAT5E', 'CAT6A'],
    sheet: 'msdd90401s-cat6a-drawing',
    reference: 'MSDD90401S-CAT6A',
    imageSize: [1623, 2100],
    viewBox: '361 1260 362 363',
  },
  {
    series: 'MSDD08',
    diameter: null,
    dimensions: '18.3 × 22.9 mm',
    cutout: '18.3x22.9mm',
    grades: ['CAT5E', 'CAT6', 'CAT6A'],
    sheet: 'MSDD08-panel-cutout',
    reference: 'MSDD08',
    imageSize: [1556, 2200],
    viewBox: '227 380 1105 1284',
  },
] as const;

export function cutoutChecks(series: typeof doorCutouts[number]['series'], en: boolean) {
  switch (series) {
    case 'MSDD228':
      return en ? [
        'Measure the opening even if the old part is marked M22. A round hole allows free rotation. For anti-rotation cutouts, check across the flats. CAT5E shows 17 mm. CAT6 drawings differ. Confirm the supplied revision before machining.',
        'Check the door thickness and clearance for the rear nut against your chosen model.',
      ] : [
        '旧件标有 M22 也要实测净孔。圆孔可自由安装。若有止转平面，请量两平面间距。CAT5E 图示为 17 mm。CAT6 图纸有差异，加工前按供货版次确认。',
        '量门板厚度，按所选型号确认后螺母的锁紧余量。',
      ];
    case 'MSDD90401S':
      return en ? [
        'Measure the clear opening. An M30×1.5 thread marking alone does not confirm a Ø30 mm cutout. The drawing shown is for CAT6A only.',
        'Current CAT5E accepts up to 6 mm and CAT6A up to 5 mm. Older CAT5E drawings show 5 mm. Use the approved drawing for your supply revision before machining.',
      ] : [
        '请实测净孔。旧件标有 M30×1.5 只能说明螺纹规格，不能据此确定孔径。图示为 CAT6A 的开孔局部。',
        '现款 CAT5E 板厚 ≤6 mm，CAT6A ≤5 mm。CAT5E 旧图标注 ≤5 mm，加工前请核对供货版本，以工程签核图为准。',
      ];
    case 'MSDD08':
      return en ? [
        'Match the 18.3 × 22.9 mm window and two Ø4 mm mounting holes, 29 mm centre to centre. This drawing applies to MSDD08 only. Check KMSDD08 separately.',
        'Check the panel thickness and screw engagement for the chosen variant. Body depth can vary.',
      ] : [
        '窗口宽 18.3 × 高 22.9 mm，上下安装孔 2 × Ø4 mm，中心距 29 mm。仅 MSDD08 系列共用此开孔，KMSDD08 须另核图纸。',
        '核对板厚与螺丝锁紧余量。各款本体深度须按具体型号确认。',
      ];
  }
}
