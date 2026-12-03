import { SectionTabs } from '../components/layout/SectionTabs';
import { PageHeader } from '../components/ui/Primitives';
import { PreviewTotalForm } from '../features/billing/PreviewTotalForm';

/** Total calculator. Shows the server's total and saves nothing. */
export function PreviewTotalPage() {
  return (
    <>
      <SectionTabs sectionId="billing" />
      <PageHeader title="Preview invoice total" lead="Check a total before creating an invoice. Nothing is saved." />
      <section className="card mc-section">
        <PreviewTotalForm />
      </section>
    </>
  );
}
