import { SectionTabs } from '../components/layout/SectionTabs';
import { PageHeader } from '../components/ui/Primitives';
import { NewPatientForm } from '../features/patients/NewPatientForm';

/** Add-patient form (POST /api/v1/patients). */
export function NewPatientPage() {
  return (
    <>
      <SectionTabs sectionId="patients" />
      <PageHeader title="Add patient" lead="New patient record. Fields marked * are required." />
      <section className="card mc-section">
        <NewPatientForm />
      </section>
    </>
  );
}
