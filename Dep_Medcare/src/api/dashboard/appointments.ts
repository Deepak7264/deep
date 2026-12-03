import { z } from 'zod';
import { callApi, readData, type QueryParams } from '../auth/auth';

// Appointment endpoints (api.md 6.8 to 6.10).

export const APPOINTMENT_STATUSES = ['scheduled', 'completed', 'cancelled', 'no_show'] as const;
export const VISIT_TYPES = ['consultation', 'follow_up', 'lab_review', 'vaccination'] as const;

const AppointmentStatusSchema = z.enum(APPOINTMENT_STATUSES);
const VisitTypeSchema = z.enum(VISIT_TYPES);

export type AppointmentStatus = z.infer<typeof AppointmentStatusSchema>;
export type VisitType = z.infer<typeof VisitTypeSchema>;

/** One row from GET /api/v1/appointments. chief_complaint and clinical_notes are never returned. */
export const AppointmentSchema = z.object({
  id: z.number().int().positive(),
  patient_id: z.number().int().positive(),
  doctor_id: z.number().int().positive(),
  appointment_date: z.string(), // "YYYY-MM-DD HH:MM:SS", clinic local time
  duration_minutes: z.number(),
  visit_type: VisitTypeSchema,
  status: AppointmentStatusSchema,
  consultation_fee: z.number(),
  mrn: z.string(),
  first_name: z.string(),
  last_name: z.string(),
  doctor_name: z.string().nullable(),
  patient_name: z.string(),
});
export type Appointment = z.infer<typeof AppointmentSchema>;

export interface AppointmentFilters {
  status?: AppointmentStatus;
  visit_type?: VisitType;
}

/** GET /api/v1/appointments/summary (api.md 6.9). */
export const AppointmentSummarySchema = z.object({
  total_scheduled: z.number(),
  projected_fees: z.number(),
});
export type AppointmentSummary = z.infer<typeof AppointmentSummarySchema>;

export interface NewAppointmentInput {
  patient_id: number;
  doctor_id: number;
  /** "YYYY-MM-DD HH:MM" or "YYYY-MM-DDTHH:MM". No time zone. */
  appointment_date: string;
  /** Default "consultation" on the server. */
  visit_type?: VisitType;
  /** Max 255 characters. Write-only. */
  chief_complaint?: string;
  /** 0 to 99999999.99. */
  consultation_fee?: number;
}

const CreatedAppointmentSchema = z.object({
  id: z.number().int().positive(),
  status: AppointmentStatusSchema,
});
export type CreatedAppointment = z.infer<typeof CreatedAppointmentSchema>;

/** GET /api/v1/appointments, newest first. Filters are optional. */
export async function listAppointments(filters: AppointmentFilters = {}): Promise<Appointment[]> {
  const params: QueryParams = {
    status: filters.status,
    visit_type: filters.visit_type,
  };
  const body = await callApi({ method: 'GET', path: '/api/v1/appointments', params });
  return readData(z.array(AppointmentSchema), body);
}

/** GET /api/v1/appointments/summary. Counts every scheduled appointment, past and future. */
export async function getAppointmentSummary(): Promise<AppointmentSummary> {
  const body = await callApi({ method: 'GET', path: '/api/v1/appointments/summary' });
  return readData(AppointmentSummarySchema, body);
}

/**
 * POST /api/v1/appointments. NOT idempotent: never retried automatically.
 * After a timeout, reload the list first, because a retry would create a second appointment.
 */
export async function scheduleAppointment(input: NewAppointmentInput): Promise<CreatedAppointment> {
  const body = await callApi({
    method: 'POST',
    path: '/api/v1/appointments',
    body: input,
  });
  return readData(CreatedAppointmentSchema, body);
}
