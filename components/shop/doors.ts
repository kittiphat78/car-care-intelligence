// Were the shop's roller doors down the last time this tab showed them? True until the first
// page is ready. Apart from the drawing, so that sign-in can say so without loading it.
let down = true

export const doorsWereDown = () => down

export function rememberDoors(areDown: boolean) {
  down = areDown
}
