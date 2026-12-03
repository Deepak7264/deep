const moneyFormatter = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** 1460.5 -> "1,460.50". No currency symbol: the API does not send a currency code. */
export function formatMoney(value: number): string {
  return moneyFormatter.format(value);
}

/** Share of a whole, rounded to a whole percent. */
export function formatPercent(part: number, whole: number): string {
  if (whole <= 0) return '0%';
  return `${Math.round((part / whole) * 100)}%`;
}

/** "2026-12-05 14:30:00" -> "2026-12-05 14:30". The clinic's local time, with no time zone. */
export function formatAppointmentDate(value: string): string {
  return value.replace('T', ' ').slice(0, 16);
}
