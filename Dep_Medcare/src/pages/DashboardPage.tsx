import { useQuery } from '@tanstack/react-query';
import { getAppointmentSummary } from '../api/dashboard/appointments';
import { getRevenueReport } from '../api/dashboard/reports';
import { queryKeys } from '../api/queryKeys';
import { ErrorState, PageHeader, Spinner } from '../components/ui/Primitives';
import { OverviewStats } from '../features/dashboard/OverviewStats';
import { RevenueCharts } from '../features/reports/RevenueCharts';
import { errorMessage } from '../lib/errorMessage';

/** Overview: headline figures and the revenue charts for the whole clinic. */
export function DashboardPage() {
  const revenue = useQuery({
    queryKey: queryKeys.revenue.range({}),
    queryFn: () => getRevenueReport({}),
  });
  const summary = useQuery({
    queryKey: queryKeys.appointments.summary,
    queryFn: getAppointmentSummary,
  });

  const loading = revenue.isPending || summary.isPending;

  return (
    <>
      <PageHeader title="Clinic overview" lead="Billing, collections and scheduled visits for your clinic." />

      {revenue.isError && <ErrorState message={errorMessage(revenue.error)} onRetry={() => void revenue.refetch()} />}
      {summary.isError && <ErrorState message={errorMessage(summary.error)} onRetry={() => void summary.refetch()} />}

      {loading && <Spinner />}

      {revenue.data && summary.data && (
        <>
          <OverviewStats totals={revenue.data.totals} summary={summary.data} />
          <div className="mc-section">
            <RevenueCharts report={revenue.data} />
          </div>
        </>
      )}
    </>
  );
}
