import { useCallback, useEffect, useRef, useState } from 'react'

/** Open state of the country dropdown, and where focus goes when it closes. */
export const useCountryPicker = () => {
    const [open, setOpen] = useState(false)
    // The button and the dropdown: a click anywhere else closes the dropdown
    const anchorRef = useRef<HTMLDivElement>(null)
    const buttonRef = useRef<HTMLButtonElement>(null)

    const toggle = useCallback(() => setOpen(isOpen => !isOpen), [])

    const close = useCallback(() => {
        setOpen(false)
        buttonRef.current?.focus()
    }, [])

    useEffect(() => {
        if (!open) return
        const onPointerDown = (event: PointerEvent) => {
            if (event.target instanceof Node && anchorRef.current?.contains(event.target)) return
            setOpen(false)
            // Once the browser has settled focus for this click: back to the button,
            // unless the click itself put focus on another control
            setTimeout(() => {
                if (!document.activeElement || document.activeElement === document.body) buttonRef.current?.focus()
            })
        }
        document.addEventListener('pointerdown', onPointerDown)
        return () => document.removeEventListener('pointerdown', onPointerDown)
    }, [open])

    return { open, toggle, close, anchorRef, buttonRef }
}
