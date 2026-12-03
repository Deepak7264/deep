import { useMutation } from '@tanstack/react-query';
import { downloadRevenueCsv, type DateRange } from '../../api/dashboard/reports';
import { errorMessage } from '../../lib/errorMessage';

/**
 * Downloads the CSV through the API, so the Bearer token is sent.
 * A plain <a href> cannot send the token.
 */
export function CsvDownloadButton({ range, disabled }: { range: DateRange; disabled?: boolean }) {
  const mutation = useMutation({
    mutationFn: () => downloadRevenueCsv(range),
    onSuccess: (blob) => {
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'clinic_report.csv';
      document.body.appendChild(link);
      link.click();
      link.remove();
      // Give the browser time to start the download before the object URL is released.
      window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
    },
  });

  return (
    <div>
      <button
        type="button"
        className="btn btn--ghost btn--sm"
        onClick={() => mutation.mutate()}
        disabled={disabled || mutation.isPending}
      >
        {mutation.isPending ? 'Preparing CSV...' : 'Download CSV'}
      </button>
      {mutation.isError && (
        <p className="mc-form-error" role="alert">
          {errorMessage(mutation.error)}
        </p>
      )}
    </div>
  );
}
