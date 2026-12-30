import type { ExportMode } from '../logic'

// What the first page of each Excel file looks like, small: a letter in black on white, or the
// shop's green sign and awning with bars under it. Paper is white in both themes.

const PAGES: Record<ExportMode, React.ReactNode> = {
  bank: (
    <>
      <path className="fill-sheet-ink" d="M6 8h15v3H6zM32 8h10v3H32zM6 32h11v3H6zM30 32h12v3H30z" />
      <path className="fill-sign-green" d="M6 15h36v2H6z" />
      <path className="fill-sheet-soft" d="M6 22h11v2H6zM34 22h8v2h-8zM6 27h8v2H6zM36 27h6v2h-6z" />
      <path className="fill-sheet-line" d="M6 41h36v1H6zM6 46h36v1H6zM6 51h36v1H6zM6 56h36v1H6z" />
    </>
  ),
  internal: (
    <>
      <path className="fill-sign-green" d="M0 0h48v11H0zM17 51h25v4H17z" />
      <path className="fill-cream" d="M0 11h8v3a4 3 0 0 1-8 0zM16 11h8v3a4 3 0 0 1-8 0zM32 11h8v3a4 3 0 0 1-8 0z" />
      <path className="fill-awning-dark" d="M8 11h8v3a4 3 0 0 1-8 0zM24 11h8v3a4 3 0 0 1-8 0zM40 11h8v3a4 3 0 0 1-8 0z" />
      <path className="fill-sheet-ink" d="M6 22h17v5H6z" />
      <path className="fill-sheet-soft" d="M6 34h7v2H6zM6 40h7v2H6zM6 46h7v2H6zM6 52h7v2H6z" />
      <path className="fill-sheet-bar" d="M17 33h11v4H17zM17 39h15v4H17zM17 45h8v4h-8z" />
    </>
  ),
}

export function FilePicture({ mode }: { mode: ExportMode }) {
  return (
    <svg viewBox="0 0 48 62" aria-hidden="true" focusable="false" className="block h-14 w-11 rounded-xs bg-sheet outline outline-sheet-soft">
      {PAGES[mode]}
    </svg>
  )
}
