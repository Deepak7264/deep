import type { PatientStatus } from '../../api/dashboard/patients';
import { SelectField, TextField } from '../../components/ui/FormField';

const STATUS_OPTIONS = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
  { value: 'pending', label: 'Pending' },
  { value: 'archived', label: 'Archived' },
];

interface PatientSearchBarProps {
  query: string;
  status: PatientStatus | '';
  onQueryChange: (query: string) => void;
  onStatusChange: (status: PatientStatus | '') => void;
}

/** Search by partial name or exact MRN, plus a status filter. The page debounces the query. */
export function PatientSearchBar({ query, status, onQueryChange, onStatusChange }: PatientSearchBarProps) {
  return (
    <div className="mc-toolbar" role="search">
      <TextField
        label="Name or MRN"
        name="q"
        value={query}
        onChange={onQueryChange}
        maxLength={100}
        placeholder="e.g. Mei Lim or MRN-000123"
      />
      <SelectField
        label="Status"
        value={status}
        onChange={(value) => onStatusChange(value as PatientStatus | '')}
        options={STATUS_OPTIONS}
        placeholder="Any status"
      />
    </div>
  );
}
