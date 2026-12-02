import { useEffect } from 'react'

/**
 * Marks #root as the popup's dialog and keeps its accessible name in step with the panel
 * on screen.
 *
 * The popup components return several siblings, so there is no single element of their own
 * to mark. #root already wraps the whole iframe, so use it rather than adding a wrapper,
 * which would put a new box in the layout the popup sizes against.
 * Deliberately no aria-modal: the merchant page behind us stays reachable.
 *
 * Only the main view has a heading to point at (`headingId`). It is unmounted while a
 * sub-panel is open, which would leave aria-labelledby dangling and the dialog nameless,
 * so a sub-panel passes its own name in `panelLabel`.
 */
export const useDialogRoot = (headingId: string, panelLabel: string | null) => {
    useEffect(() => {
        const root = document.getElementById('root')
        if (!root) return

        root.setAttribute('role', 'dialog')

        return () => {
            root.removeAttribute('role')
            root.removeAttribute('aria-label')
            root.removeAttribute('aria-labelledby')
        }
    }, [])

    useEffect(() => {
        const root = document.getElementById('root')
        if (!root) return

        if (panelLabel) {
            root.setAttribute('aria-label', panelLabel)
            root.removeAttribute('aria-labelledby')
        } else {
            root.setAttribute('aria-labelledby', headingId)
            root.removeAttribute('aria-label')
        }
    }, [headingId, panelLabel])
}
