import type { KeyboardEvent } from 'react'

/**
 * Enter in a field moves to the next field instead of saving (interaction-specifications
 * §2: "Enter ในช่องสุดท้ายไม่ submit อัตโนมัติ"). Without this the browser presses the
 * form's first submit button and saves by accident (on /add that is "บันทึกแล้วทำต่อ").
 * Short cuts next to a field (data-enter-skip: "ใช้ชื่อ …", quick prices) are left to Tab.
 * Use as the form's onKeyDown.
 */
export function enterMovesToNextField(e: KeyboardEvent<HTMLElement>) {
  const field = e.target as HTMLElement
  if (e.key !== 'Enter' || !(field instanceof HTMLInputElement) || e.nativeEvent.isComposing) return
  e.preventDefault()
  focusAfter(e.currentTarget, field)
}

/**
 * The same for a form with groups of choices: Enter also takes the choice under the focus.
 * Ctrl+Enter is left to the form's main button.
 */
export function enterMovesOn(e: KeyboardEvent<HTMLElement>) {
  if (e.key !== 'Enter' || e.ctrlKey || e.metaKey) return
  const el = e.target as HTMLElement
  const group = el.closest<HTMLElement>('[role="radiogroup"]')
  if (!group) return enterMovesToNextField(e)
  e.preventDefault()
  if (el.getAttribute('aria-checked') !== 'true') el.click()
  focusAfter(e.currentTarget, group)
}

/** Focus a field by its id (the first that cannot be saved), or the chosen part of a group */
export function focusField(id: string | undefined) {
  const el = id && document.getElementById(id)
  if (!el) return
  const target = el.matches('[role="radiogroup"]') ? el.querySelector<HTMLElement>('[tabindex="0"]') : el
  target?.focus()
}

/** Focus the first field or button of `form` that comes after `from` */
export function focusAfter(form: HTMLElement, from: HTMLElement) {
  const next = [...form.querySelectorAll<HTMLElement>('input, button, select, textarea, [tabindex="0"]')].find(
    (el) =>
      !!(from.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) &&
      !from.contains(el) &&
      !el.hasAttribute('disabled') &&
      el.tabIndex >= 0 &&
      !el.closest('[hidden], [aria-hidden="true"], [data-enter-skip]'),
  )
  next?.focus()
}
