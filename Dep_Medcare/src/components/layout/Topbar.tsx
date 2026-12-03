import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { getSessionUser, logout } from '../../api/auth/auth';
import { DisplaySwitcher } from './DisplaySwitcher';

/** Top bar: clinic name, display settings, signed-in user, and log out. */
export function Topbar() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = getSessionUser();

  function handleLogout() {
    logout();
    queryClient.clear(); // Drop cached clinic data so the next user never sees it.
    navigate('/login', { replace: true });
  }

  return (
    <header className="topbar">
      <div className="workspace-switcher">
        <span className="workspace-switcher__badge">MC</span>
        <span className="workspace-switcher__name">MedCare CRM</span>
      </div>
      <span className="topbar__spacer" />
      <div className="topbar__actions">
        <DisplaySwitcher />
        {user && (
          <span className="muted">
            {user.full_name} ({user.role})
          </span>
        )}
        <button type="button" className="btn btn--ghost btn--sm" onClick={handleLogout}>
          Log out
        </button>
      </div>
    </header>
  );
}
