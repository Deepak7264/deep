import { useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { outstandingAmount, recordPayment, type Invoice, type PaymentResult } from '../../api/dashboard/billing';
import { queryKeys } from '../../api/queryKeys';
import { SelectField, TextField } from '../../components/ui/FormField';
import { ApiError } from '../../api/auth/auth';
import { errorMessage } from '../../lib/errorMessage';
import { formatMoney } from '../../lib/format';

const METHOD_OPTIONS = [
  { value: 'cash', label: 'Cash' },
  { value: 'card', label: 'Card (terminal, no card data entered here)' },
  { value: 'bank_transfer', label: 'Bank transfer' },
  { value: 'insurance', label: 'Insurance' },
];

interface RecordPaymentDialogProps {
  invoice: Invoice;
  onClose: () => void;
}

/**
 * Records a payment. The API is NOT idempotent, so the submit button is disabled while a request
 * is running, and a failed request is never sent again automatically.
 * The UI also blocks overpayment, which the server currently accepts.
 */
export function RecordPaymentDialog({ invoice, onClose }: RecordPaymentDialogProps) {
  const queryClient = useQueryClient();
  const outstanding = outstandingAmount(invoice);
  const [amount, setAmount] = useState(outstanding.toFixed(2));
  const [method, setMethod] = useState('cash');
  const [clientError, setClientError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () => recordPayment(invoice.id, { amount: Number(amount), payment_method: method }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.invoices.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.revenue.all });
    },
  });

  function validate(): string | null {
    const value = Number(amount);
    if (!Number.isFinite(value) || value < 0.01) return 'Amount must be at least 0.01.';
    // Float-safe check: 12.34 * 100 is 1233.9999... in binary, so compare with a tolerance.
    if (Math.abs(value * 100 - Math.round(value * 100)) > 1e-6) return 'Amount can have at most 2 decimal places.';
    // Cents arithmetic keeps the comparison exact (avoids 0.1 + 0.2 style errors).
    if (Math.round(value * 100) > Math.round(outstanding * 100)) {
      return `Amount is more than the outstanding ${formatMoney(outstanding)}. Overpayments are not allowed here.`;
    }
    return null;
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (mutation.isPending || mutation.isSuccess) return;
    const problem = validate();
    setClientError(problem);
    if (problem) return;
    mutation.mutate();
  }

  const result: PaymentResult | undefined = mutation.data;
  // Status 0 means no response arrived, so the payment may or may not have been saved.
  const unknownOutcome = mutation.error instanceof ApiError && mutation.error.status === 0;

  return (
    <>
      <div className="overlay" onClick={mutation.isPending ? undefined : onClose} />
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="payment-dialog-title">
        <div className="modal__header">
          <h2 className="modal__title" id="payment-dialog-title">
            Record payment for {invoice.invoice_no}
          </h2>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <div className="modal__body mc-modal-body">
            <dl className="mc-kv">
              <dt>Patient</dt>
              <dd>{invoice.patient_name}</dd>
              <dt>Total due</dt>
              <dd>{formatMoney(invoice.total_due)}</dd>
              <dt>Already paid</dt>
              <dd>{formatMoney(invoice.amount_paid)}</dd>
              <dt>Outstanding</dt>
              <dd>{formatMoney(outstanding)}</dd>
            </dl>

            {!result && (
              <>
                <TextField
                  label="Amount"
                  name="amount"
                  type="number"
                  step="0.01"
                  min="0.01"
                  max={outstanding.toFixed(2)}
                  value={amount}
                  onChange={setAmount}
                  required
                />
                <SelectField
                  label="Payment method"
                  name="payment_method"
                  value={method}
                  onChange={setMethod}
                  options={METHOD_OPTIONS}
                />
              </>
            )}

            {clientError && (
              <p className="mc-form-error" role="alert">
                {clientError}
              </p>
            )}
            {mutation.isError && (
              <p className="mc-form-error" role="alert">
                {errorMessage(mutation.error)}
                {unknownOutcome &&
                  ' The result is unknown. Close this dialog, reload the invoice list and check the amount paid before trying again.'}
              </p>
            )}
            {result && (
              <p className="mc-form-ok" role="status">
                Payment saved. Reference {result.reference_no}. Invoice is now {result.status} with{' '}
                {formatMoney(result.new_paid)} paid.
              </p>
            )}
          </div>

          <div className="modal__footer">
            {result ? (
              <button type="button" className="btn btn--primary btn--sm" onClick={onClose}>
                Done
              </button>
            ) : (
              <>
                <button type="button" className="btn btn--ghost btn--sm" onClick={onClose} disabled={mutation.isPending}>
                  Cancel
                </button>
                <button type="submit" className="btn btn--primary btn--sm" disabled={mutation.isPending}>
                  {mutation.isPending ? 'Saving...' : 'Record payment'}
                </button>
              </>
            )}
          </div>
        </form>
      </div>
    </>
  );
}
