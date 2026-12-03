import type { AppointmentSummary } from '../../api/dashboard/appointments';
import type { RevenueTotals } from '../../api/dashboard/reports';
import { StatTile } from '../../components/ui/Primitives';
import { formatMoney } from '../../lib/format';

interface OverviewStatsProps {
  totals: RevenueTotals;
  summary: AppointmentSummary;
}

/** Headline figures for the dashboard: revenue totals and the scheduled-visit count. */
export function OverviewStats({ totals, summary }: OverviewStatsProps) {
  return (
    <div className="stats">
      <StatTile label="Billed" value={formatMoney(totals.billed)} hint="Excludes void invoices" />
      <StatTile label="Collected" value={formatMoney(totals.collected)} />
      <StatTile label="Outstanding" value={formatMoney(totals.outstanding)} />
      <StatTile
        label="Scheduled visits"
        value={String(summary.total_scheduled)}
        hint={`Projected fees ${formatMoney(summary.projected_fees)}`}
      />
    </div>
  );
}
