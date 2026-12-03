import { z } from 'zod';
import { ApiError, callApi, readData, type QueryParams } from '../auth/auth';

// Patient endpoints (api.md 6.5 to 6.7).

const PatientStatusSchema = z.enum(['active', 'inactive', 'pending', 'archived']);
export type PatientStatus = z.infer<typeof PatientStatusSchema>;

const GenderSchema = z.enum(['M', 'F', 'O']);
export type Gender = z.infer<typeof GenderSchema>;

/** One row of the search list (api.md 6.5). */
export const PatientSchema = z.object({
  id: z.number().int().positive(),
  tenant_id: z.number().int().positive(),
  mrn: z.string(),
  first_name: z.string(),
  last_name: z.string(),
  dob: z.string().nullable(),
  gender: GenderSchema,
  phone: z.string().nullable(),
  email: z.string().nullable(),
  insurance_provider: z.string().nullable(),
  status: PatientStatusSchema,
  full_name: z.string(),
});
export type Patient = z.infer<typeof PatientSchema>;

/** One patient by id (api.md 6.6). National id, address and clinical notes are never returned. */
export const PatientDetailSchema = PatientSchema.extend({
  insurance_policy_no: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
});
export type PatientDetail = z.infer<typeof PatientDetailSchema>;

export interface PatientSearchFilters {
  /** Partial first/last name, or an exact MRN. Max 100 characters. */
  q?: string;
  status?: PatientStatus;
}

export interface PatientSearchResult {
  patients: Patient[];
  /** Counted from `patients` (same values the server sends in meta). */
  meta: { count: number; active: number; pending: number };
}

/** Input for POST /api/v1/patients (api.md 6.7). The server rejects invalid values. */
export interface NewPatientInput {
  mrn: string;
  first_name: string;
  last_name: string;
  /** YYYY-MM-DD */
  dob?: string;
  gender?: Gender;
  phone?: string;
  email?: string;
  /** Write-only: stored by the server, never returned. */
  national_id?: string;
  /** Write-only: stored by the server, never returned. */
  address?: string;
  insurance_provider?: string;
  insurance_policy_no?: string;
}

const CreatedPatientSchema = z.object({ id: z.number().int().positive() });

const MAX_QUERY_LENGTH = 100;
const MAX_ID = 9_999_999_999;

function assertPatientId(id: number): number {
  if (!Number.isInteger(id) || id < 1 || id > MAX_ID) {
    throw new ApiError(404, 'not_found', 'Patient not found.');
  }
  return id;
}

/** GET /api/v1/patients. Not paginated: use the filters to keep results small. */
export async function searchPatients(filters: PatientSearchFilters = {}): Promise<PatientSearchResult> {
  const q = (filters.q ?? '').trim();
  if ([...q].length > MAX_QUERY_LENGTH) {
    throw new ApiError(422, 'validation_failed', `q must be at most ${MAX_QUERY_LENGTH} characters.`, 'q');
  }

  const params: QueryParams = {
    q: q === '' ? undefined : q,
    status: filters.status,
  };
  const body = await callApi({ method: 'GET', path: '/api/v1/patients', params });
  const patients = readData(z.array(PatientSchema), body);

  return {
    patients,
    meta: {
      count: patients.length,
      active: patients.filter((p) => p.status === 'active').length,
      pending: patients.filter((p) => p.status === 'pending').length,
    },
  };
}

/** GET /api/v1/patients/{id}. Always the current database row (never cached). */
export async function getPatient(id: number): Promise<PatientDetail> {
  const safeId = assertPatientId(id);
  const body = await callApi({ method: 'GET', path: `/api/v1/patients/${safeId}` });
  return readData(PatientDetailSchema, body);
}

/**
 * POST /api/v1/patients. Returns the new patient id.
 * Not retried automatically (api.md 6.7). If a request times out, search by MRN before retrying.
 */
export async function createPatient(input: NewPatientInput): Promise<number> {
  const body = await callApi({ method: 'POST', path: '/api/v1/patients', body: input });
  return readData(CreatedPatientSchema, body).id;
}
