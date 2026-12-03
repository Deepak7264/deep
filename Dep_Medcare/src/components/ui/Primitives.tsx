import type { ReactNode } from 'react';
import { CircleAlert, Inbox } from 'lucide-react';

export function Spinner() {
  return <span className="spinner" role="status" aria-label="Loading" />;
}

export function EmptyState({ message }: { message: string }) {
  return (
    <div className="empty-state">
      <Inbox aria-hidden="true" />
      <p>{message}</p>
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="error-state" role="alert">
      <CircleAlert aria-hidden="true" />
      <p>{message}</p>
      {onRetry && (
        <button type="button" className="btn btn--ghost btn--sm" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

export function PageHeader({ title, lead, actions }: { title: string; lead?: string; actions?: ReactNode }) {
  return (
    <header className="mc-head">
      <div>
        <h1>{title}</h1>
        {lead && <p className="muted">{lead}</p>}
      </div>
      {actions && <div className="card__actions">{actions}</div>}
    </header>
  );
}

/** One figure in the .stats strip. The value is shown as text; color is never the only cue. */
export function StatTile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="stat">
      <div className="stat__label">{label}</div>
      <div className="stat__value">{value}</div>
      {hint && <div className="muted">{hint}</div>}
    </div>
  );
}

export type PillTone = 'ok' | 'warn' | 'muted' | 'danger';

/** Status shown as text plus a tone class, so it never depends on color alone. */
export function StatusPill({ label, tone }: { label: string; tone: PillTone }) {
  return <span className={`mc-pill mc-pill--${tone}`}>{label}</span>;
}
