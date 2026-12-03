import type { AppointmentStatus, VisitType } from '../../api/dashboard/appointments';
import type { PillTone } from '../../components/ui/Primitives';

// Display text and tone for appointment values. Tone is paired with the label, never used alone.

export const STATUS_LABEL: Record<AppointmentStatus, string> = {
  scheduled: 'Scheduled',
  completed: 'Completed',
  cancelled: 'Cancelled',
  no_show: 'No show',
};

export const STATUS_TONE: Record<AppointmentStatus, PillTone> = {
  scheduled: 'warn',
  completed: 'ok',
  cancelled: 'muted',
  no_show: 'danger',
};

export const VISIT_LABEL: Record<VisitType, string> = {
  consultation: 'Consultation',
  follow_up: 'Follow-up',
  lab_review: 'Lab review',
  vaccination: 'Vaccination',
};
