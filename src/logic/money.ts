/** Whole dollars show no cents: "$1,140". Otherwise "$529.50". */
export function formatMoney(cents: number): string {
  const whole = cents % 100 === 0;
  const [dollars, rest] = (cents / 100).toFixed(whole ? 0 : 2).split('.');
  const grouped = dollars!.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `$${grouped}${rest ? `.${rest}` : ''}`;
}
