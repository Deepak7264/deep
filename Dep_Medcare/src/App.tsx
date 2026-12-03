import { QueryClientProvider } from '@tanstack/react-query';
import { createBrowserRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { RequireAuth } from './auth/RequireAuth';
import { AppShell } from './components/layout/AppShell';
import { queryClient } from './lib/queryClient';
import { AppointmentsPage } from './pages/AppointmentsPage';
import { BillingPage } from './pages/BillingPage';
import { DashboardPage } from './pages/DashboardPage';
import { LoginPage } from './pages/LoginPage';
import { NewPatientPage } from './pages/NewPatientPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { PatientsPage } from './pages/PatientsPage';
import { PreviewTotalPage } from './pages/PreviewTotalPage';
import { ReportsPage } from './pages/ReportsPage';
import { ScheduleAppointmentPage } from './pages/ScheduleAppointmentPage';

// Client route table. Each page mirrors a route in migrated/routes.php:
//   /              -> GET /api/v1/reports/revenue, GET /api/v1/appointments/summary
//   /patients      -> GET /api/v1/patients           /patients/new -> POST /api/v1/patients
//   /appointments  -> GET /api/v1/appointments       /appointments/new -> POST /api/v1/appointments
//   /billing       -> GET /api/v1/invoices, POST /api/v1/invoices/{id}/payments
//   /billing/preview -> POST /api/v1/invoices/preview-total
//   /reports       -> GET /api/v1/reports/revenue (JSON and CSV)
const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  {
    path: '/',
    element: (
      <RequireAuth>
        <AppShell />
      </RequireAuth>
    ),
    children: [
      { index: true, element: <DashboardPage /> },
      { path: 'patients', element: <PatientsPage /> },
      { path: 'patients/new', element: <NewPatientPage /> },
      { path: 'appointments', element: <AppointmentsPage /> },
      { path: 'appointments/new', element: <ScheduleAppointmentPage /> },
      { path: 'billing', element: <BillingPage /> },
      { path: 'billing/preview', element: <PreviewTotalPage /> },
      { path: 'reports', element: <ReportsPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
}
