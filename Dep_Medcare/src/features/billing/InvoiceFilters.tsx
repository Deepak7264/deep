import type { InvoiceStatus } from '../../api/dashboard/billing';
import { SelectField } from '../../components/ui/FormField';

const STATUS_OPTIONS = [
  { value: 'unpaid', label: 'Unpaid' },
  { value: 'partial', label: 'Partial' },
  { value: 'paid', label: 'Paid' },
  { value: 'void', label: 'Void' },
];

interface InvoiceFiltersProps {
  status: InvoiceStatus | '';
  onStatusChange: (status: InvoiceStatus | '') => void;
}

export function InvoiceFilters({ status, onStatusChange }: InvoiceFiltersProps) {
  return (
    <div className="mc-toolbar" role="search">
      <SelectField
        label="Status"
        value={status}
        onChange={(value) => onStatusChange(value as InvoiceStatus | '')}
        options={STATUS_OPTIONS}
        placeholder="All statuses"
      />
    </div>
  );
}
