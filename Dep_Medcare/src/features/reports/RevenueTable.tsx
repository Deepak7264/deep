import type { RevenueReport } from '../../api/dashboard/reports';
import { formatMoney } from '../../lib/format';

/** The same numbers as the charts, as a table (required for screen readers and exact reading). */
export function RevenueTable({ report }: { report: RevenueReport }) {
  const { doctors, totals } = report;

  return (
    <div className="mc-table-wrap">
      <table className="mc-table">
        <caption className="sr-only">Revenue per doctor</caption>
        <thead>
          <tr>
            <th scope="col">Doctor</th>
            <th scope="col" className="num">
              Billed
            </th>
            <th scope="col" className="num">
              Collected
            </th>
            <th scope="col" className="num">
              Outstanding
            </th>
            <th scope="col">Invoices</th>
          </tr>
        </thead>
        <tbody>
          {doctors.map((doctor) => (
            <tr key={doctor.doctor}>
              <th scope="row">{doctor.doctor}</th>
              <td className="num">{formatMoney(doctor.billed)}</td>
              <td className="num">{formatMoney(doctor.collected)}</td>
              <td className="num">{formatMoney(Math.max(0, doctor.billed - doctor.collected))}</td>
              <td>{doctor.invoices.join(', ')}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">Total</th>
            <td className="num">{formatMoney(totals.billed)}</td>
            <td className="num">{formatMoney(totals.collected)}</td>
            <td className="num">{formatMoney(totals.outstanding)}</td>
            <td />
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
