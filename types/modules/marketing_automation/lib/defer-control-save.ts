/**
 * Run a portal control's save after the control has finished its own event.
 *
 * Radix selects the item and closes on keydown. A setState in that same turn re-renders before
 * keyup, the option leaves the document, and Playwright retries `press('Enter')` until the option
 * is visible again — which it never is. That retry is the 90s timeout. A microtask is still inside
 * the keydown turn, so the save has to wait for a later task, after keyup has been delivered.
 */
export function deferControlSave(run: () => void): void {
    setTimeout(run, 0);
}
