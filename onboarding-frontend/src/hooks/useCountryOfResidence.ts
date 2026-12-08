import { useCallback, useEffect, useRef, useState } from 'react'
import { readKitCountry, storeKitCountry, Stop } from '../utils/kitCountry.ts'
import { countryName, isListedCountry } from '../utils/countries.ts'

export interface PickHandlers {
    // The extension stored the pick. Can come after `onFailed`, when its answer was only slow.
    onStored: () => void
    // The extension could not store the pick, or has not answered in time
    onFailed: () => void
}

export type PickCountry = (code: string, handlers: PickHandlers) => void

// The read is repeated for about two seconds: past this, the page stops waiting for it
// (an answer that comes later still sets the country)
const SETTLE_WAIT_MS = 3000

/**
 * The country of residence the extension stores, and a way to change it.
 * `country` is undefined until the extension answers, and stays so when it has none
 * or one the picker does not list.
 * `announcement` tells screen reader users that a pick was stored.
 */
export const useCountryOfResidence = () => {
    const [country, setCountry] = useState<string>()
    const [announcement, setAnnouncement] = useState('')
    // The extension answered the read, or has stayed silent too long to wait for
    const [settled, setSettled] = useState(false)
    // Once the user has picked, what was stored before the pick no longer matters
    const picked = useRef(false)
    // Questions still waiting for the extension's answer: dropped when the page goes
    const listening = useRef(new Set<Stop>())

    useEffect(() => {
        const stops = listening.current
        const stopReading = readKitCountry(stored => {
            stops.delete(stopReading)
            if (!picked.current && isListedCountry(stored)) setCountry(stored)
            setSettled(true)
        })
        stops.add(stopReading)
        const giveUp = setTimeout(() => setSettled(true), SETTLE_WAIT_MS)
        return () => {
            clearTimeout(giveUp)
            stops.forEach(stop => stop())
            stops.clear()
        }
    }, [])

    // The pick the user made last. An earlier pick can still be answered, or time out, after a
    // newer one started (it timed out and the user retried, or the dropdown was reopened):
    // its outcome must not touch the line or the newer pick's saving and error states.
    const latestPick = useRef(0)

    const pickCountry: PickCountry = useCallback((code, { onStored, onFailed }) => {
        picked.current = true
        setAnnouncement('')
        const pick = ++latestPick.current
        const isLatest = () => pick === latestPick.current
        const stopStoring = storeKitCountry(code, country, stored => {
            listening.current.delete(stopStoring)
            if (!isLatest()) return
            if (!isListedCountry(stored)) return onFailed()
            // The line shows what the extension stored, not what was clicked
            setCountry(stored)
            setAnnouncement(`Country of residence set to ${countryName(stored)}`)
            onStored()
        }, () => {
            if (isLatest()) onFailed()
        })
        listening.current.add(stopStoring)
    }, [country])

    return { country, settled, pickCountry, announcement }
}
