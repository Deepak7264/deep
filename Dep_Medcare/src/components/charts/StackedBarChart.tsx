import { formatMoney } from '../../lib/format';

export interface StackedBarRow {
  label: string;
  collected: number;
  outstanding: number;
}

const VIEW_WIDTH = 640;
const LABEL_WIDTH = 170;
const VALUE_WIDTH = 110;
const ROW_HEIGHT = 40;
const BAR_HEIGHT = 18;
const SURFACE_GAP = 2; // 2 px surface-coloured gap between stacked segments
const RADIUS = 4; // rounded only at the data end, anchored at the baseline

/** Rectangle path. Only the right corners are rounded, and only when `roundRight` is set (the data end). */
function segmentPath(x: number, y: number, width: number, height: number, roundRight: boolean): string {
  if (width <= 0) return '';
  if (!roundRight) return `M${x} ${y}H${x + width}V${y + height}H${x}Z`;
  const r = Math.min(RADIUS, width, height / 2);
  return [
    `M${x} ${y}`,
    `H${x + width - r}`,
    `Q${x + width} ${y} ${x + width} ${y + r}`,
    `V${y + height - r}`,
    `Q${x + width} ${y + height} ${x + width - r} ${y + height}`,
    `H${x}`,
    'Z',
  ].join(' ');
}

interface StackedBarChartProps {
  rows: StackedBarRow[];
  collectedLabel: string;
  outstandingLabel: string;
  collectedColor: string;
  outstandingColor: string;
}

/** Horizontal stacked bars, one per doctor. Segment length is the amount. Hover shows the exact figure. */
export function StackedBarChart({
  rows,
  collectedLabel,
  outstandingLabel,
  collectedColor,
  outstandingColor,
}: StackedBarChartProps) {
  const maxTotal = Math.max(1, ...rows.map((row) => row.collected + row.outstanding));
  const plotWidth = VIEW_WIDTH - LABEL_WIDTH - VALUE_WIDTH;
  const height = rows.length * ROW_HEIGHT;

  return (
    <svg
      className="mc-chart-svg"
      viewBox={`0 0 ${VIEW_WIDTH} ${height}`}
      role="img"
      aria-label={`Billed per doctor, split into ${collectedLabel.toLowerCase()} and ${outstandingLabel.toLowerCase()}`}
    >
      {rows.map((row, index) => {
        const total = row.collected + row.outstanding;
        const y = index * ROW_HEIGHT + (ROW_HEIGHT - BAR_HEIGHT) / 2;
        const collectedWidth = (row.collected / maxTotal) * plotWidth;
        const outstandingWidth = (row.outstanding / maxTotal) * plotWidth;
        const outstandingX = LABEL_WIDTH + collectedWidth;
        const hasOutstanding = row.outstanding > 0;

        return (
          <g key={`${row.label}-${index}`}>
            <text className="mc-bars__label" x={0} y={y + BAR_HEIGHT / 2} dominantBaseline="middle">
              {row.label}
            </text>
            <path
              d={segmentPath(LABEL_WIDTH, y, collectedWidth, BAR_HEIGHT, !hasOutstanding)}
              fill={collectedColor}
              stroke="var(--surface-1)"
              strokeWidth={SURFACE_GAP}
            >
              <title>{`${row.label}: ${collectedLabel} ${formatMoney(row.collected)}`}</title>
            </path>
            <path
              d={segmentPath(outstandingX, y, outstandingWidth, BAR_HEIGHT, true)}
              fill={outstandingColor}
              stroke="var(--surface-1)"
              strokeWidth={SURFACE_GAP}
            >
              <title>{`${row.label}: ${outstandingLabel} ${formatMoney(row.outstanding)}`}</title>
            </path>
            <text
              className="mc-bars__value"
              x={LABEL_WIDTH + plotWidth + 12}
              y={y + BAR_HEIGHT / 2}
              dominantBaseline="middle"
            >
              {formatMoney(total)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
