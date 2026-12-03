import type { Appointment } from '../../api/dashboard/appointments';
import { StatusPill } from '../../components/ui/Primitives';
import { formatAppointmentDate, formatMoney } from '../../lib/format';
import { STATUS_LABEL, STATUS_TONE, VISIT_LABEL } from './labels';

/** Appointment list, newest first (the API order). Chief complaint and clinical notes are never shown. */
export function AppointmentTable({ appointments }: { appointments: Appointment[] }) {
  return (
    <div className="mc-table-wrap">
      <table className="mc-table">
        <caption className="sr-only">Appointments</caption>
        <thead>
          <tr>
            <th scope="col">Date and time</th>
            <th scope="col">Patient</th>
            <th scope="col">MRN</th>
            <th scope="col">Doctor</th>
            <th scope="col">Visit</th>
            <th scope="col" className="num">
              Fee
            </th>
            <th scope="col">Status</th>
          </tr>
        </thead>
        <tbody>
          {appointments.map((appointment) => (
            <tr key={appointment.id}>
              <td>{formatAppointmentDate(appointment.appointment_date)}</td>
              <td>{appointment.patient_name}</td>
              <td>{appointment.mrn}</td>
              <td>{appointment.doctor_name ?? 'Unassigned'}</td>
              <td>{VISIT_LABEL[appointment.visit_type]}</td>
              <td className="num">{formatMoney(appointment.consultation_fee)}</td>
              <td>
                <StatusPill label={STATUS_LABEL[appointment.status]} tone={STATUS_TONE[appointment.status]} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
