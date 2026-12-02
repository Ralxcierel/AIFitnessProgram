const KILOGRAMS_PER_POUND = 0.45359237;
const CENTIMETERS_PER_INCH = 2.54;
const INCHES_PER_FOOT = 12;

export function toPounds(kilograms: number): number {
  return kilograms / KILOGRAMS_PER_POUND;
}

export function toKilograms(pounds: number): number {
  return pounds * KILOGRAMS_PER_POUND;
}

export function toInches(centimeters: number): number {
  return centimeters / CENTIMETERS_PER_INCH;
}

export function toCentimeters(feet: number, inches: number): number {
  return (feet * INCHES_PER_FOOT + inches) * CENTIMETERS_PER_INCH;
}

export function splitInches(totalInches: number): { feet: number; inches: number } {
  const feet = Math.floor(totalInches / INCHES_PER_FOOT);
  return { feet, inches: Number((totalInches % INCHES_PER_FOOT).toFixed(2)) };
}
