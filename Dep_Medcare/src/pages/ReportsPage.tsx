import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getRevenueReport, type DateRange } from '../api/dashboard/reports';
import { queryKeys } from '../api/queryKeys';
import { SectionTabs } from '../components/layout/SectionTabs';
import { ErrorState, PageHeader, Spinner } from '../components/ui/Primitives';
import { CsvDownloadButton } from '../features/reports/CsvDownloadButton';
import { DateRangeFilter, type DateDraft } from '../features/reports/DateRangeFilter';
import { RevenueCharts } from '../features/reports/RevenueCharts';
import { errorMessage } from '../lib/errorMessage';

/** Revenue report with an optional date range, charts, a table and CSV export. */
export function ReportsPage() {
  const [draft, setDraft] = useState<DateDraft>({ from: '', to: '' });
  const [range, setRange] = useState<DateRange>({});
  const [rangeError, setRangeError] = useState<string | null>(null);

  const report = useQuery({
    queryKey: queryKeys.revenue.range(range),
    queryFn: () => getRevenueReport(range),
  });

  function applyRange() {
    const from = draft.from.trim();
    const to = draft.to.trim();

    // The API needs both dates or neither. Checking here gives a clearer message than a server 422.
    if ((from === '') !== (to === '')) {
      setRangeError('Choose both a start and an end date, or use "All dates".');
      return;
    }
    if (from !== '' && from > to) {
      setRangeError('The start date must not be after the end date.');
      return;
    }

    setRangeError(null);
    setRange(from !== '' ? { from, to } : {});
  }

  function clearRange() {
    setDraft({ from: '', to: '' });
    setRangeError(null);
    setRange({});
  }

  return (
    <>
      <SectionTabs sectionId="reports" />
      <PageHeader
        title="Revenue report"
        lead="Billed, collected and outstanding amounts per doctor. Void invoices are excluded."
        actions={<CsvDownloadButton range={range} disabled={report.isPending} />}
      />

      <section className="card mc-section">
        <DateRangeFilter
          draft={draft}
          onDraftChange={setDraft}
          onApply={applyRange}
          onClear={clearRange}
          error={rangeError}
        />
        {range.from && range.to && (
          <p className="muted">
            Showing invoices issued from {range.from} to {range.to} (both days included).
          </p>
        )}
      </section>

      {report.isPending && <Spinner />}
      {report.isError && <ErrorState message={errorMessage(report.error)} onRetry={() => void report.refetch()} />}
      {report.data && (
        <div className="mc-section">
          <RevenueCharts report={report.data} />
        </div>
      )}
    </>
  );
}
