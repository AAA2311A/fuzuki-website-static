export const ethernetGrades: Record<string, string> = {
  五类: 'cat5', 超五类: 'cat5e', 六类: 'cat6', 超六类: 'cat6a', 七类: 'cat7',
  '5类': 'cat5', '超5类': 'cat5e', '6类': 'cat6', '超6类': 'cat6a', '7类': 'cat7',
};

// Keep lengths out of both the opening and the port count. A small dimension
// in millimetres is a cable length only with an explicit wire/length label.
export function cableLength(text: string) {
  const length = text.match(/(?:线长(?:度)?|尾线|电缆(?:长度)?|cable(?:\s+length)?)\s*[:=为是]?\s*(\d+(?:\.\d+)?)\s*(毫米|厘米|mm\b|cm\b|米|m\b)/) ??
    text.match(/(?<![\w.-])(\d+(?:\.\d+)?)\s*(毫米|厘米|mm|cm)\s*(?=(?:的)?(?:尾线|线缆?|电缆|(?:ethernet )?(?:lead|cable)))/) ??
    text.match(/(?<![\w.-])(\d+(?:\.\d+)?)\s*(米|m\b)/);
  if (!length?.[2]) return { rest: text };
  const factor = /^(?:米|m)$/.test(length[2]) ? 1000 : /^(?:厘米|cm)$/.test(length[2]) ? 10 : 1;
  return { cableMm: Number(length[1]) * factor, rest: text.replace(length[0], ' ') };
}

export function panelThickness(residual: string) {
  // Prefer a labelled thickness so "开孔30mm 板厚6mm" is not read as a 30 mm panel.
  const thickness = residual.match(/(?:板厚|门厚|厚度|厚|(?:panel\s+)?thickness)\s*(?:[:=为是≤]|不超过|最大|刚好是?|正好是?|恰好是?|约为?|为?大约|实测|exactly|is)?\s*(\d+(?:\.\d+)?)\s*(?:mm|毫米)?/) ??
    residual.match(/(?<![.\d])(\d+(?:\.\d+)?)\s*(?:mm|毫米)\s*(?:厚|的?(?:面板|门板|钢板|柜门|板|门)|thick|plate|(?:cabinet\s+)?panel(?!\s+mount))/);
  const panel = thickness?.[1];
  return { panel, rest: thickness ? residual.replace(thickness[0], ' ') : residual };
}
