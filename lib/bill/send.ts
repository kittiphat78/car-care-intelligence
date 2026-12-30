import { saveAs } from 'file-saver'

/**
 * shared: handed to another app · closed: the share sheet was closed without choosing one ·
 * saved: downloaded
 */
export type Sent = 'shared' | 'closed' | 'saved'

export function saveBill(file: File): void {
  saveAs(file, file.name)
}

/**
 * Bills go to customers by LINE: a phone or tablet opens its share sheet, a computer
 * downloads the file. Where a file cannot be shared, or the phone refuses because making the
 * bill took too long after the tap, it is downloaded too.
 */
export async function sendBill(file: File): Promise<Sent> {
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return 'shared'
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return 'closed'
    }
  }
  saveBill(file)
  return 'saved'
}
