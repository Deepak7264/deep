import { useState } from 'react';
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { searchPatients, type PatientSearchFilters, type PatientStatus } from '../api/dashboard/patients';
import { queryKeys } from '../api/queryKeys';
import { SectionTabs } from '../components/layout/SectionTabs';
import { EmptyState, ErrorState, PageHeader, Spinner } from '../components/ui/Primitives';
import { PatientSearchBar } from '../features/patients/PatientSearchBar';
import { PatientTable } from '../features/patients/PatientTable';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { errorMessage } from '../lib/errorMessage';

/** Patient directory: search by name or MRN, filter by status, and link to the add-patient form. */
export function PatientsPage() {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<PatientStatus | ''>('');
  const debouncedQuery = useDebouncedValue(query.trim(), 300);

  const filters: PatientSearchFilters = {
    q: debouncedQuery,
    status: status === '' ? undefined : status,
  };

  const result = useQuery({
    queryKey: queryKeys.patients.search(filters),
    queryFn: () => searchPatients(filters),
  });

  return (
    <>
      <SectionTabs sectionId="patients" />
      <PageHeader
        title="Patients"
        lead="Search the clinic directory by name or MRN."
        actions={
          <Link to="/patients/new" className="btn btn--primary btn--sm">
            Add patient
          </Link>
        }
      />

      <section className="card mc-section">
        <PatientSearchBar query={query} status={status} onQueryChange={setQuery} onStatusChange={setStatus} />

        {result.isPending && <Spinner />}
        {result.isError && <ErrorState message={errorMessage(result.error)} onRetry={() => void result.refetch()} />}

        {result.data && (
          <>
            <p className="muted">
              {result.data.meta.count} found ({result.data.meta.active} active, {result.data.meta.pending} pending)
            </p>
            {result.data.patients.length === 0 ? (
              <EmptyState message="No patients match this search." />
            ) : (
              <PatientTable patients={result.data.patients} />
            )}
          </>
        )}
      </section>
    </>
  );
}
