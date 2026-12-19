import type { components } from '@fuzuki/api-client/public';
import { displayTerm } from '../catalog/presentation';
import { specificationLabel } from '../catalog/specification-view';
import { selectionName } from './selection-handoff';
import './SelectionChecks.css';

type Decision = components['schemas']['SelectionDecision'];
type Check = components['schemas']['EngineeringResult'];
type Locale = components['schemas']['Locale'];
const labels = {
  satisfied: ['此项满足', 'Meets requirement'],
  documented: ['资料标注', 'Documented'],
  unknown: ['待核对', 'To verify'],
  conflict: ['资料冲突', 'Conflicting data'],
  unmet: ['不满足', 'Does not meet'],
} as const;
const status = {
  exact: ['已找到型号', 'Model found'],
  candidate: ['待核对', 'To verify'],
  unmet: ['不推荐', 'Not recommended'],
} as const;
const checkLabels: Record<string, [string, string]> = {
  panelThickness: ['安装板厚', 'Panel thickness'],
  netWeight: ['净重', 'Net weight'],
  temperature: ['适用温度', 'Temperature range'],
  includedItems: ['随附配件', 'Included accessories'],
};

function valueWithUnit(value: string | null, unit: string | null, locale: Locale) {
  if (!value) return '—';
  const term = displayTerm(value, locale);
  return unit && !term.toLowerCase().endsWith(unit.toLowerCase()) ? term + ' ' + unit : term;
}

function CheckTable({ rows, locale }: { rows: Check[]; locale: Locale }) {
  const en = locale === 'en';
  const requested = rows.some((row) => row.requestedValue);
  return (
    <table>
      <thead>
        <tr>
          <th scope="col">{en ? 'Item' : '核对项'}</th>
          {requested && <th scope="col">{en ? 'Requested' : '你的要求'}</th>}
          <th scope="col">{en ? 'Product spec' : '产品参数'}</th>
          <th scope="col">{en ? 'Result' : '判断'}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row, index) => (
          <tr key={index}>
            <th scope="row">
              {checkLabels[row.ruleId]?.[en ? 1 : 0] ?? specificationLabel(row.ruleId, locale)}
            </th>
            {requested && <td>{valueWithUnit(row.requestedValue, row.unit, locale)}</td>}
            <td>
              {row.ruleId === 'panelThickness' && row.documentedValue && '≤ '}
              {valueWithUnit(row.documentedValue, row.unit, locale)}
            </td>
            <td data-check={row.comparison}>{labels[row.comparison][en ? 1 : 0]}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function SelectionChecks({
  decision,
  locale,
}: {
  decision: Decision;
  locale: Locale;
}) {
  if (!decision.candidates.length) return null;
  return (
    <div className="selection-checks">
      {decision.candidates.map(({ product, match }) => {
        const rows = decision.engineeringResults.filter((item) => item.modelRef === product.model || item.modelRef === product.productId);
        return (
          <section key={product.productId} aria-label={selectionName(product)} data-match={match}>
            <h3>
              <strong>{selectionName(product)}</strong>
              <span>{status[match][locale === 'en' ? 1 : 0]}</span>
            </h3>
            {rows.length > 0 && <CheckTable rows={rows} locale={locale} />}
          </section>
        );
      })}
    </div>
  );
}
