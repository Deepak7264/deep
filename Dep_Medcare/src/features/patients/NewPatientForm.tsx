import { useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '../../api/auth/auth';
import { createPatient, type Gender, type NewPatientInput } from '../../api/dashboard/patients';
import { queryKeys } from '../../api/queryKeys';
import { SelectField, TextField } from '../../components/ui/FormField';
import { errorMessage } from '../../lib/errorMessage';

interface PatientFormValues {
  mrn: string;
  first_name: string;
  last_name: string;
  dob: string;
  gender: string;
  phone: string;
  email: string;
  insurance_provider: string;
  insurance_policy_no: string;
  national_id: string;
  address: string;
}

const EMPTY_VALUES: PatientFormValues = {
  mrn: '',
  first_name: '',
  last_name: '',
  dob: '',
  gender: '',
  phone: '',
  email: '',
  insurance_provider: '',
  insurance_policy_no: '',
  national_id: '',
  address: '',
};

const GENDER_OPTIONS = [
  { value: 'M', label: 'Male' },
  { value: 'F', label: 'Female' },
  { value: 'O', label: 'Other' },
];

const GENDERS: readonly string[] = ['M', 'F', 'O'];

function isGender(value: string): value is Gender {
  return GENDERS.includes(value);
}

function optional(value: string): string | undefined {
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
}

/** Returns the first problem in the form, or null when it can be sent. The server validates again. */
function validate(values: PatientFormValues): string | null {
  if (values.mrn.trim() === '') return 'MRN is required.';
  if (values.first_name.trim() === '') return 'First name is required.';
  if (values.last_name.trim() === '') return 'Last name is required.';
  if (values.dob !== '' && !/^\d{4}-\d{2}-\d{2}$/.test(values.dob)) return 'Date of birth must be a valid date.';
  if (values.email.trim() !== '' && !values.email.includes('@')) return 'Email address looks invalid.';
  return null;
}

function toInput(values: PatientFormValues): NewPatientInput {
  return {
    mrn: values.mrn.trim(),
    first_name: values.first_name.trim(),
    last_name: values.last_name.trim(),
    dob: optional(values.dob),
    gender: isGender(values.gender) ? values.gender : undefined,
    phone: optional(values.phone),
    email: optional(values.email),
    insurance_provider: optional(values.insurance_provider),
    insurance_policy_no: optional(values.insurance_policy_no),
    // Write-only fields: stored by the server, never shown back in the UI.
    national_id: optional(values.national_id),
    address: optional(values.address),
  };
}

/** Creates a patient (POST /api/v1/patients). Never retried automatically. */
export function NewPatientForm() {
  const queryClient = useQueryClient();
  const [values, setValues] = useState<PatientFormValues>(EMPTY_VALUES);
  const [clientError, setClientError] = useState<string | null>(null);
  const [savedMrn, setSavedMrn] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: (input: NewPatientInput) => createPatient(input),
    onSuccess: (_id, input) => {
      setSavedMrn(input.mrn);
      setValues(EMPTY_VALUES);
      void queryClient.invalidateQueries({ queryKey: queryKeys.patients.all });
    },
  });

  function setField(key: keyof PatientFormValues) {
    return (value: string) => setValues((previous) => ({ ...previous, [key]: value }));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSavedMrn(null);
    const problem = validate(values);
    setClientError(problem);
    if (problem) return;
    mutation.mutate(toInput(values));
  }

  // A timeout means the patient may already have been created. Tell the user to search first.
  const timedOut = mutation.error instanceof ApiError && mutation.error.code === 'timeout';

  return (
    <form className="mc-form" onSubmit={handleSubmit} noValidate>
      <TextField label="MRN" name="mrn" value={values.mrn} onChange={setField('mrn')} maxLength={50} required />
      <SelectField
        label="Gender"
        name="gender"
        value={values.gender}
        onChange={setField('gender')}
        options={GENDER_OPTIONS}
        placeholder="Not set"
      />
      <TextField
        label="First name"
        name="first_name"
        value={values.first_name}
        onChange={setField('first_name')}
        maxLength={100}
        required
      />
      <TextField
        label="Last name"
        name="last_name"
        value={values.last_name}
        onChange={setField('last_name')}
        maxLength={100}
        required
      />
      <TextField label="Date of birth" name="dob" type="date" value={values.dob} onChange={setField('dob')} />
      <TextField label="Phone" name="phone" type="tel" value={values.phone} onChange={setField('phone')} maxLength={30} />
      <TextField label="Email" name="email" type="email" value={values.email} onChange={setField('email')} maxLength={255} />
      <TextField
        label="Insurance provider"
        name="insurance_provider"
        value={values.insurance_provider}
        onChange={setField('insurance_provider')}
        maxLength={100}
      />
      <TextField
        label="Insurance policy no."
        name="insurance_policy_no"
        value={values.insurance_policy_no}
        onChange={setField('insurance_policy_no')}
        maxLength={100}
      />
      <TextField
        label="National ID"
        name="national_id"
        value={values.national_id}
        onChange={setField('national_id')}
        maxLength={50}
        hint="Write-only. Never shown after saving."
      />
      <TextField
        label="Address"
        name="address"
        value={values.address}
        onChange={setField('address')}
        maxLength={255}
        hint="Write-only. Never shown after saving."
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
          {timedOut && ' Search for this MRN in the directory before trying again, so no duplicate is created.'}
        </p>
      )}
      {savedMrn && (
        <p className="mc-form-ok mc-form__full" role="status">
          Patient {savedMrn} saved.
        </p>
      )}

      <div className="mc-form__actions mc-form__full">
        <button type="submit" className="btn btn--primary" disabled={mutation.isPending}>
          {mutation.isPending ? 'Saving...' : 'Save patient'}
        </button>
      </div>
    </form>
  );
}
