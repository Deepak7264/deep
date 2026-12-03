import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { getSessionUser } from '../api/auth/auth';

/** Sends the user to /login when there is no in-memory session. The token is never stored on disk. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const location = useLocation();
  if (!getSessionUser()) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  return <>{children}</>;
}
