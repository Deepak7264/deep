import { formatMoney, formatPercent } from '../../lib/format';

export interface DonutSegment {
  label: string;
  value: number;
  color: string;
}

const SIZE = 200;
const CENTER = 100;
const RADIUS = 72;
const STROKE = 26;
const GAP = 2; // 2 px gap between arcs
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

interface DonutChartProps {
  segments: DonutSegment[];
  centerValue: string;
  centerLabel: string;
  ariaLabel: string;
}

/** Ring chart for a part-of-whole split. Each arc has a hover title with its value and share. */
export function DonutChart({ segments, centerValue, centerLabel, ariaLabel }: DonutChartProps) {
  const total = segments.reduce((sum, segment) => sum + Math.max(0, segment.value), 0);

  // Precompute each arc's start position, so the render stays free of mutable counters.
  const arcs = segments.reduce<Array<DonutSegment & { length: number; start: number }>>((acc, segment) => {
    const previousEnd = acc.length === 0 ? 0 : acc[acc.length - 1].start + acc[acc.length - 1].length + GAP;
    const share = total > 0 ? Math.max(0, segment.value) / total : 0;
    const length = Math.max(0, share * CIRCUMFERENCE - GAP);
    return [...acc, { ...segment, length, start: previousEnd }];
  }, []);

  return (
    <svg
      className="mc-chart-svg"
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      role="img"
      aria-label={ariaLabel}
      style={{ maxWidth: 240, margin: '0 auto' }}
    >
      <circle className="mc-donut__track" cx={CENTER} cy={CENTER} r={RADIUS} fill="none" strokeWidth={STROKE} />
      <g transform={`rotate(-90 ${CENTER} ${CENTER})`}>
        {total > 0 &&
          arcs.map((arc) =>
            arc.length > 0 ? (
              <circle
                key={arc.label}
                cx={CENTER}
                cy={CENTER}
                r={RADIUS}
                fill="none"
                stroke={arc.color}
                strokeWidth={STROKE}
                strokeDasharray={`${arc.length} ${CIRCUMFERENCE - arc.length}`}
                strokeDashoffset={-arc.start}
              >
                <title>{`${arc.label}: ${formatMoney(arc.value)} (${formatPercent(arc.value, total)})`}</title>
              </circle>
            ) : null,
          )}
      </g>
      <text className="mc-donut__center-value" x={CENTER} y={CENTER - 2} textAnchor="middle">
        {centerValue}
      </text>
      <text className="mc-donut__center-label" x={CENTER} y={CENTER + 18} textAnchor="middle">
        {centerLabel}
      </text>
    </svg>
  );
}
