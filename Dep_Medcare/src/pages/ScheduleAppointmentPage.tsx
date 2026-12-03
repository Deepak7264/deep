import { useNavigate } from 'react-router';
import { SectionTabs } from '../components/layout/SectionTabs';
import { PageHeader } from '../components/ui/Primitives';
import { ScheduleAppointmentForm } from '../features/appointments/ScheduleAppointmentForm';

/** Schedule form (POST /api/v1/appointments). Goes back to the list after saving. */
export function ScheduleAppointmentPage() {
  const navigate = useNavigate();

  return (
    <>
      <SectionTabs sectionId="appointments" />
      <PageHeader title="New appointment" lead="Book a visit. Times are clinic local time." />
      <section className="card mc-section">
        <ScheduleAppointmentForm onSaved={() => navigate('/appointments')} />
      </section>
    </>
  );
}
