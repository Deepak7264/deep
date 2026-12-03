import type { FormEvent } from 'react';
import { TextField } from '../../components/ui/FormField';

export interface DateDraft {
  from: string;
  to: string;
}

interface DateRangeFilterProps {
  draft: DateDraft;
  onDraftChange: (draft: DateDraft) => void;
  onApply: () => void;
  onClear: () => void;
  error: string | null;
}

/** Start and end date inputs. The page checks the values and sends both dates, or neither. */
export function DateRangeFilter({ draft, onDraftChange, onApply, onClear, error }: DateRangeFilterProps) {
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onApply();
  }

  return (
    <form className="mc-toolbar" onSubmit={handleSubmit} noValidate>
      <TextField
        label="From"
        type="date"
        name="from"
        value={draft.from}
        onChange={(from) => onDraftChange({ ...draft, from })}
      />
      <TextField
        label="To"
        type="date"
        name="to"
        value={draft.to}
        onChange={(to) => onDraftChange({ ...draft, to })}
      />
      <button type="submit" className="btn btn--primary btn--sm">
        Apply range
      </button>
      <button type="button" className="btn btn--ghost btn--sm" onClick={onClear}>
        All dates
      </button>
      {error && (
        <p className="mc-form-error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
