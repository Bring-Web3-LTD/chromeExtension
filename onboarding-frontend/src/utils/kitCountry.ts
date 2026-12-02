// The user's country of residence lives in the extension's storage, this page keeps
// none of it. The extension kit's content script runs in this very window: these two
// messages read the stored country and store the user's pick. The kit answers both
// with COUNTRY_OF_RESIDENCE (no country when none is stored yet), echoing the
// requestId so an answer is matched to its question.
//
// The kit's content script may not be listening yet when the page loads, so the
// read is repeated for about two seconds. The extension's worker can also be slow
// to wake (right after install, for one), so both questions keep listening after
// they stop asking: an answer that comes late is still an answer.
const ASK_ATTEMPTS = 8
const ASK_INTERVAL_MS = 250
// A pick is posted once: posting it again would store and report it again.
// After this long with no answer the user is told it was not saved.
const SET_WAIT_MS = 8000

/** Stops listening for the answer. Call it when the page no longer wants one. */
export type Stop = () => void

export const isCountryCode = (value: unknown): value is string =>
    typeof value === 'string' && /^[A-Z]{2}$/.test(value)

interface Exchange {
    message: Record<string, unknown>
    // How many times the message is posted, and how far apart
    attempts: number
    intervalMs?: number
    // Called once with the kit's answer, however late it comes
    onAnswer: (country: string | undefined) => void
    // Called when no answer came in time. The answer may still follow.
    waitMs?: number
    onWaitOver?: () => void
}

const exchange = ({ message, attempts, intervalMs, onAnswer, waitMs, onWaitOver }: Exchange): Stop => {
    const extensionId = new URLSearchParams(window.location.search).get('extensionId')
    const requestId = crypto.randomUUID()
    const post = () => window.postMessage({ from: 'bringweb3', extensionId, requestId, ...message }, window.location.origin)

    let posted = 1
    const retries = attempts > 1
        ? setInterval(() => {
            if (posted++ >= attempts) return clearInterval(retries)
            post()
        }, intervalMs)
        : undefined
    const wait = onWaitOver && setTimeout(onWaitOver, waitMs)

    const stop = () => {
        clearInterval(retries)
        clearTimeout(wait)
        window.removeEventListener('message', onMessage)
    }
    const onMessage = (event: MessageEvent) => {
        // Only the kit's content script, which posts from this same window
        if (event.source !== window || event.origin !== window.location.origin) return
        const data = event.data
        if (!data || typeof data !== 'object' || data.to !== 'bringweb3' || data.action !== 'COUNTRY_OF_RESIDENCE') return
        // An answer to another question
        if (data.requestId !== requestId) return
        stop()
        onAnswer(isCountryCode(data.countryOfResidence) ? data.countryOfResidence : undefined)
    }
    window.addEventListener('message', onMessage)
    post()
    return stop
}

/**
 * Ask the extension for the country of residence it stores. `onAnswer` gets it, or
 * undefined when none is stored. It is never called when the extension stays silent.
 */
export const readKitCountry = (onAnswer: (country: string | undefined) => void): Stop =>
    exchange({ message: { action: 'GET_COUNTRY_OF_RESIDENCE' }, attempts: ASK_ATTEMPTS, intervalMs: ASK_INTERVAL_MS, onAnswer })

/**
 * Store the user's pick in the extension. `shownCountry` is the country the page
 * showed before the pick. `onAnswer` gets the stored country (undefined when the
 * extension could not store it). `onWaitOver` is called when the extension has not
 * answered in time: a late answer still reaches `onAnswer` after it.
 */
export const storeKitCountry = (
    countryOfResidence: string,
    shownCountry: string | undefined,
    onAnswer: (country: string | undefined) => void,
    onWaitOver: () => void,
): Stop =>
    exchange({
        message: { action: 'SET_COUNTRY_OF_RESIDENCE', countryOfResidence, shownCountry },
        attempts: 1,
        onAnswer,
        waitMs: SET_WAIT_MS,
        onWaitOver,
    })
