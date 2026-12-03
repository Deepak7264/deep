import { useState } from 'react';
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import {
  getAppointmentSummary,
  listAppointments,
  type AppointmentFilters,
  type AppointmentStatus,
  type VisitType,
} from '../api/dashboard/appointments';
import { queryKeys } from '../api/queryKeys';
import { SectionTabs } from '../components/layout/SectionTabs';
import { EmptyState, ErrorState, PageHeader, Spinner } from '../components/ui/Primitives';
import { AppointmentFilters as AppointmentFilterBar } from '../features/appointments/AppointmentFilters';
import { AppointmentSummaryBar } from '../features/appointments/AppointmentSummaryBar';
import { AppointmentTable } from '../features/appointments/AppointmentTable';
import { errorMessage } from '../lib/errorMessage';

/** Appointment list with filters and the scheduled summary. */
export function AppointmentsPage() {
  const [status, setStatus] = useState<AppointmentStatus | ''>('');
  const [visitType, setVisitType] = useState<VisitType | ''>('');

  const filters: AppointmentFilters = {
    status: status === '' ? undefined : status,
    visit_type: visitType === '' ? undefined : visitType,
  };

  const list = useQuery({
    queryKey: queryKeys.appointments.list(filters),
    queryFn: () => listAppointments(filters),
  });
  const summary = useQuery({
    queryKey: queryKeys.appointments.summary,
    queryFn: getAppointmentSummary,
  });

  return (
    <>
      <SectionTabs sectionId="appointments" />
      <PageHeader
        title="Appointments"
        lead="Upcoming and past visits, newest first."
        actions={
          <Link to="/appointments/new" className="btn btn--primary btn--sm">
            New appointment
          </Link>
        }
      />

      {summary.isError && <ErrorState message={errorMessage(summary.error)} onRetry={() => void summary.refetch()} />}
      {summary.data && <AppointmentSummaryBar summary={summary.data} />}

      <section className="card mc-section">
        <AppointmentFilterBar
          status={status}
          visitType={visitType}
          onStatusChange={setStatus}
          onVisitTypeChange={setVisitType}
        />

        {list.isPending && <Spinner />}
        {list.isError && <ErrorState message={errorMessage(list.error)} onRetry={() => void list.refetch()} />}
        {list.data &&
          (list.data.length === 0 ? (
            <EmptyState message="No appointments match these filters." />
          ) : (
            <AppointmentTable appointments={list.data} />
          ))}
      </section>
    </>
  );
}
