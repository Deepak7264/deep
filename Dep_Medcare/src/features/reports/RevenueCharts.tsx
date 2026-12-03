import type { RevenueReport } from '../../api/dashboard/reports';
import { ChartLegend } from '../../components/charts/ChartLegend';
import { DonutChart } from '../../components/charts/DonutChart';
import { StackedBarChart, type StackedBarRow } from '../../components/charts/StackedBarChart';
import { EmptyState } from '../../components/ui/Primitives';
import { formatMoney, formatPercent } from '../../lib/format';
import { RevenueTable } from './RevenueTable';

// Colours are the validated slots from the dataviz reference palette (see src/dashboard/medcare-dashboard.css).
const COLLECTED = 'var(--series-1)';
const OUTSTANDING = 'var(--series-2)';

/** Charts and the matching table for one revenue report. Used by the dashboard and the reports page. */
export function RevenueCharts({ report }: { report: RevenueReport }) {
  const { doctors, totals } = report;

  if (doctors.length === 0) {
    return <EmptyState message="No invoices in this period." />;
  }

  const rows: StackedBarRow[] = doctors.map((doctor) => ({
    label: doctor.doctor,
    collected: doctor.collected,
    outstanding: Math.max(0, doctor.billed - doctor.collected),
  }));

  const splitLegend = [
    { label: 'Collected', color: COLLECTED, value: formatMoney(totals.collected) },
    { label: 'Outstanding', color: OUTSTANDING, value: formatMoney(totals.outstanding) },
  ];

  return (
    <div className="mc-stack">
      <section className="card mc-section" aria-labelledby="chart-billed-by-doctor">
        <div className="mc-section__head">
          <h2 id="chart-billed-by-doctor">Billed by doctor</h2>
          <span className="muted">Highest billed first. Hover a bar for exact amounts.</span>
        </div>
        <div className="mc-chart">
          <StackedBarChart
            rows={rows}
            collectedLabel="Collected"
            outstandingLabel="Outstanding"
            collectedColor={COLLECTED}
            outstandingColor={OUTSTANDING}
          />
          <ChartLegend items={splitLegend} />
        </div>
      </section>

      <div className="mc-split">
        <section className="card mc-section" aria-labelledby="chart-collection-split">
          <div className="mc-section__head">
            <h2 id="chart-collection-split">Collection rate</h2>
          </div>
          <div className="mc-chart">
            <DonutChart
              segments={[
                { label: 'Collected', value: totals.collected, color: COLLECTED },
                { label: 'Outstanding', value: totals.outstanding, color: OUTSTANDING },
              ]}
              centerValue={formatPercent(totals.collected, totals.billed)}
              centerLabel="collected"
              ariaLabel={`${formatPercent(totals.collected, totals.billed)} of billed amount collected`}
            />
            <ChartLegend items={splitLegend} />
          </div>
        </section>

        <section className="card mc-section" aria-labelledby="table-revenue">
          <div className="mc-section__head">
            <h2 id="table-revenue">Table view</h2>
          </div>
          <RevenueTable report={report} />
        </section>
      </div>
    </div>
  );
}
