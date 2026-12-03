import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { listInvoices, type Invoice, type InvoiceStatus } from '../api/dashboard/billing';
import { queryKeys } from '../api/queryKeys';
import { SectionTabs } from '../components/layout/SectionTabs';
import { EmptyState, ErrorState, PageHeader, Spinner } from '../components/ui/Primitives';
import { InvoiceFilters } from '../features/billing/InvoiceFilters';
import { InvoiceTable } from '../features/billing/InvoiceTable';
import { RecordPaymentDialog } from '../features/billing/RecordPaymentDialog';
import { errorMessage } from '../lib/errorMessage';

/** Invoice list with a status filter. Recording a payment opens a dialog. */
export function BillingPage() {
  const [status, setStatus] = useState<InvoiceStatus | ''>('');
  const [selected, setSelected] = useState<Invoice | null>(null);

  const filter = status === '' ? undefined : status;

  const invoices = useQuery({
    queryKey: queryKeys.invoices.list(filter),
    queryFn: () => listInvoices(filter),
  });

  return (
    <>
      <SectionTabs sectionId="billing" />
      <PageHeader title="Invoices" lead="Invoices sorted by total due, highest first." />

      <section className="card mc-section">
        <InvoiceFilters status={status} onStatusChange={setStatus} />

        {invoices.isPending && <Spinner />}
        {invoices.isError && (
          <ErrorState message={errorMessage(invoices.error)} onRetry={() => void invoices.refetch()} />
        )}
        {invoices.data &&
          (invoices.data.length === 0 ? (
            <EmptyState message="No invoices match this filter." />
          ) : (
            <InvoiceTable invoices={invoices.data} onRecordPayment={setSelected} />
          ))}
      </section>

      {selected && <RecordPaymentDialog invoice={selected} onClose={() => setSelected(null)} />}
    </>
  );
}
