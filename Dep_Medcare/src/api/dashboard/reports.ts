import { z } from 'zod';
import { ApiError, callApi, readData, type QueryParams } from '../auth/auth';

// Revenue report endpoint (api.md 6.14).

const RevenueDoctorSchema = z.object({
  doctor: z.string(), // "Unassigned" when an invoice has no doctor
  billed: z.number(),
  collected: z.number(),
  invoices: z.array(z.string()),
});
export type RevenueDoctor = z.infer<typeof RevenueDoctorSchema>;

const RevenueTotalsSchema = z.object({
  billed: z.number(),
  collected: z.number(),
  outstanding: z.number(),
});
export type RevenueTotals = z.infer<typeof RevenueTotalsSchema>;

const RevenueReportSchema = z.object({
  doctors: z.array(RevenueDoctorSchema),
  totals: RevenueTotalsSchema,
});
export type RevenueReport = z.infer<typeof RevenueReportSchema>;

/**
 * Date range in YYYY-MM-DD, both days included. Send both or neither.
 * Without a range the report covers all invoices of the clinic.
 */
export interface DateRange {
  from?: string;
  to?: string;
}

function rangeParams(range: DateRange): QueryParams {
  const from = range.from || undefined;
  const to = range.to || undefined;
  if ((from === undefined) !== (to === undefined)) {
    throw new ApiError(
      422,
      'validation_failed',
      'from and to must be sent together.',
      from === undefined ? 'from' : 'to',
    );
  }
  return { from, to };
}

/** GET /api/v1/reports/revenue (JSON). Doctors are sorted by billed, highest first. */
export async function getRevenueReport(range: DateRange = {}): Promise<RevenueReport> {
  const body = await callApi({
    method: 'GET',
    path: '/api/v1/reports/revenue',
    params: rangeParams(range),
  });
  return readData(RevenueReportSchema, body);
}

/**
 * GET /api/v1/reports/revenue?format=csv. Returns the file as a Blob.
 * A plain <a href> cannot send the Bearer token, so the download goes through this call.
 */
export async function downloadRevenueCsv(range: DateRange = {}): Promise<Blob> {
  const body = await callApi({
    method: 'GET',
    path: '/api/v1/reports/revenue',
    params: { ...rangeParams(range), format: 'csv' },
    responseType: 'blob',
  });
  if (!(body instanceof Blob)) {
    throw new ApiError(0, 'unexpected_response', 'The server sent an unexpected response.');
  }
  return body;
}
