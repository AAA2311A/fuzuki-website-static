import type { components } from '@fuzuki/api-client/public';

type Checks = components['schemas']['SelectionChatResponse']['decision']['engineeringResults'];

// Use only values already evaluated for a single product. A successful check
// confirms one property, not the suitability of the entire installation.
export function answerChecks(checks: Checks, en: boolean) {
  const lines: string[] = [];
  for (const check of checks) {
    const { requestedValue: want, documentedValue: spec, comparison } = check;
    if (!spec || comparison === 'conflict' || comparison === 'unknown') continue;
    const mismatch = comparison === 'unmet';
    if (check.ruleId === 'panelThickness') {
      const verdict = !want ? '' : en
        ? want + ' mm ' + (mismatch ? 'exceeds the limit. ' : 'is within the limit. ')
        : want + ' mm ' + (mismatch ? '超过允许板厚。' : '符合板厚要求。');
      lines.push(verdict + (en ? 'Maximum panel thickness is ' + spec + ' mm.'
        : '安装板厚上限为 ' + spec + ' mm。'));
    } else if (check.ruleId === 'cutout') {
      const size = spec.replace(/x/g, ' × ');
      lines.push(en ? 'Panel cutout: ' + size + ' mm.' + (mismatch ? ' The requested cutout differs.' : '')
        : '面板开孔为 ' + size + ' mm。' + (mismatch ? '与你提供的开孔不一致。' : ''));
    } else if (check.ruleId === 'ipRating') {
      lines.push(en ? 'Published rating: ' + spec + '.' + (mismatch ? ' Cannot confirm ' + want + '.' : '')
        : '标注防护等级为 ' + spec + '。' + (mismatch ? '无法按 ' + want + ' 推荐。' : ''));
    } else if (check.ruleId === 'orientation') {
      lines.push(en ? 'Listed orientation: ' + spec + '.' : '标注出线方向为 ' + spec + '。');
    }
  }
  return lines.join(en ? ' ' : '');
}
