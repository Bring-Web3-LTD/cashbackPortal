/**
 * Keyboard and focus behavior every dialog needs, shared by the desktop Modal
 * and the mobile sheets: focus moves into the dialog when it opens, Tab stays
 * inside it, Escape closes it, and focus returns to whatever opened it.
 */
import { RefObject, useEffect, useRef } from 'react'

const FOCUSABLE = [
    'a[href]',
    'button:not([disabled])',
    'input:not([disabled])',
    'select:not([disabled])',
    'textarea:not([disabled])',
    'iframe',
    '[tabindex]:not([tabindex="-1"])',
].join(',')

/** The page area both outlets render with tabIndex={-1}; also the skip link's target. */
export const FOCUS_FALLBACK_ID = 'main-content'

/** For a button that goes away or turns disabled when pressed: keeps focus in its dialog. */
export const focusDialogOf = (element: HTMLElement) =>
    element.closest<HTMLElement>('[role="dialog"]')?.focus()

interface Options {
    open: boolean
    onEscape: () => void
}

/** Attach the returned ref to the dialog element, which needs tabIndex={-1}. */
export const useDialogFocus = <T extends HTMLElement>({ open, onEscape }: Options): RefObject<T> => {
    const dialogRef = useRef<T>(null)
    // A ref, so a new callback identity does not re-run the focus effect and
    // pull focus back to the top of an open dialog.
    const onEscapeRef = useRef(onEscape)
    onEscapeRef.current = onEscape

    // What had focus when the dialog was asked to open. Read while rendering,
    // not in the effect: by then an autoFocus field inside the dialog has
    // already taken focus and the opener is lost.
    const openerRef = useRef<HTMLElement | null>(null)
    const wasOpenRef = useRef(false)
    if (open && !wasOpenRef.current) openerRef.current = document.activeElement as HTMLElement | null
    wasOpenRef.current = open

    useEffect(() => {
        if (!open) return
        const dialog = dialogRef.current
        if (!dialog) return

        // When one dialog swaps for another, the value read while rendering is
        // a node of the dialog that just left the page. Its cleanup has already
        // run and put focus back on the real opener, so what holds focus now
        // is the better answer whenever it is a live element outside this
        // dialog. An autofocused field inside falls back to the rendered value.
        const active = document.activeElement as HTMLElement | null
        const opener = active && active !== document.body && active.isConnected && !dialog.contains(active)
            ? active
            : openerRef.current
        // Leave an autofocused field inside the dialog where it is.
        if (!dialog.contains(active)) dialog.focus()

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                onEscapeRef.current()
                return
            }
            if (e.key !== 'Tab') return
            const items = Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE))
                .filter(el => el.offsetParent !== null)
            if (!items.length) {
                // Nothing to tab to (a processing state, say). Focus may have
                // dropped to the page when its button left, so bring it back
                // to the dialog instead of only swallowing the key.
                e.preventDefault()
                dialog.focus()
                return
            }
            const first = items[0]
            const last = items[items.length - 1]
            const current = document.activeElement
            if (!dialog.contains(current)) {
                e.preventDefault()
                first.focus()
            } else if (e.shiftKey && (current === first || current === dialog)) {
                e.preventDefault()
                last.focus()
            } else if (!e.shiftKey && current === last) {
                e.preventDefault()
                first.focus()
            }
        }

        document.addEventListener('keydown', handleKeyDown)
        return () => {
            document.removeEventListener('keydown', handleKeyDown)
            // Gone from the page when one dialog swaps for another.
            if (opener?.isConnected) opener.focus()
            if (opener && opener !== document.body && document.activeElement === opener) return
            // The opener could not take focus back: it is gone, or disabled
            // now (a Claim button after a claim that emptied the balance).
            // Or there was none: <body> had focus when a dialog opened by itself.
            // Land on the page area, so focus is never left on <body>.
            // preventScroll: closing a dialog must not jump the page.
            document.getElementById(FOCUS_FALLBACK_ID)?.focus({ preventScroll: true })
        }
    }, [open])

    return dialogRef
}
