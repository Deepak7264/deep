import { outstandingAmount, type Invoice, type InvoiceStatus } from '../../api/dashboard/billing';
import { StatusPill, type PillTone } from '../../components/ui/Primitives';
import { formatMoney } from '../../lib/format';

const STATUS_LABEL: Record<InvoiceStatus, string> = {
  unpaid: 'Unpaid',
  partial: 'Partial',
  paid: 'Paid',
  void: 'Void',
};

const STATUS_TONE: Record<InvoiceStatus, PillTone> = {
  unpaid: 'danger',
  partial: 'warn',
  paid: 'ok',
  void: 'muted',
};

/** A payment can be recorded only when the invoice is not void and money is still owed. */
export function canRecordPayment(invoice: Invoice): boolean {
  return invoice.status !== 'void' && outstandingAmount(invoice) > 0;
}

interface InvoiceTableProps {
  invoices: Invoice[];
  onRecordPayment: (invoice: Invoice) => void;
}

export function InvoiceTable({ invoices, onRecordPayment }: InvoiceTableProps) {
  return (
    <div className="mc-table-wrap">
      <table className="mc-table">
        <caption className="sr-only">Invoices</caption>
        <thead>
          <tr>
            <th scope="col">Invoice</th>
            <th scope="col">Issued</th>
            <th scope="col">Patient</th>
            <th scope="col" className="num">
              Total due
            </th>
            <th scope="col" className="num">
              Paid
            </th>
            <th scope="col" className="num">
              Outstanding
            </th>
            <th scope="col">Status</th>
            <th scope="col">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {invoices.map((invoice) => {
            const payable = canRecordPayment(invoice);
            return (
              <tr key={invoice.id}>
                <td>{invoice.invoice_no}</td>
                <td>{invoice.issued_date}</td>
                <td>{invoice.patient_name}</td>
                <td className="num">{formatMoney(invoice.total_due)}</td>
                <td className="num">{formatMoney(invoice.amount_paid)}</td>
                <td className="num">{formatMoney(outstandingAmount(invoice))}</td>
                <td>
                  <StatusPill label={STATUS_LABEL[invoice.status]} tone={STATUS_TONE[invoice.status]} />
                </td>
                <td>
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    disabled={!payable}
                    onClick={() => onRecordPayment(invoice)}
                    aria-label={`Record payment for ${invoice.invoice_no}`}
                    title={payable ? undefined : 'No payment is due on this invoice'}
                  >
                    Record payment
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
