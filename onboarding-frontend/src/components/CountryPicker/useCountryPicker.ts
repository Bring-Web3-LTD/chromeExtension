import { useCallback, useEffect, useRef, useState } from 'react'
import { PickCountry } from '../../hooks/useCountryOfResidence.ts'

// saving: a pick is out, waiting for the extension. failed: it was not stored.
export type PickStatus = 'idle' | 'saving' | 'failed'

/**
 * Open state of the country dropdown, where focus goes when it closes, and how a
 * pick is going. The dropdown stays open until the extension has stored the pick,
 * so a pick that fails can be tried again right there.
 */
export const useCountryPicker = (onPick: PickCountry) => {
    const [open, setOpen] = useState(false)
    const [status, setStatus] = useState<PickStatus>('idle')
    // The country being saved, named in the status line
    const [pickedCode, setPickedCode] = useState<string>()
    // The button and the dropdown: a click anywhere else closes the dropdown
    const anchorRef = useRef<HTMLDivElement>(null)
    const buttonRef = useRef<HTMLButtonElement>(null)
    // For an answer that comes later: whether the dropdown is still there to close
    const openRef = useRef(open)
    openRef.current = open

    const toggle = useCallback(() => {
        // Every opening starts clean, whatever the last pick came to
        setStatus('idle')
        setOpen(isOpen => !isOpen)
    }, [])

    const close = useCallback(() => {
        setOpen(false)
        buttonRef.current?.focus()
    }, [])

    const pick = (code: string) => {
        // One pick at a time: a second one would be stored on top of the first
        if (status === 'saving') return
        setStatus('saving')
        setPickedCode(code)
        onPick(code, {
            onStored: () => {
                setStatus('idle')
                // Closed by the user meanwhile: leave focus where they took it
                if (openRef.current) close()
            },
            onFailed: () => setStatus('failed'),
        })
    }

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

    return { open, status, pickedCode, toggle, close, pick, anchorRef, buttonRef }
}
