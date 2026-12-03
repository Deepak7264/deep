export interface LegendItem {
  label: string;
  /** CSS colour, for example "var(--series-1)". */
  color: string;
  /** Optional value shown beside the label, already formatted. */
  value?: string;
}

/** Legend for any chart with two or more series. Each entry carries its name as text, not just a colour. */
export function ChartLegend({ items }: { items: LegendItem[] }) {
  return (
    <ul className="mc-legend">
      {items.map((item) => (
        <li key={item.label} className="mc-legend__item">
          <span className="mc-legend__swatch" style={{ background: item.color }} aria-hidden="true" />
          <span>{item.label}</span>
          {item.value !== undefined && <span className="mc-legend__value">{item.value}</span>}
        </li>
      ))}
    </ul>
  );
}
