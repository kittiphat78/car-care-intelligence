// A page that holds something not saved yet may ask before a link of the app leaves it
// (components/ui/AppLink.tsx). One page is on screen at a time, so there is one question.

type Ask = (go: () => void) => boolean

let ask: Ask | null = null

/**
 * `question` gets what the link was about to do. It answers true when it asks first, and then
 * calls `go` if the person still wants to leave. Returns the way to stop asking.
 */
export function guardLeaving(question: Ask): () => void {
  ask = question
  return () => {
    if (ask === question) ask = null
  }
}

/** True: the page is asking, so do not leave now */
export const asksBeforeLeaving: Ask = (go) => ask?.(go) ?? false
