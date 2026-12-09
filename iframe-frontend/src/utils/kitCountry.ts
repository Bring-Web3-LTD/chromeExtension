// The user's country of residence lives in the extension's storage; the popup keeps none
// of it. A pick is posted to the page the popup is in, where the kit's content script
// stores it and answers with COUNTRY_OF_RESIDENCE (the stored country), echoing the
// requestId so the answer is matched to its pick.
//
// A pick is posted once: posting it again would store and report it again. After this
// long with no answer (an older kit that does not know the message, or a slow worker)
// the user is told it was not saved, and a later answer is ignored: by then the user
// may have gone back to the offer, which must not change under them.
const SET_WAIT_MS = 8000

export const isCountryCode = (value: unknown): value is string =>
    typeof value === 'string' && /^[A-Z]{2}$/.test(value)

/** Stops listening for the answer. Call it when the popup no longer wants one. */
export type Stop = () => void

/**
 * Store the user's pick in the extension. `shownCountry` is the country the line showed
 * before the pick. `onAnswer` gets the stored country (undefined when the extension
 * could not store it). `onWaitOver` is called when the extension has not answered in
 * time; nothing is called after it.
 */
export const storeKitCountry = (
    countryOfResidence: string,
    shownCountry: string | undefined,
    onAnswer: (country: string | undefined) => void,
    onWaitOver: () => void,
): Stop => {
    const extensionId = new URLSearchParams(window.location.search).get('extensionId')
    const requestId = crypto.randomUUID()

    const stop = () => {
        clearTimeout(wait)
        window.removeEventListener('message', onMessage)
    }
    const onMessage = (event: MessageEvent) => {
        // Only the page the popup is in, where the kit's content script runs
        if (event.source !== window.parent) return
        const data = event.data
        if (!data || typeof data !== 'object' || data.to !== 'bringweb3' || data.action !== 'COUNTRY_OF_RESIDENCE') return
        // An answer to another pick
        if (data.requestId !== requestId) return
        stop()
        onAnswer(isCountryCode(data.countryOfResidence) ? data.countryOfResidence : undefined)
    }
    const wait = setTimeout(() => {
        stop()
        onWaitOver()
    }, SET_WAIT_MS)
    window.addEventListener('message', onMessage)
    window.parent.postMessage({ from: 'bringweb3', action: 'SET_COUNTRY_OF_RESIDENCE', extensionId, requestId, countryOfResidence, shownCountry }, '*')
    return stop
}
