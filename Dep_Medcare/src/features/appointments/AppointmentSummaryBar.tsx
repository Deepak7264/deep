import type { AppointmentSummary } from '../../api/dashboard/appointments';
import { StatTile } from '../../components/ui/Primitives';
import { formatMoney } from '../../lib/format';

/** Scheduled count and projected fees, from GET /api/v1/appointments/summary. */
export function AppointmentSummaryBar({ summary }: { summary: AppointmentSummary }) {
  return (
    <div className="stats">
      <StatTile label="Scheduled appointments" value={String(summary.total_scheduled)} hint="All dates" />
      <StatTile label="Projected fees" value={formatMoney(summary.projected_fees)} hint="Sum of scheduled fees" />
    </div>
  );
}
