import type { AppointmentStatus, VisitType } from '../../api/dashboard/appointments';
import { SelectField } from '../../components/ui/FormField';
import { STATUS_LABEL, VISIT_LABEL } from './labels';

const STATUS_OPTIONS = (Object.keys(STATUS_LABEL) as AppointmentStatus[]).map((value) => ({
  value,
  label: STATUS_LABEL[value],
}));

const VISIT_OPTIONS = (Object.keys(VISIT_LABEL) as VisitType[]).map((value) => ({
  value,
  label: VISIT_LABEL[value],
}));

interface AppointmentFiltersProps {
  status: AppointmentStatus | '';
  visitType: VisitType | '';
  onStatusChange: (status: AppointmentStatus | '') => void;
  onVisitTypeChange: (visitType: VisitType | '') => void;
}

export function AppointmentFilters({ status, visitType, onStatusChange, onVisitTypeChange }: AppointmentFiltersProps) {
  return (
    <div className="mc-toolbar" role="search">
      <SelectField
        label="Status"
        value={status}
        onChange={(value) => onStatusChange(value as AppointmentStatus | '')}
        options={STATUS_OPTIONS}
        placeholder="All statuses"
      />
      <SelectField
        label="Visit type"
        value={visitType}
        onChange={(value) => onVisitTypeChange(value as VisitType | '')}
        options={VISIT_OPTIONS}
        placeholder="All visit types"
      />
    </div>
  );
}
