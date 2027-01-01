/** Value of a number input; empty is null. Undefined while half typed ("12,"), to leave it alone. */
export function inputNumber(event: Event): number | null | undefined {
  const input = event.target as HTMLInputElement;
  if (input.validity?.badInput) return undefined;
  return input.value === '' ? null : Number(input.value);
}
