import { Outlet } from 'react-router';
import { Rail } from './Rail';
import { Topbar } from './Topbar';

/** Frame for every signed-in page: left rail, top bar, and the routed page in the middle. */
export function AppShell() {
  return (
    <div className="app-shell">
      <Rail />
      <div className="main">
        <Topbar />
        <main className="page" id="main-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
