import { useState, type FormEvent } from 'react';
import { useMutation } from '@tanstack/react-query';
import { previewInvoiceTotal, type PreviewTotalInput } from '../../api/dashboard/billing';
import { TextField } from '../../components/ui/FormField';
import { errorMessage } from '../../lib/errorMessage';
import { formatMoney } from '../../lib/format';

interface PreviewFormValues {
  subtotal: string;
  discount_percent: string;
  insurance_coverage: string;
}

const EMPTY_VALUES: PreviewFormValues = { subtotal: '', discount_percent: '0', insurance_coverage: '0' };

function parseNumber(value: string): number | null {
  if (value.trim() === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function validate(values: PreviewFormValues): string | null {
  const subtotal = parseNumber(values.subtotal);
  if (subtotal === null || subtotal < 0) return 'Subtotal must be a number of 0 or more.';
  const discount = parseNumber(values.discount_percent) ?? 0;
  if (discount < 0 || discount > 100) return 'Discount must be between 0 and 100 percent.';
  const insurance = parseNumber(values.insurance_coverage) ?? 0;
  if (insurance < 0) return 'Insurance coverage cannot be negative.';
  return null;
}

/**
 * Asks the server for the total (POST /api/v1/invoices/preview-total).
 * The app never calculates totals itself, so the figures always match what the server will save.
 */
export function PreviewTotalForm() {
  const [values, setValues] = useState<PreviewFormValues>(EMPTY_VALUES);
  const [clientError, setClientError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: (input: PreviewTotalInput) => previewInvoiceTotal(input),
  });

  function setField(key: keyof PreviewFormValues) {
    return (value: string) => setValues((previous) => ({ ...previous, [key]: value }));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const problem = validate(values);
    setClientError(problem);
    if (problem) return;
    mutation.mutate({
      subtotal: parseNumber(values.subtotal) ?? 0,
      discount_percent: parseNumber(values.discount_percent) ?? 0,
      insurance_coverage: parseNumber(values.insurance_coverage) ?? 0,
    });
  }

  const preview = mutation.data;

  return (
    <div className="mc-stack">
      <form className="mc-form" onSubmit={handleSubmit} noValidate>
        <TextField
          label="Subtotal"
          name="subtotal"
          type="number"
          step="0.01"
          min="0"
          value={values.subtotal}
          onChange={setField('subtotal')}
          required
        />
        <TextField
          label="Discount (%)"
          name="discount_percent"
          type="number"
          step="0.01"
          min="0"
          max="100"
          value={values.discount_percent}
          onChange={setField('discount_percent')}
        />
        <TextField
          label="Insurance coverage"
          name="insurance_coverage"
          type="number"
          step="0.01"
          min="0"
          value={values.insurance_coverage}
          onChange={setField('insurance_coverage')}
        />
        {clientError && (
          <p className="mc-form-error mc-form__full" role="alert">
            {clientError}
          </p>
        )}
        {mutation.isError && (
          <p className="mc-form-error mc-form__full" role="alert">
            {errorMessage(mutation.error)}
          </p>
        )}
        <div className="mc-form__actions mc-form__full">
          <button type="submit" className="btn btn--primary" disabled={mutation.isPending}>
            {mutation.isPending ? 'Calculating...' : 'Preview total'}
          </button>
        </div>
      </form>

      {preview && (
        <section className="card mc-section" aria-live="polite">
          <h2>Result</h2>
          <dl className="mc-kv">
            <dt>Subtotal</dt>
            <dd>{formatMoney(preview.subtotal)}</dd>
            <dt>Discount</dt>
            <dd>{formatMoney(preview.discount_amount)}</dd>
            <dt>Insurance coverage</dt>
            <dd>{formatMoney(preview.insurance_coverage)}</dd>
            <dt>Tax</dt>
            <dd>{formatMoney(preview.tax_amount)}</dd>
            <dt>Total due</dt>
            <dd>{formatMoney(preview.total_due)}</dd>
          </dl>
          {preview.total_due < 0 && (
            <p className="mc-form-error" role="alert">
              The total is negative. Check the discount and insurance coverage values.
            </p>
          )}
          <p className="muted" style={{ marginTop: 12 }}>
            Nothing is saved by this preview.
          </p>
        </section>
      )}
    </div>
  );
}
