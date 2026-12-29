/**
 * A plate as it is read on the car: a space between the letters and the numbers ("กข 1234").
 * For the screen only. Records keep what was saved, and anything that is not a Thai plate
 * ("E2E0042", "ป้ายแดง") is shown as it is.
 */
export function showPlate(plate: string): string {
  return plate.replace(/^(\d?[ก-ฮ]{1,3})[\s-]*(\d{1,4})$/, '$1 $2')
}
