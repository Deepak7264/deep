import type { Patient, PatientStatus } from '../../api/dashboard/patients';
import { StatusPill, type PillTone } from '../../components/ui/Primitives';

const STATUS_LABEL: Record<PatientStatus, string> = {
  active: 'Active',
  inactive: 'Inactive',
  pending: 'Pending',
  archived: 'Archived',
};

const STATUS_TONE: Record<PatientStatus, PillTone> = {
  active: 'ok',
  inactive: 'muted',
  pending: 'warn',
  archived: 'muted',
};

/** Patient search results. The API never returns national ID, address or clinical notes, so none are shown. */
export function PatientTable({ patients }: { patients: Patient[] }) {
  return (
    <div className="mc-table-wrap">
      <table className="mc-table">
        <caption className="sr-only">Patients</caption>
        <thead>
          <tr>
            <th scope="col">MRN</th>
            <th scope="col">Name</th>
            <th scope="col">Date of birth</th>
            <th scope="col">Gender</th>
            <th scope="col">Phone</th>
            <th scope="col">Insurance</th>
            <th scope="col">Status</th>
          </tr>
        </thead>
        <tbody>
          {patients.map((patient) => (
            <tr key={patient.id}>
              <td>{patient.mrn}</td>
              <td>{patient.full_name}</td>
              <td>{patient.dob ?? '-'}</td>
              <td>{patient.gender}</td>
              <td>{patient.phone ?? '-'}</td>
              <td>{patient.insurance_provider ?? '-'}</td>
              <td>
                <StatusPill label={STATUS_LABEL[patient.status]} tone={STATUS_TONE[patient.status]} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
