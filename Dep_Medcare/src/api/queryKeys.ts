import type { AppointmentFilters } from './dashboard/appointments';
import type { InvoiceStatus } from './dashboard/billing';
import type { DateRange } from './dashboard/reports';
import type { PatientSearchFilters } from './dashboard/patients';

// Query keys live in one place. Invalidating a prefix (for example ['invoices']) refreshes every list that starts with it.
export const queryKeys = {
  patients: {
    all: ['patients'] as const,
    search: (filters: PatientSearchFilters) => ['patients', 'search', filters.q ?? '', filters.status ?? ''] as const,
  },
  appointments: {
    all: ['appointments'] as const,
    list: (filters: AppointmentFilters) => ['appointments', 'list', filters.status ?? '', filters.visit_type ?? ''] as const,
    summary: ['appointments', 'summary'] as const,
  },
  invoices: {
    all: ['invoices'] as const,
    list: (status?: InvoiceStatus) => ['invoices', 'list', status ?? 'all'] as const,
  },
  revenue: {
    all: ['reports', 'revenue'] as const,
    range: (range: DateRange) => ['reports', 'revenue', range.from ?? '', range.to ?? ''] as const,
  },
};
