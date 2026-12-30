const DIGITS = ['', 'หนึ่ง', 'สอง', 'สาม', 'สี่', 'ห้า', 'หก', 'เจ็ด', 'แปด', 'เก้า']
const PLACES = ['', 'สิบ', 'ร้อย', 'พัน', 'หมื่น', 'แสน']

/** A whole amount in words, as written on Thai bills: 2960 is "สองพันเก้าร้อยหกสิบบาทถ้วน" */
export function bahtText(amount: number): string {
  if (amount === 0) return 'ศูนย์บาทถ้วน'
  const digits = [...String(Math.floor(amount))].map(Number)
  let text = ''
  digits.forEach((digit, i) => {
    const left = digits.length - 1 - i
    const place = left % 6
    if (digit === 1 && place === 1) text += 'สิบ'
    else if (digit === 2 && place === 1) text += 'ยี่สิบ'
    else if (digit === 1 && place === 0 && i > 0) text += 'เอ็ด'
    else if (digit > 0) text += DIGITS[digit] + PLACES[place]
    // Every six places the count starts again, in millions
    if (place === 0 && left > 0) text += 'ล้าน'
  })
  return `${text}บาทถ้วน`
}
