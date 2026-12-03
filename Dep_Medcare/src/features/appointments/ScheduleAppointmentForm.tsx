import { useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  scheduleAppointment,
  VISIT_TYPES,
  type NewAppointmentInput,
  type VisitType,
} from '../../api/dashboard/appointments';
import { queryKeys } from '../../api/queryKeys';
import { SelectField, TextAreaField, TextField } from '../../components/ui/FormField';
import { errorMessage } from '../../lib/errorMessage';
import { ApiError } from '../../api/auth/auth';
import { VISIT_LABEL } from './labels';

interface ScheduleFormValues {
  patient_id: string;
  doctor_id: string;
  appointment_date: string;
  visit_type: string;
  consultation_fee: string;
  chief_complaint: string;
}

const EMPTY_VALUES: ScheduleFormValues = {
  patient_id: '',
  doctor_id: '',
  appointment_date: '',
  visit_type: 'consultation',
  consultation_fee: '',
  chief_complaint: '',
};

const MAX_ID = 9_999_999_999;
const MAX_FEE = 99_999_999.99;

const VISIT_OPTIONS = VISIT_TYPES.map((value) => ({ value, label: VISIT_LABEL[value] }));

function parseId(value: string): number | null {
  if (!/^\d+$/.test(value.trim())) return null;
  const id = Number(value.trim());
  return id >= 1 && id <= MAX_ID ? id : null;
}

/** First problem in the form, or null. The server checks again and is the final authority. */
function validate(values: ScheduleFormValues): string | null {
  if (parseId(values.patient_id) === null) return 'Patient ID must be a positive whole number.';
  if (parseId(values.doctor_id) === null) return 'Doctor ID must be a positive whole number.';
  // datetime-local gives "YYYY-MM-DDTHH:MM". The API accepts that form with no time zone.
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(values.appointment_date)) {
    return 'Choose a date and time.';
  }
  if (values.consultation_fee.trim() !== '') {
    const fee = Number(values.consultation_fee);
    if (!Number.isFinite(fee) || fee < 0 || fee > MAX_FEE) return 'Consultation fee must be between 0 and 99,999,999.99.';
  }
  if (values.chief_complaint.length > 255) return 'Chief complaint must be 255 characters or fewer.';
  return null;
}

function toInput(values: ScheduleFormValues): NewAppointmentInput {
  const complaint = values.chief_complaint.trim();
  return {
    patient_id: parseId(values.patient_id) ?? 0,
    doctor_id: parseId(values.doctor_id) ?? 0,
    appointment_date: values.appointment_date,
    visit_type: values.visit_type as VisitType,
    consultation_fee: values.consultation_fee.trim() === '' ? undefined : Number(values.consultation_fee),
    chief_complaint: complaint === '' ? undefined : complaint,
  };
}

/** Schedules an appointment (POST /api/v1/appointments). Never retried automatically. */
export function ScheduleAppointmentForm({ onSaved }: { onSaved: () => void }) {
  const queryClient = useQueryClient();
  const [values, setValues] = useState<ScheduleFormValues>(EMPTY_VALUES);
  const [clientError, setClientError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: (input: NewAppointmentInput) => scheduleAppointment(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.appointments.all });
      onSaved();
    },
  });

  function setField(key: keyof ScheduleFormValues) {
    return (value: string) => setValues((previous) => ({ ...previous, [key]: value }));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const problem = validate(values);
    setClientError(problem);
    if (problem) return;
    mutation.mutate(toInput(values));
  }

  const timedOut = mutation.error instanceof ApiError && mutation.error.code === 'timeout';

  return (
    <form className="mc-form" onSubmit={handleSubmit} noValidate>
      <TextField
        label="Patient ID"
        name="patient_id"
        type="number"
        inputMode="numeric"
        min="1"
        value={values.patient_id}
        onChange={setField('patient_id')}
        required
        hint="The patient's numeric ID in your clinic."
      />
      <TextField
        label="Doctor ID"
        name="doctor_id"
        type="number"
        inputMode="numeric"
        min="1"
        value={values.doctor_id}
        onChange={setField('doctor_id')}
        required
        hint="The doctor's numeric user ID in your clinic."
      />
      <TextField
        label="Date and time"
        name="appointment_date"
        type="datetime-local"
        value={values.appointment_date}
        onChange={setField('appointment_date')}
        required
        hint="Clinic local time. The server does not check for double bookings."
      />
      <SelectField
        label="Visit type"
        name="visit_type"
        value={values.visit_type}
        onChange={setField('visit_type')}
        options={VISIT_OPTIONS}
      />
      <TextField
        label="Consultation fee"
        name="consultation_fee"
        type="number"
        step="0.01"
        min="0"
        value={values.consultation_fee}
        onChange={setField('consultation_fee')}
        hint="Leave empty for 0."
      />
      <TextAreaField
        label="Chief complaint"
        value={values.chief_complaint}
        onChange={setField('chief_complaint')}
        maxLength={255}
        hint="Saved but never shown back in the app."
        className="mc-form__full"
      />

      {clientError && (
        <p className="mc-form-error mc-form__full" role="alert">
          {clientError}
        </p>
      )}
      {mutation.isError && (
        <p className="mc-form-error mc-form__full" role="alert">
          {errorMessage(mutation.error)}
          {timedOut && ' Check the appointment list before trying again, so no second booking is created.'}
        </p>
      )}

      <div className="mc-form__actions mc-form__full">
        <button type="submit" className="btn btn--primary" disabled={mutation.isPending}>
          {mutation.isPending ? 'Scheduling...' : 'Schedule appointment'}
        </button>
      </div>
    </form>
  );
}
