import { z } from 'zod';
import { ApiError, callApi, readData, type QueryParams } from '../auth/auth';

// Billing endpoints (api.md 6.11 to 6.13).

const InvoiceStatusSchema = z.enum(['unpaid', 'partial', 'paid', 'void']);
export type InvoiceStatus = z.infer<typeof InvoiceStatusSchema>;

/** One invoice from GET /api/v1/invoices. Card data is never returned. */
export const InvoiceSchema = z.object({
  id: z.number().int().positive(),
  tenant_id: z.number().int().positive(),
  invoice_no: z.string(),
  patient_id: z.number().int().positive(),
  appointment_id: z.number().int().positive().nullable(),
  subtotal: z.number(),
  discount_percent: z.number(),
  insurance_coverage: z.number(),
  tax_amount: z.number(),
  total_due: z.number(),
  amount_paid: z.number(),
  payment_method: z.string().nullable(),
  status: InvoiceStatusSchema,
  issued_date: z.string(),
  paid_at: z.string().nullable(),
  first_name: z.string(),
  last_name: z.string(),
  mrn: z.string(),
  patient_name: z.string(),
});
export type Invoice = z.infer<typeof InvoiceSchema>;

export interface PreviewTotalInput {
  subtotal: number;
  /** 0 to 100. Default 0. */
  discount_percent?: number;
  /** Default 0. */
  insurance_coverage?: number;
}

/** Result of POST /api/v1/invoices/preview-total (api.md 6.12). Saves nothing. */
export const InvoiceTotalPreviewSchema = z.object({
  subtotal: z.number(),
  discount_amount: z.number(),
  insurance_coverage: z.number(),
  tax_amount: z.number(),
  total_due: z.number(), // can be negative, as the server returns it
});
export type InvoiceTotalPreview = z.infer<typeof InvoiceTotalPreviewSchema>;

export interface PaymentInput {
  /** 0.01 to 99999999.99 */
  amount: number;
  /** Letters and underscores, for example "cash", "card", "bank_transfer". */
  payment_method: string;
}

/** Result of POST /api/v1/invoices/{id}/payments (api.md 6.13). */
export const PaymentResultSchema = z.object({
  reference_no: z.string(),
  new_paid: z.number(),
  status: z.enum(['paid', 'partial']),
});
export type PaymentResult = z.infer<typeof PaymentResultSchema>;

const MAX_ID = 9_999_999_999;

function assertInvoiceId(id: number): number {
  if (!Number.isInteger(id) || id < 1 || id > MAX_ID) {
    throw new ApiError(404, 'not_found', 'Invoice not found.');
  }
  return id;
}

/** Outstanding amount = total_due - amount_paid, computed in cents to avoid float errors. */
export function outstandingAmount(invoice: Pick<Invoice, 'total_due' | 'amount_paid'>): number {
  const cents = Math.round(invoice.total_due * 100) - Math.round(invoice.amount_paid * 100);
  return cents / 100;
}

/** GET /api/v1/invoices, optionally filtered by status. Sorted by total_due, highest first. */
export async function listInvoices(status?: InvoiceStatus): Promise<Invoice[]> {
  const params: QueryParams = { status };
  const body = await callApi({ method: 'GET', path: '/api/v1/invoices', params });
  return readData(z.array(InvoiceSchema), body);
}

/**
 * POST /api/v1/invoices/preview-total. Uses the server's formula, so do not recalculate
 * totals in the app. Saves nothing, so a 503 is retried automatically.
 */
export async function previewInvoiceTotal(input: PreviewTotalInput): Promise<InvoiceTotalPreview> {
  const body = await callApi({
    method: 'POST',
    path: '/api/v1/invoices/preview-total',
    body: input,
    retry: true,
  });
  return readData(InvoiceTotalPreviewSchema, body);
}

/**
 * POST /api/v1/invoices/{id}/payments. Records a payment.
 * NOT idempotent: never retried automatically. On a timeout, reload the invoice list first.
 * Only amount and payment_method are sent. Card data is never sent (api.md 6.13).
 */
export async function recordPayment(invoiceId: number, input: PaymentInput): Promise<PaymentResult> {
  const id = assertInvoiceId(invoiceId);
  const body = await callApi({
    method: 'POST',
    path: `/api/v1/invoices/${id}/payments`,
    body: { amount: input.amount, payment_method: input.payment_method },
  });
  return readData(PaymentResultSchema, body);
}
