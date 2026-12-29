/** The value of a query parameter, or the first one if the address repeats it. */
export const firstValue = (value: string | string[] | undefined): string | undefined =>
  Array.isArray(value) ? value[0] : value;
