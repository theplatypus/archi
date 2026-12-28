// How values are written for people, the same on screen and in messages.

const THIN_SPACE = "\u202f";

/** Millimetres as whole centimetres, without the unit, such as "1 060". */
export const formatLength = (length: number): string => (length / 10).toFixed(0).replace(/\B(?=(\d{3})+$)/g, THIN_SPACE);

/** A number as people type it, in whole tenths. Understands "1 250,5" and "1250.5". */
function readTenths(text: string): number | undefined {
  const plain = text.replace(/\s/g, "").replace(",", ".");
  return /^(\d+\.?\d*|\.\d+)$/.test(plain) ? Math.round(Number(plain) * 10) : undefined;
}

/** A length typed in centimetres, as whole millimetres. */
export const readLength = (text: string): number | undefined => readTenths(text);

/** An angle typed in degrees, to a tenth. */
export function readAngle(text: string): number | undefined {
  const tenths = readTenths(text);
  return tenths === undefined ? undefined : tenths / 10;
}

/** Square millimetres as square metres, such as "80.0 m²". */
export const formatArea = (area: number): string => `${(area / 1e6).toFixed(1)} m²`;
