// How values are written for people, the same on screen and in messages.

const THIN_SPACE = "\u202f";

/** Millimetres as whole centimetres, without the unit, such as "1 060". */
export const formatLength = (length: number): string => (length / 10).toFixed(0).replace(/\B(?=(\d{3})+$)/g, THIN_SPACE);

/** A length typed in centimetres, as whole millimetres. Understands "1 250,5" and "1250.5". */
export function readLength(text: string): number | undefined {
  const plain = text.replace(/\s/g, "").replace(",", ".");
  return /^(\d+\.?\d*|\.\d+)$/.test(plain) ? Math.round(Number(plain) * 10) : undefined;
}

/** Square millimetres as square metres, such as "80.0 m²". */
export const formatArea = (area: number): string => `${(area / 1e6).toFixed(1)} m²`;
