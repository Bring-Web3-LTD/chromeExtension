import { useCallback, useEffect, useState } from 'react'
import { getKitCountry, setKitCountry } from '../utils/kitCountry.ts'
import { countryName } from '../utils/countries.ts'

/**
 * The country of residence the extension stores, and a way to change it.
 * `country` is undefined until the extension answers, and stays so when it has none.
 * `announcement` tells screen reader users how a pick ended.
 */
export const useCountryOfResidence = () => {
    const [country, setCountry] = useState<string>()
    const [announcement, setAnnouncement] = useState('')

    useEffect(() => {
        let mounted = true
        void getKitCountry().then(stored => {
            // A pick made while the read was still out wins over what was stored before it
            if (mounted && stored) setCountry(current => current ?? stored)
        })
        return () => { mounted = false }
    }, [])

    const pickCountry = useCallback(async (code: string) => {
        setAnnouncement('')
        // The line shows what the extension stored, not what was clicked
        const stored = await setKitCountry(code, country)
        if (!stored) return setAnnouncement('Your country of residence was not saved. Please try again.')
        setCountry(stored)
        setAnnouncement(`Country of residence set to ${countryName(stored)}`)
    }, [country])

    return { country, pickCountry, announcement }
}
